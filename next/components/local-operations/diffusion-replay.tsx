import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alert, Button, Card, Select, Space, Tag } from 'antd';
import { CaretRightOutlined, PauseOutlined, StepBackwardOutlined, StepForwardOutlined } from '@ant-design/icons';
import type { Landmark, MapResult, Scenario } from './diffusion-lab-map';
import s from '../../styles/diffusion-replay.module.css';
import SpatialComparison,{initialSpatialView,type SpatialView} from './diffusion-spatial-comparison';
import type {ObservationEvidence,MonitoringBaseline} from './lab-monitoring-reference';
import type {DetailNavigation,SourceRequest,PairNavigation} from './student-exploration-source-link';
import {focusExperimentTarget} from './student-experiment-navigation';
const spatial=require('../../../local/diffusion-spatial-comparison.cjs');

const engine=require('../../../local/diffusion-replay.cjs');
const linkEngine=require('../../../local/student-exploration-source-link.cjs');
export type ReplayFrame={id:string;parameters:Record<string,number>;result:MapResult};
export type ReplayHistory={scope:string|null;frames:ReplayFrame[]};
export type ReplayContext={studentId:string;eventId:string;configId:string;configVersion:number;scenarioId:string;phase:string;model:string;fieldKeys:string[]};
type Field={key:string;label:string;unit:string;editable:boolean};
type LinkProps={sourceNavigation?:DetailNavigation<SourceRequest>;pairNavigation?:PairNavigation;onReturnNote?:()=>void};
type SpatialProps={records?:ObservationEvidence[];baselines?:MonitoringBaseline[];phaseName?:string;version?:number;onLocateLandmark?:(id:string)=>void};
type XY=[number,number];
type MapLayer={kind:'point'|'line'|'area';featureId?:string;path?:string;point?:XY;style:{fillColor?:string;lineColor?:string;lineWidth?:number;outline?:boolean;lineOpacity?:number}};
type FrameMap={id:string;skipped:number;direction:XY[]|null;features:MapLayer[]};
type Projection={w:number;h:number;source:XY;landmarks:{id:string;name:string;point:XY}[];frames:FrameMap[];samples?:{id:string;count:number;point:XY}[];resources?:{id:string;name:string;point:XY}[]};
type Peak={unit:string;upper:number;first:number;last:number;points:{id:string;x:number;y:number}[]};
type River={range:number;upper:number;unit:string;frames:{id:string;range:number;level:number;profile:{x:number;y:number}[]}[]};
type Modes={timeKey:'elapsed'|'time'|null;timeFrames:ReplayFrame[];comparisonFrames:ReplayFrame[]};
const number=(n:number)=>Number(n.toPrecision(6)).toLocaleString('zh-CN',{useGrouping:false,maximumSignificantDigits:6});
const show=(n:number|undefined,unit:string)=>typeof n!=='number'||!Number.isFinite(n)?'未记录':`${number(n)} ${unit}`;
const color=(v:string|undefined,fallback:string)=>v&&/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)?v:fallback;
const strokeWidth=(v:number|undefined)=>typeof v==='number'&&Number.isFinite(v)?Math.max(1,Math.min(v,12)):2;
const percent=(n:number)=>`${Math.max(0,Math.min(1,n))*100}%`;

type PlacementMarks={marked:{id:string;number:number}[];selectedId:string;onSelect:(id:string)=>void;history?:boolean};
type ResourceMarks={selectedId:string;included:string[];targetId:string|null;onSelect:(id:string)=>void;history?:boolean};
export function ReplayMap({projection,frame,selectedSample,showSamples=false,placement,resourceMarks,stageContext}:{projection:Projection|null;frame:ReplayFrame;selectedSample?:string|null;showSamples?:boolean;placement?:PlacementMarks;resourceMarks?:ResourceMarks;stageContext?:{label:string;shared:boolean}}){
  const grid=useId();
  const layer=projection?.frames.find(item=>item.id===frame.id);
  if(!projection||!layer)return <p className={s.empty}>此快照无法投影到有效坐标图，请查看原计算结果。</p>;
  const {w,h,source,landmarks}=projection;
  return <div className={s.mapCard}>
    <div className={s.chartTitle}><strong>{stageContext?stageContext.label+' · 原计算图层':'计算图层 · 固定观察视野'}</strong><span>{frame.result.river?'河道模型':'气体模型'}</span></div>
    <svg viewBox={`0 0 ${w} ${h}`} className={s.map} role={placement||resourceMarks?'group':'img'} aria-label={stageContext?stageContext.label+'的已保存计算图层':resourceMarks?(resourceMarks.history?'所选保存计算图层与当前阶段发布资源坐标':'当前计算图层与发布时资源坐标'):placement?(placement.history?'所选保存计算图层与备选课堂参照点':'当前计算图层与备选课堂参照点'):showSamples?'原计算图层与原始采样坐标并列示意，不代表时空对应':'当前回放快照的原计算图层，所有保留快照共用同一观察范围'}>
      <defs><pattern id={grid} width="38" height="38" patternUnits="userSpaceOnUse"><path d="M0 38 V0 H38" fill="none" stroke="#314a58" strokeWidth=".7"/></pattern></defs>
      <rect width={w} height={h} fill={`url(#${grid})`}/>
      {layer.features.filter(f=>f.kind==='area').map((f,i)=><path key={i} d={f.path} fill={color(f.style.fillColor,'#f7ac59')} opacity=".5" fillRule="evenodd" stroke={f.style.outline===false||f.style.lineOpacity===0?'none':color(f.style.fillColor,'#f7ac59')} strokeWidth="1"/>)}
      {layer.features.filter(f=>f.kind==='line').map((f,i)=><path key={i} d={f.path} fill="none" stroke={color(f.style.lineColor,'#77dbe6')} strokeWidth={strokeWidth(f.style.lineWidth)} strokeDasharray={f.featureId==='student-original-coverage-outline'?'8 5':undefined} strokeLinejoin="round" strokeLinecap="round"/>)}
      {layer.features.filter(f=>f.kind==='point'&&f.point).map((f,i)=><circle key={i} cx={f.point![0]} cy={f.point![1]} r="4" fill={color(f.style.lineColor,'#ffe49b')}/>)}
      {layer.direction&&<polyline points={layer.direction.map(v=>v.join(',')).join(' ')} stroke="#86e3f0" strokeWidth="2" strokeDasharray="6 5" fill="none"/>}
      <circle cx={source[0]} cy={source[1]} r="5" fill="#ff806e" stroke="#fff" strokeWidth="1.4"/>
      <text x={source[0]+8} y={source[1]-8} className={s.mapText}>模型起点</text>
      {landmarks.map(p=>!placement?<g key={p.id}>{resourceMarks?.targetId===p.id&&<circle cx={p.point[0]} cy={p.point[1]} r="11" fill="none" stroke="#fff" strokeWidth="2"/>}<circle cx={p.point[0]} cy={p.point[1]} r="4" fill="#cee8f0" stroke="#29434f" strokeWidth="1"/>
        <text x={p.point[0]+7} y={p.point[1]-7} className={s.mapText}>{p.name}</text></g>:(()=>{
          const marked=placement.marked.find(item=>item.id===p.id),selected=placement.selectedId===p.id,[x,y]=p.point;
          return <g key={p.id} role="button" tabIndex={0} className={s.placementMark} aria-pressed={selected}
            aria-label={p.name+(marked?'，备选 '+marked.number:'')}
            onClick={()=>placement.onSelect(p.id)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();placement.onSelect(p.id);}}}>
            <title>{p.name}</title>
            <circle cx={x} cy={y} r="16" fill="transparent"/>
            <circle cx={x} cy={y} r="15" className={selected?s.placementSelected:s.placementFocus}/>
            {marked?<><circle cx={x} cy={y} r="11" fill="#183341" stroke="#fff" strokeWidth="2"/>
              <text x={x} y={y+4} textAnchor="middle" className={s.placementNumber}>{marked.number}</text></>:
              <circle cx={x} cy={y} r="5" fill="#cee8f0" stroke="#29434f" strokeWidth="1"/>}
            {(selected||marked)&&<text x={x>w-120?x-13:x+13} y={Math.max(13,y-12)} textAnchor={x>w-120?'end':'start'} className={s.mapText}>{p.name}</text>}
          </g>;
        })())}
      {showSamples&&[...(projection.samples??[])].sort((a,b)=>Number(a.id===selectedSample)-Number(b.id===selectedSample)).map(p=><g key={p.id} pointerEvents={placement?'none':undefined}>
        <title>{(p.id===selectedSample?'所选采样坐标':'原始采样坐标')+' · '+p.count+' 条记录'}</title>
        {p.id===selectedSample&&<circle cx={p.point[0]} cy={p.point[1]} r="11" fill="none" stroke="#fff" strokeWidth="2"/>}
        <rect x={p.point[0]-7} y={p.point[1]-7} width="14" height="14" rx="1" fill="none"
          stroke={p.id===selectedSample?'#f7dc65':'#51ded0'} strokeWidth="2.5"/>
      </g>)}
      {resourceMarks&&projection.resources?.map(p=>{
        const [x,y]=p.point,selected=p.id===resourceMarks.selectedId,included=resourceMarks.included.includes(p.id);
        return <g key={p.id} role="button" tabIndex={0} className={s.placementMark} aria-pressed={selected}
          aria-label={'发布资源：'+p.name+(included?'，当前方案已填正用量':'')}
          onClick={()=>resourceMarks.onSelect(p.id)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();resourceMarks.onSelect(p.id);}}}>
          <title>{p.name}</title><circle cx={x} cy={y} r="15" fill="transparent"/>
          <circle cx={x} cy={y} r="14" className={selected?s.placementSelected:s.placementFocus}/>
          <path d={`M${x} ${y-8} L${x+8} ${y} L${x} ${y+8} L${x-8} ${y} Z`} fill={included?'#c2f1c8':'#b9a5ed'} stroke="#fff" strokeWidth={included?2.2:1.2}/>
          <text x={x>w-130?x-12:x+12} y={Math.max(13,y-10)} textAnchor={x>w-130?'end':'start'} className={s.mapText}>{p.name}</text>
        </g>;
      })}
      <path d={`M${w-27} 45 V19 m-5 7 l5 -7 l5 7`} stroke="#d8ecf3" strokeWidth="1.5" fill="none"/>
      <text x={w-27} y="15" textAnchor="middle" className={s.mapText}>北</text>
    </svg>
    {showSamples&&<p className={s.note}>青色方形：原始采样坐标。{!placement&&!resourceMarks&&'黄色方形与白环：所选记录坐标。'}同坐标合并显示；经纬度离线示意不是测距图。采样时刻与模型计算秒数独立，不据图层重合判定采样点的模拟浓度或污染风险。</p>}
    {layer.skipped>0&&<p className={s.note}>{layer.skipped} 个不完整图形未能投影；请核对原计算结果。</p>}
    <p className={s.note}>{stageContext?(stageContext.shared?'两阶段原计算图层共用观察视野；仅显示本阶段所选采样坐标。':'本阶段独立观察视野；不与另一阶段按图幅比较范围。') :resourceMarks?(resourceMarks.history?'显示所选已保存图层与当前阶段发布资源坐标；各可绘制快照共用视野，不代表历史资源库存或运输路线。':'显示本次已保存图层与原发布资源坐标；资源位置不代表实际运输路线或设施覆盖。'):placement?(placement.history?'显示所选已保存计算的图层与备选课堂参照点；各时刻共用视野，不延展轮廓。':'显示本次已保存计算的图层与课堂参照点，不延展轮廓。'):'显示原计算快照的图层与假设地标；所有帧共用视野，不延展轮廓、不推断两帧之间的范围。'}{frame.result.clipped?'本帧绘制范围有限（结果已裁剪）。':''}</p>
  </div>;
}

function PeakChart({frames,plot,index,onSelect,timeKey}:{frames:ReplayFrame[];plot:Peak|null;index:number;onSelect:(index:number)=>void;timeKey:string|null}){
  if(!plot)return <div className={s.chartCard}><strong>计算峰值对照</strong><p className={s.note}>模型、计算版本或浓度单位不一致，不绘制共用浓度轴。请分别查看各帧数值。</p></div>;
  const xValue=(n:number)=>timeKey?`${number(n)} s`:`快照 ${n+1}`;
  return <div className={s.chartCard}>
    <div className={s.chartTitle}><strong>计算峰值对照（{plot.unit}）</strong><span>{timeKey?'实际模型时间':'保留快照顺序'}</span></div>
    <div className={s.chart}>
      <div className={s.yAxis}><span>{number(plot.upper)}</span><span>{number(plot.upper/2)}</span><span>0</span></div>
      <div className={s.plotArea}><div className={s.plot} role="group" aria-label="选择计算峰值快照">
        {plot.points.map((p,i)=><button key={p.id} type="button" className={s.dot} style={{left:percent(p.x),top:percent(p.y)}}
          aria-pressed={index===i} aria-label={`${xValue(timeKey?frames[i].parameters[timeKey]:i)} · ${show(frames[i].result.maximum,plot.unit)}`}
          title={`${xValue(timeKey?frames[i].parameters[timeKey]:i)} · ${show(frames[i].result.maximum,plot.unit)}`} onClick={()=>onSelect(i)}/>)}
      </div></div>
      <div className={s.xAxis}><span>{xValue(plot.first)}</span><span>{xValue(plot.last)}</span></div>
    </div>
    <p className={s.note}>每点对应一次已保存计算；点击可同步查看图层。没有中间估计值。</p>
  </div>;
}

function ReplayRiver({river,id}:{river:River|null;id:string}){
  const frame=river?.frames.find(f=>f.id===id);
  if(!river||!frame)return null;
  const x=(v:number)=>62+v*625,y=(v:number)=>18+v*145;
  const threshold=y(1-frame.level/river.upper);
  return <div className={s.chartCard}>
    <div className={s.chartTitle}><strong>沿河浓度剖面（{river.unit}）</strong><span>固定距离及浓度轴</span></div>
    <svg className={s.river} viewBox="0 0 720 205" role="img" aria-label="回放所选快照的原始沿河浓度剖面">
      {[0,.5,1].map(v=><g key={v}><line x1="62" x2="687" y1={y(v)} y2={y(v)} stroke="#d1e1e5"/>
        <text x="55" y={y(v)+4} textAnchor="end">{number((1-v)*river.upper)}</text></g>)}
      {[0,.25,.5,.75,1].map(v=><text key={v} x={x(v)} y="182" textAnchor="middle">{number(v*river.range)}</text>)}
      <line x1="62" x2={x(frame.range/river.range)} y1={threshold} y2={threshold} stroke="#ca902c" strokeDasharray="6 4"/>
      <polyline points={frame.profile.map(p=>`${x(p.x)},${y(p.y)}`).join(' ')} fill="none" stroke="#237f79" strokeWidth="2.5" strokeLinejoin="round"/>
      <text x="375" y="200" textAnchor="middle">沿河距离（m）</text>
    </svg>
    <p className={s.note}>青色为本帧计算剖面，黄色虚线为本帧课堂阈值。只展示既有剖面采样点与本帧图示河段。</p>
  </div>;
}

function ReplayPlayer({frames,scenario,landmarks,fields,pending,canTime,active,records,baselines,phaseName,version,onLocateLandmark,sourceNavigation,pairNavigation,onReturnNote}:{frames:ReplayFrame[];scenario:Scenario;landmarks:Landmark[];fields:Field[];pending:boolean;canTime:boolean;active:boolean}&SpatialProps&LinkProps){
  const modes:Modes=useMemo(()=>engine.replayModes(frames),[frames]);
  const pairRequest=pairNavigation?.request;
  const pair=useMemo(()=>pairRequest?linkEngine.resolveReplayPair(pairNavigation.scope,pairRequest,modes.comparisonFrames,scenario):null,[pairNavigation?.scope,pairRequest,modes.comparisonFrames,scenario]);
  const [modeState,setMode]=useState<'time'|'runs'>(pair?'runs':modes.timeFrames.length>=2?'time':'runs');
  const mode=pair?'runs':modeState;
  const data=mode==='time'?modes.timeFrames:modes.comparisonFrames;
  const [indexState,setIndex]=useState(()=>pair?.index??Math.max(0,data.findIndex(f=>f.id===frames.at(-1)?.id)));
  const index=pair?.index??indexState;
  const [playingState,setPlaying]=useState(false);
  const playing=!!pairRequest?false:playingState;
  const [delay,setDelay]=useState(1000);
  const [compareOpenState,setCompareOpen]=useState(!!pair);
  const compareOpen=!!pair||compareOpenState;
  const [spatialBaseIdState,setSpatialBaseId]=useState<string>(pair?.base.id);
  const spatialBaseId=pair?.base.id??spatialBaseIdState;
  const [spatialView,setSpatialView]=useState<SpatialView>(initialSpatialView);
  const selected=data[Math.min(index,data.length-1)];
  const recent=frames.at(-1)!;
  const spatialChoices:ReplayFrame[]=useMemo(()=>spatial.choices(frames,selected.id),[frames,selected.id]);
  const spatialBase=spatialChoices.find(frame=>frame.id===spatialBaseId);
  const toggleComparison=()=>{
    if(pairRequest)return;
    setSourceNotice('');
    if(!compareOpen){
      setPlaying(false);
      if(!spatialBaseId)setSpatialBaseId(spatialChoices.at(-1)?.id);
    }
    setCompareOpen(open=>!open);
  };
  const timeKey=mode==='time'?modes.timeKey:null;
  const projection:Projection|null=useMemo(()=>engine.mapProjection(data,scenario,landmarks),[data,scenario,landmarks]);
  const peak:Peak|null=useMemo(()=>engine.peakPlot(data,timeKey),[data,timeKey]);
  const river:River|null=useMemo(()=>engine.riverProjection(data),[data]);
  useEffect(()=>{
    if(!active||compareOpen||!playing||data.length<2)return;
    const timer=window.setTimeout(()=>{
      const next=engine.nextFrame(index,data.length);
      setIndex(next.index);if(next.done)setPlaying(false);
    },delay);
    return ()=>window.clearTimeout(timer);
  },[active,compareOpen,playing,index,data.length,delay]);
  useEffect(()=>{
    const pause=()=>{if(document.hidden)setPlaying(false);};
    document.addEventListener('visibilitychange',pause);
    return ()=>document.removeEventListener('visibilitychange',pause);
  },[]);
  useEffect(()=>{if(!active)setPlaying(false);},[active]);
  const seek=(next:number)=>{if(pairRequest)return;setSourceNotice('');setPlaying(false);setIndex(Math.max(0,Math.min(data.length-1,next)));};
  const switchMode=(next:'time'|'runs')=>{
    if(pairRequest)return;setSourceNotice('');setPlaying(false);setMode(next);
    const dataset=next==='time'?modes.timeFrames:modes.comparisonFrames;
    setIndex(Math.max(0,dataset.findIndex(f=>f.id===recent.id)));
  };
  const toggle=()=>{if(!active||compareOpen)return;setSourceNotice('');if(playing){setPlaying(false);return;}setIndex(engine.playStart(index,data.length));setPlaying(true);};
  const changed=fields.filter(f=>selected.parameters[f.key]!==recent.parameters[f.key]);
  const timeValue=modes.timeKey?selected.parameters[modes.timeKey]:undefined;
  const mixedThreshold=new Set(data.map(f=>f.result.input.mapping?.level)).size>1;
  const snapshotRef=useRef<HTMLDivElement>(null);
  const comparisonRef=useRef<HTMLDivElement>(null);
  const handledSource=useRef<{scope:string;sequence:number}|null>(null);
  const [pendingSource,setPendingSource]=useState<{scope:string;sequence:number;id:string;baseId?:string}|null>(null);
  const [sourceNotice,setSourceNotice]=useState('');
  useEffect(()=>{
    const req=sourceNavigation?.request;
    if(!active||!req){setPendingSource(previous=>previous?null:previous);return;}
    if(handledSource.current?.scope===req.scope&&handledSource.current.sequence===req.sequence)return;
    handledSource.current={scope:req.scope,sequence:req.sequence};
    const target=req.mode==='pair'?linkEngine.resolveReplayPair(sourceNavigation.scope,req,modes.comparisonFrames,scenario):linkEngine.resolveReplay(sourceNavigation.scope,req,modes.comparisonFrames);
    if(!target){
      setPendingSource(null);setSourceNotice('原笔记计算资料已不可用或不再满足原对照条件，未替换为其他计算。');sourceNavigation.onHandled(req.sequence,false);return;
    }
    setPlaying(false);setCompareOpen(req.mode==='pair');setMode('runs');setIndex(target.index);
    if(req.mode==='pair')setSpatialBaseId(target.base.id);
    setPendingSource({scope:req.scope,sequence:req.sequence,id:req.mode==='pair'?target.candidate.id:target.frame.id,baseId:req.mode==='pair'?target.base.id:undefined});setSourceNotice('');
  },[active,sourceNavigation?.scope,sourceNavigation?.request,modes.comparisonFrames,scenario]);
  useEffect(()=>{
    const req=sourceNavigation?.request;
    if(!pendingSource)return;
    if(!active||!req||req.scope!==pendingSource.scope||req.sequence!==pendingSource.sequence){setPendingSource(previous=>linkEngine.clearPending(previous,pendingSource));return;}
    const handle=requestAnimationFrame(()=>{
      const target=req.mode==='pair'?linkEngine.resolveReplayPair(sourceNavigation.scope,req,modes.comparisonFrames,scenario):linkEngine.resolveReplay(sourceNavigation.scope,req,modes.comparisonFrames);
      const located=!!target&&mode==='runs'&&(req.mode==='pair'?target.candidate.id:target.frame.id)===pendingSource.id&&selected.id===pendingSource.id&&index===target.index&&
        !playing&&(req.mode==='pair'?compareOpen&&target.base.id===pendingSource.baseId&&spatialBase?.id===target.base.id&&
          !!comparisonRef.current?.querySelector('[aria-label="空间图层对照"]')&&focusExperimentTarget(comparisonRef.current):focusExperimentTarget(snapshotRef.current));
      setPendingSource(previous=>linkEngine.clearPending(previous,pendingSource));
      setSourceNotice(located?(req.mode==='pair'?'已载入笔记中的 A/B 原计算图层，回放已暂停。':'已定位笔记中的原保存计算，回放已暂停。'):'未能定位笔记中的原计算，请返回核对。');
      sourceNavigation.onHandled(req.sequence,located);
    });
    return ()=>cancelAnimationFrame(handle);
  },[pendingSource,active,sourceNavigation,modes.comparisonFrames,mode,index,selected.id,playing,compareOpen,spatialBase?.id,scenario]);
  if(pairRequest&&!pair)return <div className={s.player} aria-label="原笔记空间对照不可用">
    <Alert type="warning" showIcon message="原笔记计算对照已不可用或不再满足空间比较条件，未替换快照。"/>
    <Space wrap>{onReturnNote&&<Button onClick={onReturnNote}>返回刚才的对照笔记</Button>}<Button onClick={pairNavigation.onDetach}>解除笔记对照，继续浏览</Button></Space>
  </div>;
  return <div className={s.player}>
    <div className={s.intro}>
      {frames.length>1&&<div className={s.modeSwitch} role="group" aria-label="选择回放方式">
        <Button type={mode==='runs'?'primary':'default'} aria-pressed={mode==='runs'} disabled={!!pairRequest} onClick={()=>switchMode('runs')}>计算快照对照（{frames.length}）</Button>
        {modes.timeKey&&<Button type={mode==='time'?'primary':'default'} disabled={!!pairRequest||modes.timeFrames.length<2}
          aria-pressed={mode==='time'} onClick={()=>switchMode('time')}>同条件时间回放（{modes.timeFrames.length}）</Button>}
      </div>}
      <p className={s.note}>{mode==='time'?'仅回放与最近一次计算其他参数、模型版本、浓度单位和阈值均一致的已计算时刻，按模型时间排序。':
        modes.timeKey?'按本页已保留计算的顺序浏览；参数可能不同，不能把快照顺序当成连续时间。':'高斯烟羽为稳态模型。这里只对照已计算结果，不模拟随时间移动的烟团。'}</p>
      {modes.timeKey&&modes.timeFrames.length<2&&<p className={s.note}>{canTime?'若要观察时间变化，请在原参数表中仅修改时间并成功运行，保留至少两个同条件时刻。':'当前没有两个同条件时刻；时间参数须使用教师已开放的设置，回放不会代替计算。'}</p>}
      {mixedThreshold&&<p className={s.warning}>各帧课堂阈值不同；范围对照不是单变量时间变化。</p>}
      {pending&&<p className={s.warning}>参数表有尚未运行的修改。这里仍展示已成功保存的计算，不预览待运行参数。</p>}
    </div>
    {frames.length>1&&<div className={s.controlBar}>
      <Space wrap>
        <Button type="primary" icon={playing?<PauseOutlined/>:<CaretRightOutlined/>} disabled={!active||compareOpen||data.length<2} onClick={toggle}>{playing?'暂停':'播放'}</Button>
        <Button icon={<StepBackwardOutlined/>} disabled={!!pairRequest||index===0} onClick={()=>seek(index-1)}>上一帧</Button>
        <Button icon={<StepForwardOutlined/>} disabled={!!pairRequest||index===data.length-1} onClick={()=>seek(index+1)}>下一帧</Button>
        <Button disabled={!!pairRequest||index===0&&!playing} onClick={()=>seek(0)}>回到起点</Button>
      </Space>
      <label className={s.speed}>播放间隔<Select size="small" aria-label="播放间隔" value={delay} onChange={setDelay}
        options={[{value:500,label:'0.5 秒/帧'},{value:1000,label:'1 秒/帧'},{value:1800,label:'1.8 秒/帧'}]}/></label>
      <label className={s.scrub}><span>快照 {index+1} / {data.length}</span><input aria-label="选择计算快照" type="range" min={0} max={data.length-1} step={1}
        value={index} aria-valuetext={timeKey?show(timeValue,'s'):'快照 '+(index+1)+' / '+data.length} disabled={!!pairRequest||data.length<2} onChange={event=>seek(Number(event.target.value))}/></label>
    </div>}
    {onReturnNote&&<Space wrap><Button size="small" onClick={onReturnNote}>返回刚才的对照笔记</Button></Space>}
    {sourceNotice&&<p role="status" className={s.note}>{sourceNotice}</p>}
    <div ref={snapshotRef} tabIndex={-1} aria-label="所选保存计算快照" className={s.status} role="status">
      <div><span>当前查看</span><strong>{timeKey?show(timeValue,'s'):`快照 ${frames.findIndex(f=>f.id===selected.id)+1}`}</strong>
        {timeValue!==undefined&&!timeKey&&<small>参数中的模型时间 {show(timeValue,'s')}</small>}</div>
      <div><span>{selected.result.river?'图示河段峰值':'网格峰值'}</span><strong>{show(selected.result.maximum,selected.result.unit??'')}</strong></div>
      <div><span>课堂阈值</span><strong>{show(selected.result.input.mapping?.level,selected.result.unit??'')}</strong></div>
      <div><span>{selected.result.river?'理论峰位':'模型方向'}</span><strong>{selected.result.river?show(selected.result.river.centreDistance,'m'):show(selected.result.bearing,'°')}</strong></div>
    </div>
    <div className={s.tags}><Tag color={selected.id===recent.id?'cyan':'default'}>{selected.id===recent.id?'最近一次保存的计算':'已保留的较早计算'}</Tag>
      <Tag>{selected.result.input.model} · {selected.result.source.version}</Tag><span>计算编号：{selected.id}</span>
      {selected.id!==recent.id&&<span>{changed.length? `与最近结果相比，${changed.length} 项参数不同`:'与最近结果的已知参数相同'}</span>}</div>
    <div className={s.visuals} data-single={frames.length===1}>
      <ReplayMap projection={projection} frame={selected}/>
      {frames.length>1&&<PeakChart frames={data} plot={peak} index={index} onSelect={seek} timeKey={timeKey}/>}
    </div>
    {frames.length>1&&<div ref={comparisonRef} tabIndex={-1} aria-label="原空间图层对照工作区" className={s.chartCard}>
      <Space wrap><Button size="small" type={compareOpen?'primary':'default'} aria-expanded={compareOpen}
        disabled={!!pairRequest} onClick={toggleComparison}>{compareOpen?'收起空间图层对照':'打开空间图层对照'}</Button>
        {compareOpen&&<span className={s.note}>{pair?'回放已暂停；正在保留笔记中的 A/B 原计算。':'回放已暂停；可逐帧选择实验组。'}</span>}</Space>
      {pair&&<><p className={s.note}>A · 固定对照组：{pair.base.id}；B · 实验组：{pair.candidate.id}</p>
        <Space wrap><Button size="small" onClick={pairNavigation.onDetach}>解除笔记对照，继续浏览</Button>
          {onReturnNote&&<Button size="small" onClick={onReturnNote}>返回刚才的对照笔记</Button>}</Space></>}
      {compareOpen&&active&&<>
        <label className={s.speed}>固定对照组
          <Select aria-label="选择空间对照基准快照" value={spatialBase?.id} disabled={!!pairRequest} placeholder="选择同口径已保存快照"
            options={spatialChoices.map(frame=>({value:frame.id,label:`快照 ${frames.findIndex(f=>f.id===frame.id)+1} · 峰值 ${show(frame.result.maximum,frame.result.unit??'')}`}))}
            onChange={setSpatialBaseId}/></label>
        {spatialBase?<SpatialComparison base={spatialBase} candidate={selected} scenario={scenario} landmarks={landmarks}
          records={records} baselines={baselines} phaseName={phaseName} version={version} view={spatialView} onChange={setSpatialView}
          onLocateLandmark={onLocateLandmark}/>:<p role="status" className={s.note}>{spatialChoices.length
            ?'请选择与当前帧不同的同口径基准；不自动替换原选择。':'当前帧没有同模型、版本、单位与阈值的其他已保存快照。'}</p>}
        <p className={s.note}>回放中的两次空间对照可能修改了多个参数；不应据此归因于某个变量。需要单变量条件核对时请使用控制变量实验。</p>
      </>}
    </div>}
    {selected.result.river&&<>{river?<ReplayRiver river={river} id={selected.id}/>:<p className={s.note}>当前快照组不具备一致有效的剖面数据，请在原计算图中分别查看。</p>}</>}
    <details className={s.parameters}><summary>核对本帧计算参数</summary>
      <div className={s.paramGrid}>{fields.map(f=><div key={f.key} data-changed={selected.parameters[f.key]!==recent.parameters[f.key]}><span>{f.label}</span><strong>{show(selected.parameters[f.key],f.unit)}</strong></div>)}</div>
    </details>
    <p className={s.note}>播放间隔是界面速度，不是物理时间；没有插值或重新求解。回放只浏览已保存计算，不改变正式地图、参数、检查结果或报告。</p>
  </div>;
}

export default function DiffusionReplay({frames,scenario,landmarks,fields,pending,canTime,embedded=false,active=true,...spatialProps}:{frames:ReplayFrame[];scenario:Scenario;landmarks:Landmark[];fields:Field[];pending:boolean;canTime:boolean;embedded?:boolean;active?:boolean}&SpatialProps&LinkProps){
  if(!frames.length)return spatialProps.pairNavigation?.request?<div className={s.player}>
    <Alert type="warning" message="原笔记保存计算已不可用，未替换快照。"/>
    {spatialProps.onReturnNote&&<Button onClick={spatialProps.onReturnNote}>返回刚才的对照笔记</Button>}
    <Button onClick={spatialProps.pairNavigation.onDetach}>解除笔记对照，继续浏览</Button>
  </div>:null;
  const body=<>
    {frames.length===1&&<div className={s.first}><strong>已保留当前计算，等待新的计算快照。</strong>
      <p>{engine.timeKey(frames[0].result.input.model)&&canTime?'仅修改教师已开放的时间参数并运行模型，便可观察同条件下的离散时刻。':engine.timeKey(frames[0].result.input.model)?'时间参数未开放或实验已锁定。可浏览已保存结果，不额外生成其他时间快照。':'通过原有实验参数表运行另一组允许的参数后，即可比较快照；稳态计算不视为时间演化。'}</p>
      <p className={s.note}>本页最多保留 {engine.MAX_FRAMES} 个已计算结果（含服务端原有对照），离开阶段或刷新后不保留新增回放历史。</p></div>}
      <ReplayPlayer key={JSON.stringify(frames.map(f=>f.id))} frames={frames} scenario={scenario} landmarks={landmarks} fields={fields} pending={pending} canTime={canTime} active={active} {...spatialProps}/>
    {frames.length>1&&<p className={s.note}>本页最多保留 {engine.MAX_FRAMES} 个已计算结果；离开阶段或刷新后，新增回放快照不会持久保存。</p>}
  </>;
  return embedded?<div>{body}</div>:<Card className={s.card} title="计算快照回放">{body}</Card>;
}
