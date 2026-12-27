import {useMemo,useState} from 'react';
import {Alert,Button,Input,Popconfirm,Select,Space,Tag} from 'antd';
import {useLoad} from './common';
import {apiAllowed} from './subsystems';
import {ReplayMap,type ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import type {Entry as Measurement} from './monitoring-explorer';
import s from '../../styles/student-phase-review.module.css';

const engine=require('../../../local/student-phase-review.cjs');
const review=require('../../../local/student-evidence-review.cjs');
type Phase='initial'|'middle'|'late';
type Status='draft'|'returned'|'submitted'|'reviewed';
type Scope={studentId:string;eventId:string;scenarioId:string};
type Entry={id:string;eventId:string;scenarioId:string;phase:Phase;status:Status|null;published:boolean};
type Choice={id:string;phase:Phase;status:Status|null;published:boolean;hasSaved:boolean};
type State={scope:string;open:boolean;first:string|null;second:string|null;notes:{key:string;token:string;text:string}[]};
type Judgment={id:string;token:string;name:string;state:'inside'|'outside'|'unavailable'};
type Resource={id:string;token:string;name:string;unit:string;available:number;source:string;version:number;recordVersion:number|null;location:string;position:[number,number]|null};
type Snapshot={scope:string;id:string;phase:Phase;status:Status;labVersion:number;configVersion:number;caseVersion:string|null;
  scenario:Scenario;points:Landmark[];fields:{key:string;label:string;unit:string}[];frame:ReplayFrame|null;frameToken:string|null;viewed:boolean;windTo:number|null;
  judgments:Judgment[];invalidJudgments:number;monitoring:{offered:boolean;proposed:Landmark|null;measurement:Measurement|null;baseline:Measurement|null;
    reason:string;analysis:string;missingPoint:boolean;missingMeasurement:boolean;missingBaseline:boolean};
  resourceAnswer:{offered:boolean;resource:Resource|null;reason:string;missing:boolean};
  readingAnswer:{reading:{id:string;title:string;version:number;source:string}|null;explanation:string;missing:boolean};
  basis:string;conclusion:string;token:string};
type Result={status:'ready';snapshot:Snapshot}|{status:'legacy'|'unavailable'};
type Pair={a:Snapshot;b:Snapshot;key:string;token:string;sameCase:boolean;sameModel:boolean;compatible:boolean;peakDelta:number|null;
  changes:{key:string;label:string;unit:string;from:number;to:number}[];judgmentChanges:{id:string;name:string;from:Judgment['state'];to:Judgment['state']}[];
  pointChange:'same'|'different'|'incomplete';measurement:{kind:string;delta:number|null;unit?:string};resourceChange:'same'|'different'|'changed-version'|'incomplete'};
const phases:Record<Phase,string>={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const statuses:Record<Status,string>={draft:'已保存草稿',returned:'已退回',submitted:'已提交',reviewed:'已评阅'};
const base='/ops/teaching/diffusion';
const number=(n:number|undefined|null)=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumSignificantDigits:8,useGrouping:false}):'未记录';
const signed=(n:number)=> (n>0?'+':'')+number(n);
const judgment=(state:Judgment['state'],river:boolean)=>state==='inside'?(river?'达到课堂阈值':'落入课堂超阈值区'):
  state==='outside'?(river?'未达到课堂阈值':'未落入本次绘制的超阈值区'):'无法判读';
const missing='未选择或未记录';
const showChoice=(choice:Choice)=>phases[choice.phase]+' · '+(choice.status?statuses[choice.status]:'未开始');

function RecordFact({entry,baseline=false,version}:{entry:Measurement;baseline?:boolean;version:number}){
  return <div className={s.fact}><strong>{entry.point} · {entry.parameter}</strong>
    <span>{String(entry.value)} {entry.unit} · {baseline?'较早冻结记录':'所选本阶段记录'}</span>
    <span>{entry.measuredAt} · 记录 v{entry.version} · {baseline&&entry.phase?phases[entry.phase]+' · ':''}配置 v{entry.configVersion??version}</span>
    <span>来源：{entry.source}</span>
    <span>原始采样坐标：{entry.lon!==null&&entry.lat!==null?entry.lon+'°，'+entry.lat+'°':'未记录'}</span>
  </div>;
}
function SavedNotes({snapshot}:{snapshot:Snapshot}){
  const m=snapshot.monitoring,r=snapshot.resourceAnswer,reading=snapshot.readingAnswer;
  const notes=[['原布点理由',m.reason],['原监测数据分析',m.analysis],['原资源建议说明',r.reason],['原阅读资料用途',reading.explanation],
    ['原来源与局限',snapshot.basis],['原实验结论',snapshot.conclusion]].filter(([,value])=>value.trim());
  return notes.length>0?<details className={s.details}><summary>回看自己当时保存的理由与结论</summary>
    <dl className={s.savedNotes}>{notes.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </details>:<p className={s.note}>这条保存记录中尚无个人理由或结论文字。</p>;
}
function PhaseCard({snapshot,projection,shared,currentId,busy,onStage}:{snapshot:Snapshot;projection:any;shared:boolean;currentId:string;busy:boolean;onStage:(id:string)=>void}){
  const frame=snapshot.frame,r=frame?.result,m=snapshot.monitoring,resource=snapshot.resourceAnswer.resource;
  const time=frame?review.modelLabel(frame):null;
  return <article className={s.stage}>
    <div className={s.stageHead}><div><h4>{phases[snapshot.phase]}</h4><p>{statuses[snapshot.status]} · 配置 v{snapshot.configVersion} · 个人记录 v{snapshot.labVersion}</p></div>
      {snapshot.id===currentId?<Tag color="cyan">当前阶段</Tag>:<Button size="small" disabled={busy} onClick={()=>onStage(snapshot.id)}>进入原阶段</Button>}
    </div>
    {frame&&r?<><div className={s.metrics}>
      <div><span>计算模型</span><strong>{r.input.model}</strong></div>
      <div><span>课堂阈值</span><strong>{number(frame.parameters.level)} {r.unit}</strong></div>
      <div><span>计算域最大值</span><strong>{number(r.maximum)} {r.unit}</strong></div>
      <div><span>模型时长</span><strong>{time?.kind==='duration'?number(time.seconds)+' s':'稳态（无时刻）'}</strong></div>
    </div>
    <p className={s.note}>模型来源及版本：{r.source.model} · {r.source.version} · 计算 v{r.version}；案例版本：{snapshot.caseVersion??'未记录'}。</p>
    <ReplayMap projection={projection} frame={frame} showSamples selectedSample={review.samplePosition(m.measurement)}
      stageContext={{label:phases[snapshot.phase],shared}}/>
    </>:<Alert type="info" message="该保存记录没有可核对的计算图层"/>}
    <div className={s.section}><h5>原地图判读</h5>
      <p className={s.note}>{snapshot.viewed?'已记录查看地图':'未记录查看地图'}{snapshot.windTo!==null?' · 原填写去向 '+snapshot.windTo+'°':''} · {snapshot.judgments.length} 个有效地标判读</p>
      {!!snapshot.invalidJudgments&&<p className={s.warning}>{snapshot.invalidJudgments} 个原判读引用失效，不展示旧资料。</p>}
      {!!snapshot.judgments.length&&<details className={s.details}><summary>查看地标判读原选择</summary><ul>
        {snapshot.judgments.map(item=><li key={item.id}>{item.name}：{judgment(item.state,!!r?.river)}</li>)}</ul></details>}
    </div>
    <div className={s.section}><h5>原拟布点及监测证据</h5>
      {!m.offered?<p className={s.note}>此冻结阶段没有监测作答。</p>:<>
        <p className={s.note}>拟布点：<strong>{m.proposed?.properties.name??(m.missingPoint?'原地标已不可核对':missing)}</strong>
          {m.proposed&&' · '+m.proposed.geometry.coordinates.join('°，')+'°'}</p>
        {m.measurement?<RecordFact entry={m.measurement} version={snapshot.configVersion}/>:<p className={s.note}>{m.missingMeasurement?'原所选监测引用不再有效。':'未选择本阶段监测记录。'}</p>}
        {m.baseline&&<RecordFact entry={m.baseline} baseline version={snapshot.configVersion}/>}
        {m.missingBaseline&&<p className={s.warning}>原较早记录不能有效配对，不展示旧资料。</p>}
      </>}
    </div>
    <div className={s.section}><h5>原应急资源建议</h5>
      {!snapshot.resourceAnswer.offered?<p className={s.note}>此冻结阶段没有资源作答。</p>:resource?<div className={s.fact}>
        <strong>{resource.name} · 发布时可用量 {String(resource.available)} {resource.unit}</strong>
        <span>{resource.recordVersion===null?'样例 v'+resource.version:'库存 v'+resource.version+' · 资料 v'+resource.recordVersion} · 来源：{resource.source}</span>
        <span>位置：{resource.location||'未记录'}；坐标：{resource.position?resource.position.join('°，')+'°':'未记录'}</span>
      </div>:<p className={s.note}>{snapshot.resourceAnswer.missing?'原资源引用失效，不展示旧资料。':'未选择正式资源。'}</p>}
    </div>
    {snapshot.readingAnswer.reading&&<div className={s.section}><h5>原引用阅读</h5><p className={s.note}>
      {snapshot.readingAnswer.reading.title} · 资料 v{snapshot.readingAnswer.reading.version} · {snapshot.readingAnswer.reading.source||'来源未记录'}</p></div>}
    <SavedNotes snapshot={snapshot}/>
  </article>;
}
function ComparisonFacts({pair}:{pair:Pair}){
  const m=pair.measurement,river=!!pair.a.frame?.result.river;
  const monitorMessages:Record<string,string>={
    incomplete:'至少一个阶段没有有效的本阶段所选记录。',
    'same-record':'两个阶段引用同一原始记录，不作为两次独立采样。',
    'changed-record':'同一记录标识的版本或内容不同，不作为两次独立采样。',
    'different-series':'点位标识、项目或原始单位不一致，仅分别核对。',
    'time-order':'采样时刻未按所选阶段先后递增，不计算阶段采样差。',
    position:'原始坐标不同或缺失，不将数值差解释为同位置随时间变化。',
    unavailable:'数值不可直接比较。'
  };
  const points=pair.pointChange==='same'?'两阶段使用同一精确身份的拟布点。':pair.pointChange==='different'?'两阶段拟布点身份或原坐标不同。':'至少一个阶段没有有效拟布点。';
  const resource=pair.resourceChange==='same'?'两阶段引用同一资源发布快照。':pair.resourceChange==='changed-version'?'相同资源标识但发布资料不同，须分别看版本与可用量。':
    pair.resourceChange==='different'?'两阶段选择的正式资源不同。':'至少一个阶段没有有效资源选择。';
  return <div className={s.comparison}>
    <h4>回顾两阶段的实际选择</h4>
    <div className={s.changes}>
      <div><strong>计算结果</strong>{pair.peakDelta!==null?<span>图示计算域最大值差（后一阶段 − 前一阶段）：{signed(pair.peakDelta)} {pair.b.frame?.result.unit}</span>:
        <span>模型、浓度单位、阈值、源/计算版本或案例口径不同/缺失，不计算峰值差。</span>}
        {!!pair.changes.length&&<details><summary>同口径参数变更（{pair.changes.length} 项）</summary><ul>{pair.changes.map(item=><li key={item.key}>{item.label}：{number(item.from)} → {number(item.to)} {item.unit}</li>)}</ul></details>}
      </div>
      <div><strong>拟布点与判读</strong><span>{points}</span>
        {!!pair.judgmentChanges.length&&<details><summary>同名且身份一致的地标原选择变化（{pair.judgmentChanges.length} 项）</summary><ul>
          {pair.judgmentChanges.map(item=><li key={item.id}>{item.name}：{judgment(item.from,river)} → {judgment(item.to,river)}</li>)}</ul></details>}
      </div>
      <div><strong>所选本阶段监测记录</strong><span>{m.kind==='comparable'&&m.delta!==null?'同原点位、项目、单位及坐标，实际较晚采样值减较早采样值：'+signed(m.delta)+' '+m.unit+'。':monitorMessages[m.kind]??'仅分别核对。'}</span></div>
      <div><strong>正式资源选择</strong><span>{resource}</span></div>
    </div>
    <p className={s.note}>以上仅列出保存的选择及严格同口径下的原值差。阶段顺序不等于模型时间或采样时间；不能将峰值或采样变化直接归因于某一决策，也不评价资源处置效果、真实风险或作答正确性。</p>
  </div>;
}

export function PhaseReviewComparison({pair,currentId,busy,onStage}:{pair:Pair;currentId:string;busy:boolean;onStage:(id:string)=>void}){
  const map=useMemo(()=>engine.maps(pair),[pair]);
  return <>
    <p className={s.note}>{map.shared?'同口径原图层共享固定观察视野；各图只显示本阶段所选原采样坐标。':'两阶段各用独立地图视野，不能直接按照图幅大小比较影响范围。'}</p>
    <div className={s.cards}>
      <PhaseCard snapshot={pair.a} projection={map.a} shared={map.shared} currentId={currentId} busy={busy} onStage={onStage}/>
      <PhaseCard snapshot={pair.b} projection={map.b} shared={map.shared} currentId={currentId} busy={busy} onStage={onStage}/>
    </div>
    <ComparisonFacts pair={pair}/>
  </>;
}

export default function StudentPhaseReview({api,user,context,entries,currentId,currentDetail,phaseList,busy,dirty,onStage}:{
  api:any;user:any;context:Scope;entries:Entry[];currentId:string;currentDetail:{lab:unknown};
  phaseList:{loading:boolean,error:string,reload:()=>void};busy:boolean;dirty:boolean;onStage:(id:string)=>void;
}){
  const scope:string=engine.identity(context);
  const [stored,setStored]=useState<State>(()=>engine.fresh(scope));
  const state:State=engine.current(stored,scope);
  const options:Choice[]=useMemo(()=>engine.choices(entries,context,currentId,currentDetail.lab).filter((entry:Choice)=>
    user.role==='student'&&apiAllowed(user,'teaching-diffusion.read','GET',base+'/'+entry.id)),[entries,context,currentId,currentDetail.lab,user]);
  const authorized=!phaseList.loading&&!phaseList.error;
  const selection:{first:Choice|null;second:Choice|null;requested:boolean;loadA:string|null;loadB:string|null}=engine.requests(state,scope,options,currentId,authorized);
  const first=selection.first??undefined,second=selection.second??undefined,requested=selection.requested;
  const url=(id:string|null)=>id?base+'/'+encodeURIComponent(id):null;
  const loadA=useLoad(api,url(selection.loadA),0,{keepPreviousData:false}),loadB=useLoad(api,url(selection.loadB),0,{keepPreviousData:false});
  const projection=(entry:Choice|undefined,load:ReturnType<typeof useLoad>):Result|null=>{
    if(!requested||!entry)return null;
    const detail=entry.id===currentId?currentDetail:load.data;
    if(!detail||entry.id!==currentId&&(load.loading||load.error))return null;
    return engine.snapshot(detail,context,entry);
  };
  const a=useMemo(()=>projection(first,loadA),[first,requested,currentDetail,currentId,context,loadA.data,loadA.loading,loadA.error]);
  const b=useMemo(()=>projection(second,loadB),[second,requested,currentDetail,currentId,context,loadB.data,loadB.loading,loadB.error]);
  const pair:Pair|null=useMemo(()=>a?.status==='ready'&&b?.status==='ready'?engine.compare(a.snapshot,b.snapshot):null,[a,b]);
  const reflection:{text:string;stale:boolean}=engine.noteView(state,scope,pair);
  const choose=(side:'first'|'second',id:string|null)=>setStored(previous=>engine.select(previous,scope,authorized?options:[],side,id));
  const status=(entry:Choice|undefined,result:Result|null,load:ReturnType<typeof useLoad>)=>{
    if(!entry||!requested)return null;
    if(entry.id!==currentId&&load.error)return <Alert type="warning" message={phases[entry.phase]+'记录暂不可读取'} description="不展示旧载入数据，请重试或重新选择阶段。"
      action={<Button size="small" onClick={load.reload}>重试</Button>}/>;
    if(entry.id!==currentId&&load.loading)return <p className={s.note} role="status">正在读取{phases[entry.phase]}的本人保存记录…</p>;
    if(result?.status==='legacy')return <Alert type="info" message={phases[entry.phase]+'缺少冻结配置或版本'} description="不能准确核对该历史记录；原实验入口保留。"/>;
    if(result?.status==='unavailable')return <Alert type="warning" message={phases[entry.phase]+'的保存记录身份或权限无法核对'} description="未显示此阶段的资料，请刷新实验列表。"/>;
    return null;
  };
  if(user.role!=='student'||!scope)return null;
  return <section className={s.panel} aria-label="阶段决策复盘">
    <div className={s.heading}><div><h3>我的阶段决策复盘</h3><p>回看自己各阶段保存的地图与证据选择，比较变化并整理新的观察。</p></div>
      <Button size="small" type={state.open?'default':'primary'} aria-expanded={state.open}
        onClick={()=>setStored(previous=>engine.setOpen(previous,scope,!state.open))}>{state.open?'收起阶段复盘':'打开阶段复盘'}</Button></div>
    {state.open&&<>
      <p className={s.note}>仅比较同一事件、同一案例中本人已保存的记录，各阶段保留自己的冻结配置和原证据。未保存内容、本页自主方案和其他同学结果不进入复盘。</p>
      {dirty&&<Alert type="info" message="当前还有未保存或待确认内容，复盘只显示上次已确认保存的记录。"/>}
      {!authorized?<Alert type="warning" message={phaseList.loading?'正在核对可访问阶段':'阶段列表载入失败'} description="暂不显示历史阶段资料。"
        action={!phaseList.loading?<Button size="small" onClick={phaseList.reload}>刷新阶段列表</Button>:undefined}/>:<>
        <div className={s.phases} role="group" aria-label="已开放阶段">{options.map(entry=><div key={entry.id} className={s.phase}>
          <strong>{phases[entry.phase]}</strong><span>{entry.status?statuses[entry.status]:'未开始'}{!entry.published?' · 已关闭':''}</span>
          {entry.id===currentId&&<Tag color="cyan">当前阶段</Tag>}</div>)}</div>
        {options.filter(item=>item.hasSaved).length<2?<Alert type="info" message="至少需要两个阶段的个人保存记录，才能进行阶段决策对照。"/>:<div className={s.selects}>
          <label>选择第一个阶段<Select aria-label="第一个对照阶段" value={first?.id} allowClear placeholder="选择本人保存的阶段"
            options={options.filter(item=>item.hasSaved).map(item=>({value:item.id,label:showChoice(item),disabled:item.id===state.second}))}
            onChange={id=>choose('first',id??null)}/></label>
          <label>选择另一个阶段<Select aria-label="第二个对照阶段" value={second?.id} allowClear placeholder="选择不同阶段"
            options={options.filter(item=>item.hasSaved).map(item=>({value:item.id,label:showChoice(item),disabled:item.id===state.first}))}
            onChange={id=>choose('second',id??null)}/></label>
        </div>}
        {(state.first&&!first||state.second&&!second)&&<Alert type="warning" message="原所选阶段已不可访问或没有有效保存记录，请重新选择。"/>}
        {status(first,a,loadA)}{status(second,b,loadB)}
        {pair&&<PhaseReviewComparison pair={pair} currentId={currentId} busy={busy} onStage={onStage}/>}
      </>}
      {(pair||reflection.text)&&<div className={s.reflection}>
        <h4>我的新观察与待核对问题</h4>
        {reflection.stale&&<Alert type="warning" message="原对照资料已变化或暂不可用" description="保留你自己写的笔记，不使用旧阶段资料作为当前证据。"/>
        }
        {pair?<label><span className={s.note}>哪些选择变了？依据是否仍适用？还需要查看什么资料？</span>
          <Input.TextArea rows={4} maxLength={engine.MAX_NOTE} aria-label="阶段对照个人观察" value={reflection.text}
            onChange={event=>setStored(previous=>engine.edit(previous,scope,pair,event.target.value))}/></label>:
          <p className={s.retained}>{reflection.text}</p>}
        <Space wrap>{pair&&reflection.stale&&<Button size="small" onClick={()=>setStored(previous=>engine.recheck(previous,scope,pair))}>已按当前保存记录重新核对</Button>}
          {reflection.text&&<Popconfirm title="清除这组阶段对照的个人笔记？" okText="清除" cancelText="保留"
            onConfirm={()=>setStored(previous=>engine.clear(previous,scope))}><Button size="small" danger>清除笔记</Button></Popconfirm>}</Space>
        <p className={s.note}>笔记仅在当前页面内按两个阶段暂存，不改变正式实验、提交、教师评阅或评分。</p>
      </div>}
    </>}
  </section>;
}
