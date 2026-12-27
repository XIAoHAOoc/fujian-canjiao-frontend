// Personal A/B sets of existing hypothetical classroom references. The
// comparisons consume confirmed model geometry, never generate measurements,
// recommend actual monitoring deployment, score a plan, or write an answer.
const placement=require('./student-monitoring-placement.cjs');
const review=require('./student-evidence-review.cjs');
const run=require('./student-sample-run-comparison.cjs');
const geometry=require('./student-model-sample-comparison.cjs');
const MAX_NOTE=400,MAX_PRIOR=run.MAX_PRIOR;
const KEYS=['A','B'];
const STATUSES=['in-range','in-domain','outside-domain','no-fill','unavailable'];
const same=(a,b)=>!!a&&!!b&&a.id===b.id&&a.token===b.token;
const sameRefs=(a,b)=>a.length===b.length&&a.every((ref,i)=>same(ref,b[i]));
const ref=point=>({id:point.id,token:point.token});
const blank=()=>({refs:[],note:'',reviewed:false,removed:0});
const fresh=scope=>({scope,open:false,initialized:false,anchor:null,runRefs:[],plans:{A:blank(),B:blank()}});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
const runs=(frames,currentId)=>run.catalog(frames,currentId);
const hasDraft=(state,scope)=>{const s=current(state,scope);return s.open||s.initialized||KEYS.some(k=>s.plans[k].note||s.plans[k].refs.length);};

function catalog(runCatalog,placementCatalog,rows){
  if(!runCatalog?.current||!placementCatalog||!Array.isArray(rows)||
    review.frameToken(runCatalog.current.frame)!==placementCatalog.frameToken)return null;
  const points=[];
  for(let i=0;i<rows.length;i++){
    const row=rows[i];
    const matches=placementCatalog.items.filter(item=>item.id===row?.item?.id&&item.token===row.item.token);
    if(matches.length!==1||rows.filter(item=>item?.item?.id===row.item.id).length!==1)continue;
    const item=matches[0];
    if(row.point?.token!==item.token||row.point?.id!==item.id||item.id!==item.point?.id||
      item.point?.geometry?.type!=='Point'||placement.pointToken(item.point)!==item.token||
      placementCatalog.items.filter(candidate=>candidate.id===item.id).length!==1)continue;
    points.push({id:item.id,token:item.token,number:i+1,point:item.point,name:item.point.properties.name});
  }
  return {runs:runCatalog,points:points.slice(0,placement.MAX_POINTS)};
}
function reconcile(state,scope,data){
  const s=current(state,scope);
  // A missing catalog during a parameter draft is not evidence invalidation.
  if(!data?.runs?.current)return s;
  const anchor=data.runs.current.reference;
  const runRefs=s.initialized?run.resolved(data.runs,s.runRefs).map(row=>row.reference):run.defaultSelection(data.runs);
  const changed=!same(s.anchor,anchor)||!sameRefs(s.runRefs,runRefs);
  let modified=changed||!s.initialized;
  const plans={};
  for(const key of KEYS){
    const old=s.plans[key];
    const refs=old.refs.filter((r,i,all)=>data.points.some(p=>same(p,r))&&all.findIndex(other=>same(other,r))===i);
    const lost=old.refs.length-refs.length;
    if(lost||changed){
      plans[key]={...old,refs,removed:old.removed+lost,reviewed:false};
      modified=true;
    }else plans[key]=old;
  }
  return modified?{...s,initialized:true,anchor,runRefs,plans}:s;
}
function setOpen(state,scope,data,open){
  const s=reconcile(state,scope,data);
  return s.open===!!open?s:{...s,open:!!open};
}
function toggle(state,scope,data,key,pointRef,enabled){
  const s=reconcile(state,scope,data);
  if(!data||!KEYS.includes(key)||!data.points.some(p=>same(p,pointRef)))return s;
  const old=s.plans[key],found=old.refs.some(r=>same(r,pointRef));
  if(found===!!enabled)return s;
  const refs=enabled?[...old.refs,ref(pointRef)]:old.refs.filter(r=>!same(r,pointRef));
  return {...s,plans:{...s.plans,[key]:{...old,refs,reviewed:false}}};
}
function selectRun(state,scope,data,id,enabled){
  const s=reconcile(state,scope,data);
  if(!data)return s;
  const runRefs=run.select(data.runs,s.runRefs,id,enabled);
  if(sameRefs(s.runRefs,runRefs))return s;
  return {...s,runRefs,plans:{A:{...s.plans.A,reviewed:false},B:{...s.plans.B,reviewed:false}}};
}
function edit(state,scope,key,note){
  const s=current(state,scope);
  if(!KEYS.includes(key)||typeof note!=='string')return s;
  const old=s.plans[key],value=note.slice(0,MAX_NOTE);
  return old.note===value?s:{...s,plans:{...s.plans,[key]:{...old,note:value,reviewed:false}}};
}
function clear(state,scope,key){
  const s=current(state,scope);
  return KEYS.includes(key)?{...s,plans:{...s.plans,[key]:blank()}}:s;
}
function matrix(data,refs){
  if(!data)return null;
  const confirmed=run.confirmed(data.runs,refs);
  if(!confirmed.length||confirmed.length!==run.resolved(data.runs,refs).length+1)return null;
  const points=data.points.filter(p=>placement.pointToken(p.point)===p.token&&p.id===p.point.id&&p.point.geometry.type==='Point');
  const frames=confirmed.map(row=>{
    const result=geometry.compareLandmarks(row.frame,points.map(p=>p.point));
    return {id:row.reference.id,index:row.index,current:row===data.runs.current,summary:result.summary,kind:result.kind,
      changes:row.changes,relations:result.rows};
  });
  const rows=points.map(point=>({...point,cells:frames.map(frame=>frame.relations.find(r=>r.id===point.id)??{id:point.id,status:'unavailable',reason:'原课堂参照无法核对'})}));
  return {frames,rows};
}
function describe(state,scope,data,table){
  const s=reconcile(state,scope,data);
  const rows=table?.rows??[];
  const plans={};
  for(const key of KEYS){
    const plan=s.plans[key];
    const members=rows.filter(row=>plan.refs.some(r=>same(row,r)));
    const counts=(table?.frames??[]).map((frame,i)=>{
      const values=Object.fromEntries(STATUSES.map(status=>[status,0]));
      for(const member of members){const status=member.cells[i]?.status??'unavailable';values[STATUSES.includes(status)?status:'unavailable']++;}
      return {id:frame.id,values};
    });
    plans[key]={...plan,members,counts,reviewed:plan.reviewed&&members.length===plan.refs.length&&members.length>0};
  }
  const shared=plans.A.members.filter(p=>plans.B.members.some(other=>same(p,other)));
  const onlyA=plans.A.members.filter(p=>!shared.some(other=>same(other,p)));
  const onlyB=plans.B.members.filter(p=>!shared.some(other=>same(other,p)));
  return {plans,shared,onlyA,onlyB};
}
function recheck(state,scope,data,key){
  const s=reconcile(state,scope,data);
  if(!KEYS.includes(key)||!data||!s.plans[key].refs.length||!s.plans[key].note.trim())return s;
  const table=matrix(data,s.runRefs);
  if(!table||!s.plans[key].refs.every(r=>table.rows.some(p=>same(p,r))))return s;
  return {...s,plans:{...s.plans,[key]:{...s.plans[key],reviewed:true,removed:0}}};
}
module.exports={MAX_NOTE,MAX_PRIOR,STATUSES,fresh,current,hasDraft,runs,catalog,reconcile,setOpen,toggle,selectRun,edit,clear,matrix,describe,recheck};
