// Ordered, discrete observations of the student's existing confirmed runs.
// No parameter generation, solver calls, interpolation, averages, or trend claims.
const study=require('./diffusion-controlled-study.cjs');
const {frameToken}=require('./student-evidence-review.cjs');
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const text=s=>typeof s==='string'&&s.trim().length>0;
const unique=(frames,id)=>frames.filter(frame=>frame?.id===id).length===1;
const key=value=>JSON.stringify(value);
const ordered=(a,b)=>a<b?-1:a>b?1:0;
const isAngular=field=>field?.key==='windFrom'||(typeof field?.unit==='string'&&['°','deg','rad','度','弧度'].includes(field.unit.trim()));
function project(scope,frames,baseId,target,fields){
  const list=Array.isArray(fields)?fields:[],field=study.variables(list).find(f=>f.key===target);
  if(!text(scope)||!text(baseId)||!Array.isArray(frames)||!field||!text(field.label)||typeof field.unit!=='string'||isAngular(field)||
    list.filter(f=>f?.key===target).length!==1||!unique(frames,baseId))return null;
  const base=frames.find(frame=>frame?.id===baseId),token=frameToken(base);
  if(!token||!finite(base.parameters[target])||study.classify(base,base,target,list).status!=='baseline'||!Array.isArray(base.result.features))return null;
  const groups=new Map();
  for(const [index,frame] of frames.entries()){
    if(!unique(frames,frame?.id)||!frameToken(frame)||!Array.isArray(frame.result.features))continue;
    const status=study.classify(base,frame,target,list).status;
    if(!['baseline','controlled','unchanged'].includes(status))continue;
    const value=frame.parameters[target],id=key(value);
    if(!groups.has(id))groups.set(id,{key:id,value,entries:[]});
    groups.get(id).entries.push({frame,index,value,key:id});
  }
  const sorted=[...groups.values()].sort((a,b)=>ordered(a.value,b.value));
  const count=sorted.reduce((sum,group)=>sum+group.entries.length,0);
  return {context:{scope,base,token,axis:JSON.stringify([field.key,field.label,field.unit])},target,field,
    groups:sorted,count,excluded:frames.length-count,unit:base.result.unit};
}
// Preserve the immutable replay object identity as well as the original token.
// A replacement with the same ID or metadata must be explicitly selected again.
function ref(entry){
  const token=entry&&frameToken(entry.frame);
  return token?{key:entry.key,id:entry.frame.id,token,frame:entry.frame}:null;
}
function resolve(model,reference){
  if(!reference||reference.lost)return null;
  const matches=model?.groups.find(group=>group.key===reference.key)?.entries.filter(entry=>
    entry.frame===reference.frame&&entry.frame.id===reference.id&&frameToken(entry.frame)===reference.token)??[];
  return matches.length===1?matches[0]:null;
}
function sameContext(state,model){
  const a=state?.context,b=model?.context;
  return !!a&&!!b&&a.scope===b.scope&&a.base===b.base&&a.token===b.token&&a.axis===b.axis;
}
function adjacent(model,leftKey,rightKey){
  const i=model?.groups.findIndex(group=>group.key===leftKey)??-1;
  return i>=0&&model.groups[i+1]?.key===rightKey;
}
function pairEntries(model,pair){
  if(!pair||pair.lost||!adjacent(model,pair.left.key,pair.right.key))return null;
  const left=resolve(model,pair.left),right=resolve(model,pair.right);
  return left&&right?{left,right}:null;
}
function current(state,model){
  if(!model)return null;
  if(!sameContext(state,model))return {context:model.context,choices:[],pair:null};
  // Taint lost explicit identities, even if the same ID reappears later.
  const choices=state.choices.map(choice=>choice.lost||resolve(model,choice)?choice:{...choice,lost:true});
  const pair=state.pair&&!state.pair.lost&&!pairEntries(model,state.pair)?{...state.pair,lost:true}:state.pair;
  return pair===state.pair&&choices.every((choice,i)=>choice===state.choices[i])?state:{...state,choices,pair};
}
function selected(group,state,model){
  const choice=state?.choices.find(item=>item.key===group.key);
  if(choice){const entry=resolve(model,choice);return {entry,status:entry?'chosen':'stale'};}
  // A unique run may be displayed as a preview. Pin it explicitly on opening
  // an interval; repeated values never get an automatic representative.
  return group.entries.length===1?{entry:group.entries[0],status:'single'}:{entry:null,status:'choose'};
}
function select(state,model,groupKey,id){
  const s=current(state,model),group=model?.groups.find(group=>group.key===groupKey);
  const matches=group?.entries.filter(entry=>entry.frame.id===id)??[];
  if(!s||matches.length!==1)return s;
  const choice=ref(matches[0]);
  if(!choice)return s;
  const old=s.choices.find(item=>item.key===groupKey);
  if(old&&!old.lost&&old.frame===choice.frame&&old.token===choice.token)return s;
  const pair=s.pair&&(s.pair.left.key===groupKey||s.pair.right.key===groupKey)?null:s.pair;
  return {...s,choices:[...s.choices.filter(item=>item.key!==groupKey),choice],pair};
}
function intervals(model,state,fields){
  const s=current(state,model);
  if(!s)return [];
  return model.groups.slice(0,-1).map((group,i)=>{
    const next=model.groups[i+1],left=selected(group,s,model),right=selected(next,s,model);
    const metrics=left.entry&&right.entry?study.pairMetrics(left.entry.frame,right.entry.frame,model.target,fields):null;
    const direction=metrics?metrics.after>metrics.before?'increase':metrics.after<metrics.before?'decrease':'same':null;
    return {leftKey:group.key,rightKey:next.key,low:group.value,high:next.value,left:left.entry,right:right.entry,metrics,direction};
  });
}
function openPair(state,model,leftKey,rightKey,fields){
  const s=current(state,model);
  const interval=intervals(model,s,fields).find(item=>item.leftKey===leftKey&&item.rightKey===rightKey);
  if(!s||!interval?.metrics||!interval.left||!interval.right)return s;
  const left=ref(interval.left),right=ref(interval.right);
  if(!left||!right)return s;
  return {...s,choices:[...s.choices.filter(choice=>choice.key!==leftKey&&choice.key!==rightKey),left,right],pair:{left,right,lost:false}};
}
function activePair(state,model,fields){
  const s=current(state,model),entries=pairEntries(model,s?.pair);
  if(!entries)return null;
  const metrics=study.pairMetrics(entries.left.frame,entries.right.frame,model.target,fields);
  return metrics?{...entries,metrics}:null;
}
function closePair(state,model){
  const s=current(state,model);
  return s?.pair?{...s,pair:null}:s;
}
module.exports={isAngular,project,ref,resolve,current,selected,select,intervals,openPair,activePair,closePair};
