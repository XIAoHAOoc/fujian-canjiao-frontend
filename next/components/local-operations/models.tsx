import canvasStyle from '../../styles/event-diffusion.module.css';
import { useEffect, useState } from 'react';
import {useRouter} from 'next/router';
import { Alert, Button, Card, Descriptions, Empty, Select, Space, Tabs, Typography } from 'antd';
import { attempt, download, f, Grid, Loaded, stamp, useLoad } from './common';
import s from '../../styles/local-operations.module.css';
import { Plot } from './plot';
import GasContour from './gas-contour';
import { apiAllowed } from './subsystems';
import catalog from '../../../local/analytical-catalog.json';
import SlabLab from './slab-lab';
import AftoxLab from './aftox-lab';
import AftoxNativeLab from './aftox-native-lab';
import MeteorologyLab from './meteorology-lab';
import EventDiffusion from './event-diffusion';
import DiffusionClassroom from './diffusion-classroom';

const gasFields = catalog.find(entry=>entry.id==='gas').fields.map(([key,label])=>{
  const optional = key === 'background' || key === 'decayRate';
  return {
    ...f(key,label,'number',undefined,!optional),
    ...(optional ? {min:0,max:key === 'decayRate' ? 1 : 1e9} : {}),
    ...(key === 'decayRate' ? {help:'留空按 0 计算。已知半衰期（秒）时，可用 ln(2) ÷ 半衰期换算。'} : {}),
    ...(key === 'background' ? {help:'留空按 0 计算。背景浓度叠加到烟羽衰减后的结果。'} : {}),
  };
});
const riverFields = catalog.find(entry=>entry.id==='river').fields.map(([key,label])=>f(key,label,'number'));
const gasDefaults = { height: 0, range: 5000, crossRange: 1000, lon: 119.3, lat: 26.08, bearing: 90 };
export default function Models(props: any) {
  const router=useRouter(),requested=typeof router.query.modelTab==='string'&&['scenario','analytical','slab','aftox-native','aftox','meteorology'].includes(router.query.modelTab)?router.query.modelTab:'scenario';
  const [professional,setProfessional]=useState(false);
  const [tab,setTab]=useState(requested);useEffect(()=>{setTab(requested);},[requested]);
  if(tab==='scenario'&&!professional)return <DiffusionClassroom {...props} onProfessional={(target='scenario')=>{setProfessional(true);setTab(target);router.replace({pathname:router.pathname,query:{...router.query,modelTab:target}},undefined,{shallow:true});}}/>;
  return <><Button onClick={()=>{setProfessional(false);setTab('scenario');router.replace({pathname:router.pathname,query:{...router.query,modelTab:'scenario'}},undefined,{shallow:true});}} style={{position:'absolute',right:'1rem',top:'4rem',zIndex:9}}>返回模型实验</Button><Tabs className={tab==='scenario'?canvasStyle.canvasTabs:undefined} activeKey={tab} onChange={value=>{setTab(value);router.replace({pathname:router.pathname,query:{...router.query,modelTab:value}},undefined,{shallow:true});}} items={[{key:'scenario',label:'事故案例 → 模型参数 → 影响范围',children:<EventDiffusion {...props}/>},{key:'analytical',label:'高斯与河流 · 公式实验',children:<AnalyticalModels {...props}/>},
    {key:'slab',label:'SLAB · 官方重气求解',children:<SlabLab {...props}/>},
    {key:'aftox-native',label:'AFTOX · 原程序计算',children:<AftoxNativeLab {...props}/>},
    {key:'aftox',label:'高斯烟团 · 近似复核',children:<AftoxLab {...props}/>},
    {key:'meteorology',label:'气象准备 · 逐时统计',children:<MeteorologyLab {...props}/>}]} /></>;
}
function AnalyticalModels({ api, eventId, e, user, revision, act }: any) {
  const [model, setModel] = useState('gas'), [selected, setSelected] = useState<any>(null);
  useEffect(() => { setSelected(null); }, [eventId]);
  const state = useLoad(api, `/ops/models${eventId ? `?eventId=${eventId}` : ''}`, revision);
  const canCalculate = apiAllowed(user,'models.write') && (!eventId || !!e && e.stage !== 'closed' && (e.canManage || e.members.some(m => m.user_id === user.id && m.role === 'operator')));
  const calculate = (kind = model, initial = {}) => {
    const gas = kind === 'gas';
    act(gas ? '气体高斯烟羽计算' : '河流一维对流扩散计算',
      [f('name', '本次推演名称'), ...(gas ? gasFields : riverFields)],
      async values => {
        const { name, ...input } = values;
        const result = await api('/ops/models', { method: 'POST', body: { name, model:kind, input, ...(eventId ? { eventId } : {}) } });
        setSelected(result);
      },
      { ...(gas ? gasDefaults : { background:0, range:10000 }), ...initial });
  };
  return <div className={s.stack}><div className={s.bar}><Typography.Title level={3}>扩散推演 · 公开解析公式</Typography.Title><Space><Select aria-label="扩散模型" value={model} onChange={setModel} style={{ width: 230 }} options={[{ value: 'gas', label: '气体：恒定系数高斯烟羽' }, { value: 'river', label: '河流：瞬时脉冲对流扩散' }]} /><Button type="primary" disabled={!canCalculate} onClick={()=>calculate()}>填写参数并计算</Button></Space></div><Alert type="info" showIcon message="使用者须明确填写释放量、风速或流速及扩散系数。模型用于公式验证和简化情景教学；计算结果不直接判定安全边界或应急等级。" />
    {selected && <Card title={selected.name} extra={<Space wrap><Button onClick={() => attempt(() => download(api, `/ops/models/${selected.id}/export.docx`, '扩散计算书.docx'))}>导出 Word 计算书</Button><Button onClick={() => attempt(() => download(api, `/ops/models/${selected.id}/export`, '扩散计算结果.xlsx'))}>导出 Excel 完整结果</Button></Space>}><Typography.Paragraph strong>{selected.modelName || selected.name}</Typography.Paragraph><Typography.Paragraph>{selected.formula}</Typography.Paragraph><Alert type="warning" showIcon message={`适用范围：${selected.scope}`} /><Descriptions style={{ marginTop: 20 }} column={2}><Descriptions.Item label="模型版本">{selected.version}</Descriptions.Item><Descriptions.Item label="网格 / 采样最大浓度">{Number(selected.maximum).toPrecision(6)} {selected.unit}</Descriptions.Item>{selected.centreDistance !== undefined && <Descriptions.Item label="理论峰值位置及浓度">{selected.centreDistance} m；{Number(selected.centreConcentration).toPrecision(6)} {selected.unit}</Descriptions.Item>}</Descriptions><Plot data={selected.profile.map(p => ({ x: p.distance, y: p.concentration }))} xLabel="下游 / 下风距离（m）" yLabel={`浓度（${selected.unit}）`} />{selected.grid && <><Typography.Paragraph style={{ marginTop: 16 }}>地面烟羽网格：色深表示相对浓度（逐点悬停可查看实际值）。</Typography.Paragraph><svg className={s.plot} viewBox="0 0 800 290" role="img" aria-label="气体地面浓度网格">{selected.grid.map((p, i) => <rect key={i} x={40 + p.x / selected.input.range * 720 - 9} y={20 + (p.y / selected.input.crossRange + 1) * 115} width="18" height="6" fill={`rgba(19,111,157,${Math.max(.02, Math.sqrt(p.concentration / (selected.maximum || 1)))})`}><title>x={p.x}m，y={p.y}m：{p.concentration} {selected.unit}；经纬度 {p.lon},{p.lat}</title></rect>)}<text x="400" y="282" fontSize="12" textAnchor="middle">下风向距离 0～{selected.input.range}m；横向 ±{selected.input.crossRange}m</text></svg></>}
      <Typography.Paragraph style={{ marginTop: 16 }}>参数：{Object.entries(selected.input).map(([k, v]) => `${k}=${v}`).join('，')}</Typography.Paragraph><Space direction="vertical">{selected.sources.map(source => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">公式来源：{source.name}</a>)}</Space>
    </Card>}
    {selected?.grid && <>
      {canCalculate && <Button onClick={()=>calculate('gas', {...selected.input, name:`${selected.name.slice(0,190)} · 对比`})}>复制参数做对比实验</Button>}
      <GasContour key={selected.id} api={api} modelIds={[selected.id]}/>
    </>}
    <Card title="已保存推演"><Loaded state={state}>{list => <Grid data={list.filter(r=>['gas','river'].includes(r.modelType))} columns={[{ title: '名称', dataIndex: 'name' }, { title: '版本', dataIndex: 'version' }, { title: '时间', render: (_, m) => stamp(m.createdAt) }, { title: '操作', render: (_, m) => <Button type="link" onClick={() => { setModel(m.input.mass === undefined ? 'gas' : 'river'); setSelected(m); }}>查看计算结果</Button> }]} />}</Loaded></Card>
  </div>;
}
