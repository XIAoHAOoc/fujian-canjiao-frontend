// Read-only, exact-record links between the current student's saved calculation
// map and its already authorized current-stage monitoring references.
const monitoring=require('./monitoring-explorer.cjs');
const reader=require('./monitoring-reader.cjs');
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const positioned=entry=>finite(entry?.lon)&&finite(entry?.lat)&&Math.abs(entry.lon)<=180&&Math.abs(entry.lat)<=90;
const positionId=entry=>positioned(entry)?JSON.stringify([entry.lon,entry.lat]):null;

function catalog(records){
  const raw=Array.isArray(records)?records:[];
  const counts=new Map();
  for(const item of raw)if(typeof item?.id==='string')counts.set(item.id,(counts.get(item.id)??0)+1);
  const entries=[],positions=new Map();let excluded=0,unlocated=0;
  for(const item of raw){
    const entry=monitoring.normalize(item,'current');
    // The existing formal reference requires a unique current ID. Never use
    // ambiguous versions or repeated raw IDs for cross-tool navigation.
    if(!entry||counts.get(entry.id)!==1||!reader.token(entry)){excluded++;continue;}
    const id=positionId(entry);
    if(id===null){unlocated++;continue;}
    entries.push(entry);
    if(!positions.has(id))positions.set(id,{id,coordinate:[entry.lon,entry.lat],entries:[]});
    positions.get(id).entries.push(entry);
  }
  const sorted=[...positions.values()].sort((a,b)=>b.coordinate[1]-a.coordinate[1]||a.coordinate[0]-b.coordinate[0]).map((group,index)=>({
    ...group,number:index+1,entries:group.entries.sort((a,b)=>b.time-a.time||a.key.localeCompare(b.key)),
    name:[...new Set(group.entries.map(entry=>entry.point))].join(' / ')
  }));
  return {positions:sorted,entries,excluded,unlocated};
}
function reference(entry){
  const token=reader.token(entry),position=positionId(entry);
  return entry?.kind==='current'&&token&&position!==null?{key:entry.key,token,position}:null;
}
function resolve(data,ref){
  if(!ref?.token)return null;
  const matches=(data?.entries??[]).filter(entry=>entry.key===ref.key&&positionId(entry)===ref.position&&reader.token(entry)===ref.token);
  return matches.length===1?matches[0]:null;
}
const fresh=scope=>({scope,enabled:false,position:null,record:null});
function current(state,scope,data){
  if(state?.scope!==scope)return fresh(scope);
  const position=data?.positions.find(item=>item.id===state.position);
  const record=position&&state.record?.position===position.id&&resolve(data,state.record)?state.record:null;
  const enabled=state.enabled&&!!data?.positions.length;
  const id=position?.id??null;
  return enabled===state.enabled&&id===state.position&&record===state.record?state:
    {...state,enabled,position:id,record};
}
function setOpen(state,scope,data,enabled){
  const s=current(state,scope,data);
  const next=enabled===true&&!!data?.positions.length;
  return next===s.enabled?s:{...s,enabled:next};
}
function selectPosition(state,scope,data,id){
  const s=current(state,scope,data);
  const position=data?.positions.find(item=>item.id===id);
  if(!s.enabled||!position||s.position===id)return s;
  return {...s,position:id,record:position.entries.length===1?reference(position.entries[0]):null};
}
function selectRecord(state,scope,data,ref){
  const s=current(state,scope,data),entry=resolve(data,ref);
  return s.enabled&&entry&&ref.position===s.position?{...s,record:reference(entry)}:s;
}
function locate(state,scope,data,ref){
  const s=current(state,scope,data),entry=resolve(data,ref);
  return entry?{...s,enabled:true,position:ref.position,record:reference(entry)}:s;
}
function request(state,scope,data,sequence){
  const s=current(state,scope,data);
  if(!s.enabled||!resolve(data,s.record)||!Number.isSafeInteger(sequence)||sequence<1)return null;
  return {scope,sequence,reference:s.record};
}
// Recheck both the full current-stage catalog and the target tool's visible
// projection. A stale request may not choose another record as fallback.
function resolveRequest(scope,data,series,req){
  if(req?.scope!==scope||!Number.isSafeInteger(req.sequence)||req.sequence<1)return null;
  const entry=resolve(data,req.reference);
  if(!entry)return null;
  const matches=(Array.isArray(series)?series:[]).flatMap(group=>group.entries??[]).filter(item=>
    item.kind==='current'&&item.key===entry.key&&reader.token(item)===req.reference.token&&positionId(item)===req.reference.position);
  return matches.length===1?matches[0]:null;
}
module.exports={catalog,reference,resolve,fresh,current,setOpen,selectPosition,selectRecord,locate,request,resolveRequest};
