import {useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Button,Select,Space,Tag} from 'antd';
import type {ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import type {ObservationEvidence,MonitoringBaseline} from './lab-monitoring-reference';
import SpatialComparison,{initialSpatialView,type SpatialView} from './diffusion-spatial-comparison';
import {focusExperimentTarget} from './student-experiment-navigation';
import s from '../../styles/diffusion-parameter-sweep.module.css';

const engine=require('../../../local/diffusion-parameter-sweep.cjs');
type Field={key:string;label:string;unit:string;editable:boolean};
type Entry={frame:ReplayFrame;index:number;value:number;key:string};
type Group={key:string;value:number;entries:Entry[]};
type Ref={key:string;id:string;token:string;frame:ReplayFrame;lost?:boolean};
type Context={scope:string;base:ReplayFrame;token:string;axis:string};
type Selection={context:Context;choices:Ref[];pair:{left:Ref;right:Ref;lost:boolean}|null};
type Model={context:Context;target:string;field:Field;groups:Group[];count:number;excluded:number;unit:string};
type Metrics={before:number;after:number;delta:number|null;percent:number|null;unit:string};
type Interval={leftKey:string;rightKey:string;low:number;high:number;left:Entry|null;right:Entry|null;metrics:Metrics|null;direction:'increase'|'decrease'|'same'|null};
type Pair={left:Entry;right:Entry;metrics:Metrics};
type Selected={entry:Entry|null;status:'single'|'choose'|'chosen'|'stale'};
type Data={scope:string;frames:ReplayFrame[];baselineId?:string;target?:string;fields:Field[]};

export function useParameterSweep({scope,frames,baselineId,target,fields}:Data){
  const model:Model|null=useMemo(()=>engine.project(scope,frames,baselineId,target,fields),[scope,frames,baselineId,target,fields]);
  const [expanded,setExpanded]=useState(false);
  const [stored,setStored]=useState<Selection|null>(null);
  const selection:Selection|null=engine.current(stored,model);
  const [spatialView,setSpatialView]=useState<SpatialView>(initialSpatialView);
  useEffect(()=>{setStored(previous=>engine.current(previous,model));},[model]);
  const intervals:Interval[]=engine.intervals(model,selection,fields);
  const pair:Pair|null=engine.activePair(selection,model,fields);
  return {model,selection,intervals,pair,expanded,spatialView,setSpatialView,
    toggle:()=>setExpanded(value=>!value),
    select:(group:string,id:string)=>setStored(previous=>engine.select(previous,model,group,id)),
    openPair:(left:string,right:string)=>setStored(previous=>engine.openPair(previous,model,left,right,fields)),
    closePair:()=>setStored(previous=>engine.closePair(previous,model))};
}
type Controller=ReturnType<typeof useParameterSweep>;
const param=(value:number,unit:string)=>String(value)+(unit?' '+unit:'');
const display=(n:number,unit:string)=>String(Number(n.toPrecision(7)))+(unit?' '+unit:'');
const delta=(n:number|null,unit:string)=>n===null?'不可计算':(n>0?'+':'')+display(n,unit);
const directions={increase:'峰值升高',decrease:'峰值降低',same:'峰值相同'} as const;

export default function DiffusionParameterSweep({controller,field,scenario,landmarks,records,baselines,phaseName,version,onLocateLandmark,onOrganize}:{
  controller:Controller;field:Field;scenario:Scenario;landmarks:Landmark[];records?:ObservationEvidence[];baselines?:MonitoringBaseline[];
  phaseName?:string;version?:number;onLocateLandmark?:(id:string)=>void;onOrganize?:(base:ReplayFrame,candidate:ReplayFrame)=>void;
}){
  const {model,selection,intervals,pair,expanded,toggle,select,openPair,closePair,spatialView,setSpatialView}=controller;
  const comparisonRef=useRef<HTMLElement>(null);
  const [focusRequested,setFocusRequested]=useState(false);
  useEffect(()=>{
    if(!focusRequested)return;
    if(expanded&&pair)focusExperimentTarget(comparisonRef.current);
    setFocusRequested(false);
  },[focusRequested,expanded,pair?.left.frame.id,pair?.right.frame.id]);
  const frameName=(entry:Entry)=>`快照 ${entry.index+1} · ${entry.frame.id}`;
  const open=(interval:Interval)=>{
    if(!interval.metrics)return;
    openPair(interval.leftKey,interval.rightKey);setFocusRequested(true);
  };
  return <section className={s.region} aria-label="多次实验相邻取值对照">
    <div className={s.header}>
      <div><h4>多次实验 · 相邻取值对照</h4><p className={s.note}>以当前固定条件为准，逐段观察实际保存的 {field.label} 与图示峰值变化。</p></div>
      <Button size="small" onClick={toggle} aria-expanded={expanded}>{expanded?'收起取值对照':'展开取值对照'}</Button>
    </div>
    {expanded&&(engine.isAngular(field)?<Alert type="info" message="该变量为角度，具有周期性" description="请使用原散点图及空间图层核对角度影响；此处不把角度按线性相邻区间解释。"/>:
      !model?<Alert type="warning" message="原固定基准或观察变量不可用于取值对照" description="请在上方重新选择有效基准和开放变量。"/>:<>
        <div className={s.summary}>
          <Tag color="cyan">{model.groups.length} 个实际取值 · {model.count} 次原计算</Tag>
          <span className={s.note}>{model.excluded} 次其他条件或无效快照未纳入</span>
        </div>
        <p className={s.note}>按原参数数值从小到大排列，不是运行顺序。同一取值的多次计算分别保留；只有明确选择其中一次，才产生相邻两项的差值。</p>
        <div className={s.groups} role="group" aria-label="各取值的已保存快照">
          {model.groups.map(group=>{
            const choice:Selected=engine.selected(group,selection,model);
            return <div key={group.key} className={s.group}>
              <div className={s.groupHead}><strong>{param(group.value,field.unit)}</strong><span>{group.entries.length} 次计算</span></div>
              {(group.entries.length>1||choice.status==='stale')&&<label className={s.field}>选择该取值的原快照<Select showSearch optionFilterProp="label"
                aria-label={`选择取值 ${param(group.value,field.unit)} 的原快照`} value={choice.entry?.frame.id}
                placeholder={choice.status==='stale'?'原选择失效，请明确重选':'多次计算，请明确选择'}
                options={group.entries.map(entry=>({value:entry.frame.id,label:frameName(entry)+' · '+display(entry.frame.result.maximum,model.unit)}))}
                onChange={id=>select(group.key,id)}/></label>}
              {choice.entry?<div className={s.readout}><span>{frameName(choice.entry)}</span><strong>{display(choice.entry.frame.result.maximum,model.unit)}</strong><span>图示计算峰值</span></div>:
                <p className={s.note}>{choice.status==='stale'?'原快照已不在有效范围，不自动替换。':'请选择原快照；不会平均或默认选最新一次。'}</p>}
            </div>;
          })}
        </div>
        {!intervals.length?<Alert type="info" message="目前只有一个有效取值" description="可继续使用原参数表，在保持其他条件不变时完成另一组允许的计算。这里不会补造未计算的取值。"/>:<>
          <div className={s.header}><strong>相邻区间的原结果变化（高取值 − 低取值）</strong><span className={s.note}>{intervals.filter(interval=>interval.metrics).length} / {intervals.length} 段可对照</span></div>
          <div className={s.intervals} role="group" aria-label="相邻取值区间">
            {intervals.map(interval=>{
              const active=pair?.left.key===interval.leftKey&&pair?.right.key===interval.rightKey;
              return <div key={JSON.stringify([interval.leftKey,interval.rightKey])} data-active={!!active} className={s.interval}>
                <div className={s.intervalValues}><strong>{param(interval.low,field.unit)} → {param(interval.high,field.unit)}</strong>
                  {interval.metrics?<span>{display(interval.metrics.before,model.unit)} → {display(interval.metrics.after,model.unit)}</span>:<span>等待两项明确的原计算</span>}</div>
                {interval.metrics&&interval.direction?<div className={s.change}>
                  <Tag color={interval.direction==='same'?'default':'cyan'}>{directions[interval.direction]}</Tag>
                  <strong>{delta(interval.metrics.delta,model.unit)}</strong>
                  <span className={s.note}>{interval.metrics.percent===null?'不计算相对变化率':`相对变化 ${delta(interval.metrics.percent,'%')}`}</span>
                </div>:<p className={s.note}>先在相应取值下选择原快照。</p>}
                <Button size="small" type={active?'primary':'default'} disabled={!interval.metrics} aria-pressed={!!active} onClick={()=>open(interval)}>查看此区间的原图层</Button>
              </div>;
            })}
          </div>
        </>}
        {selection?.pair&&!pair&&<Alert type="warning" message="原区间的快照已失效或不再相邻，未替换任何计算" action={<Button size="small" onClick={closePair}>清除原区间</Button>}/>}
        {pair&&<section ref={comparisonRef} tabIndex={-1} className={s.comparison} aria-label="所选相邻取值的原图层">
          <div className={s.header}><strong>{param(pair.left.value,field.unit)} 与 {param(pair.right.value,field.unit)} 的原图层</strong><Button size="small" onClick={closePair}>收起图层</Button></div>
          <p className={s.note}>A · 较低取值：{frameName(pair.left)}；B · 较高取值：{frameName(pair.right)}。固定原工作台基准仍不变。</p>
          <SpatialComparison base={pair.left.frame} candidate={pair.right.frame} scenario={scenario} landmarks={landmarks}
            records={records} baselines={baselines} phaseName={phaseName} version={version}
            view={spatialView} onChange={setSpatialView} onLocateLandmark={onLocateLandmark}/>
          {onOrganize&&<Space wrap><Button onClick={()=>onOrganize(pair.left.frame,pair.right.frame)}>将此区间的两次计算加入证据组织台</Button></Space>}
        </section>}
        <p className={s.note}>差值和方向仅代表相邻已保存取值的原计算结果；不拟合、不插值，不推断连续走势、实际污染风险或最佳参数。</p>
      </>)}
  </section>;
}
