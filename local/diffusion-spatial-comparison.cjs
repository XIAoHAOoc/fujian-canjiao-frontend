// Visual comparison of two existing, compatible classroom result maps.
// No contour construction, point concentration estimation, or formal judgement.
const replay=require('./diffusion-replay.cjs');
const review=require('./student-evidence-review.cjs');
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const text=s=>typeof s==='string'&&s.trim().length>0;
const coordinate=p=>Array.isArray(p)&&p.length===2&&p.every(finite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const unique=(items,id)=>items.filter(item=>item?.id===id).length===1;
function compatible(base,candidate){
  return !!(base&&candidate&&base.id!==candidate.id&&review.frameToken(base)&&review.frameToken(candidate)&&
    replay.sameVersion(base,candidate)&&finite(base.parameters.level)&&base.parameters.level>0&&
    base.parameters.level===candidate.parameters.level&&Array.isArray(base.result.features)&&Array.isArray(candidate.result.features));
}
function choices(frames,selectedId){
  if(!unique(frames,selectedId))return [];
  const selected=frames.find(f=>f.id===selectedId);
  return frames.filter(frame=>unique(frames,frame?.id)&&compatible(frame,selected));
}
function references(landmarks=[],records=[],baselines=[]){
  const points=landmarks.filter(item=>text(item?.id)&&unique(landmarks,item.id)&&
    text(item.properties?.name)&&coordinate(item.geometry?.coordinates));
  const timeline=review.monitoringTimeline(records,baselines);
  const items=points.map(item=>({key:JSON.stringify(['landmark',item.id]),id:item.id,kind:'landmark',name:item.properties.name,
    coordinate:item.geometry.coordinates,description:item.properties.description,
    riverDistance:finite(item.properties.riverDistance)&&item.properties.riverDistance>=0?item.properties.riverDistance:null}));
  for(const location of timeline.locations){
    const found=timeline.entries.filter(entry=>review.samplePosition(entry)===location.id);
    items.push({key:JSON.stringify(['sample',location.id]),id:location.id,kind:'sample',
      name:[...new Set(found.map(entry=>entry.point))].join(' / '),coordinate:location.coordinate,records:found});
  }
  return {items,points,locations:timeline.locations,unlocatedCount:timeline.entries.length-timeline.locations.reduce((n,l)=>n+l.count,0)};
}
// Keep the solver's explicit river-axis/threshold identity and gas fill flags.
// Individual filled mesh tiles are not contour lines.
function featureRole(feature){
  if(feature.featureId==='river-axis'&&feature.kind==='line')return 'river-axis';
  if(feature.featureId==='river-threshold'&&(feature.kind==='line'||feature.kind==='point'))return 'river-threshold';
  if(feature.kind==='area'&&(feature.style?.outline===false||feature.style?.lineOpacity===0))return 'fill';
  return 'shape';
}
function project(base,candidate,scenario,landmarks,records,baselines){
  if(!compatible(base,candidate)||!coordinate([scenario?.lon,scenario?.lat]))return null;
  const refs=references(landmarks,records,baselines);
  // Include authorized samples in the common extent even if the user hides
  // their markers; toggling markers must not move either result map.
  const projection=replay.mapProjection([base,candidate],scenario,refs.points,refs.locations);
  if(!projection)return null;
  return {...refs,projection:{...projection,frames:projection.frames.map(layer=>({...layer,
    features:layer.features.map(feature=>({...feature,role:featureRole(feature)}))}))}};
}
function selectedReference(items,key,showSamples){
  return items.find(item=>item.key===key&&(item.kind==='landmark'||showSamples))??null;
}
function clip(width,percent){
  const fraction=finite(percent)?Math.min(100,Math.max(0,percent))/100:0.5;
  const w=finite(width)&&width>0?width:0;
  const divider=w*fraction;
  return {divider,left:divider,right:w-divider,percent:fraction*100};
}
// Great-circle straight-line distance and initial bearing, based solely on
// stored coordinates. Never used as a river path, buffer, or risk estimate.
function sourceRelation(source,point){
  if(!coordinate(source)||!coordinate(point))return null;
  const rad=n=>n*Math.PI/180;
  const lat1=rad(source[1]),lat2=rad(point[1]),dLat=lat2-lat1,dLon=rad(((point[0]-source[0]+540)%360)-180);
  const a=Math.max(0,Math.min(1,Math.sin(dLat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2));
  const distance=6371008.8*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
  const x=Math.sin(dLon)*Math.cos(lat2),y=Math.cos(lat1)*Math.sin(lat2)-Math.sin(lat1)*Math.cos(lat2)*Math.cos(dLon);
  const bearing=distance<1e-6||Math.abs(source[1])===90||Math.abs(x)+Math.abs(y)<1e-12?null:(Math.atan2(x,y)*180/Math.PI+360)%360;
  return {distance,bearing};
}
function directionDifference(bearing,modelBearing){
  if(!finite(bearing)||bearing<0||bearing>=360||!finite(modelBearing)||modelBearing<0||modelBearing>=360)return null;
  return Math.abs(((bearing-modelBearing+540)%360)-180);
}
module.exports={compatible,choices,references,featureRole,project,selectedReference,clip,sourceRelation,directionDifference};
