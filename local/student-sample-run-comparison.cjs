// Read-only comparison of one exact, authorized current-stage sample against
// the student's retained successful snapshots. No new simulation or interpolation.
const replay=require('./diffusion-replay.cjs');
const review=require('./student-evidence-review.cjs');
const samples=require('./student-sampling-overlay.cjs');
const spatial=require('./student-model-sample-comparison.cjs');
const MAX_PRIOR=3;
const DOMAIN_FEATURE='student-original-coverage-outline';
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const coord=p=>Array.isArray(p)&&p.length===2&&p.every(finite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const modelSources={'本地高斯烟羽':['gas','mg/m³'],'本地高斯烟团':['gaussian-puff','mg/m³'],'河流一维对流扩散':['river','mg/L']};

function reference(frame){
  const base=review.frameToken(frame),r=frame?.result,model=modelSources[r?.input?.model];
  if(!base||!model||r.input.mode!=='calculation'||r.source.model!==model[0]||r.unit!==model[1]||
    !finite(frame.parameters.level)||frame.parameters.level<=0||!Array.isArray(r.features))return null;
  // A saved ID is necessary but not sufficient to authorize a stale selection:
  // compare original geometry/metadata and map direction too, not a lossy hash.
  return {id:frame.id,token:JSON.stringify([base,r.coverage??null,r.features,r.windLine??null,r.river?[r.river.range,Object.hasOwn(r.river,'interval'),r.river.interval]:null])};
}
const sameRef=(a,b)=>!!a&&!!b&&a.id===b.id&&a.token===b.token;
function differences(prior,current){
  const a=prior?.parameters,b=current?.parameters;
  if(!a||!b)return null;
  const keys=Object.keys(a).sort(),other=Object.keys(b).sort();
  if(keys.length!==other.length||!keys.every((key,i)=>key===other[i]&&finite(a[key])&&finite(b[key])))return null;
  return keys.filter(key=>a[key]!==b[key]).map(key=>({key,before:a[key],after:b[key]}));
}
function catalog(frames,currentId){
  const list=Array.isArray(frames)?frames:[];
  const last=list.at(-1);
  const counts=new Map();
  for(const frame of list)counts.set(frame?.id,(counts.get(frame?.id)??0)+1);
  const currentRef=reference(last);
  if(!currentRef||last.id!==currentId||counts.get(last.id)!==1)return {current:null,choices:[],excluded:Math.max(0,list.length-1)};
  const current={frame:last,reference:currentRef,index:list.length,changes:[]};
  const choices=[];
  for(let i=0;i<list.length-1;i++){
    const candidate=list[i];
    const ref=reference(candidate);
    if(!ref||counts.get(candidate.id)!==1||!replay.sameVersion(candidate,last)||candidate.parameters.level!==last.parameters.level)continue;
    const changes=differences(candidate,last);
    if(changes===null)continue;
    choices.push({frame:candidate,reference:ref,index:i+1,changes});
  }
  return {current,choices,excluded:list.length-1-choices.length};
}
function defaultSelection(data){
  const latest=data?.choices.at(-1);
  return latest?[latest.reference]:[];
}
function resolved(data,refs){
  if(!data?.current||!Array.isArray(refs))return [];
  const valid=[];
  for(const ref of refs){
    const choice=data.choices.find(row=>sameRef(row.reference,ref));
    if(choice&&!valid.some(item=>item.reference.id===choice.reference.id)&&valid.length<MAX_PRIOR)valid.push(choice);
  }
  return valid.sort((a,b)=>a.index-b.index);
}
function select(data,refs,id,enabled){
  const valid=resolved(data,refs);
  if(!enabled)return valid.filter(row=>row.reference.id!==id).map(row=>row.reference);
  const choice=data?.choices.find(row=>row.reference.id===id);
  if(!choice||valid.some(row=>row.reference.id===id)||valid.length>=MAX_PRIOR)return valid.map(row=>row.reference);
  return [...valid,choice].sort((a,b)=>a.index-b.index).map(row=>row.reference);
}
// Recheck all selected original snapshots immediately before read-only use.
function confirmed(data,refs){
  if(!data?.current||!sameRef(data.current.reference,reference(data.current.frame)))return [];
  return [...resolved(data,refs).filter(row=>sameRef(row.reference,reference(row.frame))),data.current];
}
function exactSample(data,ref){
  const entry=samples.resolve(data,ref);
  if(!entry||!ref?.position)return null;
  const groups=(data?.positions??[]).filter(item=>item.id===ref.position&&coord(item.coordinate)&&
    item.coordinate[0]===entry.lon&&item.coordinate[1]===entry.lat&&Number.isSafeInteger(item.number)&&item.number>0);
  if(groups.length!==1)return null;
  const position=groups[0];
  if(position.entries.filter(item=>{const candidate=samples.reference(item);return candidate&&candidate.key===ref.key&&candidate.token===ref.token&&candidate.position===ref.position;}).length!==1)return null;
  return {entry,position};
}
function displayedFrame(frame,domain){
  // Only append an exact existing coverage ring to a temporary rendering copy.
  // Never mutate the confirmed calculation or use this line as a threshold.
  return !domain?frame:{...frame,result:{...frame.result,features:[...frame.result.features,{
    id:DOMAIN_FEATURE,geometry:{type:'LineString',coordinates:domain},properties:{style:{lineColor:'#63e5c6',lineWidth:2.5}}
  }]}};
}
function projectRows(rows,scenario,landmarks=[],samples=[],resources=[]){
  const visual=rows.filter(row=>row.mapReady).map(row=>displayedFrame(row.frame,row.domain));
  if(!visual.length||!coord([scenario?.lon,scenario?.lat]))return null;
  let west=scenario.lon,east=scenario.lon;
  const extend=point=>{if(coord(point)){west=Math.min(west,point[0]);east=Math.max(east,point[0]);}};
  landmarks.forEach(point=>extend(point?.geometry?.coordinates));
  samples.forEach(point=>extend(point?.coordinate));
  resources.forEach(point=>extend(point?.coordinate));
  for(const frame of visual){
    for(const feature of frame.result.features){
      const g=feature.geometry;
      if(g.type==='Polygon')g.coordinates.forEach(ring=>ring.forEach(extend));
      else if(g.type==='LineString')g.coordinates.forEach(extend);
      else if(g.type==='Point')extend(g.coordinates);
    }
    if(Array.isArray(frame.result.windLine))frame.result.windLine.forEach(extend);
  }
  // The existing local classroom projection does not unwrap the antimeridian.
  // Keep the table, but don't present misleading worldwide wrapped maps.
  if(east-west>180)return null;
  const projection=replay.mapProjection(visual,scenario,landmarks,samples,resources);
  return projection&&projection.frames.every(layer=>layer.skipped===0)?projection:null;
}
function fixedProjection(rows,scenario,selection){
  return projectRows(rows,scenario,[],[{id:selection.position.id,coordinate:[selection.entry.lon,selection.entry.lat],count:1}]);
}
function build(data,refs,sampleCatalog,sampleRef,landmarks,scenario){
  const selection=exactSample(sampleCatalog,sampleRef);
  if(!selection)return null;
  const selected=confirmed(data,refs);
  if(selected.length<2)return null;
  const subset={entries:[selection.entry],positions:[{...selection.position,entries:[selection.entry]}]};
  const rows=selected.map(row=>{
    const result=spatial.compare(row.frame,subset,landmarks);
    const relation=result.rows[0];
    return {frame:row.frame,index:row.index,current:row===data.current,changes:row.changes,
      summary:result.summary,kind:result.kind,domain:result.domain,mapReady:result.mapReady&&!!relation,relation};
  });
  if(rows.some(row=>!row.relation))return null;
  const newest=rows.at(-1).relation.status;
  for(const row of rows)row.change=row.current?'current':row.relation.status==='unavailable'||newest==='unavailable'?'unavailable':
    row.relation.status===newest?'same':'changed';
  return {entry:selection.entry,reference:sampleRef,number:selection.position.number,rows,
    projection:fixedProjection(rows,scenario,selection)};
}
module.exports={MAX_PRIOR,DOMAIN_FEATURE,catalog,defaultSelection,resolved,select,confirmed,projectRows,build};
