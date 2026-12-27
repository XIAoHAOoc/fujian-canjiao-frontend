// Read-only, student-scoped review of two saved classroom stages.
// Nothing here requests other students' data, writes answers, or rates decisions.
const replay=require('./diffusion-replay.cjs');
const review=require('./student-evidence-review.cjs');
const evidence=require('./monitoring-explorer.cjs');
const reader=require('./monitoring-reader.cjs');
const placement=require('./student-monitoring-placement.cjs');
const resources=require('./student-resource-comparison.cjs');
const phases=['initial','middle','late'],statuses=['draft','returned','submitted','reviewed'];
const MAX_NOTE=800;
const arr=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'&&v.trim().length>0;
const note=v=>typeof v==='string'?v:'';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const positive=v=>Number.isSafeInteger(v)&&v>0;
const coord=p=>Array.isArray(p)&&p.length===2&&p.every(finite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const unique=(list,id)=>list.filter(item=>item?.id===id).length===1;
const phaseIndex=p=>phases.indexOf(p);
const own=(lab,context,entry)=>lab&&text(lab.id)&&lab.studentId===context.studentId&&lab.eventId===context.eventId&&
  lab.scenarioId===context.scenarioId&&lab.configId===entry.id&&lab.phase===entry.phase&&statuses.includes(lab.status)&&positive(lab.version);
const identity=context=>context&&[context.studentId,context.eventId,context.scenarioId].every(text)?
  JSON.stringify([context.studentId,context.eventId,context.scenarioId]):null;
function choices(entries,context,currentId,currentLab){
  if(!identity(context))return [];
  const allowed=arr(entries).filter(entry=>text(entry?.id)&&entry.eventId===context.eventId&&entry.scenarioId===context.scenarioId&&
    phases.includes(entry.phase)&&unique(entries,entry.id));
  return allowed.filter(entry=>allowed.filter(item=>item.phase===entry.phase).length===1).flatMap(entry=>{
    const status=entry.id===currentId&&own(currentLab,context,entry)?currentLab.status:entry.status;
    if(entry.published!==true&&!statuses.includes(status))return [];
    return [{id:entry.id,phase:entry.phase,status:statuses.includes(status)?status:null,published:entry.published===true,
      hasSaved:statuses.includes(status)}];
  }).sort((a,b)=>phaseIndex(a.phase)-phaseIndex(b.phase));
}
function snapshot(detail,context,entry){
  if(!identity(context)||!entry?.hasSaved||!text(entry.id)||!phases.includes(entry.phase))return {status:'unavailable'};
  const cfg=detail?.config,lab=detail?.lab,settings=cfg?.config;
  if(!cfg||cfg.id!==entry.id||cfg.eventId!==context.eventId||cfg.phase!==entry.phase||
    cfg.scenarioId!==context.scenarioId||settings?.scenario?.id!==context.scenarioId||
    !own(lab,context,entry))return {status:'unavailable'};
  if(lab.input?.legacy!==false||!positive(lab.configVersion)||cfg.version!==lab.configVersion)return {status:'legacy'};
  const scenario=settings.scenario,source=[scenario.lon,scenario.lat],points=arr(detail.landmarks).filter(p=>placement.pointToken(p)&&unique(detail.landmarks,p.id));
  const byPoint=id=>points.find(p=>p.id===id)??null;
  const obs=lab.observations??{};
  const defaultModel=settings.model;
  const candidate={id:lab.result?.id,parameters:lab.input.parameters,result:lab.result};
  const frameToken=review.frameToken(candidate);
  const frame=frameToken&&coord(source)&&Array.isArray(lab.result.features)&&lab.result.input.model===defaultModel&&
    candidate.parameters.level>0&&(defaultModel!=='河流一维对流扩散'||!!lab.result.river)?candidate:null;
  const judgments=arr(obs.landmarks).filter(row=>row&&unique(obs.landmarks,row.id)&&byPoint(row.id)&&['inside','outside','unavailable'].includes(row.state))
    .map(row=>({id:row.id,token:placement.pointToken(byPoint(row.id)),name:byPoint(row.id).properties.name,state:row.state}));
  const rawMonitoring=arr(settings.monitoring),rawBaselines=arr(settings.monitoringBaselines);
  // An earlier reference must be from a strictly earlier curriculum phase as
  // well as an earlier original sample time. Raw stages remain independent.
  const baselines=rawBaselines.filter(item=>phases.includes(item?.phase)&&phaseIndex(item.phase)<phaseIndex(entry.phase));
  const valid=reader.project(rawMonitoring,baselines).entries;
  const selectedRecord=(id,kind)=>{
    if(!text(id))return null;
    const candidates=valid.filter(row=>row.id===id&&row.kind===kind&&reader.token(row));
    return candidates.length===1?candidates[0]:null;
  };
  const m=rawMonitoring.length&&obs.monitoring?obs.monitoring:null;
  const measurement=m?selectedRecord(m.measurementId,'current'):null;
  const earlier=m?selectedRecord(m.baselineId,'baseline'):null;
  const baseline=measurement&&earlier&&evidence.comparable(measurement,earlier)?earlier:null;
  const proposed=m?byPoint(m.landmarkId):null;
  const resourceOptions=arr(settings.resources);
  const selectedResource=text(obs.resource?.id)?resourceOptions.find(item=>item?.id===obs.resource.id&&unique(resourceOptions,item.id)&&resources.tokenFor(item)):null;
  // Project only allowlisted public resource fields, not a raw response.
  const resource=selectedResource?{
    id:selectedResource.id,token:resources.tokenFor(selectedResource),name:selectedResource.name,unit:selectedResource.unit,
    available:selectedResource.available,source:selectedResource.source,version:selectedResource.version,recordVersion:selectedResource.recordVersion,
    location:typeof selectedResource.location==='string'?selectedResource.location:'',position:coord([selectedResource.lon,selectedResource.lat])?[selectedResource.lon,selectedResource.lat]:null
  }:null;
  const readingOptions=arr(settings.readings);
  const selectedReading=text(obs.reading?.id)?readingOptions.find(item=>item?.id===obs.reading.id&&unique(readingOptions,item.id)&&text(item.title)&&positive(item.version)):null;
  const reading=selectedReading?{id:selectedReading.id,title:selectedReading.title,version:selectedReading.version,source:note(selectedReading.source)}:null;
  const monitoring={offered:rawMonitoring.length>0,proposed,measurement,baseline,reason:m?note(m.reason):'',analysis:m?note(m.analysis):'',
    missingPoint:!!m?.landmarkId&&!proposed,missingMeasurement:!!m?.measurementId&&!measurement,missingBaseline:!!m?.baselineId&&!baseline};
  const resourceAnswer={offered:resourceOptions.length>0,resource,reason:resourceOptions.length?note(obs.resource?.reason):'',
    missing:!!obs.resource?.id&&!resource};
  const readingAnswer={reading,explanation:readingOptions.length?note(obs.reading?.explanation):'',missing:!!obs.reading?.id&&!reading};
  const model=frame?frame.result.input.model:null;
  const windTo=model&&model!=='河流一维对流扩散'&&Number.isInteger(obs.windTo)&&obs.windTo>=0&&obs.windTo<360?obs.windTo:null;
  const fields=arr(detail.fields).filter(f=>text(f?.key)&&text(f.label)&&text(f.unit)&&arr(detail.fields).filter(x=>x?.key===f.key).length===1)
    .map(f=>({key:f.key,label:f.label,unit:f.unit}));
  const summary={scope:identity(context),id:entry.id,phase:entry.phase,status:lab.status,labVersion:lab.version,configVersion:cfg.version,
    caseVersion:text(settings.caseVersion)?settings.caseVersion:null,
    scenario:{id:scenario.id,name:note(scenario.name),pollutant:note(scenario.pollutant),lon:scenario.lon,lat:scenario.lat},
    points,fields,frame,frameToken:frame?frameToken:null,viewed:obs.mapViewed===true,windTo,judgments,invalidJudgments:arr(obs.landmarks).length-judgments.length,
    monitoring,resourceAnswer,readingAnswer,basis:note(obs.basis),conclusion:note(obs.conclusion)};
  const token=JSON.stringify([context.studentId,summary.id,lab.id,lab.version,cfg.version,summary.caseVersion,source,lab.status,summary.frameToken,
    summary.viewed,summary.windTo,judgments,monitoring,resourceAnswer,readingAnswer,summary.basis,summary.conclusion]);
  return {status:'ready',snapshot:{...summary,token}};
}
function relation(a,b,token){
  if(!a||!b)return 'incomplete';
  return token(a)===token(b)?'same':'different';
}
function measurementComparison(a,b){
  if(!a||!b)return {kind:'incomplete',delta:null};
  if(!reader.token(a)||!reader.token(b))return {kind:'unavailable',delta:null};
  if(a.id===b.id)return {kind:reader.token(a)===reader.token(b)?'same-record':'changed-record',delta:null};
  if(!a.pointId||a.pointId!==b.pointId||a.parameter!==b.parameter||a.unit!==b.unit)return {kind:'different-series',delta:null};
  if(b.time<=a.time)return {kind:'time-order',delta:null};
  if(!coord([a.lon,a.lat])||!coord([b.lon,b.lat])||a.lon!==b.lon||a.lat!==b.lat)return {kind:'position',delta:null};
  const delta=b.value-a.value;
  return finite(delta)?{kind:'comparable',delta:Number(delta.toPrecision(8)),unit:a.unit}:{kind:'unavailable',delta:null};
}
function samples(snapshot){
  const map=new Map();
  for(const entry of [snapshot.monitoring.measurement,snapshot.monitoring.baseline]){
    const id=review.samplePosition(entry);
    if(!id)continue;
    if(!map.has(id))map.set(id,{id,coordinate:[entry.lon,entry.lat],count:0});
    map.get(id).count++;
  }
  return [...map.values()];
}
function compare(left,right){
  if(!left||!right||!left.scope||left.scope!==right.scope||left.id===right.id||left.phase===right.phase||left.scenario.id!==right.scenario.id)return null;
  const [a,b]=[left,right].sort((x,y)=>phaseIndex(x.phase)-phaseIndex(y.phase));
  const ra=a.frame?.result,rb=b.frame?.result;
  const sameCase=!!a.caseVersion&&a.caseVersion===b.caseVersion&&text(a.scenario.pollutant)&&a.scenario.pollutant===b.scenario.pollutant&&
    coord([a.scenario.lon,a.scenario.lat])&&a.scenario.lon===b.scenario.lon&&a.scenario.lat===b.scenario.lat;
  const sameModel=!!ra&&!!rb&&ra.input.model===rb.input.model;
  const compatible=!!(sameCase&&sameModel&&a.frame.id!==b.frame.id&&ra.version===rb.version&&ra.source.model===rb.source.model&&
    ra.source.version===rb.source.version&&ra.unit===rb.unit&&a.frame.parameters.level===b.frame.parameters.level);
  const peakDelta=compatible&&finite(rb.maximum-ra.maximum)?Number((rb.maximum-ra.maximum).toPrecision(8)):null;
  const changes=compatible?Object.keys({...a.frame.parameters,...b.frame.parameters}).sort().flatMap(key=>{
    const fa=a.fields.find(f=>f.key===key),fb=b.fields.find(f=>f.key===key),from=a.frame.parameters[key],to=b.frame.parameters[key];
    return fa&&fb&&fa.unit===fb.unit&&finite(from)&&finite(to)&&from!==to?[{key,label:fa.label,unit:fa.unit,from,to}]:[];
  }):[];
  const judgmentChanges=sameCase&&sameModel?a.judgments.flatMap(old=>{
    const next=b.judgments.find(item=>item.token===old.token);
    return next&&next.state!==old.state?[{id:old.id,name:old.name,from:old.state,to:next.state}]:[];
  }):[];
  const pointChange=relation(a.monitoring.proposed,b.monitoring.proposed,placement.pointToken);
  const resourceA=a.resourceAnswer.resource,resourceB=b.resourceAnswer.resource;
  const resourceChange=!resourceA||!resourceB?'incomplete':resourceA.id!==resourceB.id?'different':
    resourceA.token===resourceB.token?'same':'changed-version';
  return {a,b,key:JSON.stringify([a.id,b.id]),token:JSON.stringify([a.token,b.token]),sameCase,sameModel,compatible,peakDelta,changes,judgmentChanges,pointChange,
    measurement:measurementComparison(a.monitoring.measurement,b.monitoring.measurement),resourceChange};
}
function maps(pair){
  const a=pair.a,b=pair.b,as=samples(a),bs=samples(b);
  // Share a viewport only for equivalent origins/model conventions and the
  // exact same published landmark identities. Each map keeps its own samples.
  const shared=pair.compatible&&same(a.points.map(placement.pointToken).sort(),b.points.map(placement.pointToken).sort());
  if(shared){
    const union=new Map([...as,...bs].map(p=>[p.id,p])),projection=replay.mapProjection([a.frame,b.frame],a.scenario,a.points,[...union.values()]);
    const own=(items)=>projection&&({...projection,samples:(projection.samples??[]).flatMap(p=>{
      const sample=items.find(item=>item.id===p.id);return sample?[{...p,count:sample.count}]:[];
    })});
    return {shared:true,a:own(as),b:own(bs)};
  }
  return {shared:false,a:a.frame?replay.mapProjection([a.frame],a.scenario,a.points,as):null,
    b:b.frame?replay.mapProjection([b.frame],b.scenario,b.points,bs):null};
}
const fresh=scope=>({scope,open:false,first:null,second:null,notes:[]});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
const setOpen=(state,scope,open)=>({...current(state,scope),open:!!open});
function select(state,scope,options,side,id){
  const s=current(state,scope);
  if(!['first','second'].includes(side)||id!==null&&!options.some(item=>item.id===id&&item.hasSaved)||
    id!==null&&id===s[side==='first'?'second':'first'])return s;
  return {...s,[side]:id};
}
function requests(state,scope,options,currentId,listReady){
  const s=current(state,scope);
  const first=listReady===true?options.find(item=>item.id===s.first&&item.hasSaved):null;
  const second=listReady===true?options.find(item=>item.id===s.second&&item.hasSaved):null;
  const requested=!!(s.open&&first&&second&&first.id!==second.id);
  return {first:first??null,second:second??null,requested,
    loadA:requested&&first.id!==currentId?first.id:null,loadB:requested&&second.id!==currentId?second.id:null};
}
function selectedKey(state,scope){
  const s=current(state,scope);
  return s.first&&s.second&&s.first!==s.second?JSON.stringify([s.first,s.second].sort()):null;
}
const noteKey=pair=>JSON.stringify([pair.a.id,pair.b.id].sort());
function noteView(state,scope,pair){
  const s=current(state,scope),key=pair?noteKey(pair):selectedKey(s,scope);
  const item=s.notes.find(n=>n.key===key);
  return {text:item?.text??'',stale:!!item&&(!pair||item.token!==pair.token)};
}
function edit(state,scope,pair,value){
  const s=current(state,scope);
  if(!pair||selectedKey(s,scope)!==noteKey(pair)||typeof value!=='string')return s;
  const key=noteKey(pair),prior=s.notes.find(n=>n.key===key),text=value.slice(0,MAX_NOTE);
  if(!prior&&!text.trim())return s;
  const notes=s.notes.filter(n=>n.key!==key);
  if(text.trim())notes.push({key,token:prior?.token??pair.token,text});
  return {...s,notes:notes.slice(-3)};
}
function recheck(state,scope,pair){
  const s=current(state,scope);
  if(!pair||selectedKey(s,scope)!==noteKey(pair))return s;
  return {...s,notes:s.notes.map(n=>n.key===noteKey(pair)?{...n,token:pair.token}:n)};
}
function clear(state,scope){
  const s=current(state,scope),key=selectedKey(s,scope);
  return {...s,notes:s.notes.filter(n=>n.key!==key)};
}
module.exports={phases,MAX_NOTE,identity,choices,snapshot,compare,maps,measurementComparison,fresh,current,setOpen,select,requests,selectedKey,noteView,edit,recheck,clear};
