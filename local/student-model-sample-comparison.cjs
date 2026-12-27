// Compare original sampling coordinates against the *stored* teaching map.
// No recalculation, extrapolation, point concentration, exposure or grading.
const review=require('./student-evidence-review.cjs');
const samples=require('./student-sampling-overlay.cjs');
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const coordinate=p=>Array.isArray(p)&&p.length===2&&p.every(finite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const equal=(a,b)=>coordinate(a)&&coordinate(b)&&a[0]===b[0]&&a[1]===b[1];
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const models={'本地高斯烟羽':'gas','本地高斯烟团':'gaussian-puff','河流一维对流扩散':'river'};
const EPS=1e-10;
// The classroom solver publishes one-ring convex grid tiles and a four-corner
// coverage polygon. Never interpret arbitrary contour lines, holes or wrapped
// coordinates as filled areas. Reject malformed/degenerate/nonconvex shapes.
function ring(geometry){
  if(geometry?.type!=='Polygon'||!Array.isArray(geometry.coordinates)||geometry.coordinates.length!==1)return null;
  const raw=geometry.coordinates[0];
  if(!Array.isArray(raw)||raw.length<4||raw.length>12||!raw.every(coordinate)||!equal(raw[0],raw.at(-1)))return null;
  const points=raw.slice(0,-1);
  if(new Set(points.map(p=>JSON.stringify(p))).size!==points.length)return null;
  const lons=points.map(p=>p[0]),lats=points.map(p=>p[1]);
  const bounds=[Math.min(...lons),Math.max(...lons),Math.min(...lats),Math.max(...lats)];
  if(bounds[1]-bounds[0]>180)return null;
  const origin=points[0];
  const area=points.reduce((sum,p,i)=>sum+cross(origin,p,points[(i+1)%points.length]),0);
  if(Math.abs(area)<1e-18)return null;
  const sign=Math.sign(area);
  const edges=points.map((a,i)=>{const b=points[(i+1)%points.length];return {a,b,tolerance:EPS*Math.hypot(b[0]-a[0],b[1]-a[1])};});
  // Every vertex must lie on the same side of every oriented edge.
  if(edges.some(({a,b,tolerance})=>points.some(p=>sign*cross(a,b,p)<-tolerance)))return null;
  return {coordinates:raw,sign,edges,bounds};
}
function contains(shape,p){
  if(!shape||!coordinate(p))return false;
  const [west,east,south,north]=shape.bounds;
  return p[0]>=west-EPS&&p[0]<=east+EPS&&p[1]>=south-EPS&&p[1]<=north+EPS&&
    shape.edges.every(({a,b,tolerance})=>shape.sign*cross(a,b,p)>=-tolerance);
}
function exactDomain(geometry){
  const shape=ring(geometry);
  return shape?.coordinates.length===5?shape:null;
}
function prepare(frame){
  const r=frame?.result,p=frame?.parameters,token=review.frameToken(frame),kind=models[r?.input?.model];
  if(!token||!kind||r.input?.mode!=='calculation'||r.source.model!==kind||!finite(p.level)||p.level<=0||!Array.isArray(r.features))return null;
  const summary={model:r.input.model,version:r.version,sourceVersion:r.source.version,level:p.level,maximum:r.maximum,unit:r.unit,
    time:review.modelLabel(frame),clipped:r.clipped===true};
  if(kind==='river'){
    const {range,interval}=r.river??{};
    if(r.unit!=='mg/L'||!finite(range)||range<=0||!(interval===null||Array.isArray(interval)&&interval.length===2&&
      interval.every(finite)&&interval[0]>=0&&interval[0]<=interval[1]&&interval[1]<=range))return null;
    return {kind:'river',summary,range,interval};
  }
  if(r.unit!=='mg/m³'||r.river)return null;
  const domain=exactDomain(r.coverage);
  const areas=[];let invalid=false;
  for(const feature of r.features){
    const g=feature?.geometry,d=feature?.properties?.data;
    if(g?.type==='LineString'&&Array.isArray(g.coordinates)&&g.coordinates.length>=2&&g.coordinates.every(coordinate))continue;
    const shape=ring(g);
    // Only original threshold-fill tiles with the exact run ID and threshold.
    if(!shape||d?.['模型记录']!==r.id||d['阈值（mg/m³）']!==String(p.level)||d['绘图版本']!=='grid-threshold-fill-1.0'||
      d['范围类别']!=='本次模型输出的网格内超阈值区域'){invalid=true;continue;}
    areas.push(shape);
  }
  const reliable=!invalid&&areas.length>0&&r.maximum>=p.level;
  const empty=!invalid&&areas.length===0&&r.maximum<p.level;
  return {kind:'gas',summary,domain,areas,reliable,empty};
}
function exactSection(entry,landmarks){
  const list=Array.isArray(landmarks)?landmarks:[];
  const matches=list.filter(item=>typeof item?.id==='string'&&item.id.trim()&&item.geometry?.type==='Point'&&
    item.properties?.name===entry.point&&equal(item.geometry.coordinates,[entry.lon,entry.lat]));
  if(matches.length!==1||list.filter(item=>item?.id===matches[0].id).length!==1)return null;
  const distance=matches[0].properties.riverDistance;
  return finite(distance)&&distance>=0?{id:matches[0].id,distance}:null;
}
function riverRelation(model,distance){
  if(distance>model.range)return {status:'outside-domain',reason:'匹配的课堂断面超出原图示河段',distance};
  if(!model.interval)return {status:'no-fill',reason:'原计算没有达到课堂阈值的河段',distance};
  return distance>=model.interval[0]&&distance<=model.interval[1]?
    {status:'in-range',reason:'匹配的课堂断面位于原阈值河段',distance}:
    {status:'in-domain',reason:'匹配的课堂断面在图示河段内，未落入原阈值河段',distance};
}
function gasRelation(model,point,label){
  if(!model.domain)return {status:'unavailable',reason:'缺少有效、未跨反经线的原计算网格边界'};
  if(!contains(model.domain,point))return {status:'outside-domain',reason:label+'位于已计算网格边界之外'};
  if(model.empty)return {status:'no-fill',reason:'原网格峰值低于课堂阈值，未绘出填色区域'};
  if(!model.reliable)return {status:'unavailable',reason:'原阈值填色缺失、口径不一致或几何无效'};
  return model.areas.some(shape=>contains(shape,point))?
    {status:'in-range',reason:label+'落入已绘制的阈值填色（含填色边缘）'}:
    {status:'in-domain',reason:'在原计算网格内，但未落入已绘制的阈值填色'};
}
function relation(model,entry,landmarks){
  if(!model)return {status:'unavailable',reason:'原计算口径或资料无法核对'};
  if(model.kind==='river'){
    const section=exactSection(entry,landmarks);
    return section?riverRelation(model,section.distance):{status:'unavailable',reason:'没有同名、原坐标完全一致且唯一的课堂断面'};
  }
  return gasRelation(model,[entry.lon,entry.lat],'原采样坐标');
}
// Separate hypothetical classroom landmark checks from actual sampling
// evidence. No dummy reading, point ID, concentration, or sampling time.
function compareLandmarks(frame,landmarks){
  const model=prepare(frame),list=Array.isArray(landmarks)?landmarks:[];
  const rows=[];
  for(const point of list){
    const id=point?.id,coordinatePoint=point?.geometry?.coordinates;
    if(typeof id!=='string'||!id.trim()||list.filter(item=>item?.id===id).length!==1||
      point.geometry?.type!=='Point'||!coordinate(coordinatePoint)||typeof point.properties?.name!=='string'||!point.properties.name.trim())continue;
    let result={status:'unavailable',reason:'原计算口径或资料无法核对'};
    if(model?.kind==='gas')result=gasRelation(model,coordinatePoint,'原课堂参照坐标');
    if(model?.kind==='river'){
      const distance=point.properties.riverDistance;
      result=finite(distance)&&distance>=0?riverRelation(model,distance):{status:'unavailable',reason:'该原课堂参照未提供有效沿河断面距离'};
    }
    rows.push({id,...result});
  }
  return {kind:model?.kind??'unavailable',summary:model?.summary??null,rows};
}
// Published resources are not sampling stations. The original resource's own
// coordinate is required; for a river, only an explicit unique linked classroom
// Point with the exact same coordinates and a published along-river distance.
function compareResourceLocations(frame,resources,landmarks){
  const model=prepare(frame),items=Array.isArray(resources)?resources:[],points=Array.isArray(landmarks)?landmarks:[];
  const rows=[];
  for(const resource of items){
    const id=resource?.id,position=[resource?.lon,resource?.lat];
    if(typeof id!=='string'||!id.trim()||items.filter(item=>item?.id===id).length!==1)continue;
    let result={status:'unavailable',reason:'原计算口径或资料无法核对'};
    if(!coordinate(position))result={status:'unavailable',reason:'资源原发布记录没有有效经纬度'};
    else if(model?.kind==='gas')result=gasRelation(model,position,'原发布资源坐标');
    else if(model?.kind==='river'){
      const linked=typeof resource.landmarkId==='string'&&resource.landmarkId.trim()?points.filter(point=>point?.id===resource.landmarkId):[];
      const section=linked.length===1&&linked[0].geometry?.type==='Point'&&equal(linked[0].geometry.coordinates,position)&&
        typeof linked[0].properties?.name==='string'&&linked[0].properties.name.trim()?linked[0]:null;
      const distance=section?.properties.riverDistance;
      result=finite(distance)&&distance>=0?riverRelation(model,distance):
        {status:'unavailable',reason:'资源未明确关联同原坐标的唯一课堂断面，或原沿河距离缺失'};
    }
    rows.push({id,...result});
  }
  return {...mapInfo(frame,model),rows};
}
function compare(frame,catalog,landmarks){
  const model=prepare(frame);
  const rows=[],original=new Map(),seen=new Set();
  // Index exact current snapshots once, rather than rescanning the entire
  // catalog for every row. Do not trust a position row with a stale token.
  for(const entry of Array.isArray(catalog?.entries)?catalog.entries:[]){
    const reference=samples.reference(entry);
    if(reference)original.set(reference.key,original.has(reference.key)?null:reference);
  }
  for(const position of Array.isArray(catalog?.positions)?catalog.positions:[]){
    let gasRelation;
    for(const entry of Array.isArray(position.entries)?position.entries:[]){
      const reference=samples.reference(entry),stored=original.get(reference?.key);
      if(!reference||!stored||stored.token!==reference.token||stored.position!==position.id||reference.position!==position.id||seen.has(reference.key))continue;
      seen.add(reference.key);
      const result=model?.kind==='gas'?(gasRelation??=relation(model,entry,landmarks)):relation(model,entry,landmarks);
      rows.push({entry,reference,number:position.number,...result});
    }
  }
  return {...mapInfo(frame,model),rows};
}
function mapInfo(frame,model){
  // A reliable relationship is not necessarily a complete, drawable map.
  // In particular, an out-of-grid point can be classified even if tiles were lost.
  // The cross-run map viewer must not depict incomplete/mismatched geometry.
  let mapReady=false;
  if(model?.kind==='gas')mapReady=!!model.domain&&(model.reliable||model.empty);
  if(model?.kind==='river'){
    const features=frame.result.features;
    const axis=features.filter(item=>item?.id==='river-axis');
    const threshold=features.filter(item=>item?.id==='river-threshold');
    const validLine=g=>g?.type==='LineString'&&Array.isArray(g.coordinates)&&g.coordinates.length>=2&&g.coordinates.every(coordinate);
    const validThreshold=g=>model.interval?.[0]===model.interval?.[1]?g?.type==='Point'&&coordinate(g.coordinates):validLine(g);
    mapReady=axis.length===1&&validLine(axis[0].geometry)&&features.length===axis.length+threshold.length&&
      (model.interval===null?threshold.length===0:threshold.length===1&&validThreshold(threshold[0].geometry));
  }
  return {kind:model?.kind??'unavailable',summary:model?.summary??null,domain:model?.kind==='gas'?model.domain?.coordinates??null:null,mapReady};
}

function filter(rows,status,query){
  const q=typeof query==='string'?query.trim().toLocaleLowerCase('zh-CN'):'';
  return rows.filter(row=>(status==='all'||row.status===status)&&(!q||
    [row.entry.point,row.entry.parameter,row.entry.id,row.entry.pointId??'',String(row.number)].some(value=>value.toLocaleLowerCase('zh-CN').includes(q))));
}
module.exports={compare,filter,compareLandmarks,compareResourceLocations};
