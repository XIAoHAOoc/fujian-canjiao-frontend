import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Card, Select, Tag } from 'antd';
import { BarChartOutlined, ExperimentOutlined } from '@ant-design/icons';
import type { ReplayFrame } from './diffusion-replay';
import SpatialComparison, {initialSpatialView,type SpatialView} from './diffusion-spatial-comparison';
import type {ObservationEvidence,MonitoringBaseline} from './lab-monitoring-reference';
import type { Landmark, Scenario } from './diffusion-lab-map';
import s from '../../styles/diffusion-controlled-study.module.css';
import {InvestigationPanel,useInvestigation,type ConfirmedRun,type PredictionHandoff} from './diffusion-investigation';
import DiffusionParameterMatrix,{useParameterMatrix} from './diffusion-parameter-matrix';
import DiffusionParameterSweep,{useParameterSweep} from './diffusion-parameter-sweep';
import {focusExperimentTarget} from './student-experiment-navigation';

const engine=require('../../../local/diffusion-controlled-study.cjs');
type Field={key:string;label:string;unit:string;editable:boolean};
type Values=Record<string,number|null>;
type Status='baseline'|'controlled'|'unchanged'|'threshold'|'multiple'|'other'|'incompatible'|'invalid'|'unavailable';
type Check={status:Status;changed:string[]};
type Row=Check&{frame:ReplayFrame;index:number};
type Study={baseline:ReplayFrame;rows:Row[];eligible:Row[]};
type Point={id:string;index:number;status:Status;value:number;maximum:number;x:number;y:number};
type Plot={unit:string;upper:number;min:number;max:number;points:Point[]};
type Props={frames:ReplayFrame[];scenario:Scenario;landmarks:Landmark[];fields:Field[];draft:Values;
  readOnly:boolean;busy:boolean;onLocate:(key:string)=>void;investigationScope?:string;confirmedRun?:ConfirmedRun|null;
  onRunLocate?:()=>void;onOrganize?:(base:ReplayFrame,candidate:ReplayFrame)=>void;onPrepareNote?:(handoff:PredictionHandoff)=>boolean;
  records?:ObservationEvidence[];baselines?:MonitoringBaseline[];phaseName?:string;version?:number;onLocateLandmark?:(id:string)=>void};
const labels:Record<Status,string>={baseline:'固定对照组',controlled:'仅目标变量变化',unchanged:'参数相同',threshold:'阈值口径不同',
  multiple:'多项参数变化',other:'改变了其他变量',incompatible:'模型、版本或单位不同',invalid:'参数不完整或字段不同',unavailable:'无法核对'};
const fmt=(n:number|null|undefined)=>typeof n==='number'&&Number.isFinite(n)?
  Number(n.toPrecision(7)).toLocaleString('zh-CN',{maximumSignificantDigits:7,useGrouping:false}):'未记录';
const value=(n:number|null|undefined,unit?:string)=>fmt(n)+(unit&&typeof n==='number'&&Number.isFinite(n)?' '+unit:'');
const paramValue=(n:number|null|undefined,unit?:string)=>typeof n==='number'&&Number.isFinite(n)?String(n)+(unit?' '+unit:''):'未记录';
const signed=(n:number|null,unit:string)=>n==null?'不可计算':(n>0?'+':'')+value(n,unit);
const pos=(v:number)=>Math.max(0,Math.min(1,v))*100+'%';
const statusColor=(status:Status)=>status==='controlled'?'cyan':status==='baseline'?'blue':status==='unchanged'?'default':'gold';

function ComparisonPlot({plot,field,selected,onChoose}:{plot:Plot;field:Field;selected?:string;onChoose:(id:string)=>void}){
  return <section className={s.plotCard} aria-label="控制变量计算散点图">
    <div className={s.chartHeading}><strong>变量取值与图示计算峰值</strong><span>纵轴：{plot.unit}</span></div>
    <div className={s.chart}>
      <div className={s.yAxis}><span>{fmt(plot.upper)}</span><span>{fmt(plot.upper/2)}</span><span>0</span></div>
      <div className={s.plotArea}><div className={s.plot} role="group" aria-label="已保存的同条件计算结果">
        {plot.points.map(p=>{
          const title=`快照 ${p.index+1} · ${field.label} ${paramValue(p.value,field.unit)} · 峰值 ${value(p.maximum,plot.unit)}`;
          const style={left:pos(p.x),top:pos(p.y)};
          return p.status==='baseline'?<span key={p.id} className={s.baseDot} style={style} title={'基准 · '+title} role="img" aria-label={'基准 · '+title}/>:
            <button key={p.id} type="button" className={s.dot} style={style} aria-label={title} title={title}
              aria-pressed={selected===p.id} onClick={()=>onChoose(p.id)}/>;
        })}
      </div></div>
      <div className={s.xAxis}><span>{paramValue(plot.min,field.unit)}</span><span>{plot.min===plot.max?'':paramValue(plot.max,field.unit)}</span></div>
      <div className={s.axisLabel}>{field.label}{field.unit?`（${field.unit}）`:''}</div>
    </div>
    <div className={s.legend}><span><i className={s.baseKey}/>固定对照组</span><span><i className={s.matchKey}/>只改变目标变量</span><span>黄色边线：所选快照</span></div>
    <p className={s.note}>每个点都是一次已保存计算，不拟合、不插值。重叠结果可在列表中逐条选择。{field.key==='windFrom'?'来向角度具有周期性；横轴显示输入角度，不代表实际方向间距。':''}</p>
  </section>;
}

export function ControlledWorkspace({frames,scenario,landmarks,fields,draft,readOnly,busy,onLocate,investigationScope,confirmedRun,onRunLocate,onOrganize,onPrepareNote,records,baselines,phaseName,version,onLocateLandmark,active=true}:Props&{active?:boolean}){
  const available:Field[]=useMemo(()=>engine.variables(fields),[fields]);
  const [baselineId,setBaselineId]=useState<string>(()=>frames[0]?.id);
  const [target,setTarget]=useState<string>(()=>available[0]?.key);
  const [candidateId,setCandidateId]=useState<string>();
  const baseline=frames.find(f=>f.id===baselineId);
  const field=available.find(f=>f.key===target);
  const study:Study|null=useMemo(()=>baseline&&field?engine.buildStudy(frames,baseline.id,field.key,fields):null,[frames,baseline,field,fields]);
  const selected=candidateId?study?.eligible.find(row=>row.frame.id===candidateId):study?.eligible.at(-1);
  const fixed=baseline&&field?Object.entries(baseline.parameters).filter(([key])=>key!==field.key):[];
  const label=(key:string)=>fields.find(f=>f.key===key)?.label??key;
  const unit=(key:string)=>fields.find(f=>f.key===key)?.unit??'';
  const chooseBaseline=(id:string)=>{setBaselineId(id);setCandidateId(undefined);};
  const chooseVariable=(id:string)=>{setTarget(id);setCandidateId(undefined);};
  const compare=study&&selected?engine.pairMetrics(study.baseline,selected.frame,target,fields):null;
  const [spatialView,setSpatialView]=useState<SpatialView>(initialSpatialView);
  const plot:Plot|null=study?engine.plotStudy(study,target):null;
  const draftCheck:Check|null=study&&!readOnly?engine.checkDraft(study.baseline,draft,target,fields):null;
  const investigationData={scope:investigationScope??'',frames,fields,draft,baselineId,target,signal:confirmedRun,readOnly,busy};
  const investigation=useInvestigation(investigationData);
  const matrix=useParameterMatrix({scope:investigationScope??'',frames,baselineId,fields});
  const sweep=useParameterSweep({scope:investigationScope??'',frames,baselineId,target,fields});
  const pairRef=useRef<HTMLElement>(null);
  const investigationRef=useRef<HTMLDivElement>(null);
  const isPredictionPair=investigation.view.status==='verified'&&investigation.plan?.target===target&&
    investigation.view.base?.id===baseline?.id&&investigation.view.candidate?.id===selected?.frame.id;
  const [focusPair,setFocusPair]=useState(false);
  useEffect(()=>{
    if(!active||!focusPair)return;
    setFocusPair(false);
    pairRef.current?.focus({preventScroll:true});
    pairRef.current?.scrollIntoView({block:'start'});
  },[active,focusPair]);
  const snapshot=(f:ReplayFrame,i:number)=>`快照 ${i+1} · ${value(f.result.maximum,f.result.unit)}${i===frames.length-1?' · 最近保存':''}`;
  if(!active)return null;
  if(!available.length&&!investigation.plan)return <Alert type="info" message="当前阶段没有可用于单变量对照的已开放物理模型参数。" description="仍可利用原有计算快照回放和模型地图查看结果；课堂阈值不会作为物理变化量。"/>;
  return <div className={s.workspace}>
    <div className={s.selects}>
      <label>固定对照组<Select showSearch optionFilterProp="label" aria-label="选择固定对照组" value={baseline?.id} placeholder="选择已保存快照"
        options={frames.map((f,i)=>({value:f.id,label:snapshot(f,i)+(field?" · "+field.label+" "+paramValue(f.parameters[field.key],field.unit):"")}))} onChange={chooseBaseline}/></label>
      <label>观察变量<Select aria-label="选择观察变量" value={field?.key} placeholder="选择已开放参数"
        options={available.map(f=>({value:f.key,label:`${f.label}${f.unit?'（'+f.unit+'）':''}`}))} onChange={chooseVariable}/></label>
    </div>
    {investigationScope&&<div ref={investigationRef} tabIndex={-1} aria-label="预测与个人观察"><InvestigationPanel data={investigationData} controller={investigation}
      onLocate={onLocate} onRun={onRunLocate} onOrganize={onOrganize} onPrepareNote={onPrepareNote}
      onCompare={(base,candidate,variable)=>{
        setBaselineId(base.id);setTarget(variable);setCandidateId(candidate.id);setFocusPair(true);
      }}/></div>}
    {!baseline?<Alert type="warning" message="固定基准已不在本页保留的快照中" description="请选择仍可访问的已保存计算作为新的对照组。不会悄悄替换原基准。"/>:!field?<Alert type="info" message="请选择仍在本阶段开放的观察变量"/>:!study?
    <Alert type="warning" message="所选基准或观察变量的记录口径无法核对，请重新选择。"/>:<>
      <div className={s.baseline}>
        <div className={s.baselineSummary}><div><small>固定对照组</small><strong>{snapshot(baseline,frames.indexOf(baseline))}</strong><span>{baseline.result.input.model} · {baseline.result.source.version}</span></div>
          <div><small>{field.label}的基准取值</small><strong>{paramValue(baseline.parameters[target],field.unit)}</strong></div>
          <div><small>符合单变量条件的其他快照</small><strong>{study.eligible.length} / {Math.max(0,frames.length-1)}</strong></div></div>
        <details className={s.fixed}><summary>核对固定条件（{fixed.length} 项）</summary><div className={s.fixedGrid}>
          {fixed.map(([key,n])=><div key={key}><span>{label(key)}{key==='level'?'（固定阈值）':''}</span><strong>{paramValue(n,unit(key))}</strong></div>)}
        </div></details>
      </div>
      {draftCheck&&<section className={s.draft} aria-label="待运行参数的控制变量核对">
        <div className={s.draftHead}><div><strong>参数表实时核对</strong><p className={s.note}>相对于固定对照组检查当前参数表；不是已计算结果，不代替原有输入校验。</p></div>
          <Tag color={statusColor(draftCheck.status)}>{labels[draftCheck.status]}</Tag></div>
        {draftCheck.changed.length>0&&<div className={s.changes}>{draftCheck.changed.map(key=><div key={key}><span>{label(key)}</span><span>{paramValue(baseline.parameters[key],unit(key))}</span><span aria-hidden="true">→</span><strong>{paramValue(draft[key],unit(key))}</strong></div>)}</div>}
        <p className={s.note}>{draftCheck.status==='controlled'?'参数差异符合单变量条件，可在原参数表按既有流程运行并查看新快照。':
          draftCheck.status==='unchanged'?'参数表与基准相同。改变目标变量后再核对其余条件。':
          draftCheck.status==='invalid'?'尚有参数未填写或字段口径不同，不能确认单变量条件。':
          '当前还未符合单变量条件，请先核对固定条件和目标变量。'}</p>
        <Button size="small" disabled={busy} onClick={()=>onLocate(target)}>定位原参数表中的观察变量</Button>
      </section>}
      <section className={s.records} aria-label="计算快照条件核对">
        <div className={s.chartHeading}><strong>计算快照条件核对</strong><span>默认查看最近的符合条件快照</span></div>
        <div className={s.tableWrap}><table className={s.table}>
          <thead><tr><th scope="col">快照</th><th scope="col">{field.label}</th><th scope="col">图示峰值</th><th scope="col">条件核对</th></tr></thead>
          <tbody>{study.rows.map(({frame,index,status,changed})=><tr key={frame.id} data-status={status} data-selected={selected?.frame.id===frame.id}>
            <th scope="row">{status==='controlled'?<button type="button" aria-pressed={selected?.frame.id===frame.id} onClick={()=>setCandidateId(frame.id)}>快照 {index+1}</button>:`快照 ${index+1}`}
              {frame.id===frames.at(-1)?.id&&<small>最近保存</small>}</th>
            <td>{paramValue(frame.parameters[target],field.unit)}</td><td>{value(frame.result.maximum,frame.result.unit)}</td>
            <td><Tag color={statusColor(status)}>{labels[status]}</Tag>{changed.length>0&&<small>{changed.map(label).join('、')}</small>}</td>
          </tr>)}</tbody>
        </table></div>
        {candidateId&&!selected&&<Alert type="info" message="原所选实验组已不在当前可比较记录中，请从列表另行选择。"/>}
        {study.eligible.length===0&&<p className={s.note}>尚无符合条件的实验组。{readOnly?'当前为只读状态，只能浏览已经保存的计算。':'使用原有参数表完成另一组允许的计算后，新快照将自动纳入核对。'}</p>}
      </section>
      {plot&&study.eligible.length>0&&<ComparisonPlot plot={plot} field={field} selected={selected?.frame.id} onChoose={setCandidateId}/>}
      {investigationScope&&<DiffusionParameterSweep controller={sweep} field={field} scenario={scenario} landmarks={landmarks}
        records={records} baselines={baselines} phaseName={phaseName} version={version} onLocateLandmark={onLocateLandmark} onOrganize={onOrganize}/>}
      {selected&&compare&&<section ref={pairRef} tabIndex={-1} className={s.pair} aria-label="基准与实验组对照">
        <div className={s.chartHeading}><strong>查看所选实验组：快照 {selected.index+1}</strong><span>仅 {field.label} 与基准不同</span></div>
        {investigationScope&&isPredictionPair&&<Button size="small" onClick={()=>focusExperimentTarget(investigationRef.current)}>返回本次预测与观察</Button>}
        <div className={s.metrics}>
          <div><span>观察变量</span><strong>{paramValue(baseline.parameters[target],field.unit)} → {paramValue(selected.frame.parameters[target],field.unit)}</strong></div>
          <div><span>图示峰值</span><strong>{value(compare.before,compare.unit)} → {value(compare.after,compare.unit)}</strong></div>
          <div><span>图示峰值差（实验组－基准）</span><strong>{signed(compare.delta,compare.unit)}</strong><small>{compare.percent==null?'基准为零或计算口径不支持百分比':`相对变化 ${signed(compare.percent,'%')}`}</small></div>
        </div>
        <SpatialComparison base={baseline} candidate={selected.frame} scenario={scenario} landmarks={landmarks}
          records={records} baselines={baselines} phaseName={phaseName} version={version}
          view={spatialView} onChange={setSpatialView} onLocateLandmark={onLocateLandmark}/>
      </section>}
      <DiffusionParameterMatrix controller={matrix} fields={fields} scenario={scenario} landmarks={landmarks} records={records} baselines={baselines}
        onCompare={(base,candidate,variable)=>{setBaselineId(base.id);setTarget(variable);setCandidateId(candidate.id);setFocusPair(true);}}/>
      <p className={s.note}>仅浏览当前课堂、当前阶段已成功保存的快照。浓度单位、模型版本、课堂阈值和所有非目标参数必须一致；本工作台不会修改正式参数、作答、评分或报告。</p>
    </>}
  </div>;
}

export default function DiffusionControlledStudy(props:Props){
  const [open,setOpen]=useState(false);
  if(!props.frames.length)return null;
  return <Card className={s.card} title={<span className={s.heading}><ExperimentOutlined/> 控制变量实验工作台</span>}
    extra={<Button size="small" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'收起':'打开工作台'}</Button>}>
    {!open&&<div className={s.summary}><BarChartOutlined/><div><strong>{props.frames.length} 个已保存的计算快照</strong><p>固定一组对照条件，选择一个课堂已开放的变量，核对每次计算是否符合单变量条件。</p></div></div>}
    <ControlledWorkspace {...props} active={open}/>
  </Card>;
}
