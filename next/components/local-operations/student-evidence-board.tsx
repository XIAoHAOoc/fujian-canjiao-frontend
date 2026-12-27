import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alert, Button, Card, Checkbox, Input, Popconfirm, Select, Tag } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, PlusOutlined } from '@ant-design/icons';
import type { ObservationEvidence, MonitoringBaseline } from './lab-monitoring-reference';
import type { ReplayFrame } from './diffusion-replay';
import type {PredictionContext} from './diffusion-investigation';
import s from '../../styles/student-evidence-board.module.css';
import StudentExplorationNotebook from './student-exploration-notebook';
import {focusExperimentTarget} from './student-experiment-navigation';
import type {DetailNavigation,NoteReturnRequest,OpenNoteSource,OpenNotePair,DescribeNotePair} from './student-exploration-source-link';

const engine=require('../../../local/student-evidence-board.cjs');
const investigationEngine=require('../../../local/diffusion-investigation.cjs');
type Kind='case'|'parameter'|'reading'|'monitoring'|'calculation';
type Role='unassigned'|'basis'|'observation'|'model'|'limit';
type Reference={key:string;token:string};
export type EvidenceBoardRequest={scope:string;sequence:number;refs:Reference[];prediction?:PredictionContext;predictionSource?:{scope:string;plannedValue:number}};
export type Evidence=Reference&{kind:Kind;title:string;source:string;sourceKnown:boolean;version:string;details:{label:string;value:string}[];boundary:string};
type Catalog={entries:Evidence[];excluded:number};
type BoardItem=Reference&{id:number;role:Role;note:string;sourceChecked:boolean;boundaryChecked:boolean};
type BoardState={nextId:number;items:BoardItem[];notice:{code:'added'|'duplicate'|'full'|'stale'|'invalid';added:number}|null};
export type Row={item:BoardItem;evidence:Evidence|null};
type Props={scope:string;request?:EvidenceBoardRequest|null;predictionScope?:string|null;onOpenSource?:OpenNoteSource;onOpenPair?:OpenNotePair;describePair?:DescribeNotePair;returnNavigation?:DetailNavigation<NoteReturnRequest>;
  phaseName:string;version:number;caseVersion:string;plan:{fields:{key:string;label:string;value:string;source:string}[]};
  fields:{key:string;label:string;unit:string;value:number;source:string;editable:boolean}[];
  readings:{id:string;category:string;title:string;version:number;source:string;url?:string;fields:{key:string;label:string;value:string}[]}[];
  records:ObservationEvidence[];baselines:MonitoringBaseline[];frames:ReplayFrame[];pending:boolean;
  embedded?:boolean;locked?:boolean;onLocate?:(target:'basis'|'conclusion')=>void};
const kinds:Record<Kind,string>={case:'阶段案例资料',parameter:'发布参数及来源',reading:'指定阅读资料',monitoring:'监测记录',calculation:'个人计算快照'};
const colors:Record<Kind,string>={case:'default',parameter:'purple',reading:'blue',monitoring:'cyan',calculation:'gold'};
const roles:Record<Role,string>={unassigned:'待标注',basis:'背景或参数依据',observation:'监测现象',model:'模型结果',limit:'局限或待核对'};
const roleOptions=Object.entries(roles).map(([value,label])=>({value,label}));
const noticeText=(notice:NonNullable<BoardState['notice']>)=>{
  switch(notice.code){
    case 'added':return '已加入 '+notice.added+' 条证据，待你自行标注用途和解读。';
    case 'duplicate':return '所选证据已在板上，保留现有顺序和笔记。';
    case 'full':return '证据板最多 '+engine.MAX_CARDS+' 条。未部分加入，请先移除不再需要的卡片。';
    case 'stale':return '所选资料已失效或超出保留范围，未加入任何新证据。请重新选择。';
    default:return '未取得有效证据引用，请重新选择。';
  }
};

function SourceFacts({evidence,full=false}:{evidence:Evidence;full?:boolean}){
  return <div className={s.sourceFacts}>
    <div className={s.provenance}><span>来源：{evidence.source}</span><span>{evidence.version}</span>
      {!evidence.sourceKnown&&<Tag color="orange">来源缺失或未明确记录</Tag>}</div>
    <details className={s.details} open={full||undefined}>
      <summary>查看原始资料和参数</summary>
      <dl>{evidence.details.map((item,i)=><div key={i}><dt>{item.label}</dt><dd>{item.value||'未记录'}</dd></div>)}</dl>
    </details>
    <p className={s.boundary}>{evidence.boundary}</p>
  </div>;
}

function SourcePicker({catalog,state,onAdd}:{catalog:Catalog;state:BoardState;onAdd:(refs:Reference[])=>void}){
  const [kind,setKind]=useState<Kind|'all'>('all');
  const [selected,setSelected]=useState<Reference|null>(null);
  const filtered=kind==='all'?catalog.entries:catalog.entries.filter(entry=>entry.kind===kind);
  const entry=filtered.find(item=>item.key===selected?.key&&item.token===selected.token);
  const onBoard=!!entry&&state.items.some(item=>item.key===entry.key&&item.token===entry.token);
  const kindOptions=[{value:'all',label:'全部资料（'+catalog.entries.length+'）'},...Object.entries(kinds).map(([value,label])=>({
    value,label:label+'（'+catalog.entries.filter(item=>item.kind===value).length+'）'
  }))];
  return <section className={s.picker} aria-label="选择已有证据">
    <h4>选择证据</h4>
    <div className={s.selectors}>
      <label className={s.field}><span>资料类别</span><Select aria-label="证据资料类别" value={kind} options={kindOptions}
        onChange={value=>{setKind(value as Kind|'all');setSelected(null);}}/></label>
      <label className={s.field}><span>已有资料</span><Select aria-label="选择已有证据" showSearch optionFilterProp="label" value={entry?.key}
        disabled={!filtered.length} placeholder={selected&&!entry?'原资料已变化，请重新选择':'请选择，不自动收录'}
        options={filtered.map(item=>({value:item.key,label:item.title+' · '+item.version+(state.items.some(row=>row.key===item.key&&row.token===item.token)?' · 已加入':'' )}))}
        onChange={value=>{const next=filtered.find(item=>item.key===value);setSelected(next?{key:next.key,token:next.token}:null);}}/></label>
    </div>
    {entry?<div className={s.preview}>
      <div className={s.heading}><strong>{entry.title}</strong><Tag color={colors[entry.kind]}>{kinds[entry.kind]}</Tag></div>
      <SourceFacts evidence={entry}/>
      <Button icon={<PlusOutlined/>} type="primary" disabled={onBoard||state.items.length>=engine.MAX_CARDS}
        onClick={()=>onAdd([{key:entry.key,token:entry.token}])}>{onBoard?'已加入证据板':'加入证据板'}</Button>
    </div>:<p className={s.note}>{catalog.entries.length?(selected?'原选资料已不在当前有效范围。':'先查看来源、版本与适用边界，再明确加入。'):'当前暂无可组织的已开放有效资料或个人已保存计算。'}</p>}
    {catalog.excluded>0&&<p className={s.note}>已排除 {catalog.excluded} 条无效或冲突资料，不补造内容。</p>}
  </section>;
}

function EvidenceCard({id,row,index,total,onEdit,onMove,onRemove}:{id:string;row:Row;index:number;total:number;
  onEdit:(id:number,patch:Partial<Pick<BoardItem,'role'|'note'|'sourceChecked'|'boundaryChecked'>>)=>void;
  onMove:(id:number,direction:-1|1)=>void;onRemove:(id:number)=>void}){
  const {item,evidence}=row;
  return <li id={id} tabIndex={-1} className={s.item} data-kind={evidence?.kind??'stale'}>
    <div className={s.heading}>
      <div className={s.itemTitle}><span className={s.order}>{index+1}</span>
        <div><strong>{evidence?.title??'原证据已不可用'}</strong>
          <div>{evidence?<Tag color={colors[evidence.kind]}>{kinds[evidence.kind]}</Tag>:<Tag color="orange">引用失效</Tag>}</div></div>
      </div>
      <div className={s.itemActions}>
        <Button size="small" icon={<ArrowUpOutlined/>} disabled={index===0} aria-label={'上移第 '+(index+1)+' 条证据'} onClick={()=>onMove(item.id,-1)}>上移</Button>
        <Button size="small" icon={<ArrowDownOutlined/>} disabled={index===total-1} aria-label={'下移第 '+(index+1)+' 条证据'} onClick={()=>onMove(item.id,1)}>下移</Button>
        <Popconfirm title="移除这条证据及其单卡笔记？有关对照探索笔记将保留文字并标记引用失效。" okText="移除" cancelText="取消" onConfirm={()=>onRemove(item.id)}>
          <Button size="small" aria-label={'移除第 '+(index+1)+' 条证据'}>移除</Button>
        </Popconfirm>
      </div>
    </div>
    {evidence?<SourceFacts evidence={evidence}/>:<Alert type="warning" showIcon message="原资料已变更、撤回或快照超出保留范围"
      description="不显示旧资料原值，不沿用失效的核对标记。你自行写下的本页笔记仍可查看；如需新资料请重新选择。"/>}
    <label className={s.field}><span>我赋予这条证据的用途</span><Select aria-label={'第 '+(index+1)+' 条证据用途'}
      value={item.role} options={roleOptions} onChange={value=>onEdit(item.id,{role:value as Role})}/></label>
    <label className={s.field}><span>我的解读或待核对问题</span>
      <Input.TextArea aria-label={'第 '+(index+1)+' 条证据笔记'} rows={3} maxLength={engine.MAX_NOTE} showCount
        value={item.note} placeholder="这条资料能支持什么？还缺少哪些条件？请用自己的话记录。"
        onChange={event=>onEdit(item.id,{note:event.target.value})}/></label>
    {evidence&&<div className={s.checks} role="group" aria-label={'第 '+(index+1)+' 条证据自查'}>
      <Checkbox checked={item.sourceChecked} onChange={event=>onEdit(item.id,{sourceChecked:event.target.checked})}>
        {evidence.sourceKnown?'我已核对原来源与版本':'我已注意来源缺失及现有版本'}
      </Checkbox>
      <Checkbox checked={item.boundaryChecked} onChange={event=>onEdit(item.id,{boundaryChecked:event.target.checked})}>我已考虑适用条件和局限</Checkbox>
    </div>}
  </li>;
}

export function EvidenceBoardPanel({scope,catalog,state,onState,pending,locked,onLocate,request,predictionAvailable,onOpenSource,onOpenPair,describePair,returnNavigation}:{scope:string;catalog:Catalog;request?:EvidenceBoardRequest|null;predictionAvailable?:boolean;onOpenSource?:OpenNoteSource;onOpenPair?:OpenNotePair;describePair?:DescribeNotePair;returnNavigation?:DetailNavigation<NoteReturnRequest>;state:BoardState;
  onState:(update:(previous:BoardState)=>BoardState)=>void;pending:boolean;locked?:boolean;onLocate?:Props['onLocate']}){
  const rows:Row[]=useMemo(()=>engine.view(state,catalog.entries),[state,catalog.entries]);
  const prefix=useId(),notebookId=prefix+'-exploration-notebook';
  const cardId=(id:number)=>prefix+'-evidence-card-'+id;
  const counts=engine.summary(state,catalog.entries);
  const add=(refs:Reference[])=>onState(previous=>engine.addSources(previous,refs,catalog.entries));
  return <div className={s.workspace}>
    <SourcePicker catalog={catalog} state={state} onAdd={add}/>
    {state.notice&&<Alert type={state.notice.code==='added'?'success':state.notice.code==='duplicate'?'info':'warning'} message={noticeText(state.notice)} banner={false}/>}
    <StudentExplorationNotebook key={scope} id={notebookId} scope={scope} rows={rows} request={request} predictionAvailable={predictionAvailable} onOpenSource={onOpenSource} onOpenPair={onOpenPair} describePair={describePair} returnNavigation={returnNavigation}
      renderFacts={evidence=><SourceFacts evidence={evidence} full={evidence.kind==='monitoring'||evidence.kind==='calculation'}/>}
      onLocateCard={id=>focusExperimentTarget(document.getElementById(cardId(id)))}/>
    <section className={s.board} aria-label="我的证据组织板">
      <div className={s.heading}><h4>我的证据板 ({rows.length}/{engine.MAX_CARDS})</h4>
        <div className={s.itemActions}><Button size="small" onClick={()=>focusExperimentTarget(document.getElementById(notebookId))}>返回探索笔记</Button>
        <Popconfirm title="清空全部证据卡和单卡笔记？对照探索笔记暂存文字保留，原引用将失效。" okText="清空" cancelText="取消" onConfirm={()=>onState(engine.clear)}>
          <Button size="small" disabled={!rows.length}>清空证据板</Button>
        </Popconfirm></div>
      </div>
      <div className={s.summary}>
        <div><strong>{counts.active}</strong><span>可查阅证据</span></div>
        <div><strong>{counts.labelled}</strong><span>已标注用途</span></div>
        <div><strong>{counts.notes}</strong><span>有本人笔记</span></div>
        <div><strong>{counts.stale}</strong><span>已失效引用</span></div>
      </div>
      <div className={s.tags}>{Object.entries(kinds).filter(([kind])=>counts.counts[kind]>0).map(([kind,label])=>
        <Tag key={kind} color={colors[kind as Kind]}>{label} {counts.counts[kind]}</Tag>)}</div>
      {rows.length>0?<ol className={s.list}>
        {rows.map((row,index)=><EvidenceCard key={row.item.id} id={cardId(row.item.id)} row={row} index={index} total={rows.length}
          onEdit={(id,patch)=>onState(previous=>engine.edit(previous,id,patch,catalog.entries))}
          onMove={(id,direction)=>onState(previous=>engine.move(previous,id,direction))}
          onRemove={id=>onState(previous=>engine.remove(previous,id))}/>)}
      </ol>:<div className={s.empty}>尚未组织证据。选择已有资料加入，或者在环境事故证据复盘工具中把当前采样与计算对照送入这里。</div>}
    </section>
    <section className={s.selfReview} aria-label="实验结论前自我核对">
      <h4>写结论前，自我核对</h4>
      <p className={s.note}>目前有 {counts.sourceChecked} 条有效证据标记已核对来源记录情况与版本（含识别缺失），{counts.boundaryChecked} 条标记已考虑局限。这只是你的自查记录，不代表系统已验证解读或评定结论正确。</p>
      <ul>
        <li>核对所引用的原始采样位置、采样时间、项目与单位。</li>
        <li>核对计算参数、模型版本及假设，区分计算域最大值与测点检测值。</li>
        <li>区分证据本身、你的解释，以及还需要核对的资料。没有可比条件时，不强求数值或结论一致。</li>
      </ul>
      {pending&&<Alert type="info" message="参数表有尚未计算的修改；证据板里的计算资料仍为个人已保存的原结果。"/>}
      {onLocate?<div className={s.itemActions}><Button onClick={()=>onLocate('basis')}>前往参数来源与局限</Button><Button type="primary"
        onClick={()=>onLocate('conclusion')}>前往实验结论</Button></div>:<p className={s.note}>{locked?'正式实验已锁定。本页整理仅供个人查看，不会修改已保存的报告。':'正式作答当前不可编辑；核对完证据后，请按原流程运行或保存实验。'}</p>}
      <p className={s.note}>只定位原有输入框，不自动写入答案、替你形成结论或提交。证据卡、笔记及核对标记仅在本页面内保留，刷新或离开阶段将清空。</p>
    </section>
  </div>;
}

export default function StudentEvidenceBoard(props:Props){
  const [expanded,setExpanded]=useState(false),[opened,setOpened]=useState(false);
  const [state,setState]=useState<BoardState>(()=>engine.fresh());
  const handled=useRef<number|null>(null);
  const section=useRef<HTMLElement>(null);
  const catalog:Catalog=useMemo(()=>engine.catalog(props),[props.plan,props.fields,props.readings,props.records,props.baselines,props.frames,props.phaseName,props.version,props.caseVersion]);
  const request=props.request;
  const [rejectedPrediction,setRejectedPrediction]=useState<{scope:string;sequence:number}|null>(null);
  const validPrediction=!!request?.prediction&&!!investigationEngine.validateBoardHandoff(props.scope,props.predictionScope,request,props.frames,props.fields);
  const predictionAvailable=validPrediction&&!(rejectedPrediction?.scope===props.scope&&rejectedPrediction.sequence===request?.sequence);
  useEffect(()=>{
    if(request?.scope===props.scope&&request.prediction&&!validPrediction)setRejectedPrediction({scope:props.scope,sequence:request.sequence});
  },[request,props.scope,validPrediction]);
  useEffect(()=>{
    if(!request||!engine.requestMatches(request,props.scope,handled.current))return;
    handled.current=request.sequence;
    setOpened(true);setExpanded(true);
    setState(previous=>request.prediction&&!predictionAvailable?
      {...previous,notice:{code:'stale',added:0}}:engine.addSources(previous,request.refs,catalog.entries));
    const target=section.current;
    target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});
  },[request,props.scope,catalog.entries,predictionAvailable]);
  const body=<>
      <p className={s.note}>从 {catalog.entries.length} 条已开放资料与个人已保存计算中组织证据、排列用途，写下自己的解读。{state.items.length?'当前暂存 '+state.items.length+' 条卡片。':''}不代写、不计分；暂存仅在本页，刷新或离开阶段会清空。</p>
      <div hidden={!(props.embedded||expanded)}>{(props.embedded||opened)&&<EvidenceBoardPanel scope={props.scope} request={request} predictionAvailable={predictionAvailable} onOpenSource={props.onOpenSource} onOpenPair={props.onOpenPair} describePair={props.describePair} returnNavigation={props.returnNavigation} catalog={catalog} state={state} onState={setState} pending={props.pending}
        locked={props.locked} onLocate={props.onLocate}/>}</div>
  </>;
  return <section ref={section} className={s.region} aria-label="实验结论与证据组织台" tabIndex={-1}>
    {props.embedded?body:<Card size="small" className={s.card} title="实验结论与证据组织台"
      extra={<Button size="small" aria-expanded={expanded} onClick={()=>{setOpened(true);setExpanded(value=>!value);}}>{expanded?'收起证据板':'打开证据板'}</Button>}>{body}</Card>}
  </section>;
}
