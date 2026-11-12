import { useState } from 'react';
import { Alert, Button, Card, Descriptions, Input, Radio, Select, Space, Typography } from 'antd';
import { attempt, download, f, Grid, Loaded, stamp, useLoad } from './common';
import MonitoringLayoutMap, { LayoutFeature } from './monitoring-layout-map';
import { Plot } from './plot';
import Reports from './reports';
import { apiAllowed, pageAllowed } from './subsystems';
import s from '../../styles/local-operations.module.css';

type Sample = { id:string; measured_at:string; value:number; lon:number; lat:number; distance:number };
type Track = {
  id:string; pointId:string; name:string; parameter:string; source:string; unit:string; samples:Sample[];
  count:number; lengthMetres:number; minimum:number; maximum:number; mean:number;
};
type Voyage = {
  id:string; vesselNumber:string; waterName:string; waterStandard:number|null; source:string;
  startAt:string; endAt:string; version:number; sampleCount:number; parameters:string[];
  startLocation:{lon:number;lat:number}|null; endLocation:{lon:number;lat:number}|null;
};
type View = { kind:'trend'|'map'|'report'; trackId?:string; voyageId?:string };
const standards = ['Ⅰ类','Ⅱ类','Ⅲ类','Ⅳ类','Ⅴ类'];
const waterLabel = (value:number|null) => value ? standards[value-1] : '未填写';
const locationLabel = (value:{lon:number;lat:number}|null) => value ? `${value.lon}, ${value.lat}` : '—';
const localInputTime = (timestamp:string) => {
  const date = new Date(timestamp);
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,19);
};
const noop = () => {};

function TrackMap({api, track}: {api:any; track:Track}) {
  const first = track.samples[0], last = track.samples.at(-1);
  const peak = track.samples.find(sample=>sample.value===track.maximum);
  const features: LayoutFeature[] = track.samples.map((sample, i) => ({
    geometry:{type:'Point', coordinates:[sample.lon,sample.lat]},
    properties:{name:sample===first || sample===last || sample===peak ? `第 ${i+1} 点 · ${sample.value} ${track.unit}` : ''}
  }));
  if (track.count > 1) features.push({
    geometry:{type:'LineString', coordinates:track.samples.map(p=>[p.lon,p.lat])},
    properties:{name:'采样路线'}
  });
  return <>
    <p>起点 {first.lon}, {first.lat}。终点 {last.lon}, {last.lat}。按采样时间连线，标出首末点与首次达到最大值的点位。</p>
    <MonitoringLayoutMap api={api} focus={first} sites={[]} points={[]} candidates={[]} selection={[]}
      circles={[]} lines={[]} features={features} picking={false} onPick={noop} onToggle={noop}
      mapLabel="走航采样轨迹地图" customLegend={<span>蓝色标注为采样点和采样路线</span>}/>
  </>;
}

function TrackTrend({api, eventId, track, voyage}: {api:any; eventId:string; track:Track; voyage?:Voyage}) {
  const [axis,setAxis] = useState<'time'|'distance'>('time');
  const time = axis === 'time';
  const query = new URLSearchParams(voyage ? {voyageId:voyage.id} : {pointId:track.pointId,source:track.source});
  return <Card title={`${track.name} · ${track.parameter} · ${track.source}`}>
    <p>质控通过 {track.count} 条。最小值 {track.minimum}，最大值 {track.maximum}，平均值 {Number(track.mean.toPrecision(6))} {track.unit}。累计距离 {track.lengthMetres.toFixed(1)} m。</p>
    <Space wrap style={{marginBottom:12}}>
      <Radio.Group aria-label="趋势横轴" value={axis} onChange={e=>setAxis(e.target.value)}
        options={[{value:'time',label:'按采样时间'},{value:'distance',label:'按累计距离'}]}/>
      <Button onClick={()=>attempt(()=>download(api,`/ops/events/${eventId}/mobile-tracks/export?${query}`,'走航趋势数据.xlsx'))}>{voyage?'导出本船次全部项目 Excel':'导出本条轨迹 Excel'}</Button>
    </Space>
    <Plot data={track.samples.map(p=>({x:time?new Date(p.measured_at).getTime():p.distance,y:p.value}))}
      xLabel={time?'采样时间':'累计距离（m）'} yLabel={`${track.parameter}（${track.unit}）`} time={time}/>
    <Grid data={track.samples} columns={[
      {title:'采样时间',render:(_,p)=>stamp(p.measured_at)}, {title:'经度',dataIndex:'lon'},
      {title:'纬度',dataIndex:'lat'}, {title:`检测值（${track.unit}）`,dataIndex:'value'},
      {title:'累计距离（m）',render:(_,p)=>p.distance.toFixed(1)}
    ]}/>
  </Card>;
}

function VoyageDetails({api,e,user,act,revision,refresh,view,detail}:any) {
  const [trackId,setTrackId] = useState<string>();
  return <Loaded state={detail}>{({voyage,tracks}:{voyage:Voyage;tracks:Track[]})=>{
    const selected = tracks.find(track=>track.id===trackId) ?? tracks[0];
    return <>
      <Card title={`船舶 ${voyage.vesselNumber} · ${voyage.waterName}`}>
        <Descriptions size="small" column={{xs:1,md:2}}>
          <Descriptions.Item label="登记水质标准">{waterLabel(voyage.waterStandard)}</Descriptions.Item>
          <Descriptions.Item label="采样来源">{voyage.source}</Descriptions.Item>
          <Descriptions.Item label="开始时间">{stamp(voyage.startAt)}</Descriptions.Item>
          <Descriptions.Item label="结束时间">{stamp(voyage.endAt)}</Descriptions.Item>
          <Descriptions.Item label="起点位置">{locationLabel(voyage.startLocation)}</Descriptions.Item>
          <Descriptions.Item label="终点位置">{locationLabel(voyage.endLocation)}</Descriptions.Item>
        </Descriptions>
      </Card>
      {view==='report' ? <Reports {...{api,e,user,act,revision,refresh,voyage}} view="ship-analysis"/> : selected ? <>
        <Select aria-label="船次监测项目" value={selected.id} onChange={setTrackId} style={{width:'100%',maxWidth:420}}
          options={tracks.map(t=>({value:t.id,label:`${t.parameter}（${t.unit}） · ${t.name}`}))}/>
        {view==='trend' ? <TrackTrend api={api} eventId={e.id} track={selected} voyage={voyage}/> : <TrackMap api={api} track={selected}/>}
      </> : <Alert type="info" message="该船次尚无有效样本" description="核对登记来源、起止时间、采样坐标与质控状态。"/>}
    </>;
  }}</Loaded>;
}

export default function ShipTracks({api,e,user,act,revision,refresh,onChange}:any) {
  const root = `/ops/events/${e.id}/mobile-tracks`;
  const [mode,setMode] = useState<'voyages'|'tracks'>('voyages');
  const [source,setSource] = useState(''), [parameter,setParameter] = useState<string>();
  const [keyword,setKeyword] = useState('');
  const [from,setFrom] = useState(''), [until,setUntil] = useState('');
  const reversed = !!from && !!until && new Date(from)>new Date(until);
  const [view,setView] = useState<View>();
  const voyages = useLoad(api,`${root}/voyages`,revision);
  const tracks = useLoad(api,mode==='tracks'?root:null,revision);
  const detail = useLoad(api,view?.voyageId?`${root}/voyages/${view.voyageId}`:null,revision);
  const canReadReports = apiAllowed(user,'reports.read');
  const canRegister = e.canManage && e.stage!=='closed' && apiAllowed(user,'monitoring.write');
  const list: Track[] = tracks.data || [];
  const selected = list.find(t=>t.id===view?.trackId);
  const editVoyage = (voyage?:Voyage) => act(voyage?'修改船次':'登记船次', [
    f('vesselNumber','船舶编号'),
    f('waterName','水体名称'),
    {...f('waterStandard','登记水质标准','select',standards.map((label,index)=>({label,value:index+1})),false),
      help:'填写已核定的水体标准类别。可留空，系统不会从检测值自动判定水质类别。'},
    {...f('source','采样数据来源'),help:'与检测录入或 Excel 导入中的数据来源逐字一致。该时段内的不同项目将分别绘图。'},
    {...f('startAt','船次开始时间','datetime'),step:1},
    {...f('endAt','船次结束时间','datetime'),step:1}
  ], input=>api(`${root}/voyages${voyage?'/'+voyage.id:''}`,{
    method:voyage?'PUT':'POST',
    body:{...input,startAt:new Date(input.startAt).toISOString(),endAt:new Date(input.endAt).toISOString(),...(voyage&&{version:voyage.version})}
  }),voyage?{...voyage,startAt:localInputTime(voyage.startAt),endAt:localInputTime(voyage.endAt)}:{});
  const actions = (target:Pick<View,'voyageId'|'trackId'>, hasSamples:boolean) => <Space wrap>
    <Button disabled={!hasSamples} onClick={()=>setView({kind:'trend',...target})}>趋势报告</Button>
    <Button disabled={!hasSamples} onClick={()=>setView({kind:'map',...target})}>地图查看</Button>
    {canReadReports && <Button onClick={()=>setView({kind:'report',...target})}>分析报告</Button>}
  </Space>;
  if (view) return <div className={s.stack}>
    <Space wrap>
      <Button onClick={()=>setView(undefined)}>返回走航事件</Button>
      <Typography.Text strong>{e.name}</Typography.Text>
      {selected && <Typography.Text>{selected.name} · {selected.source}</Typography.Text>}
    </Space>
    {view.voyageId ? <VoyageDetails {...{api,e,user,act,revision,refresh,detail}} view={view.kind}/> :
    view.kind==='report' ? <Reports api={api} e={e} user={user} act={act} revision={revision}
      refresh={refresh} view="ship-analysis" track={selected}/> : selected ? (view.kind==='trend' ?
      <TrackTrend api={api} eventId={e.id} track={selected}/> : <TrackMap api={api} track={selected}/>) :
      <Alert type="info" message="当前轨迹已没有符合条件的样本，请返回列表重新选择。"/>}
  </div>;
  return <div className={s.stack}>
    <Typography.Title level={3}>走航事件 · {e.name}</Typography.Title>
    <Alert showIcon type="info" message="按船次查看趋势和地图，再编制分析报告。"
      description="船次按登记来源和时间范围选取有坐标且已通过质控的样本。已有采样也可从“按来源查看”打开。"/>
    <Space wrap>
      <Radio.Group aria-label="走航查看方式" value={mode} onChange={event=>setMode(event.target.value)}
        options={[{value:'voyages',label:'已登记船次'},{value:'tracks',label:'按来源查看'}]}/>
      {canRegister && <Button type="primary" onClick={()=>editVoyage()}>登记船次</Button>}
      {pageAllowed(user,'monitor-data') && <Button onClick={()=>onChange('monitor-data')}>打开检测与质控</Button>}
      {canReadReports && <Button onClick={()=>setView({kind:'report'})}>本事件分析报告</Button>}
    </Space>
    {mode==='voyages' ? <>
      <Space wrap>
        <Input aria-label="船次搜索" placeholder="搜索船舶编号、水体或采样来源" allowClear value={keyword}
          onChange={event=>setKeyword(event.target.value)} style={{minWidth:240}}/>
        <label>开始不早于 <Input aria-label="开始不早于" type="datetime-local" value={from} onChange={event=>setFrom(event.target.value)}/></label>
        <label>结束不晚于 <Input aria-label="结束不晚于" type="datetime-local" value={until} onChange={event=>setUntil(event.target.value)}/></label>
        {(from||until)&&<Button onClick={()=>{setFrom('');setUntil('');}}>清除时间筛选</Button>}
      </Space>
      {reversed&&<Alert type="warning" message="开始筛选时间须早于或等于结束筛选时间。"/>}
      <Loaded state={voyages}>{(items:Voyage[])=><Grid scroll={{x:1440}}
        locale={{emptyText:items.length?'没有符合搜索条件的船次':'尚无登记船次。已有采样可从“按来源查看”打开。'}}
        data={items.filter(v=>!reversed && (!from||new Date(v.startAt)>=new Date(from)) && (!until||new Date(v.endAt)<=new Date(until)) &&
          [v.vesselNumber,v.waterName,v.source].some(value=>value.toLowerCase().includes(keyword.trim().toLowerCase())))}
        columns={[
          {title:'船舶编号',dataIndex:'vesselNumber'}, {title:'水体名称',dataIndex:'waterName'},
          {title:'登记水质标准',render:(_,v)=>waterLabel(v.waterStandard)}, {title:'采样来源',dataIndex:'source'},
          {title:'开始时间',render:(_,v)=>stamp(v.startAt)}, {title:'结束时间',render:(_,v)=>stamp(v.endAt)},
          {title:'起点位置',render:(_,v)=>locationLabel(v.startLocation)}, {title:'终点位置',render:(_,v)=>locationLabel(v.endLocation)},
          {title:'监测项目',render:(_,v)=>v.parameters.join('、')||'待采样或质控'}, {title:'样本数',dataIndex:'sampleCount'},
          {title:'操作',render:(_,v)=><Space wrap>{actions({voyageId:v.id},v.sampleCount>0)}
            {canRegister&&<Button type="link" onClick={()=>editVoyage(v)}>修改船次</Button>}</Space>}
        ]}/>}</Loaded>
    </> : <>
    <Space wrap>
      <Input aria-label="走航来源筛选" placeholder="搜索数据来源" allowClear value={source} onChange={e=>setSource(e.target.value)}/>
      <Select aria-label="走航项目筛选" placeholder="全部监测项目" allowClear value={parameter} onChange={setParameter}
        style={{minWidth:180}} options={[...new Set(list.map(t=>t.parameter))].map(value=>({value,label:value}))}/>
    </Space>
    <Loaded state={tracks}>{()=> <Grid scroll={{x:880}} data={list.filter(t=>
      t.source.toLowerCase().includes(source.trim().toLowerCase()) && (!parameter || t.parameter===parameter)
    )} columns={[
      {title:'数据来源',dataIndex:'source'}, {title:'点位名称',dataIndex:'name'},
      {title:'监测项目',dataIndex:'parameter'}, {title:'采样数',dataIndex:'count'},
      {title:'开始时间',render:(_,t)=>stamp(t.samples[0].measured_at)},
      {title:'结束时间',render:(_,t)=>stamp(t.samples.at(-1).measured_at)},
      {title:'操作',render:(_,t)=>actions({trackId:t.id},true)}
    ]}/>}</Loaded>
    </>}
  </div>;
}
