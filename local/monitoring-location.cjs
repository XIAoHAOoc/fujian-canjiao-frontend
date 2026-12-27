// Spatial navigation of already authorized monitoring-series records.
// No inferred coordinates, concentration interpolation, or risk regions.
const {comparable}=require('./monitoring-explorer.cjs');
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const coordinate=(lon,lat)=>finite(lon)&&finite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=90;
const positionKey=(lon,lat)=>JSON.stringify([lon,lat]);
const unlocatedKey='unlocated';
const recent=(a,b)=>b.time-a.time||a.key.localeCompare(b.key);
const order=(a,b)=>Number(b.kind==='current')-Number(a.kind==='current')||recent(a,b);
function axis(values,limit){
  let min=Infinity,max=-Infinity;
  for(const value of values){min=Math.min(min,value);max=Math.max(max,value);}
  // Use geographic axes, including a narrow visible extent for a single coordinate.
  if(min===max){min=Math.max(-limit,min-.0005);max=Math.min(limit,max+.0005);}
  return {min,max};
}
function locationMap(series){
  const positions=new Map(),unlocated=[];
  for(const group of series){
    for(const entry of group.entries){
      const record={...entry,seriesId:group.id};
      if(!coordinate(entry.lon,entry.lat)){unlocated.push(record);continue;}
      const id=positionKey(entry.lon,entry.lat);
      if(!positions.has(id))positions.set(id,{id,lon:entry.lon,lat:entry.lat,records:[]});
      positions.get(id).records.push(record);
    }
  }
  const ordered=[...positions.values()].sort((a,b)=>b.lat-a.lat||a.lon-b.lon);
  const bounds=ordered.length?{lon:axis(ordered.map(p=>p.lon),180),lat:axis(ordered.map(p=>p.lat),90)}:null;
  const locations=ordered.map((p,i)=>({...p,number:i+1,records:p.records.sort(order),
    x:(p.lon-bounds.lon.min)/(bounds.lon.max-bounds.lon.min),
    y:(bounds.lat.max-p.lat)/(bounds.lat.max-bounds.lat.min)}));
  return {locations,unlocated:unlocated.sort(order),bounds,
    locatedCount:locations.reduce((sum,p)=>sum+p.records.length,0)};
}
// A historic point requests a compatible current sample only. Preserve the
// chosen current record where possible; otherwise select the latest comparator.
function selectRecord(series,key,currentKey){
  const group=series.find(g=>g.entries.some(entry=>entry.key===key));
  if(!group)return null;
  const clicked=group.entries.find(entry=>entry.key===key);
  if(clicked.kind==='current')return {seriesId:group.id,currentKey:key,baselineKey:undefined,focusKey:key,unpaired:false};
  const current=group.entries.filter(entry=>entry.kind==='current').sort(recent);
  const partner=current.find(entry=>entry.key===currentKey&&comparable(entry,clicked))??current.find(entry=>comparable(entry,clicked));
  return {seriesId:group.id,currentKey:partner?.key??current[0]?.key,baselineKey:partner?clicked.key:undefined,focusKey:key,unpaired:!partner};
}
function positionRelation(current,baseline){
  if(!coordinate(current?.lon,current?.lat)||!coordinate(baseline?.lon,baseline?.lat))return 'unknown';
  return current.lon===baseline.lon&&current.lat===baseline.lat?'same':'different';
}
// Model landmarks are hypothetical teaching references, NOT sampling stations.
// Reverse navigation is only permitted on a unique same-name coordinate match.
// A planned reference point cannot fill a missing sample position.
function matchingLandmark(entry,landmarks){
  if(!coordinate(entry?.lon,entry?.lat)||typeof entry.point!=='string'||!entry.point.trim())return null;
  const matches=(landmarks??[]).filter(landmark=>{
    const coordinates=landmark?.geometry?.coordinates;
    if(!Array.isArray(coordinates)||coordinates.length!==2)return false;
    const [lon,lat]=coordinates;
    return coordinate(lon,lat)&&landmark.properties?.name===entry.point&&
      Math.abs(lon-entry.lon)<=.00001&&Math.abs(lat-entry.lat)<=.00001;
  });
  return matches.length===1?matches[0]:null;
}
module.exports={locationMap,selectRecord,positionRelation,matchingLandmark,unlocatedKey};
