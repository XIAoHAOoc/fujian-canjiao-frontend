// A voluntary, session-local prediction recorded before a confirmed model run.
// Only the existing saved replay frames and original parameter form are used.
const study=require('./diffusion-controlled-study.cjs');
const {frameToken}=require('./student-evidence-review.cjs');
const EXPECTATIONS=['increase','decrease','same','unsure'];
const MAX_REASON=300,MAX_REFLECTION=600;
const text=value=>typeof value==='string'&&value.trim().length>0;
const count=value=>Number.isSafeInteger(value)&&value>=0;
const note=(value,max)=>typeof value==='string'?value.slice(0,max):'';
function unique(frames,id){
  const matches=frames.filter(frame=>frame?.id===id);
  return matches.length===1?matches[0]:null;
}
function create({scope,frames,baselineId,target,fields,draft,expectation,reason,sequence}){
  const base=unique(frames,baselineId),token=frameToken(base);
  if(!text(scope)||!count(sequence)||!token||!EXPECTATIONS.includes(expectation)||
    study.checkDraft(base,draft,target,fields).status!=='controlled')return null;
  return {scope,baselineId,baselineToken:token,target,plannedValue:draft[target],expectation,
    reason:note(reason,MAX_REASON),sequence,knownIds:frames.map(frame=>frame.id),result:null,reflection:''};
}
function baseline(plan,scope,frames,fields){
  if(!plan||plan.scope!==scope||!study.variables(fields).some(field=>field.key===plan.target))return null;
  const base=unique(frames,plan.baselineId);
  return base&&frameToken(base)===plan.baselineToken?base:null;
}
function draftMatches(plan,scope,frames,fields,draft){
  const base=baseline(plan,scope,frames,fields);
  return !!base&&study.checkDraft(base,draft,plan.target,fields).status==='controlled'&&draft[plan.target]===plan.plannedValue;
}
function confirm(plan,scope,frames,fields,signal){
  if(!plan||plan.result||!signal||signal.scope!==scope||plan.scope!==scope||!count(signal.sequence)||
    signal.sequence<=plan.sequence||plan.knownIds.includes(signal.id)||frames.at(-1)?.id!==signal.id)return plan;
  const base=baseline(plan,scope,frames,fields),candidate=unique(frames,signal.id),token=frameToken(candidate);
  if(!base||!token||candidate.parameters[plan.target]!==plan.plannedValue||
    !study.pairMetrics(base,candidate,plan.target,fields))return plan;
  return {...plan,result:{id:candidate.id,token,sequence:signal.sequence}};
}
function inspect(plan,scope,frames,fields){
  if(!plan||plan.scope!==scope)return {status:'empty'};
  const base=baseline(plan,scope,frames,fields);
  if(!base)return {status:'baseline-unavailable'};
  if(!plan.result)return {status:'waiting',base};
  const candidate=unique(frames,plan.result.id);
  const metrics=candidate&&frameToken(candidate)===plan.result.token&&candidate.parameters[plan.target]===plan.plannedValue
    ?study.pairMetrics(base,candidate,plan.target,fields):null;
  if(!metrics)return {status:'result-unavailable',base};
  const direction=metrics.after>metrics.before?'increase':metrics.after<metrics.before?'decrease':'same';
  return {status:'verified',base,candidate,metrics,direction,
    agreement:plan.expectation==='unsure'?'unsure':plan.expectation===direction?'match':'different'};
}
function reflect(plan,scope,value){
  return plan&&plan.scope===scope?{...plan,reflection:note(value,MAX_REFLECTION)}:plan;
}
module.exports={EXPECTATIONS,MAX_REASON,MAX_REFLECTION,create,confirm,inspect,draftMatches,reflect};
