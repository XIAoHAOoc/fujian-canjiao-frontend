import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Card, Select, Tag } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { stamp, useLoad } from './common';
import type { Entry, Series } from './monitoring-explorer';
import type { MonitoringBaseline, ObservationEvidence } from './lab-monitoring-reference';
import type { Landmark, Scenario } from './diffusion-lab-map';
import { ReplayMap, type ReplayFrame } from './diffusion-replay';
import MonitoringLocationMap from './monitoring-location-map';
import s from '../../styles/student-evidence-review.module.css';

const engine=require('../../../local/student-evidence-review.cjs');
const replay=require('../../../local/diffusion-replay.cjs');
type Timeline={entries:Entry[];series:Series[];excluded:number;first:number|null;last:number|null;
  times:{time:number;fraction:number;entries:Entry[]}[];locations:{id:string;coordinate:[number,number];count:number}[]};
type Outline={id:string;version:number;name:string;time:string|null;source:string|null;chapters:{key:string;number:number;name:string;read:number;total:number;resume:boolean}[]};
type Pair={key:string;recordKey:string;frameId:string;recordToken:string;frameToken:string};
type PlanField={key:string;label:string;value:string;source:string};
type Props={api:any;scenario:Scenario;phaseName:string;version:number;caseVersion:string;plan:{fields:PlanField[];basis:string};
  records:ObservationEvidence[];baselines:MonitoringBaseline[];frames:ReplayFrame[];landmarks:Landmark[];pending:boolean;
  embedded?:boolean;demo?:{id:string;version:number;name:string}|null;demoPath?:string|null;demoLink?:string|null;onOrganize?:(record:Entry,frame:ReplayFrame)=>void};
const phaseNames={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const phaseLabel=(record:Entry,phaseName:string,version:number)=>record.kind==='current'
  ? phaseName+' · 配置 v'+version : (record.phase?phaseNames[record.phase]:'较早阶段')+' · 配置 v'+record.configVersion;
const timeLabel=(time:number)=>stamp(new Date(time).toISOString());
const recordLabel=(item:Entry,phaseName:string,version:number)=>item.point+' · '+item.parameter+' · '+String(item.value)+' '+item.unit+' · '+phaseLabel(item,phaseName,version)+' · 记录 v'+item.version+' · '+item.id;
const duration=(frame:ReplayFrame)=>{
  const data=engine.modelLabel(frame);
  return data.kind==='duration'?'模型推演 '+data.seconds+' 秒':data.kind==='steady'?'稳态计算（无运行时刻）':'模型时间未记录';
};
const frameLabel=(frame:ReplayFrame,index:number)=>'计算 '+(index+1)+' · '+duration(frame)+' · '+frame.result.input.model;

export function SampleTimeline({timeline,record,onSelect,phaseName,version}:{timeline:Timeline;record?:Entry;onSelect:(key:string)=>void;phaseName:string;version:number}){
  const index=timeline.times.findIndex(item=>item.time===record?.time);
  const bucket=index>=0?timeline.times[index]:undefined;
  const changeTime=(time:number)=>{const next=engine.chosenRecord(timeline,time,record?.key);if(next)onSelect(next.key);};
  if(!timeline.times.length)return <Alert type="info" message="暂无有效已开放监测样本，不生成采样时间或数值。"/>;
  return <div className={s.timeLane}>
    <div className={s.laneHeading}><strong>采样时间轴</strong><span>原始采样时间 · {timeline.times.length} 个时刻 / {timeline.entries.length} 条记录</span></div>
    <div className={s.timeline} role="img" aria-label="按实际采样时间比例布置的时间轴，无插值。使用下方选择器浏览全部采样时刻。">
      <div className={s.track}>{timeline.times.map(item=><span key={item.time} className={s.tick} data-selected={item.time===record?.time}
        style={{left:(item.fraction*100)+'%'}}/>)}</div>
      <div className={s.axisLabels}><span>{timeLabel(timeline.first!)}</span>{timeline.first!==timeline.last&&<span>{timeLabel(timeline.last!)}</span>}</div>
    </div>
    <div className={s.navControls}>
      <Button icon={<LeftOutlined/>} aria-label="上一采样时间" disabled={index<=0} onClick={()=>changeTime(timeline.times[index-1].time)}>上一时刻</Button>
      <Select aria-label="采样时间选择" value={bucket?.time} placeholder="选择原始采样时间"
        options={timeline.times.map(item=>({value:item.time,label:timeLabel(item.time)+' · '+item.entries.length+' 条'}))} onChange={changeTime}/>
      <Button icon={<RightOutlined/>} aria-label="下一采样时间" disabled={index<0||index>=timeline.times.length-1} onClick={()=>changeTime(timeline.times[index+1].time)}>下一时刻</Button>
    </div>
    <label className={s.field}><span>该时刻的记录</span><Select aria-label="该时刻的采样记录" value={record?.key} disabled={!bucket} placeholder="先选择采样时刻"
      options={(bucket?.entries??[]).map(item=>({value:item.key,label:recordLabel(item,phaseName,version)}))} onChange={onSelect}/></label>
    <p className={s.note}>圆点按原始时间间隔排列；同一时刻的多条记录独立选择，不合并检测值。{timeline.excluded>0?'已排除 '+timeline.excluded+' 条无效或冲突记录。':''}</p>
  </div>;
}

export function FrameLane({frames,frame,onSelect,pending}:{frames:ReplayFrame[];frame?:ReplayFrame;onSelect:(id:string)=>void;pending:boolean}){
  const index=frames.findIndex(item=>item.id===frame?.id);
  if(!frames.length)return <Alert type="info" message="尚无本人的有效已保存计算" description="可先核对案例或采样资料，再按原实验流程运行模型。"/>;
  return <div className={s.timeLane}>
    <div className={s.laneHeading}><strong>已计算快照</strong><span>保留顺序 · {frames.length} 次计算</span></div>
    <div className={s.frames} role="group" aria-label="选择已保存计算快照">
      {frames.map((item,i)=><button type="button" key={item.id} className={s.frame} aria-pressed={item.id===frame?.id}
        title={frameLabel(item,i)} onClick={()=>onSelect(item.id)}>{i+1}</button>)}
    </div>
    <div className={s.navControls}>
      <Button icon={<LeftOutlined/>} aria-label="上一计算快照" disabled={index<=0} onClick={()=>onSelect(frames[index-1].id)}>上一计算</Button>
      <Select aria-label="已保存计算选择" value={frame?.id} placeholder="选择已保存计算"
        options={frames.map((item,i)=>({value:item.id,label:frameLabel(item,i)}))} onChange={onSelect}/>
      <Button icon={<RightOutlined/>} aria-label="下一计算快照" disabled={index<0||index>=frames.length-1} onClick={()=>onSelect(frames[index+1].id)}>下一计算</Button>
    </div>
    <p className={s.note}>快照按个人实验的保留顺序浏览，模型推演秒数不是事故发生或采样时间。{pending?' 当前参数表有未计算的变更；这里只使用已保存结果。':''}</p>
  </div>;
}

function CaseContext({props,outline,loading,error,retry}:{props:Props;outline:Outline|null;loading:boolean;error:string|null;retry:()=>void}){
  return <section className={s.context} aria-label="案例及阶段资料">
    <div className={s.contextHeader}><div><strong>{props.scenario.name}</strong><p>{props.scenario.pollutant} · {props.phaseName} · 配置 v{props.version}</p></div>
      <Tag>课堂案例版本 {props.caseVersion}</Tag></div>
    <p className={s.note}>案例发生时间：{props.scenario.occurredAt||'未记录'}。教学阶段与采样日期、计算时长并非自动对应。</p>
    <details className={s.details}><summary>本阶段案例资料与来源</summary>
      <dl>{props.plan.fields.map(field=><div key={field.key}><dt>{field.label}</dt><dd>{field.value}<small>{field.source||'来源未记录'}</small></dd></div>)}</dl>
      {props.plan.basis&&<p className={s.note}>{props.plan.basis}</p>}
    </details>
    {props.demoPath&&props.demo&&<>
      <div className={s.contextHeader}><strong>关联演示目录 · {props.demo.name} v{props.demo.version}</strong>
        {props.demoLink&&<Button size="small" href={props.demoLink} target="_blank" rel="noopener noreferrer">打开原案例演示</Button>}</div>
      {loading?<p role="status" className={s.note}>正在读取已开放的固定案例版本…</p>:error?<Alert type="warning" message="关联案例资料暂不可用"
        action={<Button size="small" onClick={retry}>重试</Button>}/>:outline?<div>
        <div className={s.chapters} aria-label="关联案例已有篇章与阅读进度">
          {outline.chapters.map(item=><div key={item.key} className={s.chapter} data-read={item.total>0&&item.read===item.total}>
            <strong>{item.number}. {item.name}</strong><span>{item.total?'已读 '+item.read+'/'+item.total:'仅情景说明'}{item.resume?' · 上次学习':''}</span>
            {item.total>0&&<progress max={item.total} value={item.read} aria-label={item.name+'阅读进度'}/>}</div>)}
        </div>
        <p className={s.note}>{outline.time?'关联案例发生时间：'+outline.time+'。':''}来源：{outline.source??'未记录'}。仅展示原目录与阅读状态，课堂题与动作内容仍在原演示中。</p>
        <Button size="small" type="link" onClick={retry}>刷新原案例阅读状态</Button>
      </div>:<Alert type="warning" message="未取得匹配的冻结案例版本，不显示其他版本目录。"
        action={<Button size="small" onClick={retry}>重试</Button>}/>}
    </>}
  </section>;
}

export function EvidenceWorkspace({props,timeline,outline,loading,error,retry}:{props:Props;timeline:Timeline;outline:Outline|null;loading:boolean;error:string|null;retry:()=>void}){
  const [recordKey,setRecordKey]=useState<string|undefined>(()=>timeline.entries.filter(item=>item.kind==='current').at(-1)?.key);
  const [frameId,setFrameId]=useState<string|undefined>(()=>props.frames.at(-1)?.id);
  const [pinned,setPinned]=useState<Pair[]>([]);
  const evidenceRef=useRef<HTMLDivElement>(null);
  const record=timeline.entries.find(item=>item.key===recordKey),frame=props.frames.find(item=>item.id===frameId);
  const pairs:Pair[]=engine.validPairs(pinned,timeline.entries,props.frames);
  useEffect(()=>setPinned(previous=>{
    const valid=engine.validPairs(previous,timeline.entries,props.frames);
    return valid.length===previous.length?previous:valid;
  }),[timeline.entries,props.frames]);
  const selectedPosition=engine.samplePosition(record);
  const map=useMemo(()=>replay.mapProjection(props.frames,props.scenario,props.landmarks,timeline.locations),[props.frames,props.scenario,props.landmarks,timeline.locations]);
  const pinnedHere=record&&frame&&pairs.some(item=>item.recordKey===record.key&&item.frameId===frame.id);
  return <div className={s.workspace}>
    <CaseContext props={props} outline={outline} loading={loading} error={error} retry={retry}/>
    <div className={s.lanes}>
      <SampleTimeline timeline={timeline} record={record} onSelect={setRecordKey} phaseName={props.phaseName} version={props.version}/>
      <FrameLane frames={props.frames} frame={frame} onSelect={setFrameId} pending={props.pending}/>
    </div>
    <div ref={evidenceRef} className={s.evidence} role="group" aria-label="当前采样与模型证据" tabIndex={-1}>
      <section className={s.sampleCard} aria-label="当前所选原始监测证据">
        <div className={s.evidenceTitle}><strong>采样证据</strong><Tag color="cyan">原始记录</Tag></div>
        {record?<><div className={s.readout}><strong>{String(record.value)}</strong><span>{record.unit}</span></div>
          <p>{record.point} · {record.parameter}</p>
          <dl className={s.facts}>
            <dt>时间</dt><dd title={record.measuredAt}>{stamp(record.measuredAt)}</dd>
            <dt>来源</dt><dd>{record.source}</dd>
            <dt>坐标</dt><dd>{selectedPosition?record.lon+'°, '+record.lat+'°':'未记录，不能定位到地图'}</dd>
            <dt>版本</dt><dd>{phaseLabel(record,props.phaseName,props.version)} · 记录 v{record.version}</dd>
          </dl></>:<p className={s.note}>{recordKey?'原选记录不再可用，请重新选择采样时间。':'选择一条原始采样记录。'}</p>}
      </section>
      <section className={s.modelCard} aria-label="当前所选模型计算">
        <div className={s.evidenceTitle}><strong>计算证据</strong><Tag color="gold">课堂模型</Tag></div>
        {frame?<><div className={s.readout}><strong>{String(frame.result.maximum)}</strong><span>{frame.result.unit}</span></div>
          <p>计算域最大值（不是采样点浓度）</p>
          <dl className={s.facts}>
            <dt>模型</dt><dd>{frame.result.input.model}</dd>
            <dt>计算时长</dt><dd>{duration(frame)}</dd>
            <dt>版本</dt><dd>{frame.result.version} · {frame.result.source.model} {frame.result.source.version}</dd>
            <dt>课堂阈值</dt><dd>{frame.parameters.level} {frame.result.unit}</dd>
          </dl>{frame.result.clipped&&<p className={s.note}>此结果绘制范围已裁剪。</p>}</>:<p className={s.note}>{frameId?'原选计算已离开保留范围，请重新选择。':'选择本人已保存的一次计算。'}</p>}
      </section>
    </div>
    {frame?<ReplayMap projection={map} frame={frame} showSamples selectedSample={selectedPosition}/>:
      timeline.entries.length>0?<MonitoringLocationMap series={timeline.series} focusKey={record?.key}
        currentKey={record?.kind==='current'?record.key:undefined} baselineKey={record?.kind==='baseline'?record.key:undefined} onSelect={setRecordKey}/>:null}
    {frame&&record&&!selectedPosition&&<p className={s.note}>所选记录缺少有效原始坐标，地图不会替它补填位置。</p>}
    {record&&frame&&record.unit!==frame.result.unit&&<p className={s.note} role="status">所选原始记录单位（{record.unit}）与课堂计算单位（{frame.result.unit}）不同，不直接比较数值。</p>}
    <Alert type="info" message="并列对照不等于模型验证"
      description="查看原坐标、采样时刻、来源、项目和模型条件。课堂模型峰值并非测点浓度，即使单位相同或图层重合，也不能直接计算误差、认定污染来源或处置效果。"/>
    <section className={s.pins} aria-label="本页复盘对照">
      <div className={s.contextHeader}><strong>本页复盘对照（{pairs.length}/{engine.MAX_PAIRS}）</strong>
        <div className={s.pinActions}><Button type="primary" disabled={!record||!frame||!!pinnedHere}
          onClick={()=>setPinned(previous=>engine.pin(previous,record,frame,timeline.entries,props.frames))}>{pinnedHere?'已暂存此对照':'暂存当前对照'}</Button>
          {props.onOrganize&&<Button disabled={!record||!frame} onClick={()=>{if(record&&frame)props.onOrganize?.(record,frame);}}>加入证据组织台</Button>}
          <Button disabled={!pairs.length} onClick={()=>setPinned([])}>清空暂存</Button></div></div>
      <p className={s.note}>便于在实验中来回查阅，最多保留六组，自愿暂存、不评分、不写入正式作答或报告。失效记录或淘汰快照会移除对应对照。</p>
      {pairs.length?<ul>{[...pairs].reverse().map(pair=>{
        const entry=timeline.entries.find(item=>item.key===pair.recordKey)!,run=props.frames.find(item=>item.id===pair.frameId)!;
        return <li key={pair.key}><div><strong>{entry.point} · {entry.parameter} · {String(entry.value)} {entry.unit}</strong>
          <p>{stamp(entry.measuredAt)} · {phaseLabel(entry,props.phaseName,props.version)} · 记录 v{entry.version} ・ {frameLabel(run,props.frames.indexOf(run))}</p></div>
          <div className={s.pinActions}><Button size="small" onClick={()=>{setRecordKey(pair.recordKey);setFrameId(pair.frameId);evidenceRef.current?.focus({preventScroll:true});evidenceRef.current?.scrollIntoView({block:'center'});}}>重新对照</Button>
            <Button size="small" onClick={()=>setPinned(previous=>previous.filter(item=>item.key!==pair.key))}>移除</Button></div></li>;
      })}</ul>:<p className={s.note}>选择一条采样记录和一次已保存计算，即可暂存同屏对照。</p>}
    </section>
  </div>;
}

export default function StudentEvidenceReview(props:Props){
  const [expanded,setExpanded]=useState(false),[opened,setOpened]=useState(false);
  const demoState=useLoad(props.api,(props.embedded||opened)&&props.demoPath?props.demoPath:null,0,{keepPreviousData:false});
  const outline:Outline|null=props.demoPath&&demoState.data?engine.caseOutline(demoState.data,props.demo):null;
  const timeline:Timeline=useMemo(()=>engine.monitoringTimeline(props.records,props.baselines),[props.records,props.baselines]);
  const body=<>
    <p className={s.note}>案例资料、{timeline.entries.length} 条已开放监测记录与 {props.frames.length} 次个人已保存计算，按各自时间含义独立浏览和同屏核对。</p>
    <div hidden={!(props.embedded||expanded)}>{(props.embedded||opened)&&<EvidenceWorkspace props={props} timeline={timeline} outline={outline}
      loading={demoState.loading} error={demoState.error??null} retry={demoState.reload}/>}</div>
  </>;
  return props.embedded?<div>{body}</div>:<Card size="small" title="环境事故证据复盘" className={s.card} extra={<Button size="small" aria-expanded={expanded}
    onClick={()=>{setOpened(true);setExpanded(value=>!value);}}>{expanded?'收起复盘台':'打开复盘台'}</Button>}>{body}</Card>;
}
