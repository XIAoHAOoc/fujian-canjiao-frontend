// Classroom evidence recap: the case chapters, real sampling timestamps, and
// model run order are three independent axes. No causal/time alignment,
// model-to-observation calculation, API mutations or fabricated data.
const evidence=require('./monitoring-explorer.cjs');
const reader=require('./monitoring-reader.cjs');
const replay=require('./diffusion-replay.cjs');
const {caseDisplay}=require('./case-display.cjs');
const MAX_PAIRS=6;
const text=v=>typeof v==='string'&&v.trim().length>0;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const positive=v=>Number.isSafeInteger(v)&&v>0;
const id=v=>typeof v==='number'&&positive(v)?String(v):typeof v==='string'&&/^[1-9]\d*$/.test(v)?v:null;
const coords=(lon,lat)=>finite(lon)&&finite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=90;
const samplePosition=entry=>coords(entry?.lon,entry?.lat)?JSON.stringify([entry.lon,entry.lat]):null;

// Only the explicitly linked frozen case version is allowed here. Do not
// expose action bodies, review questions, answer choices, or hidden solutions.
function caseOutline(response,expected){
  const expectedId=id(expected?.id);
  const data=response?.definition;
  if(!expectedId||!positive(expected?.version)||id(response?.caseId)!==expectedId||response.caseVersion!==expected.version||
    id(data?.eventId)!==expectedId||!Array.isArray(data?.stages)||!text(data.eventName))return null;
  const completed=new Set(Array.isArray(response.completedActions)?response.completedActions.filter(text):[]);
  const keys=new Set(),chapters=[];
  for(const [index,stage] of data.stages.entries()){
    if(!text(stage?.key)||!text(stage.name)||!Array.isArray(stage.actions)||keys.has(stage.key))return null;
    keys.add(stage.key);
    const actions=[...new Set(stage.actions.map(a=>a?.id).filter(text))];
    chapters.push({key:stage.key,number:index+1,name:caseDisplay(stage.name),read:actions.filter(key=>completed.has(key)).length,total:actions.length,
      resume:!!response.updatedAt&&response.stage===index});
  }
  return {id:expectedId,version:expected.version,name:caseDisplay(data.eventName),time:text(data.eventTime)?caseDisplay(data.eventTime):null,
    source:text(data.source)?caseDisplay(data.source):null,chapters};
}

// Buckets are derived only from the existing authorized projection and retain
// all simultaneous records rather than averaging them.
function monitoringTimeline(records,baselines){
  const projection=evidence.buildSeries(records,baselines),entries=projection.series.flatMap(group=>group.entries).sort((a,b)=>a.time-b.time||a.key.localeCompare(b.key));
  const buckets=new Map(),locations=new Map();
  for(const entry of entries){
    if(!buckets.has(entry.time))buckets.set(entry.time,{time:entry.time,entries:[]});
    buckets.get(entry.time).entries.push(entry);
    const location=samplePosition(entry);
    if(location){
      if(!locations.has(location))locations.set(location,{id:location,coordinate:[entry.lon,entry.lat],count:0});
      locations.get(location).count++;
    }
  }
  const times=[...buckets.values()],first=times[0]?.time??null,last=times.at(-1)?.time??null;
  return {...projection,entries,first,last,times:times.map(item=>({...item,fraction:first===last ? .5 : (item.time-first)/(last-first)})),
    locations:[...locations.values()]};
}
function chosenRecord(timeline,time,key){
  const bucket=timeline.times.find(item=>item.time===time);
  return bucket?.entries.find(entry=>entry.key===key)??bucket?.entries[0]??null;
}
function modelLabel(frame){
  const key=replay.timeKey(frame?.result?.input?.model);
  if(key===null)return {kind:'steady',seconds:null};
  if(key===undefined||!finite(frame?.parameters?.[key])||frame.parameters[key]<=0)return {kind:'unknown',seconds:null};
  return {kind:'duration',seconds:frame.parameters[key]};
}
// These are immutable, previously saved calculation IDs from the existing
// scoped replay capture, not draft parameters or teacher comparison runs.
function frameToken(frame){
  const r=frame?.result,p=frame?.parameters;
  if(!text(frame?.id)||frame.id!==r?.id||!text(r.version)||!text(r.source?.model)||!text(r.source?.version)||
    !text(r.unit)||!finite(r.maximum)||r.maximum<0||!p||typeof p!=='object'||Array.isArray(p)||
    !Object.keys(p).length||!Object.values(p).every(finite)||!finite(r.input?.mapping?.level)||r.input.mapping.level!==p.level||
    modelLabel(frame).kind==='unknown')return null;
  return JSON.stringify([frame.id,r.input.model,r.version,r.source.model,r.source.version,r.unit,r.maximum,
    Object.keys(p).sort().map(key=>[key,p[key]]),!!r.clipped]);
}
function validPairs(prior,entries,frames){
  const records=new Map(entries.map(entry=>[entry.key,entry])),runs=new Map(frames.map(frame=>[frame.id,frame]));
  const seen=new Set(),out=[];
  for(const pair of Array.isArray(prior)?prior:[]){
    const entry=records.get(pair?.recordKey),frame=runs.get(pair?.frameId);
    const recordToken=reader.token(entry),runToken=frameToken(frame);
    if(!recordToken||!runToken||recordToken!==pair?.recordToken||runToken!==pair?.frameToken)continue;
    const key=JSON.stringify([entry.key,frame.id]);
    if(seen.has(key))continue;seen.add(key);
    out.push({key,recordKey:entry.key,frameId:frame.id,recordToken,frameToken:runToken});
  }
  return out.slice(-MAX_PAIRS);
}
function pin(prior,entry,frame,entries,frames){
  const valid=validPairs(prior,entries,frames),recordToken=reader.token(entry),runToken=frameToken(frame);
  if(!recordToken||!runToken||!entries.some(e=>e.key===entry.key&&reader.token(e)===recordToken)||
    !frames.some(f=>f.id===frame.id&&frameToken(f)===runToken))return valid;
  const key=JSON.stringify([entry.key,frame.id]);
  return valid.some(p=>p.key===key)?valid:[...valid,{key,recordKey:entry.key,frameId:frame.id,recordToken,frameToken:runToken}].slice(-MAX_PAIRS);
}
module.exports={MAX_PAIRS,caseOutline,monitoringTimeline,chosenRecord,samplePosition,modelLabel,frameToken,validPairs,pin};
