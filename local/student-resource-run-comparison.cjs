// Reuse the existing personal A/B resource trial and authorized saved frames.
// Compare geometry only; never infer availability history, concentration,
// exposure, transport time, suitability, deployment, or an answer.
const run=require('./student-sample-run-comparison.cjs');
const resource=require('./student-resource-comparison.cjs');
const placement=require('./student-monitoring-placement.cjs');
const review=require('./student-evidence-review.cjs');
const geometry=require('./student-model-sample-comparison.cjs');
const MAX_PRIOR=run.MAX_PRIOR,STATUSES=['in-range','in-domain','outside-domain','no-fill','unavailable'];
const coords=p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n))&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const same=(a,b)=>!!a&&!!b&&a.id===b.id&&a.token===b.token;
const sameRefs=(a,b)=>a.length===b.length&&a.every((ref,i)=>same(ref,b[i]));
const fresh=scope=>({scope,open:false,initialized:false,runRefs:[],mapRef:null});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
const hasDraft=(state,scope)=>{const s=current(state,scope);return s.open||s.initialized;};
function catalog(frames,currentId,resourceCatalog){
  const runs=run.catalog(frames,currentId);
  return runs.current&&resourceCatalog?.frameToken===review.frameToken(runs.current.frame)?runs:null;
}
function reconcile(state,scope,data){
  const s=current(state,scope);
  // A parameter draft is not a new confirmed history.
  if(!data?.current)return s;
  const runRefs=s.initialized?run.resolved(data,s.runRefs).map(row=>row.reference):run.defaultSelection(data);
  const mapRef=s.mapRef&&runRefs.some(ref=>same(s.mapRef,ref))?s.mapRef:null;
  if(s.initialized&&sameRefs(s.runRefs,runRefs)&&mapRef===s.mapRef)return s;
  return {...s,initialized:true,runRefs,mapRef};
}
function setOpen(state,scope,data,open){
  const s=reconcile(state,scope,data);return s.open===!!open?s:{...s,open:!!open};
}
function selectRun(state,scope,data,id,enabled){
  const s=reconcile(state,scope,data);
  if(!data?.current)return s;
  const refs=run.select(data,s.runRefs,id,enabled);
  if(sameRefs(refs,s.runRefs))return s;
  return {...s,runRefs:refs,mapRef:s.mapRef&&refs.some(ref=>same(ref,s.mapRef))?s.mapRef:null};
}
function selectMap(state,scope,data,id){
  const s=reconcile(state,scope,data);
  if(!data?.current)return s;
  if(id===data.current.reference.id)return s.mapRef===null?s:{...s,mapRef:null};
  const prior=run.resolved(data,s.runRefs).find(row=>row.reference.id===id);
  return prior&&!same(prior.reference,s.mapRef)?{...s,mapRef:prior.reference}:s;
}
function validCatalog(catalog){
  if(!Array.isArray(catalog?.items)||!Array.isArray(catalog.points)||!Array.isArray(catalog.targets))return null;
  // Validate exact original identities again rather than trusting cached
  // display rows or following a resource name to a guessed landmark.
  const points=catalog.points.filter(p=>p?.geometry?.type==='Point'&&placement.pointToken(p)&&catalog.points.filter(q=>q?.id===p.id).length===1);
  const items=catalog.items.filter(item=>item&&item.id===item.resource?.id&&resource.tokenFor(item.resource)===item.token&&
    item.token&&item.availableMilli===resource.toMilli(item.resource.available)&&catalog.items.filter(other=>other?.id===item.id).length===1);
  const targets=catalog.targets.filter(t=>t&&t.id===t.point?.id&&t.token===placement.pointToken(t.point)&&t.token&&
    points.some(p=>p.id===t.id&&placement.pointToken(p)===t.token)&&catalog.targets.filter(q=>q?.id===t.id).length===1);
  // Reuse the existing resource view, but do not use cached positions or
  // distances for the actual spatial comparison.
  return {...catalog,items:items.map(item=>{const p=[item.resource.lon,item.resource.lat];return {...item,position:coords(p)?p:null};}),points,targets};
}
const change=(status,current)=>status==='unavailable'||current==='unavailable'?'unavailable':status===current?'same':'changed';
const positive=row=>row.status==='valid'&&row.milli>0;
const allocation=row=>({status:row.status,milli:row.milli,included:positive(row)});
function changedCells(cells){
  const latest=cells.at(-1)?.status??'unavailable';
  return cells.map((cell,i)=>({...cell,change:i===cells.length-1?'current':change(cell.status,latest)}));
}
function build(data,refs,resourceCatalog,resourceState,scope,scenario){
  if(!data?.current||resourceCatalog?.frameToken!==review.frameToken(data.current.frame))return null;
  const confirmed=run.confirmed(data,refs);
  if(!confirmed.length||confirmed.length!==run.resolved(data,refs).length+1)return null;
  const valid=validCatalog(resourceCatalog);
  if(!valid)return null;
  const v=resource.view(resourceState,scope,valid);
  const candidates=v.comparison.filter(row=>row.item.id===v.selected?.id||positive(row.a)||positive(row.b));
  const original=candidates.map(row=>row.item.resource),target=v.target?.point??null;
  const frames=confirmed.map(item=>{
    const result=geometry.compareResourceLocations(item.frame,original,valid.points);
    const relation=target?geometry.compareLandmarks(item.frame,[target]).rows[0]:null;
    return {frame:item.frame,index:item.index,current:item===data.current,changes:item.changes,...result,target:relation};
  });
  const rows=candidates.map(({item,a,b})=>{
    const source=item.resource,position=[source.lon,source.lat];
    const cells=changedCells(frames.map(frame=>frame.rows.find(cell=>cell.id===item.id)??{id:item.id,status:'unavailable',reason:'原发布资源无法核对'}));
    return {id:item.id,token:item.token,resource:source,position:coords(position)?position:null,selected:item.id===v.selected?.id,
      A:allocation(a),B:allocation(b),cells};
  });
  const targetRow=target?{id:target.id,point:target,cells:changedCells(frames.map(f=>f.target??{id:target.id,status:'unavailable',reason:'原课堂参照无法核对'}))}:null;
  const mapResources=rows.flatMap(row=>row.position?[{id:row.id,name:row.resource.name,coordinate:row.position}]:[]);
  const projection=run.projectRows(frames,scenario,target?[target]:[],[],mapResources);
  const overview=rows.reduce((counts,row)=>{
    if(row.cells.some(cell=>cell.change==='changed'))counts.changed++;
    if(row.cells.some(cell=>cell.status==='unavailable'))counts.unavailable++;
    return counts;
  },{changed:0,unavailable:0});
  return {frames,rows,target:targetRow,targetMissing:v.targetMissing,selectedId:v.selected?.id??'',active:v.active,projection,overview};
}
function filter(rows,mode,query){
  const q=typeof query==='string'?query.trim().toLocaleLowerCase('zh-CN'):'';
  return rows.filter(row=>(mode==='all'||mode==='changed'&&row.cells.some(cell=>cell.change==='changed')||
    mode==='unavailable'&&row.cells.some(cell=>cell.status==='unavailable'))&&(!q||[row.resource.name,row.id,row.resource.location??'']
    .some(value=>String(value).toLocaleLowerCase('zh-CN').includes(q))));
}
module.exports={MAX_PRIOR,STATUSES,fresh,current,hasDraft,catalog,reconcile,setOpen,selectRun,selectMap,build,filter};
