import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {Alert,Button,Checkbox,Input,Popconfirm,Select,Tag} from 'antd';
import type {Evidence,Row,EvidenceBoardRequest} from './student-evidence-board';
import type {DetailNavigation,NoteReturnRequest,OpenNoteSource,OpenNotePair,DescribeNotePair,SourcePairReference,PairStatus} from './student-exploration-source-link';
import {focusExperimentTarget} from './student-experiment-navigation';
import {predictionDirections,type PredictionContext} from './diffusion-investigation';
import s from '../../styles/student-evidence-board.module.css';

const engine=require('../../../local/student-exploration-notebook.cjs');
const linkEngine=require('../../../local/student-exploration-source-link.cjs');
type Ref={cardId:number;key:string;token:string;lost?:boolean};
type Field='question'|'observation'|'nextCheck';
type NotePrediction=Omit<PredictionContext,'reflection'>&{detached:boolean};
type Note={id:number;links:[Ref,Ref];question:string;observation:string;nextCheck:string;reviewed:boolean;prediction?:NotePrediction};
type State={scope:string;nextId:number;notes:Note[];lastPredictionSequence?:number};
type PredictionDraft={links:[Ref,Ref];context:PredictionContext};
type Choice={ref:Ref;index:number;evidence:Evidence};
type NoteView={note:Note;sources:[Row|null,Row|null];ready:boolean;canReview:boolean;reviewed:boolean;prompt:string};
type Props={id:string;scope:string;rows:Row[];request?:EvidenceBoardRequest|null;predictionAvailable?:boolean;renderFacts:(evidence:Evidence)=>ReactNode;onLocateCard:(id:number)=>boolean;onOpenSource?:OpenNoteSource;onOpenPair?:OpenNotePair;describePair?:DescribeNotePair;returnNavigation?:DetailNavigation<NoteReturnRequest>};
const pairMessages:Record<PairStatus['code'],string>={
  ready:'',invalid:'这两项资料不属于同一原对照工具，可分别查看。',
  stale:'至少一项原资料已不可用，请核对原引用。',
  'monitoring-stage':'时间图直接对照需要一条本阶段记录与一条较早阶段记录。',
  'monitoring-conditions':'直接对照须同一点位标识、同项目、同原单位且基准实际采样时间更早，差值有效。',
  'calculation-conditions':'空间图层对照须同模型、版本、浓度单位及课堂阈值。',
  'calculation-map':'原空间图层无法在当前场景中投影，请分别查看。',
  'tool-unavailable':'原对照工具目前不可用，可分别核对证据。'
};
const label=(choice:Choice)=>'证据 '+choice.index+' · '+choice.evidence.title+' · '+choice.evidence.version;

function PickCard({ariaLabel,choices,value,other,onChange}:{ariaLabel:string;choices:Choice[];value:Ref|null;other?:Ref|null;onChange:(ref:Ref)=>void}){
  const entry=choices.find(choice=>!value?.lost&&value?.cardId===choice.ref.cardId&&value.key===choice.ref.key&&value.token===choice.ref.token);
  return <Select aria-label={ariaLabel} value={entry?.ref.cardId} showSearch optionFilterProp="label"
    placeholder={value&&!entry?'原证据不可用，请重新选择':'选择证据板中的资料'}
    options={choices.map(choice=>({value:choice.ref.cardId,label:label(choice),disabled:choice.ref.cardId===other?.cardId}))}
    onChange={id=>{const picked=choices.find(choice=>choice.ref.cardId===id);if(picked)onChange(picked.ref);}}/>;
}

export default function StudentExplorationNotebook({id,scope,rows,request,predictionAvailable,renderFacts,onLocateCard,onOpenSource,onOpenPair,describePair,returnNavigation}:Props){
  const [expanded,setExpanded]=useState(false);
  const [state,setState]=useState<State>(()=>engine.fresh(scope));
  const [activeId,setActiveId]=useState<number|null>(null);
  const [creating,setCreating]=useState(false);
  const [first,setFirst]=useState<Ref|null>(null),[second,setSecond]=useState<Ref|null>(null);
  const [locateFailed,setLocateFailed]=useState(false),[sourceFailed,setSourceFailed]=useState(false);
  const editorRef=useRef<HTMLElement>(null);
  const predictionRef=useRef<HTMLElement>(null);
  const handledPrediction=useRef<{scope:string;sequence:number}|null>(null);
  const [dismissedPrediction,setDismissedPrediction]=useState<{scope:string;sequence:number}|null>(null);
  const [pendingPredictionFocus,setPendingPredictionFocus]=useState<{scope:string;sequence:number}|null>(null);
  const [createdPredictionId,setCreatedPredictionId]=useState<number|null>(null);
  const handledReturn=useRef<{scope:string;sequence:number}|null>(null);
  const [pendingReturn,setPendingReturn]=useState<NoteReturnRequest|null>(null);
  const current:State=engine.current(state,scope);
  const choices:Choice[]=useMemo(()=>engine.choices(rows),[rows]);
  const handoff:[Ref,Ref]|null=engine.handoffChoices(rows,request,scope);
  const notes:NoteView[]=engine.view(current,scope,rows);
  const showPrediction=!!request?.prediction&&request.scope===scope&&request.sequence>(current.lastPredictionSequence??0)&&
    !(dismissedPrediction?.scope===scope&&dismissedPrediction.sequence===request.sequence);
  const predictionDraft:PredictionDraft|null=showPrediction&&predictionAvailable?engine.predictionDraft(current,scope,rows,request):null;
  const active=notes.find(item=>item.note.id===activeId)??notes[0];
  useEffect(()=>{setState(previous=>engine.reconcile(previous,scope,rows));},[scope,rows]);
  useEffect(()=>{
    setFirst(previous=>engine.resolve(rows,previous)?previous:null);
    setSecond(previous=>engine.resolve(rows,previous)?previous:null);
  },[scope,rows]);
  const showCreator=creating||!notes.length;
  // Open the preview on a new explicit prediction handoff, without creating a
  // note, disturbing the active note's text, or overwriting a creator draft.
  useEffect(()=>{
    if(!showPrediction||!request)return;
    if(handledPrediction.current?.scope===scope&&handledPrediction.current.sequence===request.sequence)return;
    handledPrediction.current={scope,sequence:request.sequence};
    setExpanded(true);
    setPendingPredictionFocus({scope,sequence:request.sequence});
  },[scope,request?.sequence,showPrediction]);
  useEffect(()=>{
    if(!pendingPredictionFocus)return;
    if(!showPrediction||pendingPredictionFocus.scope!==scope||pendingPredictionFocus.sequence!==request?.sequence){setPendingPredictionFocus(null);return;}
    if(!expanded)return;
    const handle=requestAnimationFrame(()=>{
      focusExperimentTarget(predictionRef.current);
      setPendingPredictionFocus(previous=>linkEngine.clearPending(previous,pendingPredictionFocus));
    });
    return ()=>cancelAnimationFrame(handle);
  },[pendingPredictionFocus,showPrediction,scope,request?.sequence,expanded,!!predictionDraft]);
  useEffect(()=>{
    if(!createdPredictionId)return;
    if(active?.note.id!==createdPredictionId||!expanded||showCreator){setCreatedPredictionId(null);return;}
    const handle=requestAnimationFrame(()=>{
      focusExperimentTarget(editorRef.current);setCreatedPredictionId(null);
    });
    return ()=>cancelAnimationFrame(handle);
  },[createdPredictionId,active?.note.id,expanded,showCreator]);
  useEffect(()=>{
    const req=returnNavigation?.request;
    if(!req){setPendingReturn(previous=>previous?null:previous);return;}
    if(handledReturn.current?.scope===req.scope&&handledReturn.current.sequence===req.sequence)return;
    handledReturn.current={scope:req.scope,sequence:req.sequence};
    const target=linkEngine.returnTarget(scope,req,current.notes);
    if(returnNavigation.scope!==scope||!target){setPendingReturn(null);returnNavigation.onHandled(req.sequence,false);return;}
    setExpanded(true);setActiveId(target.id);setCreating(false);setLocateFailed(false);setSourceFailed(false);setPendingReturn(req);
  },[returnNavigation?.scope,returnNavigation?.request,scope,current.notes]);
  useEffect(()=>{
    const req=returnNavigation?.request;
    if(!pendingReturn)return;
    if(!req||req.scope!==pendingReturn.scope||req.sequence!==pendingReturn.sequence){setPendingReturn(previous=>linkEngine.clearPending(previous,pendingReturn));return;}
    const handle=requestAnimationFrame(()=>{
      const target=linkEngine.returnTarget(scope,req,current.notes);
      const located=!!target&&expanded&&!showCreator&&active?.note.id===target.id&&focusExperimentTarget(editorRef.current);
      setPendingReturn(previous=>linkEngine.clearPending(previous,pendingReturn));returnNavigation.onHandled(req.sequence,located);
    });
    return ()=>cancelAnimationFrame(handle);
  },[pendingReturn,returnNavigation,scope,current.notes,expanded,showCreator,active?.note.id]);
  const canCreate=!!engine.resolve(rows,first)&&!!engine.resolve(rows,second)&&first?.cardId!==second?.cardId&&notes.length<engine.MAX_NOTES;
  const create=()=>{
    if(!canCreate)return;
    const nextId=current.nextId;
    setState(previous=>engine.create(previous,scope,rows,first,second));
    setActiveId(nextId);setCreating(false);setFirst(null);setSecond(null);setLocateFailed(false);setSourceFailed(false);
  };
  const createPrediction=()=>{
    if(!request||!predictionAvailable||!engine.predictionDraft(current,scope,rows,request))return;
    const nextId=current.nextId;
    setState(previous=>engine.createFromPrediction(previous,scope,rows,request));
    setActiveId(nextId);setCreatedPredictionId(nextId);setCreating(false);setFirst(null);setSecond(null);setLocateFailed(false);setSourceFailed(false);
  };
  const edit=(field:Field,value:string)=>active&&setState(previous=>engine.edit(previous,scope,rows,active.note.id,field,value));
  const choose=(slot:number,ref:Ref)=>{
    if(!active)return;
    setSourceFailed(false);setState(previous=>engine.changeLink(previous,scope,rows,active.note.id,slot,ref));
  };
  const revisit=(ref:Ref)=>{
    if(!active||!onOpenSource)return;
    const row:Row|null=engine.resolve(rows,ref),evidence=row?.evidence;
    if(!evidence||!(evidence.kind==='monitoring'||evidence.kind==='calculation')){setSourceFailed(true);return;}
    setSourceFailed(!onOpenSource(active.note.id,{kind:evidence.kind,key:evidence.key,token:evidence.token}));
  };
  const pairRefs=():SourcePairReference|null=>{
    const sources=active?.note.links.map(ref=>engine.resolve(rows,ref)?.evidence);
    if(!sources||sources.length!==2||sources.some(e=>!e||!['monitoring','calculation'].includes(e.kind))||sources[0].kind!==sources[1].kind)return null;
    return sources.map(e=>({kind:e.kind,key:e.key,token:e.token})) as SourcePairReference;
  };
  const refs=pairRefs(),pairStatus=refs&&describePair?describePair(refs):null;
  const revisitPair=()=>{
    const exact=pairRefs();
    if(active&&onOpenPair)setSourceFailed(!exact||!onOpenPair(active.note.id,exact));
  };
  const locate=(cardId:number)=>setLocateFailed(!onLocateCard(cardId));
  const closeNote=(noteId:number)=>{setState(previous=>engine.remove(previous,scope,noteId));setLocateFailed(false);};
  return <section className={s.notebook} aria-label="对照探索笔记" id={id} tabIndex={-1}>
    <div className={s.heading}><div><h4>对照探索笔记</h4><p className={s.note}>选两项原证据，记录你想核对的问题、观察与下一步。</p></div>
      <Button size="small" aria-expanded={expanded} aria-controls={id+'-body'} onClick={()=>setExpanded(value=>!value)}>{expanded?'收起笔记':'打开笔记'}{notes.length?'（'+notes.length+'）':''}</Button>
    </div>
    <div className={s.notebookBody} id={id+'-body'} hidden={!expanded}>
      <div className={s.heading}><p className={s.note}>本页最多保留 {engine.MAX_NOTES} 条笔记。只关联原证据，不增加证据卡、不修改或提交正式报告；刷新或离开阶段会清空。</p>
        {notes.length>0&&<Button size="small" disabled={notes.length>=engine.MAX_NOTES||choices.length<2} onClick={()=>{setCreating(value=>!value);setFirst(null);setSecond(null);}}>{creating?'取消新建':'新建笔记'}</Button>}
      </div>
      {showPrediction&&<section ref={predictionRef} tabIndex={-1} className={s.preview} aria-label="本次预测交接预览">
        <div className={s.heading}><strong>把本次预测整理成探索笔记</strong>
          <Button size="small" onClick={()=>setDismissedPrediction({scope,sequence:request.sequence})}>暂不创建</Button>
        </div>
        {predictionDraft?<><p className={s.note}>A 为固定基准，B 为实际用于核对预测的计算。新建后可继续使用原空间图层对照。</p>
          <div className={s.compareGrid}>{predictionDraft.links.map((ref,index)=>{
            const source:Row=engine.resolve(rows,ref);
            const number=source.evidence.details.find(detail=>detail.label==='计算编号')?.value;
            return <div key={ref.cardId} className={s.compareSource}><strong>{index===0?'A · 固定基准':'B · 核对计算'}</strong>
              <span>{source.evidence.title} · {source.evidence.version}</span>{number&&<span>计算编号：{number}</span>}</div>;
          })}</div>
          <strong>{predictionDraft.context.label} · 本人事前峰值预期：{predictionDirections[predictionDraft.context.expectation]}</strong>
          {predictionDraft.context.reason&&<p className={s.boundary} style={{whiteSpace:'pre-wrap'}}><strong>本人预测理由：</strong>{predictionDraft.context.reason}</p>}
          {predictionDraft.context.reflection&&<p className={s.boundary} style={{whiteSpace:'pre-wrap'}}><strong>本人已有观察：</strong>{predictionDraft.context.reflection}</p>}
          <Button type="primary" onClick={createPrediction}>新建笔记并带入本人预测与观察</Button>
          <p className={s.note}>仅复制交接时本人填写的文字；问题与待验证条件仍由你填写。已有笔记及正式报告不变。</p>
        </>:<Alert type="warning" message={!predictionAvailable?'原预测条件或原计算已不可用，请返回预测区重新交接。':notes.length>=engine.MAX_NOTES?'探索笔记已满，请先处理不再需要的笔记。':'两次原计算尚未同时有效加入证据板，请核对容量或原资料。'} description="未建立笔记，不会自动改用其他计算。"/>}
      </section>}
      {notes.length>0&&<div className={s.noteTabs} role="group" aria-label="选择探索笔记">
        {notes.map(({note,ready,reviewed})=><Button size="small" key={note.id} type={active?.note.id===note.id?'primary':'default'}
          aria-pressed={active?.note.id===note.id} onClick={()=>{setActiveId(note.id);setCreating(false);setLocateFailed(false);setSourceFailed(false);}}>
          {(note.question.trim()||(note.prediction?note.prediction.label+' · 预测复盘':'未命名问题'))+(ready?(reviewed?' · 已复看':''):' · 原引用失效')}
        </Button>)}
      </div>}
      {showCreator&&(!predictionDraft||notes.length>0)&&<div className={s.preview}>
        {choices.length<2?<p className={s.note}>先从上方的资料选择区明确加入至少两条有效证据，也可使用原实验的采样与计算、两次计算交接入口。</p>:<>
          <strong>选择本次对照的两项资料</strong>
          {handoff&&<Button size="small" onClick={()=>{setFirst(handoff[0]);setSecond(handoff[1]);}}>使用最近交接的两项原证据</Button>}
          <div className={s.compareGrid}>
            <label className={s.field}><span>资料 A</span><PickCard ariaLabel="新笔记资料 A" choices={choices} value={first} other={second} onChange={setFirst}/></label>
            <label className={s.field}><span>资料 B</span><PickCard ariaLabel="新笔记资料 B" choices={choices} value={second} other={first} onChange={setSecond}/></label>
          </div>
          <Button type="primary" disabled={!canCreate} onClick={create}>开始对照笔记</Button>
        </>}
      </div>}
      {active&&!showCreator&&<article ref={editorRef} tabIndex={-1} className={s.noteEditor} aria-label="当前对照笔记">
        <div className={s.heading}><strong>原资料并排核对</strong>{active.reviewed&&<Tag color="cyan">本人已复看</Tag>}
          <Popconfirm title="删除这条探索笔记？原证据板不受影响。" okText="删除" cancelText="取消" onConfirm={()=>closeNote(active.note.id)}>
            <Button size="small">删除笔记</Button>
          </Popconfirm>
        </div>
        {!active.ready&&<Alert type="warning" showIcon message="至少一项原证据已不可用或已从板上移除"
          description="失效资料的原值不再显示，个人文字仍保留。明确选择新证据后请重新核对已有文字；不会自动替换。"/>}
        {active.note.prediction&&<section className={s.preview} aria-label="交接时的本人预测">
          <strong>本人事前预测 · {active.note.prediction.label}</strong>
          {active.note.prediction.detached?<Alert type="warning" message="原预测关联已失效或已更换资料" description="以下是交接时的本人记录，不用于解释现在选择的两项资料。"/>:null}
          <span>峰值预期：{predictionDirections[active.note.prediction.expectation]}</span>
          {active.note.prediction.reason&&<p className={s.boundary} style={{whiteSpace:'pre-wrap'}}><strong>当时的理由：</strong>{active.note.prediction.reason}</p>}
          <p className={s.note}>保留交接时的预测快照；下方观察可独立编辑。不是系统判定或评分。</p>
        </section>}
        <div className={s.compareGrid}>{active.note.links.map((ref,slot)=>{
          const source=active.sources[slot],evidence=source?.evidence;
          return <section className={s.compareSource} key={slot} aria-label={'对照资料 '+(slot===0?'A':'B')}>
            <label className={s.field}><span>资料 {slot===0?'A':'B'}</span><PickCard ariaLabel={'对照资料 '+(slot===0?'A':'B')} choices={choices} value={ref} other={active.note.links[1-slot]} onChange={next=>choose(slot,next)}/></label>
            {evidence?<><strong>{evidence.title}</strong>{renderFacts(evidence)}
              <div className={s.itemActions}><Button size="small" onClick={()=>locate(source.item.id)}>定位原证据卡</Button>
              {onOpenSource&&(evidence.kind==='monitoring'||evidence.kind==='calculation')&&<Button size="small" type="primary"
                onClick={()=>revisit(ref)}>{evidence.kind==='monitoring'?'查看原记录点位与时间图':'查看原计算快照'}</Button>}</div>
            </>:<p className={s.note}>原引用不可用；不显示旧原值或相似资料。</p>}
          </section>;
        })}</div>
        {pairStatus&&onOpenPair&&<div className={s.preview}>
          <Button type="primary" disabled={pairStatus.code!=='ready'} onClick={revisitPair}>
            {pairStatus.target==='monitoring'?'在时间图同时核对两条记录':'将 A/B 送入空间图层对照'}
          </Button>
          <p className={s.note}>{pairStatus.code==='ready'?(pairStatus.target==='monitoring'?'按本阶段 − 较早记录，不按 A/B 顺序计算。':'A 为固定对照组，B 为实验组；不按保存顺序重排。'):pairMessages[pairStatus.code]}</p>
        </div>}
        {locateFailed&&<p className={s.note} role="status">原证据卡未能定位，请重新核对引用。</p>}
        {sourceFailed&&<Alert type="warning" message="原实验资料暂不可用，未切换到其他记录或计算。"/>}
        {active.prompt&&<p className={s.boundary}>{active.prompt}</p>}
        <label className={s.field}><span>我想探索的问题</span><Input aria-label="我想探索的问题" value={active.note.question}
          maxLength={engine.LIMITS.question} placeholder="你想核对什么关系或变化？" onChange={event=>edit('question',event.target.value)}/></label>
        <label className={s.field}><span>我观察到的现象与依据</span><Input.TextArea aria-label="我观察到的现象与依据" value={active.note.observation}
          rows={4} maxLength={engine.LIMITS.observation} showCount placeholder="用自己的话区分原资料内容和你的解释。" onChange={event=>edit('observation',event.target.value)}/></label>
        <label className={s.field}><span>还需验证的条件或下一步</span><Input.TextArea aria-label="还需验证的条件或下一步" value={active.note.nextCheck}
          rows={3} maxLength={engine.LIMITS.nextCheck} showCount placeholder="哪些资料仍不足？接下来可以查看原工具中的什么？" onChange={event=>edit('nextCheck',event.target.value)}/></label>
        <div className={s.checks}><Checkbox checked={active.reviewed} disabled={!active.canReview}
          onChange={event=>setState(previous=>engine.markReviewed(previous,scope,rows,active.note.id,event.target.checked))}>我已复看原资料、笔记与待验证条件</Checkbox></div>
        <p className={s.note}>复看只是个人标记，不代表系统确认结论或资料可直接比较。修改文字或引用后需重新复看。</p>
      </article>}
    </div>
  </section>;
}
