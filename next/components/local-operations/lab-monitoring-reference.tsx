import { useState } from 'react';
import { Button, Card, Select, Space, Tag } from 'antd';
import { Grid, Loaded, stamp, useLoad } from './common';

export const monitoringPhaseNames = {initial:'事故初期',middle:'事故中期',late:'事故后期'};
export type ObservationEvidence = {
  id:string,version:number,value:number,measuredAt:string,source:string,point:string,parameter:string,unit:string,
  pointId?:string,quality?:'accepted',lon?:number|null,lat?:number|null
};
export type MonitoringBaseline = ObservationEvidence & {phase:keyof typeof monitoringPhaseNames,configVersion:number};
export type ReferencePoint = {id:string,name:string,lon:number,lat:number,parameter:string,unit:string,method:string,frequencyMinutes:number};
type MonitoringReference = {
  event:string,phaseName:string,version:number,records:ObservationEvidence[],baselines:MonitoringBaseline[],points:ReferencePoint[]
};

export const evidenceLabel = (item:ObservationEvidence) =>
  `${item.point} · ${item.parameter} ${item.value} ${item.unit} · ${stamp(item.measuredAt)}`;
export const baselineLabel = (item:MonitoringBaseline) => `${monitoringPhaseNames[item.phase]} · ${evidenceLabel(item)}`;
export const matchingBaselines = (record:ObservationEvidence|undefined, baselines:MonitoringBaseline[]) => baselines.filter(item=>
  record?.pointId && item.pointId===record.pointId && item.parameter===record.parameter && item.unit===record.unit &&
  Date.parse(item.measuredAt)<Date.parse(record.measuredAt)
);

export function MonitoringDifference({record,baseline}:{record:ObservationEvidence,baseline:MonitoringBaseline}) {
  const delta = Number((record.value-baseline.value).toPrecision(6));
  return <p><strong>本次 − 较早记录</strong>　{delta>0?'+':''}{delta} {record.unit}。
    比较时请核对采样时间、采样位置和现场条件，再说明数值变化能支持怎样的判断。</p>;
}

export function MonitoringEvidenceTable({records,phaseName,version,selection}:{
  records:(ObservationEvidence|MonitoringBaseline)[],phaseName:string,version:number,
  selection?:{id:string,choose:(record:ObservationEvidence)=>void}
}) {
  return <Grid size="small" data={records} pagination={false} scroll={{x:830}} columns={[
    {title:'阶段与配置',render:(_:unknown,item:ObservationEvidence|MonitoringBaseline)=>'phase' in item
      ? `${monitoringPhaseNames[item.phase]} · v${item.configVersion}` : `${phaseName} · v${version}`},
    {title:'采样点',render:(_:unknown,item:ObservationEvidence)=><>
      {item.point}
      {selection && <div>{selection.id===item.id ? <Tag color="cyan">已选用</Tag>
        : <Button type="link" size="small" aria-label={`选用${evidenceLabel(item)}`} onClick={()=>selection.choose(item)}>选用此记录</Button>}</div>}
    </>},
    {title:'采样时间',render:(_:unknown,item:ObservationEvidence)=>stamp(item.measuredAt)},
    {title:'项目及检测值',render:(_:unknown,item:ObservationEvidence)=>`${item.parameter} · ${item.value} ${item.unit}`},
    {title:'采样坐标',render:(_:unknown,item:ObservationEvidence)=>item.lon==null || item.lat==null
      ? '未记录' : `${item.lon.toFixed(4)}, ${item.lat.toFixed(4)}`},
    {title:'数据来源与质控',render:(_:unknown,item:ObservationEvidence)=><>{item.source}<br/>质控通过 · 记录 v{item.version}</>}
  ]}/>;
}

function MonitoringHistory({reference}:{reference:MonitoringReference}) {
  const [recordId,setRecordId] = useState(reference.records[0]?.id);
  const [baselineId,setBaselineId] = useState<string>();
  const record = reference.records.find(item=>item.id===recordId);
  const matches = matchingBaselines(record,reference.baselines);
  const baseline = matches.find(item=>item.id===baselineId);
  return <>
    {reference.baselines.length>0 && <Space direction="vertical" className="w-full">
      <label>本阶段记录<br/><Select aria-label="本阶段监测记录" value={record?.id} style={{minWidth:'min(360px, 65vw)'}}
        options={reference.records.map(item=>({value:item.id,label:evidenceLabel(item)}))}
        onChange={value=>{setRecordId(value);setBaselineId(undefined);}}/></label>
      <label>同点位较早记录<br/><Select aria-label="较早阶段监测记录" allowClear value={baseline?.id}
        placeholder={matches.length?'选择一条较早记录':'该点位暂无可配对记录'} style={{minWidth:'min(360px, 65vw)'}}
        options={matches.map(item=>({value:item.id,label:baselineLabel(item)}))} onChange={setBaselineId}/></label>
      {record && baseline && <MonitoringDifference record={record} baseline={baseline}/>}
    </Space>}
    <h4>{baseline?'所选的两次监测':'本阶段监测记录'}</h4>
    <MonitoringEvidenceTable records={baseline&&record?[record,baseline]:reference.records} phaseName={reference.phaseName} version={reference.version}/>
  </>;
}

export default function LabMonitoringReference({api,eventId,experiment,revision,view}:{
  api:any,eventId:string,experiment:string,revision:number,view:'history'|'plans'
}) {
  const query = new URLSearchParams({eventId});
  const state = useLoad(api,`/ops/teaching/diffusion/${encodeURIComponent(experiment)}/monitoring?${query}`,revision);
  return <Loaded state={state}>{(reference:MonitoringReference)=><Card title={view==='plans'?'本阶段参考布点':'本阶段历史监测'}>
    <Space wrap><strong>{reference.event}</strong><Tag>{reference.phaseName} · 配置 v{reference.version}</Tag></Space>
    {view==='plans' ? <>
      <p>核对教师开放时的采样方法、点位和频次，返回实验写出自己的布点建议。</p>
      <Grid size="small" data={reference.points} pagination={false} scroll={{x:650}} columns={[
        {title:'参考点位',dataIndex:'name'},{title:'监测项目',render:(_:unknown,item:ReferencePoint)=>`${item.parameter}（${item.unit}）`},
        {title:'采样方法',dataIndex:'method'},
        {title:'频次',render:(_:unknown,item:ReferencePoint)=>`每 ${item.frequencyMinutes} 分钟`},
        {title:'经度 / 纬度',render:(_:unknown,item:ReferencePoint)=>`${item.lon} / ${item.lat}`}
      ]}/>
    </> : <>
      <p>这里展示教师开放时保存的记录。对照数据后，返回实验选择记录并填写解读。</p>
      <MonitoringHistory key={`${experiment}:${reference.version}`} reference={reference}/>
    </>}
  </Card>}</Loaded>;
}
