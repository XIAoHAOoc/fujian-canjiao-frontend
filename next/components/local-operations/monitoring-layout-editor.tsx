import { useEffect, useState } from 'react';
import { Alert, Button, Checkbox, Collapse, Form, Input, InputNumber, Modal, Segmented, Select, Space, Table, Tag } from 'antd';
import MonitoringLayoutMap, { Candidate, Coords, Drawing, LayoutCircle, LayoutLine, PlanPoint, Site, fuzhou } from './monitoring-layout-map';
import s from '../../styles/manual-workspace.module.css';

const { rings, validSite, originalLayout, layoutDistance, lineDistance, maxCircleRadius, maxLineVertices } = require('../../../local/monitoring-layout.cjs');
const choices = [{ label: '大气环境监测', value: '大气' }, { label: '水环境监测', value: '地表水' }];
const weatherFields = [
  { key: 'direction', label: '风向（°）', min: 0, max: 360, required: true },
  { key: 'speed', label: '风速（m/s）', min: 0, max: 150, required: true },
  { key: 'meteorology', label: '天气' }, { key: 'temperature', label: '气温（℃）', min: -100, max: 100 },
  { key: 'precipitation', label: '降水量（mm）', min: 0, max: 2000 }, { key: 'humidity', label: '湿度（%）', min: 0, max: 100 },
  { key: 'visibility', label: '能见度（km）', min: 0, max: 500 }, { key: 'pressure', label: '气压（hPa）', min: 100, max: 1200 }
];
type Pick = Site['kind'] | '监测点';
type Weather = Record<string, number | string>;
const siteKey = ({ kind, name, lon, lat }: Site) => JSON.stringify([kind, name, lon, lat]);
const sameLocation = (a: Partial<Coords>, b: Partial<Coords>) =>
  Math.abs((a.lon ?? Infinity) - (b.lon ?? Infinity)) < .000001 && Math.abs((a.lat ?? Infinity) - (b.lat ?? Infinity)) < .000001;

export default function MonitoringLayoutEditor({ api, values, savedVersion, event, disabled, readOnly, canDraw, onChange }: {
  api: any; values: any; savedVersion: number; event?: Coords; disabled: boolean; readOnly: boolean; canDraw: boolean; onChange: (patch: any) => void;
}) {
  const [medium, setMedium] = useState<string>('大气');
  const [mode, setMode] = useState<string>('智能布点');
  const [originKey, setOriginKey] = useState<string>();
  const [selected, setSelected] = useState<string[]>([]);
  const [pick, setPick] = useState<Pick>();
  const [picking, setPicking] = useState(false);
  const [coordinate, setCoordinate] = useState<Partial<Coords>>({});
  const [label, setLabel] = useState(''), [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState('');
  const [focusOverride, setFocusOverride] = useState<Coords>();
  const [drawing, setDrawing] = useState<Drawing>();
  const [guidanceOpen, setGuidanceOpen] = useState(false);
  const [weatherForm] = Form.useForm<Weather>();
  const sites: Site[] = values.layoutSites || [], rows: PlanPoint[] = values.points || [];
  const weather: Weather | undefined = values.layoutWeather?.[0];
  const circles: LayoutCircle[] = values.layoutCircles || [], lines: LayoutLine[] = values.layoutLines || [];
  const mediumCircles = circles.filter(circle => circle.medium === medium);
  const mediumLines = lines.filter(line => line.medium === medium);
  const mediumSites = sites.filter(site => site.medium === medium);
  const origins = mediumSites.filter(site => site.kind === '事故点');
  const origin = origins.find(site => siteKey(site) === originKey) || origins[0];
  const ringsOrigin = medium === '大气' && weather && origin ? origin : undefined;
  const candidates: Candidate[] = ringsOrigin ? originalLayout(ringsOrigin.lon, ringsOrigin.lat) : [];
  const focus = focusOverride || origin || (validSite(event?.lon, event?.lat) ? event : fuzhou);

  useEffect(() => { weatherForm.resetFields(); weatherForm.setFieldsValue(weather || {}); }, [weatherForm, weather]);
  useEffect(() => { setPick(undefined); setPicking(false); setDrawing(undefined); setFeedback(''); }, [savedVersion]);

  const changeMedium = (value: string) => {
    setMedium(value); setOriginKey(undefined); setSelected([]); setFocusOverride(undefined);
    setPick(undefined); setPicking(false); setDrawing(undefined); setFeedback('');
  };
  const begin = (kind: Pick, location: Partial<Coords> = {}) => {
    setDrawing(undefined);
    setPick(kind); setPicking(!validSite(location.lon, location.lat)); setCoordinate(location); setFeedback('');
    setLabel(`${kind}${kind === '监测点' ? rows.length + 1 : mediumSites.filter(site => site.kind === kind).length + 1}`);
    setReason('');
  };
  const append = (points: PlanPoint[]) => {
    const next = [...rows];
    for (const point of points) {
      if (next.some(row => row.medium === point.medium && sameLocation(row, point))) continue;
      let name = point.name;
      for (let n = 2; next.some(row => row.name === name); n++) name = `${point.name}（${n}）`;
      next.push({ ...point, name });
    }
    if (next.length > 100) { setFeedback('监测点位最多 100 条，请减少选中的点位。'); return false; }
    const count = next.length - rows.length;
    if (count) onChange({ points: next });
    setFeedback(count ? `已填入 ${count} 个监测点。请在下方复核坐标与布点理由，并保存草稿。` : '这些坐标已经在同一环境对象的监测点表中。');
    return true;
  };
  const addPick = () => {
    const { lon, lat } = coordinate;
    if (!pick || !validSite(lon, lat) || !label.trim() || disabled) return;
    if (pick === '监测点') {
      if (!reason.trim() || !append([{ name: label.trim(), lon, lat, medium, reason: reason.trim() }])) return;
    } else {
      if (sites.length >= 40) { setFeedback('事故点与敏感点合计最多 40 条。'); return; }
      if (mediumSites.some(site => site.kind === pick && sameLocation(site, coordinate))) { setFeedback('该位置已有同类标记。'); return; }
      const site = { kind: pick, name: label.trim(), lon, lat, medium };
      onChange({ layoutSites: [...sites, site] });
      if (pick === '事故点') { setOriginKey(siteKey(site)); setSelected([]); setFocusOverride(undefined); }
      else setFocusOverride({ lon, lat });
      setFeedback(`已标记${site.name}。保存草稿后可在本方案中继续查看。`);
    }
    setPick(undefined); setPicking(false);
  };
  const toggle = (id: string) => {
    if (!disabled) setSelected(list => list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  };
  const fillCandidates = () => {
    if (!origin || !weather || disabled) return;
    const points = candidates.filter(c => selected.includes(c.id)).map(c => ({
      name: `${origin.name}·${c.radius}档${c.direction}`, medium, lon: +c.lon.toFixed(6), lat: +c.lat.toFixed(6),
      reason: `原站同心布点候选：${origin.name}（${origin.lon}, ${origin.lat}），投影距离 ${c.radius} 米，${c.direction}向；现场记录风向 ${weather.direction}°、风速 ${weather.speed} m/s。请核实与敏感点的关系。`
    }));
    if (append(points)) setSelected([]);
  };
  const beginDrawing = (kind: Drawing['kind']) => {
    setPick(undefined); setPicking(false); setFeedback(''); setDrawing({ kind, vertices: [] });
  };
  const drawPick = (point: Coords) => {
    if (!drawing) { setCoordinate(point); setPicking(false); return; }
    const { vertices, kind } = drawing;
    const previous = vertices[vertices.length - 1];
    if (previous && layoutDistance(previous, point) === 0) return;
    if (kind === 'circle' && previous && (layoutDistance(previous, point) < 1 || layoutDistance(previous, point) > maxCircleRadius)) {
      setFeedback('半径须在 1 米至 1,000 公里之间。请重新选取圆边。'); return;
    }
    setFeedback(''); setDrawing({ kind, vertices: [...vertices, point] });
  };
  const keepDrawing = () => {
    if (disabled || !drawing || drawing.vertices.length < 2) return;
    const { kind, vertices } = drawing;
    const isCircle = kind === 'circle';
    const items = isCircle ? circles : lines;
    const prefix = isCircle ? '标绘圆形' : '测线';
    if (items.length >= 40) { setFeedback(`${prefix}最多 40 条。`); return; }
    let index = 1;
    while (items.some(item => item.medium === medium && item.name === `${prefix}${index}`)) index++;
    const identity = { name: `${prefix}${index}`, medium };
    if (isCircle) {
      const radius = Math.round(layoutDistance(vertices[0], vertices[1]) * 100) / 100;
      onChange({ layoutCircles: [...circles, { ...identity, ...vertices[0], radius }] });
    } else onChange({ layoutLines: [...lines, { ...identity, vertices }] });
    setDrawing(undefined); setFeedback(`已添加${identity.name}。保存草稿后可重新打开查看。`);
  };
  const manualMode = medium === '地表水' || mode === '手动绘制';
  const limit = drawing?.kind === 'circle' ? 2 : maxLineVertices;

  return <div className={s.layoutWorkbench}>
    <Space wrap>
      <Segmented value={medium} onChange={value => changeMedium(String(value))} options={choices} />
      {medium === '大气' && !readOnly && <Segmented value={mode} onChange={value => { setMode(String(value)); setDrawing(undefined); }} options={['智能布点', '手动绘制']} />}
      {medium === '地表水' && <Button onClick={() => setGuidanceOpen(true)}>监测布点规范</Button>}
    </Space>
    {!readOnly && <p>{medium === '大气' ? '先标记事故点，再按气象记录生成候选点。核对敏感点和现场条件后，将采用的点位填入表格。' : '先标记事故点和敏感点，再按水流方向与现场条件手动标记拟监测断面。'}</p>}
    {!readOnly && <Space wrap>
      <Button disabled={disabled} onClick={() => begin('事故点')}>标记事故点</Button>
      {validSite(event?.lon, event?.lat) && <Button disabled={disabled} onClick={() => begin('事故点', { lon: event.lon, lat: event.lat })}>采用事件坐标</Button>}
      <Button disabled={disabled} onClick={() => begin('敏感点')}>标记敏感点</Button>
      {manualMode && <Button disabled={disabled} onClick={() => begin('监测点')}>手动新增监测点</Button>}
      {manualMode && canDraw && <>
        <Button type={drawing?.kind === 'circle' ? 'primary' : 'default'} disabled={disabled} onClick={() => beginDrawing('circle')}>绘制圆形</Button>
        <Button type={drawing?.kind === 'line' ? 'primary' : 'default'} disabled={disabled} onClick={() => beginDrawing('line')}>多段测距</Button>
      </>}
    </Space>}
    {drawing && <div className={s.layoutPanel}>
      <p aria-live="polite">{drawing.kind === 'circle'
        ? drawing.vertices.length === 0 ? '在地图点击圆心。' : drawing.vertices.length === 1 ? '在地图点击圆边。' : `半径 ${layoutDistance(drawing.vertices[0], drawing.vertices[1]).toFixed(2)} 米`
        : `依次点击地图添加测线顶点，最多 ${maxLineVertices} 个。已选 ${drawing.vertices.length} 个，总长 ${lineDistance(drawing.vertices).toFixed(2)} 米。`}</p>
      <Space wrap>
        <Button type="primary" disabled={disabled || drawing.vertices.length < 2} onClick={keepDrawing}>{drawing.kind === 'circle' ? '添加圆形' : '结束并添加测线'}</Button>
        <Button disabled={disabled || !drawing.vertices.length} onClick={() => { setDrawing({ ...drawing, vertices: drawing.vertices.slice(0, -1) }); setFeedback(''); }}>撤销上一个点</Button>
        <Button onClick={() => { setDrawing(undefined); setFeedback(''); }}>取消绘制</Button>
      </Space>
    </div>}
    <MonitoringLayoutMap api={api} focus={focus} origin={ringsOrigin} sites={mediumSites} points={rows.filter(row => row.medium === medium)}
      candidates={candidates} selection={selected} circles={mediumCircles} lines={mediumLines} drawing={drawing}
      picking={!disabled && (drawing ? drawing.vertices.length < limit : picking)} onPick={drawPick} onToggle={toggle} />
    {(mediumCircles.length > 0 || mediumLines.length > 0) && <Collapse size="small" defaultActiveKey={['drawings']} items={[{
      key: 'drawings', label: `圆形与测线（${mediumCircles.length + mediumLines.length}）`, children: <Space direction="vertical" size={10}>
        {mediumCircles.map(circle => <Space key={circle.name} wrap>
          <strong>{circle.name}</strong><span>半径 {circle.radius.toFixed(2)} 米</span>
          <Button size="small" onClick={() => setFocusOverride({ lon: circle.lon, lat: circle.lat })}>定位</Button>
          {!readOnly && <Button size="small" danger disabled={disabled} onClick={() => onChange({ layoutCircles: circles.filter(item => item !== circle) })}>移除圆形</Button>}
        </Space>)}
        {mediumLines.map(line => <Space key={line.name} wrap>
          <strong>{line.name}</strong><span>{line.vertices.length - 1} 段，共 {lineDistance(line.vertices).toFixed(2)} 米</span>
          <Button size="small" onClick={() => setFocusOverride({ ...line.vertices[0] })}>定位起点</Button>
          {!readOnly && <Button size="small" danger disabled={disabled} onClick={() => onChange({ layoutLines: lines.filter(item => item !== line) })}>移除测线</Button>}
        </Space>)}
      </Space>
    }]} />}
    {pick && !readOnly && <div className={s.layoutPanel}>
      <strong>新增{pick}</strong><p>{picking ? '请在地图上点击位置，也可以直接输入经纬度。' : '核对坐标，填写名称后确认。'}</p>
      <div className={s.layoutInputs}>
        <label>名称<Input aria-label={`新${pick}名称`} value={label} onChange={e => setLabel(e.target.value)} maxLength={100} /></label>
        <label>经度<InputNumber aria-label={`新${pick}经度`} min={-180} max={180} value={coordinate.lon} onChange={lon => setCoordinate(v => ({ ...v, lon }))} /></label>
        <label>纬度<InputNumber aria-label={`新${pick}纬度`} min={-85} max={85} value={coordinate.lat} onChange={lat => setCoordinate(v => ({ ...v, lat }))} /></label>
      </div>
      {pick === '监测点' && <label>布点理由<Input aria-label="手动布点理由" value={reason} onChange={e => setReason(e.target.value)} maxLength={1000} /></label>}
      <Space wrap style={{ marginTop: 10 }}>
        <Button type="primary" disabled={disabled || !label.trim() || !validSite(coordinate.lon, coordinate.lat) || pick === '监测点' && !reason.trim()} onClick={addPick}>确认新增{pick}</Button>
        <Button onClick={() => setPicking(true)}>在地图重新选点</Button><Button onClick={() => { setPick(undefined); setPicking(false); }}>取消</Button>
      </Space>
    </div>}
    {mediumSites.length > 0 && <Collapse size="small" items={[{
      key: 'sites', label: `事故点与敏感点（${mediumSites.length}）`, children: <Table rowKey={siteKey} size="small" pagination={{ pageSize: 5, hideOnSinglePage: true }}
        dataSource={mediumSites} scroll={{ x: 510 }} columns={[
          { title: '类型', dataIndex: 'kind' }, { title: '名称', dataIndex: 'name' },
          { title: '经纬度', render: (_, site) => `${site.lon.toFixed(6)}, ${site.lat.toFixed(6)}` },
          { title: '操作', render: (_, site) => <Space wrap><Button size="small" onClick={() => setFocusOverride({ lon: site.lon, lat: site.lat })}>定位</Button>
            {!readOnly && site.kind === '敏感点' && <Button size="small" disabled={disabled} onClick={() => append([{ name: site.name, medium, lon: site.lon, lat: site.lat, reason: `敏感点复核：${site.name}。请补充关注理由和现场可达性。` }])}>作为监测点</Button>}
            {!readOnly && <Button size="small" danger disabled={disabled} onClick={() => { onChange({ layoutSites: sites.filter(x => x !== site) }); if (site === origin) { setSelected([]); setFocusOverride(undefined); } }}>移除标记</Button>}</Space> }
        ]} />
    }]} />}
    {medium === '大气' && (readOnly ? !!weather : mode === '智能布点') && <div className={s.layoutPanel}>
      <strong>气象参数</strong>
      <p>风向、风速随方案保存。原版前端的候选点按同心圈均布，参数本身不改变圈半径或点位方向。</p>
      {!readOnly && origins.length > 1 && <Select aria-label="智能布点事故点" style={{ minWidth: 220, marginBottom: 10 }} value={origin && siteKey(origin)}
        options={origins.map(site => ({ value: siteKey(site), label: site.name }))} onChange={id => { setOriginKey(id); setFocusOverride(undefined); setSelected([]); }} />}
      <Form form={weatherForm} layout="vertical" disabled={disabled} onFinish={parameters => {
        if (!origin) { setFeedback('请先标记大气事故点，再生成候选点。'); return; }
        onChange({ layoutWeather: [parameters] }); setFocusOverride(undefined); setSelected([]); setFeedback('已按原版五档同心圈生成 40 个候选点。请按现场条件选择。');
      }}>
        <div className={s.layoutInputs}>{weatherFields.map(({ key, label, min, max, required }) => <Form.Item key={key} name={key} label={label}
          rules={min === undefined ? [] : [{ required, type: 'number', min, max, message: `${label}须为 ${min}～${max} 的数值` }]}>
          {min === undefined ? <Input aria-label={label} maxLength={100} /> : <InputNumber aria-label={label} min={min} max={max} style={{ width: '100%' }} />}
        </Form.Item>)}</div>
        {!readOnly && <Space wrap><Button type="primary" htmlType="submit">生成候选点</Button><Button onClick={() => { weatherForm.resetFields(); onChange({ layoutWeather: [] }); setSelected([]); setFeedback('已清除气象参数和候选预览。已经填入表格的监测点仍保留。'); }}>重置气象参数</Button></Space>}
      </Form>
    </div>}
    {candidates.length > 0 && !readOnly && <Collapse size="small" defaultActiveKey={['candidates']} items={[{
      key: 'candidates', label: `候选点 · ${candidates.length} 个 · 已选 ${selected.length} 个`, children: <>
        <p>可在地图点击候选点，也可在下方勾选。标记敏感点后，可将其作为补充监测点，并填写选择依据。</p>
        <div className={s.layoutCandidates}>{rings.map(({ radius, color }) => <div key={radius}>
          <Tag color={color}>{radius.toLocaleString('zh-CN')} 米档</Tag><Space wrap>{candidates.filter(c => c.radius === radius).map(c => <Checkbox disabled={disabled} key={c.id} checked={selected.includes(c.id)} onChange={() => toggle(c.id)}>{c.direction}</Checkbox>)}</Space>
        </div>)}</div>
        <Button type="primary" disabled={disabled || selected.length === 0} onClick={fillCandidates}>将已选候选点填入表格</Button>
      </>
    }]} />}
    {feedback && <Alert showIcon type="info" message={feedback} />}
    <Modal title="水环境监测布点规范" open={guidanceOpen} onCancel={() => setGuidanceOpen(false)} footer={<Button onClick={() => setGuidanceOpen(false)}>关闭</Button>}>
      <p>遇到污染带较长的河流型重特大突发水环境事件，可结合应急处置措施和饮用水水源地等敏感点分布，通常每 10～20 公里设置一个控制断面。污染带长于 100 公里时，可适当放宽断面间距。</p>
      <p><a href="https://www.mee.gov.cn/xxgk2018/xxgk/xxgk06/202203/t20220316_971632.html" target="_blank" rel="noreferrer">生态环境部《重特大突发水环境事件应急监测工作规程》</a></p>
      <p><a href="https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/other/qt/202202/t20220228_970076.shtml" target="_blank" rel="noreferrer">生态环境部《突发环境事件应急监测技术规范》HJ 589—2021</a></p>
    </Modal>
  </div>;
}

export function MonitoringPointRows({ value = [], onChange, disabled, media }: {
  value?: PlanPoint[]; onChange?: (rows: PlanPoint[]) => void; disabled: boolean; media: string[];
}) {
  const set = (index, key, v) => onChange?.(value.map((row, i) => i === index ? { ...row, [key]: v } : row));
  return <Space direction="vertical" style={{ width: '100%' }}>
    <Table rowKey="index" size="small" scroll={{ x: 800 }} pagination={{ pageSize: 8, hideOnSinglePage: true }}
      dataSource={value.map((row, index) => ({ ...row, index }))} locale={{ emptyText: '暂无点位。可从上方地图填入，也可在下方添加。' }} columns={[
        { title: '点位名称', width: 150, render: (_, row) => <Input aria-label={`点位名称 第${row.index + 1}行`} disabled={disabled} value={row.name} onChange={e => set(row.index, 'name', e.target.value)} maxLength={200} /> },
        { title: '环境对象', width: 108, render: (_, row) => <Select aria-label={`环境对象 第${row.index + 1}行`} disabled={disabled} value={row.medium} onChange={v => set(row.index, 'medium', v)} options={media.map(v => ({ value: v, label: v }))} style={{ width: '100%' }} /> },
        ...([{ key: 'lon', title: '经度', bound: 180 }, { key: 'lat', title: '纬度', bound: 90 }]).map(({ key, title, bound }) => ({
          title, width: 112, render: (_, row) => <InputNumber aria-label={`${title} 第${row.index + 1}行`} disabled={disabled} min={-bound} max={bound} value={row[key]} onChange={v => set(row.index, key, v)} style={{ width: '100%' }} />
        })),
        { title: '布点理由与敏感点关系', render: (_, row) => <Input.TextArea aria-label={`布点理由 第${row.index + 1}行`} disabled={disabled} value={row.reason} onChange={e => set(row.index, 'reason', e.target.value)} autoSize={{ minRows: 1, maxRows: 4 }} maxLength={12000} /> },
        ...(!disabled ? [{ title: '操作', width: 65, render: (_, row) => <Button size="small" danger onClick={() => onChange?.(value.filter((__, i) => i !== row.index))}>删除</Button> }] : [])
      ]} />
    {!disabled && <Button type="dashed" disabled={value.length >= 100} onClick={() => onChange?.([...value, {}])}>＋ 手工添加一行</Button>}
  </Space>;
}
