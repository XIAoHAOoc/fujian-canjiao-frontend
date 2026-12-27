// Session-only navigation through the existing student experiment.
// Never invoke a calculation, save a form, or repeat evidence-board writes.
const route=require('./student-exploration-route.cjs');
const TARGETS=Object.freeze({
  route:'exploration-route',parameters:'parameters',map:'map-section',sample:'sample-overlay',
  replay:'tool-workbench-replay',controlled:'tool-workbench-controlled',
  monitoring:'tool-workbench-monitoring',reader:'tool-workbench-reader',
  placement:'placement',plan:'sampling-plan',resource:'resource-comparison','resource-run':'resource-run',
  recap:'tool-workbench-recap',board:'tool-workbench-board'
});
const MAX_RECENT=3,MAX_WAIT_MS=1500;
const fresh=scope=>({scope,sequence:0,recent:[],request:null,notice:null});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
function actionInfo(view,id){
  if(!Object.hasOwn(TARGETS,id))return null;
  if(id==='route')return {id,label:'自主实验探索路线',ready:true,field:TARGETS[id]};
  const action=route.resolveAction(view,id);
  return action?{...action,field:TARGETS[id]}:null;
}
function begin(state,scope,view,id,sampleSequence=null,detailSequence=null){
  const s=current(state,scope),action=actionInfo(view,id);
  if(!action||sampleSequence!==null&&(id!=='monitoring'||!Number.isSafeInteger(sampleSequence)||sampleSequence<1)||
    detailSequence!==null&&(!['monitoring','replay','board'].includes(id)||!Number.isSafeInteger(detailSequence)||detailSequence<1||sampleSequence!==null))return s;
  const sequence=s.sequence+1;
  return {...s,sequence,request:{scope,sequence,id,field:action.field,label:action.label,sampleSequence,detailSequence},notice:null};
}
function cancel(state,scope){
  const s=current(state,scope);return s.request||s.notice?{...s,request:null,notice:null}:s;
}
function isCurrent(state,scope,sequence){
  const request=state?.scope===scope?state.request:null;
  return !!request&&request.scope===scope&&request.sequence===sequence;
}
function settle(state,scope,sequence,located,view){
  if(!isCurrent(state,scope,sequence))return state;
  const s=state;
  const req=s.request,action=actionInfo(view,req.id);
  if(located!==true||!action)return {...s,request:null,notice:{kind:'failure',
    text:req.detailSequence!=null?'未能定位所选原资料或原笔记，请重新核对。':req.sampleSequence!==null?'未能定位所选原采样记录，请重新核对原记录。':'暂未定位到'+req.label+'，请重新选择可用工具。'}};
  const recent=req.id==='route'?s.recent:[req.id,...s.recent.filter(id=>id!==req.id)].slice(0,MAX_RECENT);
  return {...s,request:null,recent,notice:{kind:'success',text:'已定位：'+req.label}};
}
function finishSample(state,scope,sampleSequence,located,view){
  if(state?.scope!==scope)return state;
  const s=state,req=s.request;
  if(!req||req.id!=='monitoring'||req.sampleSequence===null||req.sampleSequence!==sampleSequence)return s;
  return settle(s,scope,req.sequence,located,view);
}
function finishDetail(state,scope,id,detailSequence,located,view){
  if(state?.scope!==scope)return state;
  const req=state.request;
  if(!req||req.id!==id||req.detailSequence==null||req.detailSequence!==detailSequence)return state;
  return settle(state,scope,req.sequence,located,view);
}
function recent(state,scope,view){
  return current(state,scope).recent.flatMap(id=>{const action=actionInfo(view,id);return action?[action]:[];});
}
function menuGroups(view){
  return (view?.groups??[]).map(group=>({id:group.id,label:group.label,actions:group.actions.filter(a=>Object.hasOwn(TARGETS,a.id)&&a.id!=='route')}));
}
module.exports={MAX_RECENT,MAX_WAIT_MS,TARGETS,fresh,current,actionInfo,begin,cancel,isCurrent,settle,finishSample,finishDetail,recent,menuGroups};
