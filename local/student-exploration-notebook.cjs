// An optional personal comparison notebook on top of the existing evidence board.
// Store card identities and the student's own writing only; never copy source
// values into a saved note, calculate equivalence, or change a formal answer.
const {predictionContext}=require('./diffusion-investigation.cjs');
const MAX_NOTES=6;
const LIMITS=Object.freeze({question:160,observation:800,nextCheck:600});
const validId=id=>Number.isSafeInteger(id)&&id>0;
const nonblank=value=>typeof value==='string'&&value.trim().length>0;
const fresh=scope=>({scope,nextId:1,notes:[]});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
function reference(row){
  const item=row?.item,evidence=row?.evidence;
  if(!validId(item?.id)||!nonblank(item.key)||!nonblank(item.token)||!evidence||
    evidence.key!==item.key||evidence.token!==item.token)return null;
  return {cardId:item.id,key:item.key,token:item.token};
}
const same=(first,second)=>!!first&&!!second&&first.cardId===second.cardId&&first.key===second.key&&first.token===second.token;
function resolve(rows,ref){
  if(!ref||ref.lost===true||!validId(ref.cardId))return null;
  const matches=rows.filter(row=>row?.item?.id===ref.cardId);
  if(matches.length!==1||!same(reference(matches[0]),ref))return null;
  return matches[0];
}
function choices(rows){
  return rows.flatMap((row,index)=>{
    const ref=reference(row);
    return ref&&resolve(rows,ref)?[{ref,index:index+1,evidence:row.evidence}]:[];
  });
}
// Reuse the latest explicit handoff only when both exact sources are already
// on this board. Merely showing a shortcut adds neither a card nor a note.
function handoffChoices(rows,request,scope){
  if(request?.scope!==scope||!validId(request.sequence)||!Array.isArray(request.refs)||request.refs.length!==2)return null;
  const available=choices(rows);
  const selected=request.refs.map(ref=>{
    const matches=available.filter(choice=>choice.ref.key===ref?.key&&choice.ref.token===ref?.token);
    return matches.length===1?matches[0].ref:null;
  });
  return selected.every(Boolean)&&selected[0].cardId!==selected[1].cardId?selected:null;
}
function reconcile(state,scope,rows){
  const s=current(state,scope);
  let changed=false;
  const notes=s.notes.map(note=>{
    const links=note.links.map(ref=>ref.lost===true||resolve(rows,ref)?ref:{...ref,lost:true});
    if(links.every((ref,index)=>ref===note.links[index]))return note;
    changed=true;return {...note,links,reviewed:false,...(note.prediction?{prediction:{...note.prediction,detached:true}}:{})};
  });
  return changed?{...s,notes}:s;
}
function create(state,scope,rows,first,second){
  if(state?.scope!==scope)return state;
  const s=reconcile(state,scope,rows),a=resolve(rows,first),b=resolve(rows,second);
  if(!a||!b||a.item.id===b.item.id||s.notes.length>=MAX_NOTES)return s;
  const note={id:s.nextId,links:[reference(a),reference(b)],question:'',observation:'',nextCheck:'',reviewed:false};
  return {...s,nextId:s.nextId+1,notes:[note,...s.notes]};
}
// The handoff must be explicitly accepted, with both unchanged source cards
// actually present. A successful request can seed at most one personal note.
function predictionDraft(state,scope,rows,request){
  if(state?.scope!==scope||request?.scope!==scope||!validId(request.sequence)||
    request.sequence<=(state.lastPredictionSequence??0)||state.notes.length>=MAX_NOTES)return null;
  const context=predictionContext(request.prediction),links=handoffChoices(rows,request,scope);
  if(!context||!links||links.some(ref=>resolve(rows,ref)?.evidence.kind!=='calculation'))return null;
  return {links,context};
}
function createFromPrediction(state,scope,rows,request){
  const draft=predictionDraft(state,scope,rows,request);
  if(!draft)return state;
  const next=create(state,scope,rows,...draft.links);
  if(next.notes.length!==state.notes.length+1)return state;
  const {reflection,...prediction}=draft.context;
  // Preserve the original personal expectation and reason as a read-only
  // context; the student's observation remains editable. No generated text.
  return {...next,lastPredictionSequence:request.sequence,notes:next.notes.map(note=>note.id===state.nextId?
    {...note,observation:reflection,prediction:{...prediction,detached:false}}:note)};
}
function changeLink(state,scope,rows,id,slot,ref){
  if(state?.scope!==scope)return state;
  const s=reconcile(state,scope,rows),source=resolve(rows,ref),note=s.notes.find(note=>note.id===id);
  if(!note||![0,1].includes(slot)||!source||note.links[1-slot].cardId===source.item.id)return s;
  const next=reference(source);
  if(!note.links[slot].lost&&same(note.links[slot],next))return s;
  return {...s,notes:s.notes.map(item=>item.id!==id?item:{...item,links:item.links.map((link,i)=>i===slot?next:link),reviewed:false,...(item.prediction?{prediction:{...item.prediction,detached:true}}:{})})};
}
function edit(state,scope,rows,id,field,value){
  if(state?.scope!==scope)return state;
  const s=reconcile(state,scope,rows),note=s.notes.find(item=>item.id===id);
  if(!note||!Object.hasOwn(LIMITS,field)||typeof value!=='string')return s;
  const next=value.slice(0,LIMITS[field]);
  return note[field]===next?s:{...s,notes:s.notes.map(item=>item.id===id?{...item,[field]:next,reviewed:false}:item)};
}
function pairPrompt(first,second){
  const kinds=[first?.kind,second?.kind];
  if(!first||!second)return '';
  if(kinds.every(kind=>kind==='calculation'))return '核对两次保存计算的模型、实际参数、单位、阈值与推演时长，哪些条件发生变化？';
  if(kinds.every(kind=>kind==='monitoring'))return '核对点位标识、监测项目、原单位、采样时间与来源，是否具备直接比较的条件？';
  if(kinds.includes('calculation')&&kinds.includes('monitoring'))return '区分采样时刻与模型时长、采样点读数与计算域最大值；还缺少哪些条件才能核对二者关系？';
  return '核对两条原资料的来源、版本与适用边界。它们分别能支持什么观察，又不能说明什么？';
}
function view(state,scope,rows){
  const s=reconcile(state,scope,rows);
  return s.notes.map(note=>{
    const sources=note.links.map(ref=>resolve(rows,ref));
    const ready=sources.every(Boolean);
    const canReview=ready&&Object.keys(LIMITS).every(field=>nonblank(note[field]));
    return {note,sources,ready,canReview,reviewed:canReview&&note.reviewed===true,
      prompt:pairPrompt(sources[0]?.evidence,sources[1]?.evidence)};
  });
}
function markReviewed(state,scope,rows,id,value){
  if(state?.scope!==scope||typeof value!=='boolean')return state;
  const s=reconcile(state,scope,rows),item=view(s,scope,rows).find(item=>item.note.id===id);
  if(!item||value&&!item.canReview||item.note.reviewed===value)return s;
  return {...s,notes:s.notes.map(note=>note.id===id?{...note,reviewed:value}:note)};
}
function remove(state,scope,id){
  if(state?.scope!==scope||!state.notes.some(note=>note.id===id))return state;
  return {...state,notes:state.notes.filter(note=>note.id!==id)};
}
module.exports={MAX_NOTES,LIMITS,fresh,current,reference,resolve,choices,handoffChoices,predictionDraft,createFromPrediction,reconcile,create,changeLink,edit,pairPrompt,view,markReviewed,remove};
