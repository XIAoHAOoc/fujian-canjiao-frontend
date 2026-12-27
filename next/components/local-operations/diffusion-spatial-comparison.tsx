import {useId,useMemo} from 'react';
import {Alert,Button,Checkbox,Select,Space,Tag} from 'antd';
import type {ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import type {ObservationEvidence,MonitoringBaseline} from './lab-monitoring-reference';
import s from '../../styles/diffusion-spatial-comparison.module.css';

const engine=require('../../../local/diffusion-spatial-comparison.cjs');
type XY=[number,number];
type Feature={kind:'point'|'line'|'area';point?:XY;path?:string;role:'river-axis'|'river-threshold'|'fill'|'shape'};
type Layer={id:string;skipped:number;direction:XY[]|null;features:Feature[]};
type Projection={w:number;h:number;source:XY;landmarks:{id:string;name:string;point:XY}[];samples?:{id:string;count:number;point:XY}[];frames:Layer[]};
type Entry={key:string;point:string;parameter:string;unit:string;value:number;measuredAt:string;source:string;version:number;kind:'current'|'baseline';phase?:string;configVersion?:number};
type Reference={key:string;id:string;name:string;coordinate:XY}&({kind:'landmark';description?:string;riverDistance:number|null}|{kind:'sample';records:Entry[]});
type ModelView={items:Reference[];projection:Projection;unlocatedCount:number};
export type SpatialView={mode:'swipe'|'overlay'|'parallel';percent:number;showSamples:boolean;focus:string|null};
export const initialSpatialView=():SpatialView=>({mode:'swipe',percent:50,showSamples:true,focus:null});
const colors={base:'#77d8ed',candidate:'#ffc170'};
const coord=(n:number)=>String(n)+'°';
const display=(n:number)=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:1}):'未记录';
const phaseNames:Record<string,string>={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const frameHeading=(frame:ReplayFrame)=>frame.result.river
  ?Number.isFinite(frame.result.river.range)?'图示河段 '+display(frame.result.river.range)+' m':'图示河段范围未记录'
  :typeof frame.result.bearing==='number'&&Number.isFinite(frame.result.bearing)
    ?'模型方向 '+display(frame.result.bearing)+'°':'模型方向未记录';

function ResultLayer({layer,color,dashed=false,outline=false,contextOnly=false,skipContext=false}:{layer:Layer;color:string;dashed?:boolean;outline?:boolean;contextOnly?:boolean;skipContext?:boolean}){
  return <g aria-hidden="true">
    {layer.features.map((feature,index)=>{
      const axis=feature.role==='river-axis',threshold=feature.role==='river-threshold',fill=feature.role==='fill';
      if((contextOnly&&!axis)||(skipContext&&axis))return null;
      // The existing grid fill often consists of many triangles. Never draw
      // their internal edges as if they were saved concentration contours.
      if(feature.kind==='area')return <path key={index} d={feature.path} fill={outline&&!fill?'none':color} fillOpacity={outline?".12":".30"}
        fillRule="evenodd" stroke={fill?'none':color} strokeWidth={outline?2.2:1.4}
        strokeDasharray={dashed&&!fill?'7 4':undefined} strokeLinejoin="round"/>;
      if(feature.kind==='line')return <path key={index} d={feature.path} fill="none" stroke={axis?'#8fa3ad':color}
        strokeWidth={axis?2.5:threshold?7:2.8} strokeDasharray={!axis&&dashed?'7 4':undefined}
        strokeLinejoin="round" strokeLinecap="round"/>;
      return feature.point?<circle key={index} cx={feature.point[0]} cy={feature.point[1]} r={threshold?5:3.5} fill={color}/>:null;
    })}
    {!contextOnly&&layer.direction&&<polyline points={layer.direction.map(p=>p.join(',')).join(' ')} stroke={color} strokeWidth="2.2"
      strokeDasharray={dashed?'3 4':'10 5'} fill="none"/>}
  </g>;
}

function ComparisonCanvas({projection,items,view,selected,onSelect,mode}:{projection:Projection;items:Reference[];view:SpatialView;
  selected:Reference|null;onSelect:(key:string)=>void;mode:SpatialView['mode']|'base'|'candidate'}){
  const uid=useId(),{w,h,source,frames}=projection;
  const {divider,left,right}=engine.clip(w,view.percent);
  const plotted=items.flatMap(item=>{
    if(item.kind==='sample'&&!view.showSamples)return [];
    const mark=(item.kind==='landmark'?projection.landmarks:projection.samples??[]).find(p=>p.id===item.id);
    return mark?[{item,point:mark.point}]:[];
  }).sort((a,b)=>Number(a.item.key===selected?.key)-Number(b.item.key===selected?.key));
  const focusPoint=plotted.find(p=>p.item.key===selected?.key);
  const title=mode==='base'?'固定对照组':mode==='candidate'?'所选实验组':mode==='overlay'?'两次原计算图层轮廓叠加':'两次原计算图层卷帘对照';
  return <svg viewBox={`0 0 ${w} ${h}`} className={s.map} role="group" aria-label={title}>
    <defs>
      <pattern id={uid+'-grid'} width="38" height="38" patternUnits="userSpaceOnUse"><path d="M0 38 V0 H38" fill="none" stroke="#324c5c" strokeWidth=".7"/></pattern>
      <clipPath id={uid+'-left'}><rect x="0" y="0" width={left} height={h}/></clipPath>
      <clipPath id={uid+'-right'}><rect x={divider} y="0" width={right} height={h}/></clipPath>
    </defs>
    <rect width={w} height={h} fill={`url(#${uid}-grid)`}/>
    {mode==='swipe'?<>
      <g clipPath={`url(#${uid}-left)`}><ResultLayer layer={frames[0]} color={colors.base}/></g>
      <g clipPath={`url(#${uid}-right)`}><ResultLayer layer={frames[1]} color={colors.candidate} dashed/></g>
      <line x1={divider} x2={divider} y1="0" y2={h} stroke="#fff" strokeWidth="1.4" opacity=".9"/>
      <rect x={Math.min(w-19,Math.max(1,divider-9))} y={h/2-17} width="18" height="34" rx="5" fill="#eff6f8" stroke="#1d3541"/>
      <path d={`M${Math.min(w-8,Math.max(10,divider+1))} ${h/2-5} l-4 5 4 5 m2 -10 l4 5 -4 5`} stroke="#314c58" strokeWidth="1.4" fill="none"/>
    </>:mode==='overlay'?<>
      <ResultLayer layer={frames[0]} color={colors.base} contextOnly/>
      <ResultLayer layer={frames[1]} color={colors.candidate} contextOnly/>
      <ResultLayer layer={frames[0]} color={colors.base} outline skipContext/>
      <ResultLayer layer={frames[1]} color={colors.candidate} outline skipContext dashed/>
    </>:<ResultLayer layer={frames[mode==='base'?0:1]} color={mode==='base'?colors.base:colors.candidate} dashed={mode==='candidate'}/>}
    {focusPoint&&<line x1={source[0]} y1={source[1]} x2={focusPoint.point[0]} y2={focusPoint.point[1]} stroke="#e0eff4" strokeWidth="1.4" strokeDasharray="3 5" pointerEvents="none"/>}
    <circle cx={source[0]} cy={source[1]} r="6" fill="#fe8f78" stroke="white" strokeWidth="1.5"/>
    <text x={source[0]+9} y={source[1]-10} className={s.mapLabel}>模型起点</text>
    {plotted.map(({item,point:[x,y]})=>{
      const active=selected?.key===item.key;
      return <g key={item.key} className={s.marker} role="button" tabIndex={0} aria-pressed={active}
        aria-label={(item.kind==='sample'?'原始采样坐标：':'课堂参照点：')+item.name}
        onClick={()=>onSelect(item.key)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect(item.key);}}}>
        <title>{item.name+(item.kind==='sample'?' · '+item.records.length+' 条记录':'')}</title>
        <circle cx={x} cy={y} r="14" fill="transparent"/>
        <circle cx={x} cy={y} r="13" className={active?s.focusRing:s.keyboardRing}/>
        {item.kind==='landmark'?<circle cx={x} cy={y} r="5.5" fill="#f3f7fa" stroke="#1a3443" strokeWidth="1.5"/>:
          <rect x={x-6} y={y-6} width="12" height="12" fill="#1f3945" stroke="#60e8be" strokeWidth="2.5"/>}
        {active&&<text x={x>w-130?x-12:x+12} y={Math.max(14,y-12)} textAnchor={x>w-130?'end':'start'} className={s.mapLabel}>{item.name.length>18?item.name.slice(0,18)+'…':item.name}</text>}
      </g>;
    })}
    <path d={`M${w-27} 45 V19 m-5 7 l5 -7 l5 7`} stroke="#edf6fa" strokeWidth="1.5" fill="none"/>
    <text x={w-27} y="15" textAnchor="middle" className={s.mapLabel}>北</text>
  </svg>;
}

function PointFacts({item,scenario,base,candidate,onLocate,phaseName,version}:{item:Reference;scenario:Scenario;base:ReplayFrame;candidate:ReplayFrame;
  onLocate?:(id:string)=>void;phaseName?:string;version?:number}){
  const relation=engine.sourceRelation([scenario.lon,scenario.lat],item.coordinate);
  const river=!!base.result.river&&!!candidate.result.river;
  return <section className={s.facts} aria-label="所选位置的原始空间资料">
    <div className={s.factHead}><div><Tag color={item.kind==='sample'?'green':'blue'}>{item.kind==='sample'?'原始采样坐标':'课堂参照点'}</Tag><strong>{item.name}</strong></div>
      {item.kind==='landmark'&&onLocate&&<Button size="small" onClick={()=>onLocate(item.id)}>在本次正式地图定位</Button>}</div>
    <div className={s.factGrid}>
      <div><span>原始经纬度</span><strong>{coord(item.coordinate[0])}，{coord(item.coordinate[1])}</strong></div>
      <div><span>起点至此点的地表直线距离（约）</span><strong>{relation?display(relation.distance)+' m':'不可计算'}</strong></div>
      <div><span>由起点指向此点（正北顺时针）</span><strong>{relation?.bearing==null?'不适用':display(relation.bearing)+'°'}</strong></div>
    </div>
    {river?<p className={s.note}>{item.kind==='landmark'&&item.riverDistance!==null
      ?'该课堂参照断面原记录沿河距离：'+String(item.riverDistance)+' m；不是由直线距离推算。'
      :'该位置没有已提供的沿河断面距离；不从经纬度推断河道位置或浓度。'}</p>:
      relation?.bearing!=null&&<div className={s.factGrid}>
        {[{frame:base,label:'与固定对照组模型方向的夹角'},{frame:candidate,label:'与所选实验组模型方向的夹角'}].map(({frame,label})=>{
          const diff=engine.directionDifference(relation.bearing,frame.result.bearing);
          return <div key={label}><span>{label}</span><strong>{diff===null?'未记录方向':display(diff)+'°'}</strong></div>;
        })}
      </div>}
    {item.kind==='landmark'&&item.description&&<p className={s.note}>{item.description}</p>}
    {item.kind==='sample'&&<details><summary>查看该坐标的原始监测记录（{item.records.length}）</summary>
      <ul className={s.samples}>{item.records.map(record=><li key={record.key}>
        <strong>{record.point} · {record.parameter} · {String(record.value)} {record.unit}</strong>
        <span>{record.measuredAt} · {record.kind==='current'?phaseName??'本阶段':phaseNames[record.phase??'']??'较早阶段'} · 记录 v{record.version}
          {(record.kind==='current'?version:record.configVersion)!=null?' · 配置 v'+(record.kind==='current'?version:record.configVersion):''}</span>
        <span>来源：{record.source}</span>
      </li>)}</ul>
    </details>}
    <p className={s.note}>连线只用于查看原始坐标关系。地表直线距离、方向夹角、图层相交或重叠都不代表该点的计算浓度、真实污染影响或安全范围。</p>
  </section>;
}

export default function SpatialComparison({base,candidate,scenario,landmarks,records=[],baselines=[],view,onChange,onLocateLandmark,phaseName,version}:{
  base:ReplayFrame;candidate:ReplayFrame;scenario:Scenario;landmarks:Landmark[];records?:ObservationEvidence[];baselines?:MonitoringBaseline[];
  view:SpatialView;onChange:(v:SpatialView)=>void;onLocateLandmark?:(id:string)=>void;phaseName?:string;version?:number;
}){
  const model:ModelView|null=useMemo(()=>engine.project(base,candidate,scenario,landmarks,records,baselines),[base,candidate,scenario,landmarks,records,baselines]);
  if(!model)return <Alert type="info" message="两组计算无法进行同口径空间对照" description="模型、计算版本、单位与课堂阈值必须一致，场景坐标必须有效。请分别查看已有原图。"/>;
  const {projection,items,unlocatedCount}=model;
  const visible=items.filter(item=>item.kind==='landmark'||view.showSamples);
  const selected:Reference|null=engine.selectedReference(items,view.focus,view.showSamples);
  const choose=(key:string)=>onChange({...view,focus:key});
  const skipped=projection.frames.reduce((n,frame)=>n+frame.skipped,0);
  const empty=projection.frames.some(layer=>!layer.features.length);
  const hasSamples=items.some(item=>item.kind==='sample');
  const modes:{value:SpatialView['mode'];label:string}[]=[{value:'swipe',label:'卷帘对照'},{value:'overlay',label:'轮廓叠加'},{value:'parallel',label:'并排图层'}];
  const canvas=(mode:SpatialView['mode']|'base'|'candidate')=><ComparisonCanvas projection={projection} items={items} view={view} selected={selected} onSelect={choose} mode={mode}/>;
  return <section className={s.workspace} aria-label="空间图层对照">
    <div className={s.header}><div><h4>空间图层对照</h4><p>同一坐标视野 · 同一课堂阈值 {String(base.parameters.level)} {base.result.unit}</p></div>
      <Space wrap>{modes.map(mode=><Button key={mode.value} type={view.mode===mode.value?'primary':'default'} size="small"
        aria-pressed={view.mode===mode.value} onClick={()=>onChange({...view,mode:mode.value})}>{mode.label}</Button>)}</Space></div>
    <div className={s.layerInfo}>
      <div><i className={s.baseKey}/><strong>固定对照组</strong><span>{frameHeading(base)}{base.result.clipped?' · 绘制范围已裁剪':''}</span></div>
      <div><i className={s.candidateKey}/><strong>所选实验组</strong><span>{frameHeading(candidate)}{candidate.result.clipped?' · 绘制范围已裁剪':''}</span></div>
    </div>
    {base.result.river&&candidate.result.river&&<p className={s.note}>灰线为求解器原河道轴线；青色实线与琥珀色虚线区分两组原阈值河段。{!base.result.river.interval?'固定对照组未记录阈值河段。':''}{!candidate.result.river.interval?'所选实验组未记录阈值河段。':''}</p>}
    {view.mode==='parallel'?<div className={s.parallel}><div><h5>固定对照组</h5>{canvas('base')}</div><div><h5>所选实验组</h5>{canvas('candidate')}</div></div>:canvas(view.mode)}
    {view.mode==='swipe'&&<div className={s.slider}>
      <label><strong>移动卷帘分界</strong><input type="range" min="0" max="100" step="1" value={view.percent}
        aria-label="移动卷帘分界" aria-valuetext={`固定对照组 ${view.percent}%，所选实验组 ${100-view.percent}%`}
        onChange={event=>onChange({...view,percent:Number(event.target.value)})}/></label>
      <div><span>全部实验组（0%）</span><button type="button" onClick={()=>onChange({...view,percent:50})}>居中</button><span>全部对照组（100%）</span></div>
    </div>}
    <div className={s.markerControls}>
      <Checkbox checked={hasSamples&&view.showSamples} disabled={!hasSamples} onChange={event=>onChange({...view,showSamples:event.target.checked,
        focus:!event.target.checked&&selected?.kind==='sample'?null:view.focus})}>{hasSamples?'显示原始采样坐标':'暂无可定位采样坐标'}</Checkbox>
      <label>选择位置
        <Select aria-label="选择空间观察位置" allowClear showSearch optionFilterProp="label" placeholder="点击地图标记或从列表选择"
          value={selected?.key} onChange={key=>onChange({...view,focus:key??null})}
          options={visible.map(item=>({value:item.key,label:(item.kind==='sample'?'采样：':'参照：')+item.name+'（'+item.coordinate.join(', ')+'）'}))}/>
      </label>
    </div>
    <div className={s.legend}><span><i className={s.landmarkKey}/>课堂参照点</span><span><i className={s.sampleKey}/>原始采样坐标</span><span>白环：所选位置</span></div>
    {unlocatedCount>0&&<p className={s.note}>{unlocatedCount} 条有效监测记录没有可用原始坐标；可在监测时间图中查看，不补填位置。</p>}
    {view.focus&&!selected&&<p role="status" className={s.note}>原所选位置已不可用或已隐藏，请从当前资料另行选择。</p>}
    {selected&&<PointFacts item={selected} scenario={scenario} base={base} candidate={candidate} onLocate={onLocateLandmark} phaseName={phaseName} version={version}/>}
    {(skipped>0||empty)&&<Alert type="warning" message={skipped>0?`${skipped} 个无效图形未能投影`:'至少一组没有可显示的图形'}
      description="空白或不完整的图层不等于零浓度，也不能作为实际污染区域判断。"/>}
    <p className={s.note}>卷帘只改变两幅原始图层的可见比例；叠加仅用识别色和线型区分原图形，网格填色不描绘三角形内边；颜色不是额外浓度等级，不构造中间结果。采样时间与模型时间独立，不据此填写地标判读或报告。</p>
  </section>;
}
