// Optional candidate comparison for the existing student monitoring answer.
// The candidate positions are published classroom landmarks, not new stations.
const evidence=require('./monitoring-explorer.cjs');
const locations=require('./monitoring-location.cjs');
const review=require('./student-evidence-review.cjs');
const spatial=require('./diffusion-spatial-comparison.cjs');
const MAX_POINTS=4,MAX_NOTE=500;
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const text=s=>typeof s==='string'&&s.trim().length>0;
const coordinate=p=>Array.isArray(p)&&p.length===2&&p.every(finite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const single=(items,id)=>items.filter(item=>item?.id===id).length===1;
function pointToken(point){
  if(!text(point?.id)||!text(point.properties?.name)||!coordinate(point.geometry?.coordinates))return null;
  const props=point.properties;
  return JSON.stringify([point.id,point.geometry.coordinates,props.name,props.kind??null,props.description??null,
    finite(props.riverDistance)&&props.riverDistance>=0?props.riverDistance:null]);
}
function catalog({scenario,frame,landmarks=[],records=[],baselines=[],referencePoints=[]}){
  const frameToken=review.frameToken(frame),source=[scenario?.lon,scenario?.lat];
  if(!frameToken||!coordinate(source)||!Array.isArray(frame.result.features))return null;
  const entries=evidence.buildSeries(records,baselines).series.flatMap(group=>group.entries);
  const refs=referencePoints.filter(ref=>text(ref?.id)&&single(referencePoints,ref.id)&&text(ref.name)&&coordinate([ref.lon,ref.lat]));
  const points=landmarks.filter(point=>pointToken(point)&&single(landmarks,point.id));
  const matches=(entry,id)=>locations.matchingLandmark(entry,landmarks)?.id===id;
  const items=points.map(point=>{
    const current=entries.filter(entry=>entry.kind==='current'&&matches(entry,point.id));
    const earlier=entries.filter(entry=>entry.kind==='baseline'&&matches(entry,point.id)&&current.some(record=>evidence.comparable(record,entry)));
    const plans=refs.filter(ref=>matches({point:ref.name,lon:ref.lon,lat:ref.lat},point.id));
    const relation=spatial.sourceRelation(source,point.geometry.coordinates);
    const riverDistance=finite(point.properties.riverDistance)&&point.properties.riverDistance>=0?point.properties.riverDistance:null;
    return {id:point.id,token:pointToken(point),point,current,earlier,plans,relation,
      modelAngle:frame.result.river?null:spatial.directionDifference(relation?.bearing,frame.result.bearing),
      riverDistance:frame.result.river?riverDistance:null};
  });
  return {frameToken,items,points};
}
const fresh=scope=>({scope,open:false,items:[],notice:null});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
function setOpen(state,scope,open){const s=current(state,scope);return {...s,open:!!open};}
function add(state,scope,catalog,id){
  const s=current(state,scope),item=catalog?.items.find(item=>item.id===id);
  if(!item)return {...s,open:true,notice:'unavailable'};
  if(s.items.some(row=>row.id===id))return {...s,open:true,notice:'duplicate'};
  if(s.items.length>=MAX_POINTS)return {...s,open:true,notice:'full'};
  return {...s,open:true,notice:'added',items:[...s.items,{id,token:item.token,reviewToken:catalog.frameToken,note:''}]};
}
function view(state,scope,catalog){
  return current(state,scope).items.map(item=>{
    const found=catalog?.items.find(row=>row.id===item.id&&row.token===item.token)??null;
    return {item,point:found,reviewed:!!found&&item.reviewToken===catalog.frameToken};
  });
}
function edit(state,scope,id,note){
  const s=current(state,scope);
  if(typeof note!=='string')return s;
  return {...s,items:s.items.map(item=>item.id===id?{...item,note:note.slice(0,MAX_NOTE)}:item)};
}
function recheck(state,scope,catalog,id){
  const s=current(state,scope),row=view(s,scope,catalog).find(r=>r.item.id===id);
  if(!row?.point)return s;
  return {...s,notice:null,items:s.items.map(item=>item.id===id?{...item,reviewToken:catalog.frameToken}:item)};
}
function remove(state,scope,id){
  const s=current(state,scope);return {...s,notice:null,items:s.items.filter(item=>item.id!==id)};
}
function resolve(state,scope,catalog,id,canWrite){
  if(canWrite!==true)return null;
  const row=view(state,scope,catalog).find(item=>item.item.id===id);
  return row?.reviewed?row.point.point:null;
}
function spacing(rows){
  const valid=rows.filter(row=>row.point);
  const pairs=[];
  for(let i=0;i<valid.length;i++)for(let j=i+1;j<valid.length;j++){
    const a=valid[i].point,b=valid[j].point;
    const relation=spatial.sourceRelation(a.point.geometry.coordinates,b.point.geometry.coordinates);
    if(relation)pairs.push({first:a.id,second:b.id,distance:relation.distance});
  }
  return pairs;
}
module.exports={MAX_POINTS,MAX_NOTE,pointToken,catalog,fresh,current,setOpen,add,view,edit,recheck,remove,resolve,spacing};
