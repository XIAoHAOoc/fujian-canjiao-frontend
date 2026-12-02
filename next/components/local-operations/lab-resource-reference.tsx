import { useState } from 'react';
import { Card, Grid as Breakpoints, Radio, Space, Tag } from 'antd';
import { Grid, Loaded, useLoad } from './common';
import { resourceDistanceKm } from './spatial-search';

export type ResourceEvidence = {
  id:string,name:string,location:string,lon:number|null,lat:number|null,unit:string,available:number,
  source:string,version:number,recordVersion:number|null,landmarkId?:string
};
type Position = {lon:number,lat:number};
type ResourceReference = {
  event:string,phaseName:string,version:number,centre:Position,resources:ResourceEvidence[]
};

export const resourceVersionLabel = (item:ResourceEvidence) => item.recordVersion===null
  ? `样例 v${item.version}` : `库存 v${item.version} · 资料 v${item.recordVersion}`;

export function ResourceEvidenceTable({resources,centre,onLandmark}:{
  resources:ResourceEvidence[],centre:Position,onLandmark?:(id:string)=>void
}) {
  const {sm} = Breakpoints.useBreakpoint();
  return <Grid size="small" data={resources} pagination={false} locale={{emptyText:'此距离内暂无带坐标的资源'}}
    scroll={sm ? undefined : {x:640}} columns={[
      {title:'应急资源',dataIndex:'name'},
      {title:'位置',render:(_:unknown,item:ResourceEvidence)=>{
        if (item.landmarkId && onLandmark) return <button type="button" onClick={()=>onLandmark(item.landmarkId!)}>{item.location}</button>;
        return item.location || (item.lon===null||item.lat===null?'未登记':`${item.lon.toFixed(4)}, ${item.lat.toFixed(4)}`);
      }},
      {title:'距案例事故点',render:(_:unknown,item:ResourceEvidence)=>{
        const distance = resourceDistanceKm(item,centre);
        return distance===null?'坐标缺失':`${distance.toFixed(2)} km`;
      }},
      {title:'发布时可用量',render:(_:unknown,item:ResourceEvidence)=>`${item.available} ${item.unit}`},
      {title:'来源和版本',render:(_:unknown,item:ResourceEvidence)=><>{item.source}<br/>{resourceVersionLabel(item)}</>}
    ]}/>;
}

export default function LabResourceReference({api,eventId,experiment,revision}:{api:any,eventId:string,experiment:string,revision:number}) {
  const query = new URLSearchParams({eventId});
  const state = useLoad(api,`/ops/teaching/diffusion/${encodeURIComponent(experiment)}/resources?${query}`,revision);
  const [radius,setRadius] = useState(0);
  return <Loaded state={state}>{(reference:ResourceReference)=>{
    const items = radius===0 ? reference.resources : reference.resources.filter(item=>{
      const distance = resourceDistanceKm(item,reference.centre);
      return distance!==null && distance<=radius;
    });
    return <Card title="本阶段应急资源">
      <Space wrap><strong>{reference.event}</strong><Tag>{reference.phaseName} · 配置 v{reference.version}</Tag></Space>
      <p>对照事故点距离、可用数量与本次地图，返回实验填写选择理由。距离按两点直线计算。</p>
      <Radio.Group aria-label="资源查询距离" value={radius} onChange={event=>setRadius(event.target.value)}
        options={[{value:0,label:'全部'},{value:1,label:'1 km 内'},{value:2,label:'2 km 内'},{value:5,label:'5 km 内'}]}/>
      <ResourceEvidenceTable resources={items} centre={reference.centre}/>
    </Card>;
  }}</Loaded>;
}
