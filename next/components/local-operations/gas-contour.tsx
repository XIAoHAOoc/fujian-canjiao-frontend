import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, InputNumber, Popconfirm, Select, Space } from 'antd';
import { download, Loaded, useLoad } from './common';
import MonitoringLayoutMap, { Coords, Site } from './monitoring-layout-map';
import s from '../../styles/manual-workspace.module.css';

const empty = [];
const noop = () => {};
const { validSite } = require('../../../local/monitoring-layout.cjs');

type Props = {
  api: any;
  modelIds: string[];
  incident?: Partial<Coords> & { name?: string };
  recordId?: string;
  previousFile?: string;
  onAttach?: (id: string) => void;
  disabled?: boolean;
};

export default function GasContour({api, modelIds, incident, recordId, previousFile, onAttach, disabled}: Props) {
  const [open, setOpen] = useState(false), [selected, setSelected] = useState<string>();
  const [threshold, setThreshold] = useState<number | null>(null);
  const [request, setRequest] = useState<{modelId: string; level: number}>();
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [note, setNote] = useState('');
  const lock = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const modelId = selected && modelIds.includes(selected) ? selected : modelIds[0];
  const sourcePath = open && modelId ? `/ops/models/${modelId}/contour` : null;
  const current = request && request.modelId === modelId && request.level === threshold;
  const previewPath = sourcePath && current ? sourcePath + '?level=' + request.level : null;
  const source = useLoad(api, sourcePath);
  const preview = useLoad(api, previewPath);
  const validThreshold = typeof threshold === 'number' && Number.isFinite(threshold) && threshold > 0;
  const canExport = !!preview.data?.features.length && !busy && !disabled;
  const filename = `高斯等值线-${threshold}-mg-m3.kml`;
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(''); setNote('');
    try { await action(); }
    catch (err: any) { if (mounted.current) setError(err.message); }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  };
  const attach = () => run(async () => {
    const blob = await api(previewPath + '&format=kml', {binary:true});
    const form = new FormData();
    form.append('file', blob, filename);
    const file = await api(`/ops/manual/records/${recordId}/attachments`, {method:'POST', form});
    if (mounted.current) {
      onAttach(file.id);
      setNote('已选为本步范围文件。点击保存草稿或下一步后保留。');
    }
  });
  return <Card size="small" title="高斯地面浓度等值线">
    <div className={s.layoutWorkbench}>
      <Space wrap>
        <Button onClick={() => setOpen(!open)} disabled={busy || disabled}>{open ? '收起等值线工具' : '按阈值绘制等值线'}</Button>
        {open && modelIds.length > 1 && <Select aria-label="等值线计算记录" value={modelId} disabled={busy || disabled}
          style={{width:220}} options={modelIds.map((id, i) => ({value:id,label:`引用计算 ${i + 1} · ${id.slice(0, 8)}`}))}
          onChange={id => { setSelected(id); setNote(''); setError(''); }}/>}
      </Space>
      {open && <Loaded state={source}>{model => <>
        <p>计算记录 {model.name} · {model.version}。网格总浓度峰值 {Number(model.maximum).toPrecision(6)} mg/m³，恒定背景 {model.background} mg/m³。</p>
        <Space wrap>
          <InputNumber aria-label="等值线浓度阈值（mg/m³）" placeholder="浓度阈值（mg/m³）" style={{width:200}}
            value={threshold} onChange={value=>{setThreshold(value);setNote('');setError('');}} disabled={busy || disabled}/>
          <Button disabled={busy || disabled || !(model.maximum > model.background)} onClick={()=>{
            setThreshold(model.background + (model.maximum - model.background) * .1);setNote('');setError('');
          }}>{model.background>0?'用背景值加烟羽峰值增量的 10% 练习':'用网格峰值的 10% 练习'}</Button>
          <Button type="primary" disabled={!validThreshold || busy || disabled} onClick={()=>setRequest({modelId,level:threshold})}>绘制等值线</Button>
        </Space>
        <p>网格覆盖下风向 {model.firstDistance}–{model.lastDistance} m，横向 ±{model.crossRange} m。10% 仅为读图练习；实际课堂阈值由教师指定或按所用资料填写。</p>
      </>}</Loaded>}
      {open && previewPath && <Loaded state={preview}>{result=>{
        const locations:Site[]=[{...result.sourcePoint,name:'计算源点',medium:'',kind:'事故点'}];
        const separateIncident=validSite(incident?.lon,incident?.lat)&&
          (Math.abs(incident.lon-result.sourcePoint.lon)>1e-6||Math.abs(incident.lat-result.sourcePoint.lat)>1e-6);
        if(separateIncident)locations.push({...incident as Coords,name:incident.name||'推演事故点',medium:'',kind:'敏感点'});
        return <>
          {result.touchesBoundary && result.features.length > 0 && <Alert className={s.riskScope} type="warning" showIcon message="达到阈值的网格触及计算边缘" description="可结合计算范围检查等值线是否闭合。"/>}
          {separateIncident && <Alert type="info" message="计算源点与推演事故点坐标不同，请核对计算情景。"/>}
          {result.features.length ? <>
            <p>阈值 {result.level} mg/m³，绘制 {result.features.length} 条线段。线来自网格插值，可用于课堂对照。</p>
            <MonitoringLayoutMap api={api} focus={result.sourcePoint} sites={locations}
              points={empty} candidates={empty} selection={empty} circles={empty} lines={empty}
              mapLabel="高斯地面浓度等值线地图" features={result.features} picking={false} onPick={noop} onToggle={noop}
              customLegend={<><span>🔴 计算源点</span>{separateIncident&&<span>🟣 推演事故点</span>}<span>🔵 {result.level} mg/m³ 等值线</span></>}/>
            <Space wrap>
              <Button disabled={!canExport} onClick={()=>run(()=>download(api, previewPath + '&format=kml', filename))}>下载等值线 KML</Button>
              {onAttach && (previousFile ?
                <Popconfirm title="将等值线选为本步范围文件？原文件仍可在本记录附件中选用。" onConfirm={attach}>
                  <Button disabled={!canExport}>选为本步范围文件</Button>
                </Popconfirm> : <Button disabled={!canExport} onClick={attach}>选为本步范围文件</Button>)}
            </Space>
          </> : <Alert type="info" message="当前阈值未形成可绘制的等值线"
            description={result.level<=result.background?'背景浓度本身已达到阈值，整个网格均达到阈值。可选取背景值与网格峰值之间的阈值练习读图。':result.level>=result.maximum?'阈值达到或超过网格峰值。可降低阈值后重试。':'网格内没有足够的阈值交点。可调整阈值或重新核对计算范围。'}/>}
        </>;
      }}</Loaded>}
      {error && <Alert type="error" message={error}/>}
      {note && <Alert type="success" message={note}/>}
    </div>
  </Card>;
}
