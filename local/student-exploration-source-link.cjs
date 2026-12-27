// Read-only navigation from a personal note to the exact existing experiment
// source. The receiving tool revalidates the original board key and token.
const reader=require('./monitoring-reader.cjs');
const review=require('./student-evidence-review.cjs');
const location=require('./monitoring-location.cjs');
const text=value=>typeof value==='string'&&value.trim().length>0;
const positive=value=>Number.isSafeInteger(value)&&value>0;
const targets={monitoring:'monitoring',calculation:'replay'};
function parse(ref){
  if(!ref||!Object.hasOwn(targets,ref.kind)||!text(ref.key)||!text(ref.token))return null;
  try{
    const key=JSON.parse(ref.key);
    if(!Array.isArray(key)||key.length!==2||key[0]!==ref.kind||!text(key[1])||JSON.stringify(key)!==ref.key)return null;
    return {kind:ref.kind,id:key[1],target:targets[ref.kind],key:ref.key,token:ref.token};
  }catch{return null;}
}
function request(scope,sequence,reference){
  const parsed=parse(reference);
  if(!text(scope)||!positive(sequence)||!parsed)return null;
  return {scope,sequence,target:parsed.target,reference:{kind:parsed.kind,key:parsed.key,token:parsed.token}};
}
function matches(scope,req,target){
  if(!text(scope)||req?.scope!==scope||!positive(req.sequence)||req.target!==target)return null;
  const parsed=parse(req.reference);
  return parsed?.target===target?parsed:null;
}
function resolveMonitoring(scope,req,series,currentKey){
  const parsed=matches(scope,req,'monitoring');
  if(!parsed||!Array.isArray(series))return null;
  const rows=series.flatMap(group=>group.entries.filter(entry=>entry.key===parsed.id));
  if(rows.length!==1||reader.token(rows[0])!==parsed.token)return null;
  const selection=location.selectRecord(series,rows[0].key,currentKey);
  return selection?{entry:rows[0],selection}:null;
}
function resolveReplay(scope,req,frames){
  const parsed=matches(scope,req,'replay');
  if(!parsed||!Array.isArray(frames))return null;
  const matchesId=frames.filter(frame=>frame.id===parsed.id);
  if(matchesId.length!==1||review.frameToken(matchesId[0])!==parsed.token)return null;
  return {frame:matchesId[0],index:frames.indexOf(matchesId[0])};
}
function returnRequest(scope,sequence,noteId){
  return text(scope)&&positive(sequence)&&positive(noteId)?{scope,sequence,noteId}:null;
}
function returnTarget(scope,req,notes){
  if(req?.scope!==scope||!text(scope)||!positive(req.sequence)||!positive(req.noteId)||!Array.isArray(notes))return null;
  const matches=notes.filter(note=>note.id===req.noteId);
  return matches.length===1?matches[0]:null;
}
// An effect cleaning its previous request must never clear a newer queued
// selection in the same React commit.
function clearPending(current,prior){
  return current&&prior&&current.scope===prior.scope&&current.sequence===prior.sequence?null:current;
}
module.exports={request,resolveMonitoring,resolveReplay,returnRequest,returnTarget,clearPending};
