// A device-style teaching reader of already authorized monitoring snapshots.
// It has no sensor, sampling, calibration, live measurement, or write API.
const evidence=require('./monitoring-explorer.cjs');
const MAX_RECEIPTS=16;
const text=v=>typeof v==='string'&&v.trim().length>0;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const coord=(lon,lat)=>finite(lon)&&finite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=90;
const positive=n=>Number.isSafeInteger(n)&&n>0;
function project(records,baselines){
  const projection=evidence.buildSeries(records,baselines);
  return {...projection,entries:projection.series.flatMap(group=>group.entries)};
}
// Include the full original record identity and contents. A changed snapshot
// must be loaded again; an old verification never authorizes a new selection.
function token(entry){
  if(!entry||!['current','baseline'].includes(entry.kind)||!text(entry.key)||!text(entry.id)||!positive(entry.version)||
    !text(entry.point)||!text(entry.parameter)||!text(entry.unit)||!finite(entry.value)||!finite(entry.time)||
    !text(entry.measuredAt)||!text(entry.source))return null;
  return JSON.stringify([entry.key,entry.id,entry.version,entry.kind,entry.pointId,entry.point,entry.parameter,entry.unit,entry.value,
    entry.measuredAt,entry.time,entry.source,entry.phase,entry.configVersion,entry.lon,entry.lat]);
}
function fresh(){return {powered:false,selectedKey:null,displayToken:null};}
function select(state,key,entries){
  const entry=entries.find(entry=>entry.key===key&&token(entry));
  return {...state,selectedKey:entry?.key??null,displayToken:null};
}
function power(state){return {...state,powered:!state.powered,displayToken:null};}
function read(state,entry){
  const identity=token(entry);
  if(!state.powered||!identity||state.selectedKey!==entry.key)return state;
  return {...state,displayToken:identity};
}
function isReading(state,entry){
  const identity=token(entry);
  return !!(state?.powered&&identity&&state.selectedKey===entry.key&&state.displayToken===identity);
}
// Require a numeric literal. Empty strings, hex, Infinity, suffixes, and
// automatic unit conversions are not accepted.
function literal(raw){
  if(typeof raw!=='string'||raw.length>120)return null;
  const match=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(raw.trim());
  if(!match)return null;
  const fraction=match[3]??match[4]??'',external=Number(match[5]??0);
  if(!Number.isSafeInteger(external)||Math.abs(external)>1000)return null;
  let digits=((match[2]??'')+fraction).replace(/^0+/,'');
  if(!digits)return '0';
  let exponent=external-fraction.length;
  const trailing=digits.length-digits.replace(/0+$/,'').length;
  if(trailing){digits=digits.slice(0,-trailing);exponent+=trailing;}
  return (match[1]==='-'?'-':'')+digits+'e'+exponent;
}
function verify(state,entry,input){
  if(!isReading(state,entry))return {status:'not-read',valueMatch:false,unitMatch:false,metadata:false,complete:false};
  const numeric=literal(input?.value);
  const valueMatch=numeric!==null&&numeric===literal(String(entry.value));
  const unitMatch=typeof input?.unit==='string'&&input.unit.trim()===entry.unit.trim();
  const metadata=input?.metadata===true;
  const complete=valueMatch&&unitMatch&&metadata;
  return {status:complete?'verified':'review',valueMatch,unitMatch,metadata,complete};
}
function receipt(entry){
  return {key:entry.key,token:token(entry),id:entry.id,version:entry.version,kind:entry.kind,point:entry.point,
    parameter:entry.parameter,unit:entry.unit,value:entry.value,measuredAt:entry.measuredAt,source:entry.source,phase:entry.phase,configVersion:entry.configVersion};
}
function validReceipts(receipts,entries){
  const authorized=new Map(entries.map(entry=>[entry.key,entry]));
  const seen=new Set(),valid=[];
  for(const prior of Array.isArray(receipts)?receipts:[]){
    const entry=prior&&authorized.get(prior.key);
    if(!entry||!prior.token||token(entry)!==prior.token||seen.has(prior.key))continue;
    seen.add(prior.key);valid.push(receipt(entry));
  }
  return valid.slice(-MAX_RECEIPTS);
}
function collect(receipts,state,entry,input,entries){
  const valid=validReceipts(receipts,entries);
  if(!verify(state,entry,input).complete||!entries.some(item=>item.key===entry.key&&token(item)===token(entry)))return valid;
  const identity=token(entry);
  if(valid.some(r=>r.key===entry.key&&r.token===identity))return valid;
  // Use the authoritative snapshot, never the student's entered number or
  // current clock. This is only a local practice receipt.
  return [...valid,receipt(entry)].slice(-MAX_RECEIPTS);
}
function reference(entry,points){
  if(!text(entry?.pointId))return null;
  const matches=(Array.isArray(points)?points:[]).filter(p=>p?.id===entry.pointId);
  if(matches.length!==1)return null;
  const point=matches[0];
  if(point.parameter!==entry.parameter||point.unit!==entry.unit)return null;
  const positioned=coord(point.lon,point.lat)&&coord(entry.lon,entry.lat);
  return {id:point.id,name:text(point.name)?point.name:'未记录',method:text(point.method)?point.method:null,
    frequencyMinutes:finite(point.frequencyMinutes)&&point.frequencyMinutes>0?point.frequencyMinutes:null,
    lon:coord(point.lon,point.lat)?point.lon:null,lat:coord(point.lon,point.lat)?point.lat:null,
    position:!positioned?'unknown':point.lon===entry.lon&&point.lat===entry.lat?'same':'different'};
}
function canUse(entry,state,receipts,records,entries){
  if(entry?.kind!=='current'||!isReading(state,entry)||!validReceipts(receipts,entries).some(r=>r.key===entry.key&&r.token===token(entry)))return false;
  const matches=(Array.isArray(records)?records:[]).filter(raw=>raw?.id===entry.id);
  return matches.length===1&&token(evidence.normalize(matches[0],'current'))===token(entry);
}
module.exports={MAX_RECEIPTS,project,token,fresh,select,power,read,isReading,literal,verify,validReceipts,collect,reference,canUse};
