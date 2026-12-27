// Voluntary observation of an existing student's saved calculations.
// Never runs a model, generates parameter levels, interpolates, or edits answers.
const study=require('./diffusion-controlled-study.cjs');
const replay=require('./diffusion-replay.cjs');
const spatial=require('./diffusion-spatial-comparison.cjs');
const {frameToken}=require('./student-evidence-review.cjs');
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const text=s=>typeof s==='string'&&s.trim().length>0;
const unique=(list,id)=>list.filter(item=>item?.id===id).length===1;
const cellKey=(x,y)=>JSON.stringify([x,y]);
function variables(fields){
  const list=Array.isArray(fields)?fields:[];
  return study.variables(list).filter(field=>list.filter(other=>other?.key===field.key).length===1&&
    text(field.label)&&typeof field.unit==='string');
}
function valid(frame){
  return !!(frameToken(frame)&&Array.isArray(frame.result.features)&&frame.parameters.level>0&&
    (frame.result.input.model!=='河流一维对流扩散'||frame.result.river));
}
function sameFixed(base,candidate,x,y){
  if(!valid(base)||!valid(candidate)||!replay.sameVersion(base,candidate)||base.parameters.level!==candidate.parameters.level)return false;
  const keys=Object.keys(base.parameters).sort(),other=Object.keys(candidate.parameters).sort();
  return keys.length===other.length&&keys.every((key,i)=>key===other[i]&&finite(candidate.parameters[key])&&
    (key===x||key===y||base.parameters[key]===candidate.parameters[key]));
}
function project(frames,baselineId,x,y,fields){
  const available=variables(fields);
  if(!Array.isArray(frames)||x===y||!available.some(f=>f.key===x)||!available.some(f=>f.key===y)||!unique(frames,baselineId))return null;
  const base=frames.find(f=>f.id===baselineId);
  if(!valid(base)||!finite(base.parameters[x])||!finite(base.parameters[y]))return null;
  const entries=frames.flatMap((frame,index)=>{
    if(!unique(frames,frame?.id)||!sameFixed(base,frame,x,y))return [];
    return [{frame,index,x:frame.parameters[x],y:frame.parameters[y]}];
  });
  const columns=[...new Set(entries.map(entry=>entry.x))].sort((a,b)=>a<b?-1:a>b?1:0);
  const rows=[...new Set(entries.map(entry=>entry.y))].sort((a,b)=>a<b?-1:a>b?1:0);
  const cells=rows.flatMap(row=>columns.map(column=>({key:cellKey(column,row),x:column,y:row,
    entries:entries.filter(entry=>entry.x===column&&entry.y===row)})));
  return {base,x,y,columns,rows,cells,entries,excluded:frames.length-entries.length,
    occupied:cells.filter(cell=>cell.entries.length>0).length,unit:base.result.unit};
}
function ref(entry){
  const token=entry&&frameToken(entry.frame);
  // Retained replay frames are immutable and retained by object identity.
  // No old geometry is displayed after an ID is replaced, even if metadata matches.
  return token?{id:entry.frame.id,token,frame:entry.frame}:null;
}
function resolve(matrix,reference){
  if(!reference?.token)return null;
  const matches=matrix?.entries.filter(entry=>entry.frame===reference.frame&&entry.frame.id===reference.id&&
    frameToken(entry.frame)===reference.token)??[];
  return matches.length===1?matches[0]:null;
}
const blank=()=>({cell:null,focus:null,a:null,b:null});
function context(scope,matrix,fields){
  if(!matrix)return null;
  const x=variables(fields).find(field=>field.key===matrix.x),y=variables(fields).find(field=>field.key===matrix.y);
  if(!x||!y)return null;
  return {scope,base:matrix.base,token:frameToken(matrix.base),axis:JSON.stringify([x.key,x.label,x.unit,y.key,y.label,y.unit])};
}
function current(selection,ctx,matrix){
  if(!ctx)return null;
  if(!selection||selection.context.scope!==ctx.scope||selection.context.base!==ctx.base||
    selection.context.token!==ctx.token||selection.context.axis!==ctx.axis)return {context:ctx,...blank()};
  const cell=matrix.cells.find(c=>c.key===selection.cell&&c.entries.length);
  const focus=resolve(matrix,selection.focus);
  const f=cell&&focus&&cell.entries.some(entry=>entry.frame===focus.frame)?selection.focus:null;
  const a=resolve(matrix,selection.a)?selection.a:null,b=resolve(matrix,selection.b)?selection.b:null;
  return (cell?.key??null)===selection.cell&&f===selection.focus&&a===selection.a&&b===selection.b?selection:
    {...selection,cell:cell?.key??null,focus:f,a,b};
}
function pickCell(prior,ctx,matrix,key){
  const s=current(prior,ctx,matrix),cell=matrix?.cells.find(item=>item.key===key&&item.entries.length);
  if(!s||!cell)return s;
  return {...s,cell:key,focus:cell.entries.length===1?ref(cell.entries[0]):null};
}
function pickFrame(prior,ctx,matrix,id){
  const s=current(prior,ctx,matrix);
  const matches=matrix?.entries.filter(entry=>entry.frame.id===id)??[];
  if(!s||matches.length!==1)return s;
  const entry=matches[0];
  return {...s,cell:cellKey(entry.x,entry.y),focus:ref(entry)};
}
function slot(prior,ctx,matrix,side,id){
  const s=current(prior,ctx,matrix);
  if(!s||!['a','b'].includes(side))return s;
  if(id==null)return {...s,[side]:null};
  const matches=matrix.entries.filter(entry=>entry.frame.id===id);
  return matches.length===1?{...s,[side]:ref(matches[0])}:s;
}
function compare(matrix,aRef,bRef,fields){
  const a=resolve(matrix,aRef),b=resolve(matrix,bRef);
  if(!a||!b)return {kind:'incomplete'};
  if(a.frame.id===b.frame.id)return {kind:'same-frame'};
  if(a.x===b.x&&a.y===b.y)return {kind:'same-cell'};
  if(a.x!==b.x&&a.y!==b.y)return {kind:'two-variables'};
  const target=a.x!==b.x?matrix.x:matrix.y;
  const metrics=study.pairMetrics(a.frame,b.frame,target,fields);
  return metrics?{kind:'single',target,metrics}: {kind:'unavailable'};
}
function maps(matrix,scenario,landmarks,records,baselines){
  if(!matrix?.entries.length)return null;
  const refs=spatial.references(landmarks,records,baselines);
  return replay.mapProjection(matrix.entries.map(entry=>entry.frame),scenario,refs.points,refs.locations);
}
module.exports={variables,project,ref,resolve,context,current,pickCell,pickFrame,slot,compare,maps};
