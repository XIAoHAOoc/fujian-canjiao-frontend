import { useMemo } from 'react';
import { Button, Select } from 'antd';
import { EnvironmentOutlined } from '@ant-design/icons';
import type { Entry, Series } from './monitoring-explorer';
import type { Landmark } from './diffusion-lab-map';
import { stamp } from './common';
import s from '../../styles/monitoring-location-map.module.css';

const engine=require('../../../local/monitoring-location.cjs');
type MapRecord=Entry&{seriesId:string};
type Location={id:string;number:number;lon:number;lat:number;x:number;y:number;records:MapRecord[]};
type Axis={min:number;max:number};
type Projection={locations:Location[];unlocated:MapRecord[];bounds:{lon:Axis;lat:Axis}|null;locatedCount:number};
const coord=(v:number)=>v.toLocaleString('zh-CN',{maximumFractionDigits:7,useGrouping:false});
const coords=(lon:number,lat:number)=>coord(lon)+'°，'+coord(lat)+'°';
const value=(n:number)=>Number(n.toPrecision(7)).toLocaleString('zh-CN',{maximumSignificantDigits:7,useGrouping:false});
const phases={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const stage=(entry:Entry)=>entry.kind==='current'?'本阶段':entry.phase?phases[entry.phase]:'较早阶段';
const locationLabel=(p:Location)=>`点位 ${p.number} · ${[...new Set(p.records.map(r=>r.point))].join(' / ')} · ${coords(p.lon,p.lat)}（${p.records.length} 条）`;
const recordLabel=(entry:Entry)=>`${stage(entry)} · ${entry.point} · ${entry.parameter} · ${value(entry.value)} ${entry.unit} · ${stamp(entry.measuredAt)} · v${entry.version}`;

export default function MonitoringLocationMap({series,focusKey,currentKey,baselineKey,onSelect,landmarks,onLocateLandmark,onLocateSample,canLocateSample}:{
  series:Series[];focusKey?:string;currentKey?:string;baselineKey?:string;onSelect:(key:string)=>void;
  landmarks?:Landmark[];onLocateLandmark?:(id:string)=>void;onLocateSample?:(entry:Entry)=>void;canLocateSample?:(entry:Entry)=>boolean
}){
  const map:Projection=useMemo(()=>engine.locationMap(series),[series]);
  const location=map.locations.find(p=>p.records.some(r=>r.key===focusKey));
  const unlocated=map.unlocated.some(r=>r.key===focusKey);
  const activeId=location?.id??(unlocated?engine.unlocatedKey:undefined);
  const activeRecords=location?.records??(unlocated?map.unlocated:[]);
  const active=activeRecords.find(r=>r.key===focusKey);
  const landmark=active&&onLocateLandmark?engine.matchingLandmark(active,landmarks):null;
  const selectLocation=(id:string)=>{
    if(id===activeId)return;
    const first=id===engine.unlocatedKey?map.unlocated[0]:map.locations.find(p=>p.id===id)?.records[0];
    if(first)onSelect(first.key);
  };
  const selectedLocation=(p:Location)=>p.records.some(r=>r.key===currentKey||r.key===baselineKey);
  return <div className={s.panel} aria-label="交互式监测点位图">
    <div className={s.heading}><EnvironmentOutlined/><div><h4>监测点位图</h4><p>选择采样位置或记录，联动下方时间图。仅表示已开放记录的原始坐标。</p></div></div>
    <div className={s.layout}>
      <div className={s.mapSide}>
        {map.bounds?<div className={s.map} role="group" aria-label="采样坐标示意图，北上东右">
          <span className={s.north} aria-hidden="true">↑ 北</span>
          <span className={s.latTop}>{coord(map.bounds.lat.max)}°</span><span className={s.latBottom}>{coord(map.bounds.lat.min)}°</span>
          <div className={s.frame}><div className={s.grid}>
            {map.locations.map(p=><button key={p.id} type="button" className={s.pin}
              data-focus={activeId===p.id} data-linked={selectedLocation(p)}
              data-kind={p.records.every(r=>r.kind==='baseline')?'baseline':'current'}
              style={{left:`${p.x*100}%`,top:`${p.y*100}%`}}
              aria-label={locationLabel(p)} title={locationLabel(p)}
              aria-pressed={activeId===p.id} onClick={()=>selectLocation(p.id)}>{p.number}</button>)}
          </div></div>
          <div className={s.longitude}><span>{coord(map.bounds.lon.min)}°</span><span>{coord(map.bounds.lon.max)}°</span></div>
        </div>:<div className={s.empty}>暂无含有效采样坐标的记录。仍可按下方列表和时间图浏览。</div>}
        <div className={s.legend}><span><i/>含本阶段记录</span><span><i data-kind="baseline"/>仅较早阶段</span><span><i data-kind="linked"/>时间图已选记录所在位置</span></div>
        <p className={s.note}>{map.locations.length} 个坐标位置 · {map.locatedCount} 条有坐标 · {map.unlocated.length} 条缺少有效坐标。横纵轴独立缩放、不是距离比例尺；编号不代表浓度或风险。</p>
      </div>
      <div className={s.selection}>
        <label>采样位置<Select value={activeId} aria-label="选择采样坐标位置" showSearch optionFilterProp="label" placeholder="选择位置"
          options={[...map.locations.map(p=>({value:p.id,label:locationLabel(p)})),...(map.unlocated.length?[{value:engine.unlocatedKey,label:`未记录有效坐标（${map.unlocated.length} 条）`}]:[])]} onChange={selectLocation}/></label>
        {location&&<strong className={s.coordinate}>{String(location.lon)}°，{String(location.lat)}°</strong>}
        {unlocated&&<p className={s.note}>这些是各自独立的记录，并非同一地点；不会使用参考布点或同名地标替代缺失坐标。</p>}
        <div className={s.records} role="group" aria-label="所选位置采样记录">
          {activeRecords.map(r=><button key={r.key} type="button" className={s.record} aria-pressed={r.key===focusKey} data-linked={r.key===currentKey||r.key===baselineKey} onClick={()=>onSelect(r.key)}>
            <span>{stage(r)} · {r.point} · {r.parameter}</span><strong>{value(r.value)} {r.unit}</strong><small>{stamp(r.measuredAt)} · v{r.version}</small>
          </button>)}
        </div>
        {active&&<div className={s.source} role="status"><strong>当前查看</strong><span>{recordLabel(active)}</span><span>来源：{active.source}</span></div>}
        {active&&onLocateSample&&canLocateSample?.(active)&&<Button size="small" onClick={()=>onLocateSample(active)}>在本次计算图定位原采样坐标</Button>}
        {landmark&&<Button size="small" onClick={()=>onLocateLandmark!(landmark.id)}>在本次扩散图查看同名参照</Button>}
        {landmark&&<p className={s.note}>同名且记录坐标匹配的唯一模型参照；只定位，不填写拟布点或地标判读。</p>}
      </div>
    </div>
    <p className={s.note}>坐标按原始数值分组（轴刻度最多显示 7 位小数）；同坐标可有不同项目、点位标识及时间的多条记录，列表逐条选择。该图不绘制预测范围、参考布点、事故位置或污染强度热图。</p>
  </div>;
}
