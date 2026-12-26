// Read-only student comparison of confirmed, scoped replay snapshots.
// No model requests, parameter generation, optimisation, or report edits.
const replay=require('./diffusion-replay.cjs');
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const text=s=>typeof s==='string'&&s.trim().length>0;
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
function variables(fields){
  return (Array.isArray(fields)?fields:[]).filter(f=>f?.editable===true&&text(f.key)&&f.key!=='level');
}
function comparableParameters(a,b){
  if(!object(a)||!object(b))return false;
  const keys=Object.keys(a).sort(),other=Object.keys(b).sort();
  return keys.length===other.length&&keys.every((key,i)=>key===other[i]&&finite(a[key])&&finite(b[key]));
}
function changeKeys(a,b){
  if(!comparableParameters(a,b))return null;
  return Object.keys(a).filter(key=>a[key]!==b[key]);
}
function validFrame(frame){
  const r=frame?.result,p=frame?.parameters;
  return !!(text(frame?.id)&&r?.id===frame.id&&text(r?.input?.model)&&text(r?.source?.model)&&
    text(r?.source?.version)&&text(r?.version)&&text(r?.unit)&&finite(r?.maximum)&&r.maximum>=0&&
    object(p)&&Object.keys(p).every(key=>finite(p[key]))&&finite(p.level)&&p.level>0&&r.input.mapping?.level===p.level);
}
function checkDraft(baseline,draft,target,fields){
  if(!validFrame(baseline)||!finite(baseline.parameters[target])||!variables(fields).some(f=>f.key===target))return {status:'unavailable',changed:[]};
  const changes=changeKeys(baseline.parameters,draft);
  if(changes===null)return {status:'invalid',changed:[]};
  if(!changes.length)return {status:'unchanged',changed:[]};
  if(changes.includes('level'))return {status:'threshold',changed:changes};
  if(changes.length===1&&changes[0]===target)return {status:'controlled',changed:changes};
  return {status:changes.length>1?'multiple':'other',changed:changes};
}
function classify(baseline,candidate,target,fields){
  if(!validFrame(baseline)||!validFrame(candidate)||!finite(baseline.parameters[target])||!finite(candidate.parameters[target])||!variables(fields).some(f=>f.key===target))return {status:'unavailable',changed:[]};
  const changes=changeKeys(baseline.parameters,candidate.parameters);
  if(changes===null)return {status:'invalid',changed:[]};
  if(baseline.id===candidate.id)return {status:'baseline',changed:[]};
  if(!replay.sameVersion(baseline,candidate))return {status:'incompatible',changed:changes};
  return checkDraft(baseline,candidate.parameters,target,fields);
}
function pairMetrics(baseline,candidate,target,fields){
  if(classify(baseline,candidate,target,fields).status!=='controlled')return null;
  const before=baseline.result.maximum,after=candidate.result.maximum,delta=after-before;
  const ratio=before>0?delta/before*100:null;
  return {before,after,delta:finite(delta)?delta:null,percent:finite(ratio)?ratio:null,unit:baseline.result.unit};
}
function buildStudy(frames,baselineId,target,fields){
  const baseline=frames.find(f=>f.id===baselineId);
  if(!validFrame(baseline)||!finite(baseline.parameters[target])||!variables(fields).some(f=>f.key===target))return null;
  const rows=frames.map((frame,index)=>({frame,index,...classify(baseline,frame,target,fields)}));
  const eligible=rows.filter(row=>row.status==='controlled');
  return {baseline,rows,eligible};
}
function plotStudy(study,target){
  if(!study)return null;
  const rows=study.rows.filter(row=>row.status==='baseline'||row.status==='controlled');
  const frames=rows.map(row=>row.frame);
  const scale=replay.sharedPeakScale(frames);
  if(!scale||frames.some(f=>!finite(f.parameters[target])))return null;
  const values=frames.map(f=>f.parameters[target]),min=Math.min(...values),max=Math.max(...values);
  const normal=Math.max(Math.abs(min),Math.abs(max),1e-300),low=min/normal,high=max/normal;
  return {min,max,...scale,points:rows.map(({frame,status,index})=>({id:frame.id,index,status,
    value:frame.parameters[target],maximum:frame.result.maximum,
    x:low===high ? 0.5 : (frame.parameters[target]/normal-low)/(high-low),y:1-frame.result.maximum/scale.upper}))};
}
module.exports={variables,checkDraft,classify,pairMetrics,buildStudy,plotStudy};
