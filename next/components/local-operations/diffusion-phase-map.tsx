import { useState } from 'react';
import { Alert, Button, Collapse, Descriptions, Space } from 'antd';
import MonitoringLayoutMap, { Coords, fuzhou } from './monitoring-layout-map';
import { Loaded, useLoad } from './common';
import s from '../../styles/manual-workspace.module.css';

const {validSite}=require('../../../local/monitoring-layout.cjs');
const empty=[];
const noop=()=>{};

export default function DiffusionPhaseMap({api,recordId,incident,fileId,disabled,locationMode,onPick}:{
  api:any; recordId:string; incident?:Partial<Coords>&{name?:string}; fileId?:string;
  disabled:boolean; locationMode?:boolean; onPick?:(point:Coords)=>void;
}){
  const [open,setOpen]=useState(false);
  const preview=useLoad(api,open&&fileId?`/ops/manual/records/${recordId}/geometry/${fileId}`:null);
  const location=validSite(incident?.lon,incident?.lat)?incident as Coords:undefined;
  const sites=location?[{...location,name:incident.name||'事故点',medium:'',kind:'事故点' as const}]:empty;
  const renderMap=(features=empty)=><MonitoringLayoutMap api={api} focus={location||fuzhou}
    sites={sites} points={empty} candidates={empty} selection={empty} circles={empty} lines={empty}
    mapLabel={locationMode?'事故点位地图':'推演范围地图'} features={features} picking={!!onPick&&!disabled} onPick={onPick||noop} onToggle={noop}/>;
  return <div className={s.layoutWorkbench}>
    <Space wrap><Button disabled={disabled} onClick={()=>setOpen(!open)}>
      {open?'收起地图':onPick?'在地图选点':locationMode?'查看事故点位':'在地图绘制结果'}
    </Button>{onPick&&open&&<span>点击地图会填入事故经纬度，保存步骤后保留。</span>}</Space>
    {open&&(fileId?<Loaded state={preview}>{data=><>
      {data.warnings.map(warning=><Alert key={warning} type="warning" message={warning}/>)}
      {renderMap(data.features)}
      <p>已显示 {data.features.length} 个导入标注。范围以所选文件的计算条件和来源为准。</p>
      <Collapse items={[{key:'source',label:'查看标注名称与来源属性',children:data.features.map((feature,i)=>
        <div key={i} style={{marginBottom:16}}>
          <p>{feature.properties.name}</p>
          {feature.properties.description&&<p>{feature.properties.description}</p>}
          <Descriptions bordered size="small" column={1}>
            {Object.entries(feature.properties.data||{}).map(([key,value])=>
              <Descriptions.Item key={key} label={key}>{String(value)}</Descriptions.Item>)}
          </Descriptions>
        </div>
      )}]}/>
    </>}</Loaded>:renderMap())}
  </div>;
}
