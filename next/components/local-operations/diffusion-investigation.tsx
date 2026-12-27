import {useEffect,useState} from 'react';
import {Alert,Button,Input,Popconfirm,Radio,Space,Tag} from 'antd';
import type {ReplayFrame} from './diffusion-replay';
import s from '../../styles/diffusion-controlled-study.module.css';

const engine=require('../../../local/diffusion-investigation.cjs');
type Field={key:string;label:string;unit:string;editable:boolean};
type Draft=Record<string,number|null>;
export type Direction='increase'|'decrease'|'same'|'unsure';
export type PredictionContext={target:string;label:string;expectation:Direction;reason:string;reflection:string};
export type PredictionHandoff={scope:string;plannedValue:number;refs:{key:string;token:string}[];prediction:PredictionContext};
export type ConfirmedRun={scope:string;sequence:number;id:string};
type Plan={scope:string;baselineId:string;baselineToken:string;target:string;plannedValue:number;expectation:Direction;
  reason:string;sequence:number;knownIds:string[];result:{id:string;token:string;sequence:number}|null;reflection:string};
type Result={status:'empty'|'baseline-unavailable'|'result-unavailable'|'waiting'|'verified';base?:ReplayFrame;candidate?:ReplayFrame;
  metrics?:{before:number;after:number;delta:number;percent:number|null;unit:string};direction?:Direction;agreement?:'match'|'different'|'unsure'};
export const predictionDirections:Record<Direction,string>={increase:'升高',decrease:'降低',same:'不变',unsure:'暂不判断方向'};
const show=(n:number|undefined,unit:string)=>typeof n==='number'&&Number.isFinite(n)?String(n)+(unit?' '+unit:''):'未记录';
type Data={scope:string;frames:ReplayFrame[];fields:Field[];draft:Draft;baselineId?:string;target?:string;signal?:ConfirmedRun|null;readOnly:boolean;busy:boolean};

export function useInvestigation(data:Data){
  const {scope,frames,fields,draft,baselineId,target,signal,readOnly,busy}=data;
  const [stored,setStored]=useState<Plan|null>(null);
  const [expectation,setExpectation]=useState<Direction>();
  const [reason,setReason]=useState('');
  const plan:Plan|null=stored?.scope===scope?engine.confirm(stored,scope,frames,fields,signal):null;
  // Hidden workbench panels still receive confirmed model runs. Latch the
  // first exact new match, without treating selection changes as new runs.
  useEffect(()=>{
    setStored(previous=>previous?.scope===scope?engine.confirm(previous,scope,frames,fields,signal):null);
  },[scope,frames,fields,signal]);
  const candidate:Plan|null=engine.create({scope,frames,baselineId,target,fields,draft,expectation,reason,sequence:signal?.sequence??0});
  const view:Result=engine.inspect(plan,scope,frames,fields);
  const matches=!!plan&&engine.draftMatches(plan,scope,frames,fields,draft);
  return {plan,view,matches,expectation,setExpectation,reason,setReason,
    canCreate:!!candidate&&!readOnly&&!busy&&!plan,
    create:()=>{if(candidate&&!readOnly&&!busy&&!plan)setStored(candidate);},
    clear:()=>{setStored(null);setExpectation(undefined);setReason('');},
    reflect:(value:string)=>setStored(previous=>engine.reflect(engine.confirm(previous,scope,frames,fields,signal),scope,value))};
}
type Controller=ReturnType<typeof useInvestigation>;

export function InvestigationPanel({data,controller,onLocate,onRun,onCompare,onOrganize,onPrepareNote}:{
  data:Data;controller:Controller;onLocate:(key:string)=>void;onRun?:()=>void;
  onCompare:(base:ReplayFrame,candidate:ReplayFrame,target:string)=>void;onOrganize?:(base:ReplayFrame,candidate:ReplayFrame)=>void;onPrepareNote?:(handoff:PredictionHandoff)=>boolean;
}){
  const {plan,view,matches,expectation,setExpectation,reason,setReason,canCreate,create,clear,reflect}=controller;
  const [handoffFailed,setHandoffFailed]=useState(false);
  const prepareNote=()=>{
    const handoff:PredictionHandoff|null=engine.prepareHandoff(plan,data.scope,data.frames,data.fields);
    setHandoffFailed(!handoff||!onPrepareNote?.(handoff));
  };
  const field=data.fields.find(f=>f.key===(plan?.target??data.target));
  const base=data.frames.find(f=>f.id===data.baselineId);
  const blocked=data.readOnly||data.busy;
  const available=!plan&&!!field&&!!base;
  const statuses={empty:'记录预期',waiting:'等待新计算',verified:'已完成核对','baseline-unavailable':'基准不可用','result-unavailable':'结果不可用'};
  return <section className={s.investigation} aria-label="先预测，再验证">
    <div className={s.investigationHead}><div><h3>先预测，再验证</h3><p className={s.note}>围绕当前课堂模型的计算域峰值做一次自主观察，不评判预测对错，不计入成绩。</p></div>
      <Tag color={view.status==='verified'?'cyan':'default'}>{statuses[view.status]}</Tag></div>
    {!plan?<>{data.readOnly?<p className={s.note}>本实验已锁定，可以浏览原有快照，但不能建立新的事前预测。</p>:<>
      <p className={s.note}>选择固定对照组和一个已开放的变量，先在原参数表调整该变量，保持其他条件不变，再记录预期。</p>
      {available&&<div className={s.investigationMetrics}>
        <div><span>选定变量</span><strong>{field.label}</strong></div>
        <div><span>基准值</span><strong>{show(base.parameters[field.key],field.unit)}</strong></div>
        <div><span>原参数表当前值</span><strong>{typeof data.draft[field.key]==='number'?show(data.draft[field.key]!,field.unit):'待填写'}</strong></div>
      </div>}
      <div className={s.investigationForm}>
        <fieldset disabled={blocked} className={s.predictionChoices}>
          <legend>与基准计算相比，你预期图示峰值会怎样变化？</legend>
          <Radio.Group disabled={blocked} value={expectation} onChange={event=>setExpectation(event.target.value)}>
            {Object.entries(predictionDirections).map(([key,label])=><Radio key={key} value={key}>{label}</Radio>)}
          </Radio.Group>
        </fieldset>
        <label>为什么这样预期（可选）
          <Input.TextArea value={reason} onChange={event=>setReason(event.target.value)} rows={2} maxLength={engine.MAX_REASON}
            disabled={blocked} placeholder="写下你的想法，验证后再回顾。" aria-label="事前预测理由"/>
        </label>
        <Space wrap>
          {field&&<Button size="small" disabled={blocked} onClick={()=>onLocate(field.key)}>定位原参数表</Button>}
          <Button type="primary" disabled={!canCreate} onClick={create}>记录本次预测</Button>
        </Space>
        <p className={s.note}>只有原参数表相对基准恰好改变所选变量、数据完整且已选择预期时，才能记录；这不是模型输入合法性校验。</p>
      </div>
    </>}</>:<>
      <div className={s.investigationMetrics}>
        <div><span>观察变量</span><strong>{field?.label??plan.target}</strong></div>
        <div><span>计划值</span><strong>{show(plan.plannedValue,field?.unit??'')}</strong></div>
        <div><span>事前预期（峰值）</span><strong>{predictionDirections[plan.expectation]}</strong></div>
      </div>
      {plan.reason&&<p className={s.studentNote}><strong>我的预测理由：</strong>{plan.reason}</p>}
      {view.status==='baseline-unavailable'||view.status==='result-unavailable'?<Alert type="warning" message={view.status==='baseline-unavailable'?'原固定基准或变量已不可用':'用于核对的计算快照已不可用'}
        description="不再展示过期计算值，也不会自动用其他快照替换。可保留自己的笔记，或清除本次观察后重新开始。"/>:
        view.status==='waiting'?<><Alert type="info" message={data.readOnly?'实验已锁定，不能再运行新计算':matches?'计划与原参数表一致':'当前参数表已偏离本次预测'}
          description={data.readOnly?'本次预测仍保留，仅供回顾。':matches?'通过原有运行按钮成功保存一组全新且符合计划的计算后，这里将自动核对。旧快照不会被当作事后验证。':'请按原参数表恢复固定条件与计划取值；其他参数变化或错误计算不会计入核对。'}/>
          {!data.readOnly&&<Space wrap>
            {field&&<Button disabled={blocked} onClick={()=>onLocate(field.key)}>定位观察变量</Button>}
            {onRun&&<Button type="primary" disabled={blocked||!matches} onClick={onRun}>前往原模型运行按钮</Button>}
          </Space>}</>:null}
      {view.status==='verified'&&view.metrics&&view.base&&view.candidate&&<>
        <div className={s.investigationMetrics} aria-label="预测与实际计算对照">
          <div><span>基准图示峰值</span><strong>{show(view.metrics.before,view.metrics.unit)}</strong></div>
          <div><span>新计算图示峰值</span><strong>{show(view.metrics.after,view.metrics.unit)}</strong></div>
          <div><span>实际峰值变化</span><strong>{predictionDirections[view.direction!]}</strong><small>{view.metrics.delta>0?'+':''}{show(view.metrics.delta,view.metrics.unit)}</small></div>
        </div>
        <p role="status" className={s.resultNote}>{view.agreement==='match'?'这次计算方向与你的事前预期一致。':view.agreement==='different'?'这次计算方向与你的事前预期不同。可以想一想哪些模型条件影响了结果。':'你没有预设变化方向，现在可以依据这次计算写下观察。'} 仅反映这一组课堂计算，不代表真实污染风险或普遍规律。</p>
        <Space wrap>
          <Button onClick={()=>onCompare(view.base!,view.candidate!,plan.target)}>查看这一组计算对照</Button>
          {onOrganize&&<Button onClick={()=>onOrganize(view.base!,view.candidate!)}>将两次计算加入证据组织台</Button>}
        </Space>
      </>}
      <label className={s.reflection}>我的观察与还需核对的问题
        <Input.TextArea value={plan.reflection} rows={2} maxLength={engine.MAX_REFLECTION} aria-label="我的观察与还需核对的问题"
          onChange={event=>reflect(event.target.value)} placeholder="用自己的话回顾结果、局限或下一次想研究的问题。"/>
      </label>
      <Space wrap>
      {view.status==='verified'&&onPrepareNote&&<Button type="primary" onClick={prepareNote}>带着本次预测进入对照笔记</Button>}
      <Popconfirm title="清除本页的本次预测和观察笔记？" okText="清除" cancelText="保留" onConfirm={()=>{clear();setHandoffFailed(false);}}>
        <Button size="small">结束并清除本次观察</Button>
      </Popconfirm></Space>
      {view.status==='verified'&&handoffFailed&&<Alert type="warning" message="本次预测或原计算暂不可交接，未替换资料。请重新核对。"/>}
    </>}
    <p className={s.note}>仅本页保留一项观察；切换工具可继续，刷新或离开实验会清空。不会写入正式报告，也不会自动运行模型。</p>
  </section>;
}
