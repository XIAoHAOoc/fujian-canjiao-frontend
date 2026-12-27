// Read-only analysis of the teacher-published/frozen monitoring evidence.
// No fabricated observations, unit conversion, threshold judgement, or
// access to unpublished events. Missing point IDs are never guessed by name.
const text=value=>typeof value==='string'&&value.trim().length>0;
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const integer=value=>Number.isSafeInteger(value)&&value>0;
const phases=['initial','middle','late'];
const groupId=entry=>entry.pointId?JSON.stringify([entry.pointId,entry.parameter,entry.unit]):JSON.stringify(['unlinked',entry.key]);
function normalize(record,kind){
  if(!record||!text(record.id)||!integer(record.version)||!text(record.point)||!text(record.parameter)||!text(record.unit)||
    !finite(record.value)||!text(record.measuredAt)||record.quality!=null&&record.quality!=='accepted')return null;
  const time=Date.parse(record.measuredAt);
  if(!Number.isFinite(time))return null;
  if(kind==='baseline'&&(!phases.includes(record.phase)||!integer(record.configVersion)))return null;
  const pointId=text(record.pointId)?record.pointId:null;
  const key=JSON.stringify([kind,record.id,record.version,kind==='baseline'?record.phase:null,kind==='baseline'?record.configVersion:null,time]);
  return {key,id:record.id,version:record.version,kind,pointId,point:record.point,parameter:record.parameter,unit:record.unit,value:record.value,measuredAt:record.measuredAt,time,
    source:text(record.source)?record.source:'未记录',phase:kind==='baseline'?record.phase:null,configVersion:kind==='baseline'?record.configVersion:null,
    lon:finite(record.lon)&&Math.abs(record.lon)<=180&&finite(record.lat)&&Math.abs(record.lat)<=90?record.lon:null,
    lat:finite(record.lon)&&Math.abs(record.lon)<=180&&finite(record.lat)&&Math.abs(record.lat)<=90?record.lat:null};
}
function buildSeries(current=[],earlier=[]){
  const seen=new Map(),conflicts=new Set();let excluded=0;
  for(const [kind,records] of [['current',current],['baseline',earlier]]){
    for(const raw of Array.isArray(records)?records:[]){
      const entry=normalize(raw,kind);if(!entry){excluded++;continue;}
      if(conflicts.has(entry.key)){excluded++;continue;}
      const prior=seen.get(entry.key);
      if(prior){
        // Reject conflicting snapshots of an identical observation identity,
        // and coalesce exact repeats, without manufacturing averages.
        if(JSON.stringify(prior)!==JSON.stringify(entry)){seen.delete(entry.key);conflicts.add(entry.key);excluded+=2;}
        continue;
      }
      seen.set(entry.key,entry);
    }
  }
  const groups=new Map();
  for(const entry of seen.values()){
    const id=groupId(entry);
    if(!groups.has(id))groups.set(id,{id,point:entry.point,pointId:entry.pointId,parameter:entry.parameter,unit:entry.unit,entries:[]});
    groups.get(id).entries.push(entry);
  }
  const series=[...groups.values()].filter(group=>group.entries.some(entry=>entry.kind==='current')).map(group=>{
    const entries=group.entries.sort((a,b)=>a.time-b.time||a.key.localeCompare(b.key));
    const point=entries.filter(entry=>entry.kind==='current').at(-1).point;
    return {...group,point,entries,current:entries.filter(entry=>entry.kind==='current').length};
  }).sort((a,b)=>a.point.localeCompare(b.point,'zh-CN')||a.parameter.localeCompare(b.parameter,'zh-CN')||a.unit.localeCompare(b.unit,'zh-CN')||a.id.localeCompare(b.id));
  return {series,excluded};
}
function comparable(current,baseline){
  return !!current&&!!baseline&&current.kind==='current'&&baseline.kind==='baseline'&&!!current.pointId&&
    current.pointId===baseline.pointId&&current.parameter===baseline.parameter&&current.unit===baseline.unit&&baseline.time<current.time&&
    finite(current.value)&&finite(baseline.value);
}
function compare(current,baseline){
  if(!comparable(current,baseline))return null;
  const delta=current.value-baseline.value;if(!finite(delta))return null;
  const relative=baseline.value>0?delta/baseline.value*100:null;
  return {delta:Number(delta.toPrecision(8)),percent:finite(relative)?Number(relative.toPrecision(6)):null,
    direction:delta>0?'increase':delta<0?'decrease':'same',elapsedMs:current.time-baseline.time,unit:current.unit};
}
function plot(entries){
  if(!entries.length)return null;
  let first=Infinity,last=-Infinity,min=Infinity,max=-Infinity;
  for(const entry of entries){first=Math.min(first,entry.time);last=Math.max(last,entry.time);min=Math.min(min,entry.value);max=Math.max(max,entry.value);}
  // Fixed padding for single values; no artificial timestamps/samples are shown.
  if(first===last){first=Math.max(-8640000000000000,first-60000);last=Math.min(8640000000000000,last+60000);}
  if(min===max){const pad=Math.max(Math.abs(min)*.1,1e-9);if(finite(min-pad))min-=pad;if(finite(max+pad))max+=pad;}
  const span=last-first,scale=Math.max(Math.abs(min),Math.abs(max),1e-300),low=min/scale,high=max/scale;
  return {first,last,min,max,points:entries.map(entry=>({key:entry.key,x:(entry.time-first)/span,y:high===low ? 0.5 : 1-(entry.value/scale-low)/(high-low)}))};
}
function compareRuns(before,after,fields=[]){
  const a=before?.result,b=after?.result;
  if(!a||!b)return null;
  const modelA=a.input?.model,modelB=b.input?.model;
  const unitA=a.unit||(a.river?'mg/L':'mg/m³'),unitB=b.unit||(b.river?'mg/L':'mg/m³');
  const changed=fields.filter(f=>!Object.is(before.parameters?.[f.key],after.parameters?.[f.key])).map(f=>({key:f.key,label:f.label,unit:f.unit,from:before.parameters?.[f.key],to:after.parameters?.[f.key]}));
  const thresholdA=a.input?.mapping?.level,thresholdB=b.input?.mapping?.level;
  const sameModel=text(modelA)&&modelA===modelB,sameUnit=unitA===unitB,sameThreshold=finite(thresholdA)&&thresholdA===thresholdB;
  const difference=sameModel&&sameUnit&&finite(a.maximum)&&finite(b.maximum)&&finite(b.maximum-a.maximum)?Number((b.maximum-a.maximum).toPrecision(8)):null;
  return {changed,sameModel,sameUnit,sameThreshold,difference,unit:sameUnit?unitB:null,controlled:changed.length===1&&changed[0].key!=='level'&&finite(changed[0].from)&&finite(changed[0].to)&&sameModel&&sameUnit&&sameThreshold};
}
module.exports={normalize,buildSeries,comparable,compare,plot,compareRuns};
