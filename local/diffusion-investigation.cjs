// A voluntary, session-local prediction recorded before a confirmed model run.
// Only the existing saved replay frames and original parameter form are used.
const study=require('./diffusion-controlled-study.cjs');
const {frameToken}=require('./student-evidence-review.cjs');
const {refsForCalculations}=require('./student-evidence-board.cjs');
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
// Transfer only a student-initiated snapshot of their own prediction and
// writing. Source calculations remain references, never copied result values.
function predictionContext(value){
  if(!value||!text(value.target)||!text(value.label)||!EXPECTATIONS.includes(value.expectation)||
    typeof value.reason!=='string'||value.reason.length>MAX_REASON||
    typeof value.reflection!=='string'||value.reflection.length>MAX_REFLECTION)return null;
  return {target:value.target,label:value.label,expectation:value.expectation,reason:value.reason,reflection:value.reflection};
}
function validateHandoff(scope,payload,frames,fields){
  if(!text(scope)||payload?.scope!==scope||!Array.isArray(frames)||!Array.isArray(payload.refs)||payload.refs.length!==2||typeof payload.plannedValue!=='number'||!Number.isFinite(payload.plannedValue))return null;
  const context=predictionContext(payload.prediction);
  if(!context)return null;
  const targets=study.variables(fields).filter(f=>f.key===context.target);
  if(targets.length!==1)return null;
  const selected=payload.refs.map(ref=>{
    const matches=frames.filter(frame=>JSON.stringify(['calculation',frame?.id])===ref?.key);
    return matches.length===1&&frameToken(matches[0])&&frameToken(matches[0])===ref.token?matches[0]:null;
  });
  const [base,candidate]=selected;
  const refs=refsForCalculations(base,candidate);
  if(!refs||candidate.parameters[context.target]!==payload.plannedValue||!study.pairMetrics(base,candidate,context.target,fields))return null;
  return {scope,refs,plannedValue:payload.plannedValue,prediction:{...context,label:text(targets[0].label)?targets[0].label:context.target}};
}
// The evidence board has a different page scope from the replay history.
function validateBoardHandoff(boardScope,replayScope,request,frames,fields){
  if(!text(boardScope)||request?.scope!==boardScope||!Number.isSafeInteger(request.sequence)||request.sequence<1)return null;
  return validateHandoff(replayScope,{scope:request.predictionSource?.scope,plannedValue:request.predictionSource?.plannedValue,
    refs:request.refs,prediction:request.prediction},frames,fields);
}
function prepareHandoff(plan,scope,frames,fields){
  const view=inspect(plan,scope,frames,fields);
  if(view.status!=='verified'||!count(plan.sequence)||!count(plan.result.sequence)||plan.result.sequence<=plan.sequence||
    !Array.isArray(plan.knownIds)||plan.knownIds.includes(plan.result.id))return null;
  const refs=refsForCalculations(view.base,view.candidate);
  const field=study.variables(fields).find(f=>f.key===plan.target);
  return validateHandoff(scope,{scope,refs,plannedValue:plan.plannedValue,prediction:{target:plan.target,label:field?.label||plan.target,
    expectation:plan.expectation,reason:plan.reason,reflection:plan.reflection}},frames,fields);
}
module.exports={EXPECTATIONS,MAX_REASON,MAX_REFLECTION,create,confirm,inspect,draftMatches,reflect,predictionContext,prepareHandoff,validateHandoff,validateBoardHandoff};
