// Read-only comparison of the currently authorized frozen observation rows.
// Separate locations, original units, actual sample timestamps. Never resample.
const monitoring=require('./monitoring-explorer.cjs');
const {token}=require('./monitoring-reader.cjs');
const MAX_POINTS=4;
const text=value=>typeof value==='string'&&value.trim().length>0;
const coordinates=entry=>Number.isFinite(entry?.lon)&&Number.isFinite(entry?.lat)&&Math.abs(entry.lon)<=180&&Math.abs(entry.lat)<=90;

function project(records){
  const snapshots=new Map(),conflicts=new Set();
  for(const raw of Array.isArray(records)?records:[]){
    if(!text(raw?.id))continue;
    const entry=monitoring.normalize(raw,'current'),identity=token(entry);
    if(!identity||!entry.pointId){conflicts.add(raw.id);continue;}
    const prior=snapshots.get(entry.id);
    if(prior&&token(prior)!==identity)conflicts.add(entry.id);
    else if(!prior)snapshots.set(entry.id,entry);
  }
  const groups=new Map();
  for(const entry of snapshots.values()){
    if(conflicts.has(entry.id))continue;
    const id=JSON.stringify([entry.parameter,entry.unit]);
    if(!groups.has(id))groups.set(id,{id,parameter:entry.parameter,unit:entry.unit,points:new Map()});
    const group=groups.get(id);
    if(!group.points.has(entry.pointId))group.points.set(entry.pointId,{id:entry.pointId,entries:[]});
    group.points.get(entry.pointId).entries.push(entry);
  }
  return [...groups.values()].filter(group=>group.points.size>=2).map(group=>({
    id:group.id,parameter:group.parameter,unit:group.unit,
    points:[...group.points.values()].map(point=>{
      const entries=point.entries.sort((a,b)=>a.time-b.time||a.key.localeCompare(b.key));
      return {...point,name:entries.at(-1).point,entries};
    }).sort((a,b)=>a.name.localeCompare(b.name,'zh-CN')||a.id.localeCompare(b.id))
  })).sort((a,b)=>a.parameter.localeCompare(b.parameter,'zh-CN')||a.unit.localeCompare(b.unit,'zh-CN'));
}
function selected(group,ids){
  const used=new Set(),points=[];
  for(const id of Array.isArray(ids)?ids:[]){
    if(used.has(id))continue;
    const point=group?.points.find(p=>p.id===id);
    if(point){used.add(id);points.push(point);}
    if(points.length===MAX_POINTS)break;
  }
  return points;
}
function toggle(group,ids,id){
  const valid=selected(group,ids).map(p=>p.id);
  if(valid.includes(id))return valid.filter(p=>p!==id);
  return valid.length<MAX_POINTS&&group?.points.some(p=>p.id===id)?[...valid,id]:valid;
}
function ref(entry){return token(entry)?{key:entry.key,token:token(entry)}:null;}
function resolve(entries,reference){
  if(!reference?.token)return null;
  const found=entries.filter(entry=>entry.key===reference.key&&token(entry)===reference.token);
  return found.length===1?found[0]:null;
}
// The two slots are independent, explicitly selected original records.
// Same timestamp by parsed instant, not label or nearest sampling time.
function compare(a,b){
  if(!a||!b)return {kind:'incomplete'};
  if(a.kind!=='current'||b.kind!=='current'||!token(a)||!token(b)||a.id===b.id||!text(a.pointId)||!text(b.pointId)||a.pointId===b.pointId)
    return {kind:'same-point'};
  if(a.parameter!==b.parameter||a.unit!==b.unit)return {kind:'different-series'};
  if(a.time!==b.time)return {kind:'different-time'};
  if(!coordinates(a)||!coordinates(b)||a.lon===b.lon&&a.lat===b.lat)return {kind:'position'};
  const delta=b.value-a.value;
  if(!Number.isFinite(delta))return {kind:'unavailable'};
  return {kind:'comparable',delta:Number(delta.toPrecision(8)),unit:a.unit};
}
module.exports={MAX_POINTS,project,selected,toggle,ref,resolve,compare};
