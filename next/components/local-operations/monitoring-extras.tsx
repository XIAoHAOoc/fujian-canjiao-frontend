import { Button, Card, Empty, Input, Select, Space, Typography, Upload, message } from 'antd';
import { attempt, download, Grid, Loaded, names, stamp } from './common';
import { Plot } from './plot';
import {apiAllowed} from './subsystems';
import s from '../../styles/local-operations.module.css';
export function MonitoringFilters({ api, user, root, e, canWrite, points, pointFilter, setPointFilter, qualityFilter, setQualityFilter, start, setStart, end, setEnd, reload }: any) {
  return <><Space wrap style={{ marginBottom: 16 }}>
    <Select aria-label="筛选监测点位" allowClear placeholder="全部点位" value={pointFilter} onChange={setPointFilter} style={{ width: 180 }} options={(points.data || []).map(p => ({ value: p.id, label: p.name }))} />
    <Select aria-label="筛选质控状态" allowClear placeholder="全部质控状态" value={qualityFilter} onChange={setQualityFilter} style={{ width: 150 }} options={['pending', 'accepted', 'rejected'].map(value => ({ value, label: names[value] }))} />
    <Input aria-label="历史数据开始时间" type="datetime-local" value={start} onChange={ev => setStart(ev.target.value)} style={{ width: 200 }} />至<Input aria-label="历史数据结束时间" type="datetime-local" value={end} onChange={ev => setEnd(ev.target.value)} style={{ width: 200 }} />
    {apiAllowed(user,'monitoring.read','GET',root+'/measurements-template.xlsx')&&<Button onClick={() => attempt(() => download(api, `${root}/measurements-template.xlsx`, '监测数据导入模板.xlsx'))}>导入模板</Button>}
    {canWrite && apiAllowed(user,'monitoring.write','POST',root+'/measurements/import') && <Upload showUploadList={false} accept=".xlsx" beforeUpload={file => { attempt(async () => { const form = new FormData(); form.append('file', file); const result = await api(`${root}/measurements/import`, { method: 'POST', form }); reload(); message.success(`已导入 ${result.imported} 条待质控记录`); }); return false; }}><Button>批量导入</Button></Upload>}
  </Space><Typography.Paragraph type="secondary">列表展示最近2000条记录；时间与状态筛选作用于此列表，导出包含当前事件的全部记录。导入使用布点计划中的点位编号，时间填写ISO格式或Excel日期；坐标可选，导入数据须再经质控。</Typography.Paragraph></>;
}
export function MobileTracks({ state }: any) {
  return <Loaded state={state}>{list => list.length ? <div className={s.stack}>{list.map(g => {
    const xs = g.samples.map(p => p.lon), ys = g.samples.map(p => p.lat), minX = Math.min(...xs), minY = Math.min(...ys), maxX = Math.max(...xs), maxY = Math.max(...ys);
    const extent = Math.max(maxX - minX, (maxY - minY) * 2, .0001) * 1.2, cx = (maxX + minX) / 2, cy = (maxY + minY) / 2;
    const x = v => 350 + (v - cx) / extent * 600, y = v => 150 - (v - cy) / extent * 600;
    return <Card key={g.id} title={`${g.name} · ${g.parameter} · ${g.source}`}><p>已通过质控 {g.count} 条 · 累计测地距离 {g.lengthMetres.toFixed(1)} m · 最小 {g.minimum} · 最大 {g.maximum} · 均值 {Number(g.mean).toPrecision(5)} {g.unit}</p>
      <div className={s.two}><Plot data={g.samples.map(p => ({ x: p.distance, y: p.value }))} xLabel="累计走航距离（m）" yLabel={g.unit} /><svg className={s.plot} viewBox="0 0 700 300" role="img" aria-label={`${g.name}走航经纬度轨迹`}><polyline points={g.samples.map(p => `${x(p.lon)},${y(p.lat)}`).join(' ')} fill="none" stroke="#327b9f" strokeWidth="2" />{g.samples.map((p, i) => <g key={p.id}><circle cx={x(p.lon)} cy={y(p.lat)} r="5" fill={p.value === g.maximum ? '#d9684f' : '#327b9f'}><title>{stamp(p.measured_at)}：{p.value}{g.unit}，经纬度{p.lon},{p.lat}</title></circle><text x={x(p.lon) + 8} y={y(p.lat) - 6} fontSize="11" fill="#44657d">{i + 1}</text></g>)}<text x="20" y="285" fontSize="12" fill="#44657d">WGS84 · 序号为采样时间顺序 · 红色为轨迹内最大值</text></svg></div>
      <Grid data={g.samples} columns={[{ title: '检测时间', render: (_, p) => stamp(p.measured_at) }, { title: '经度', dataIndex: 'lon' }, { title: '纬度', dataIndex: 'lat' }, { title: `检测值（${g.unit}）`, dataIndex: 'value' }, { title: '累计距离（m）', render: (_, p) => p.distance.toFixed(1) }]} />
    </Card>;
  })}</div> : <Empty description="尚无质控通过且带采样坐标的走航记录" />}</Loaded>;
}
