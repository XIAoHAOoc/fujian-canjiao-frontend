// Independent classroom trial allocations from frozen, authorized resources.
// Never reserves inventory, invents routes, estimates effects or writes an answer.
const review=require('./student-evidence-review.cjs');
const placement=require('./student-monitoring-placement.cjs');
const spatial=require('./diffusion-spatial-comparison.cjs');
const PLANS=['A','B'],MAX_NOTE=600,MAX_INPUT=24;
const text=s=>typeof s==='string'&&s.trim().length>0;
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const coordinate=p=>Array.isArray(p)&&p.length===2&&p.every(finite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const unique=(items,id)=>items.filter(item=>item?.id===id).length===1;
// Published inventory uses integer thousandths; reject values that cannot be
// represented exactly rather than rounding or silently clamping an input.
function toMilli(value){
  if(!finite(value)||value<0)return null;
  const n=Math.round(value*1000);
  return Number.isSafeInteger(n)&&n/1000===value?n:null;
}
function parseQuantity(raw,maximum){
  if(typeof raw!=='string'||!Number.isSafeInteger(maximum)||maximum<0)return {status:'invalid',milli:null};
  const input=raw.trim();
  if(!input)return {status:'blank',milli:null};
  if(input.length>MAX_INPUT||!/^\d+(?:\.\d{1,3})?$/.test(input))return {status:'invalid',milli:null};
  const [whole,fraction='']=input.split('.');
  const n=Number(whole)*1000+Number(fraction.padEnd(3,'0'));
  if(!Number.isSafeInteger(n)||n<0)return {status:'invalid',milli:null};
  return n>maximum?{status:'excess',milli:null}:{status:'valid',milli:n};
}
function tokenFor(resource){
  const milli=toMilli(resource?.available);
  if(!text(resource?.id)||!text(resource.name)||!text(resource.unit)||!text(resource.source)||
    !positive(resource.version)||(resource.recordVersion!==null&&!positive(resource.recordVersion))||milli===null)return null;
  const coords=[resource.lon,resource.lat];
  return JSON.stringify([resource.id,resource.name,resource.unit,milli,resource.source,resource.version,resource.recordVersion,
    typeof resource.location==='string'?resource.location:'',coordinate(coords)?coords:null,text(resource.landmarkId)?resource.landmarkId:null]);
}
function catalog({scenario,frame,resources=[],landmarks=[],placementCatalog=null,targetIds=[]}){
  const frameToken=review.frameToken(frame),source=[scenario?.lon,scenario?.lat];
  if(!frameToken||!coordinate(source)||!Array.isArray(frame.result.features))return null;
  const points=landmarks.filter(p=>placement.pointToken(p)&&unique(landmarks,p.id));
  const monitoring=placementCatalog?.frameToken===frameToken?placementCatalog.items:[];
  const matches=resources.filter(resource=>tokenFor(resource)&&unique(resources,resource.id));
  const items=matches.map(resource=>{
    const coords=[resource.lon,resource.lat],position=coordinate(coords)?coords:null;
    // Only the original explicit landmark reference may be followed. Never
    // infer a resource's coordinates from a landmark or a sampling record.
    const linked=position&&text(resource.landmarkId)?points.find(p=>p.id===resource.landmarkId&&
      p.geometry.coordinates[0]===position[0]&&p.geometry.coordinates[1]===position[1]):null;
    return {id:resource.id,token:tokenFor(resource),resource,availableMilli:toMilli(resource.available),position,
      sourceRelation:position?spatial.sourceRelation(source,position):null,landmarkId:linked?.id??null,
      recordCount:linked?(monitoring.find(p=>p.id===linked.id&&p.token===placement.pointToken(linked))?.current.length??0):0};
  });
  const targets=points.filter(p=>targetIds.includes(p.id)).map(point=>({id:point.id,token:placement.pointToken(point),point,
    recordCount:monitoring.find(item=>item.id===point.id&&item.token===placement.pointToken(point))?.current.length??0}));
  const token=JSON.stringify([frameToken,source,items.map(item=>item.token).sort()]);
  return {frameToken,token,items,points,targets,excluded:resources.length-items.length,
    mapResources:items.flatMap(item=>item.position?[{id:item.id,name:item.resource.name,coordinate:item.position}]:[])};
}
const emptyPlan=()=>({rows:[],note:'',reviewToken:null,retired:0});
const fresh=scope=>({scope,open:false,active:'A',selectedToken:null,targetToken:null,plans:{A:emptyPlan(),B:emptyPlan()}});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
const setOpen=(state,scope,open)=>({...current(state,scope),open:!!open});
const validPlan=plan=>PLANS.includes(plan);
const findResource=(data,token)=>data?.items.find(item=>item.token===token)??null;
const findTarget=(data,token)=>data?.targets.find(item=>item.token===token)??null;
const reviewKey=(data,targetToken)=>data&&(targetToken===null||findTarget(data,targetToken))?JSON.stringify([data.token,targetToken]):null;
function reconcile(state,scope,data){
  const s=current(state,scope);
  if(!data)return s; // pending parameters are not a new confirmed snapshot
  let changed=false;
  const plans={...s.plans};
  for(const key of PLANS){
    const plan=plans[key],rows=plan.rows.filter(row=>findResource(data,row.token));
    const staleReview=plan.reviewToken!==null&&plan.reviewToken!==reviewKey(data,s.targetToken);
    if(rows.length!==plan.rows.length||staleReview){
      plans[key]={...plan,rows,reviewToken:null,retired:plan.retired+plan.rows.length-rows.length};changed=true;
    }
  }
  return changed?{...s,plans}:s;
}
function selectPlan(state,scope,key){
  const s=current(state,scope);return validPlan(key)?{...s,active:key}:s;
}
function selectResource(state,scope,data,token){
  const s=current(state,scope);return findResource(data,token)?{...s,selectedToken:token}:s;
}
function selectTarget(state,scope,data,token){
  const s=current(state,scope);
  if(token!==null&&!findTarget(data,token))return s;
  if(s.targetToken===token)return s;
  return {...s,targetToken:token,plans:{A:{...s.plans.A,reviewToken:null},B:{...s.plans.B,reviewToken:null}}};
}
function changeQuantity(state,scope,data,key,token,raw){
  const s=reconcile(state,scope,data);
  if(!validPlan(key)||!findResource(data,token)||typeof raw!=='string'||raw.length>MAX_INPUT)return s;
  const plan=s.plans[key],old=plan.rows.find(row=>row.token===token);
  if((old?.raw??'')===raw)return s;
  const rows=plan.rows.filter(row=>row.token!==token);
  if(raw.trim())rows.push({token,raw});
  return {...s,active:key,selectedToken:token,plans:{...s.plans,[key]:{...plan,rows,reviewToken:null}}};
}
function editNote(state,scope,key,note){
  const s=current(state,scope);
  if(!validPlan(key)||typeof note!=='string')return s;
  const value=note.slice(0,MAX_NOTE),plan=s.plans[key];
  if(value===plan.note)return s;
  return {...s,plans:{...s.plans,[key]:{...plan,note:value,reviewToken:null}}};
}
function view(state,scope,data){
  const s=current(state,scope);
  const target=s.targetToken===null?null:findTarget(data,s.targetToken);
  const selected=s.selectedToken===null?data?.items[0]??null:findResource(data,s.selectedToken);
  const key=reviewKey(data,s.targetToken);
  const plans={};
  for(const name of PLANS){
    const plan=s.plans[name],rows=(data?.items??[]).map(item=>{
      const raw=plan.rows.find(row=>row.token===item.token)?.raw??'';
      const parsed=parseQuantity(raw,item.availableMilli);
      return {...item,raw,...parsed,remaining:parsed.status==='valid'?item.availableMilli-parsed.milli:null,
        targetRelation:target&&item.position?spatial.sourceRelation(target.point.geometry.coordinates,item.position):null};
    });
    const invalid=rows.filter(row=>row.status==='invalid'||row.status==='excess').length;
    const positiveCount=rows.filter(row=>row.status==='valid'&&row.milli>0).length;
    const missing=plan.rows.filter(row=>!findResource(data,row.token)).length;
    plans[name]={rows,note:plan.note,retired:plan.retired+missing,invalid,positiveCount,
      canReview:!!key&&positiveCount>0&&invalid===0&&missing===0,
      reviewed:!!key&&key===plan.reviewToken&&positiveCount>0&&invalid===0&&missing===0};
  }
  const comparison=(data?.items??[]).map(item=>{
    const a=plans.A.rows.find(row=>row.id===item.id),b=plans.B.rows.find(row=>row.id===item.id);
    return {item,a,b,delta:a.status==='valid'&&b.status==='valid'?b.milli-a.milli:null};
  });
  return {active:s.active,selected,target,plans,comparison,targetMissing:s.targetToken!==null&&!target,
    selectionMissing:s.selectedToken!==null&&!selected};
}
function confirmReview(state,scope,data,key){
  const s=reconcile(state,scope,data);
  if(!validPlan(key)||!view(s,scope,data).plans[key].canReview)return s;
  return {...s,plans:{...s.plans,[key]:{...s.plans[key],reviewToken:reviewKey(data,s.targetToken)}}};
}
function clearPlan(state,scope,key){
  const s=current(state,scope);return validPlan(key)?{...s,plans:{...s.plans,[key]:emptyPlan()}}:s;
}
function resolve(state,scope,data,key,token,canWrite){
  if(canWrite!==true||!validPlan(key))return null;
  const p=view(state,scope,data).plans[key];
  if(!p.reviewed)return null;
  const row=p.rows.find(row=>row.token===token&&row.status==='valid'&&row.milli>0);
  return row?.resource??null;
}
function hasDraft(state,scope){
  const s=current(state,scope);
  return s.open||PLANS.some(key=>s.plans[key].note||s.plans[key].rows.length||s.plans[key].retired);
}
module.exports={PLANS,MAX_INPUT,MAX_NOTE,toMilli,parseQuantity,tokenFor,catalog,fresh,current,setOpen,reconcile,selectPlan,
  selectResource,selectTarget,changeQuantity,editNote,view,confirmReview,clearPlan,resolve,hasDraft};
