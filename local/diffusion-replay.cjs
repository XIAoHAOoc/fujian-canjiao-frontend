// Session-only playback of successful, already authorized student calculations.
// This module never calls a model, estimates a missing frame, or writes an answer.
const MAX_FRAMES=10;
const models={'本地高斯烟羽':null,'本地高斯烟团':'elapsed','河流一维对流扩散':'time'};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const text=s=>typeof s==='string'&&s.trim().length>0;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
const coordinate=value=>Array.isArray(value)&&value.length===2&&finite(value[0])&&finite(value[1])&&Math.abs(value[0])<=180&&Math.abs(value[1])<=90;
const timeKey=model=>Object.prototype.hasOwnProperty.call(models,model)?models[model]:undefined;
function identity(context,lab){
  if(!context||!lab||!text(lab.id)||!positive(context.configVersion)||lab.configVersion!==context.configVersion||
    lab.studentId!==context.studentId||lab.eventId!==context.eventId||lab.configId!==context.configId||
    lab.scenarioId!==context.scenarioId||lab.phase!==context.phase||lab.input?.legacy!==false||
    ![context.studentId,context.eventId,context.configId,context.scenarioId,context.phase].every(text)||
    timeKey(context.model)===undefined||!Array.isArray(context.fieldKeys)||!context.fieldKeys.length||
    new Set(context.fieldKeys).size!==context.fieldKeys.length||!context.fieldKeys.every(text))return null;
  return JSON.stringify([context.studentId,context.eventId,context.configId,context.configVersion,context.scenarioId,context.phase,context.model,lab.id,[...context.fieldKeys].sort()]);
}
function frame(run,context){
  const {result,parameters}=run??{};
  if(!result||!object(parameters)||!text(result.id)||result.input?.model!==context.model||
    !text(result.unit)||!text(result.version)||!text(result.source?.model)||!text(result.source?.version)||
    !Array.isArray(result.features)||!context.fieldKeys.every(key=>finite(parameters[key]))||
    Object.keys(parameters).some(key=>!finite(parameters[key]))||
    !finite(parameters.level)||parameters.level<=0||result.input.mapping?.level!==parameters.level||
    !finite(result.maximum)||result.maximum<0)return null;
  const key=timeKey(context.model);
  if(key!==null&&(!finite(parameters[key])||parameters[key]<=0))return null;
  if(context.model==='河流一维对流扩散'&&!result.river)return null;
  return {id:result.id,parameters:{...parameters},result};
}
function sameVersion(a,b){
  return a.result.input.model===b.result.input.model&&a.result.unit===b.result.unit&&
    a.result.version===b.result.version&&a.result.source.model===b.result.source.model&&a.result.source.version===b.result.source.version;
}
function capture(history,lab,context){
  const scope=identity(context,lab);
  const empty={scope,frames:[]};
  if(!scope)return empty;
  const current=frame({result:lab.result,parameters:lab.input.parameters},context);
  if(!current)return empty;
  let prior=history?.scope===scope?history.frames:[];
  if(prior.at(-1)?.id===current.id)return history;
  // If a server response returns an older retained ID, do not keep frames
  // that are now ahead of its confirmed current result.
  if(prior.some(item=>item.id===current.id))prior=[];
  // Only seed a new page with the server's explicit previous run. Later
  // captures append successful current results, not artificially ordered data.
  const earlier=prior.length?null:frame(lab.previousRun,context);
  const initial=earlier&&earlier.id!==current.id?[earlier]:[];
  return {scope,frames:[...prior,...initial,current].slice(-MAX_FRAMES)};
}
function sameConditions(a,b,key){
  if(!sameVersion(a,b)||a.result.input.mapping.level!==b.result.input.mapping.level)return false;
  const keys=Object.keys(a.parameters).filter(field=>field!==key).sort();
  const other=Object.keys(b.parameters).filter(field=>field!==key).sort();
  return keys.length===other.length&&keys.every((field,i)=>field===other[i]&&a.parameters[field]===b.parameters[field]);
}
function replayModes(frames){
  const newest=frames.at(-1),key=timeKey(newest?.result.input.model);
  if(!newest||!key)return {timeKey:null,timeFrames:[],comparisonFrames:frames};
  const byTime=new Map();
  for(const item of frames)if(sameConditions(newest,item,key))byTime.set(item.parameters[key],item);
  return {timeKey:key,timeFrames:[...byTime.values()].sort((a,b)=>a.parameters[key]-b.parameters[key]),comparisonFrames:frames};
}
function sharedPeakScale(frames){
  if(!frames.length||!frames.every(f=>sameVersion(frames[0],f)))return null;
  const max=Math.max(...frames.map(f=>f.result.maximum));
  return {unit:frames[0].result.unit,upper:max>0?(finite(max*1.1)?max*1.1:max):1};
}
function peakPlot(frames,key){
  const scale=sharedPeakScale(frames);
  if(!scale)return null;
  const time=!!key;
  const first=time?frames[0].parameters[key]:0,last=time?frames.at(-1).parameters[key]:frames.length-1;
  return {...scale,first,last,points:frames.map((f,index)=>({id:f.id,x:frames.length===1?.5:time&&last>first?(f.parameters[key]-first)/(last-first):index/(frames.length-1),y:1-f.result.maximum/scale.upper}))};
}
// Project all retained result layers into a fixed classroom coordinate frame.
// No new contour geometry or interpolation between calculated times.
function parseGeometry(g){
  const line=value=>Array.isArray(value)&&value.length>=2&&value.every(coordinate);
  const ring=value=>line(value)&&value.length>=4&&value[0][0]===value.at(-1)[0]&&value[0][1]===value.at(-1)[1];
  const polygon=value=>Array.isArray(value)&&value.length>0&&value.every(ring);
  if(g?.type==='Point'&&coordinate(g.coordinates))return {kind:'point',lines:[[g.coordinates]]};
  if(g?.type==='LineString'&&line(g.coordinates))return {kind:'line',lines:[g.coordinates]};
  if(g?.type==='Polygon'&&polygon(g.coordinates))return {kind:'area',lines:g.coordinates};
  if(g?.type==='MultiPolygon'&&Array.isArray(g.coordinates)&&g.coordinates.length&&g.coordinates.every(polygon))return {kind:'area',lines:g.coordinates.flat()};
  return null;
}
function mapProjection(frames,scenario,landmarks=[],samples=[],resources=[]){
  const source=[scenario?.lon,scenario?.lat];
  if(!coordinate(source))return null;
  const points=landmarks.filter(item=>coordinate(item?.geometry?.coordinates)).map(item=>({id:item.id,name:item.properties?.name??'模型参照',coordinate:item.geometry.coordinates}));
  // Optional original sampling coordinates are a distinct layer, never landmarks
  // or model-generated concentrations. All retained frames and points share the view.
  const samplePoints=(Array.isArray(samples)?samples:[]).filter(item=>text(item?.id)&&coordinate(item.coordinate)&&positive(item.count));
  const resourcePoints=(Array.isArray(resources)?resources:[]).filter(item=>text(item?.id)&&text(item.name)&&coordinate(item.coordinate));
  const parsed=frames.map(f=>({id:f.id,features:f.result.features.map(feature=>({geometry:parseGeometry(feature?.geometry),style:feature?.properties?.style??{},featureId:text(feature?.id)?feature.id:null})),
    direction:Array.isArray(f.result.windLine)&&f.result.windLine.length===2&&f.result.windLine.every(coordinate)?f.result.windLine:null}));
  let west=source[0],east=source[0],south=source[1],north=source[1];
  const expand=([lon,lat])=>{west=Math.min(west,lon);east=Math.max(east,lon);south=Math.min(south,lat);north=Math.max(north,lat);};
  for(const item of points)expand(item.coordinate);
  for(const item of samplePoints)expand(item.coordinate);
  for(const item of resourcePoints)expand(item.coordinate);
  for(const f of parsed){
    for(const feature of f.features)if(feature.geometry)for(const line of feature.geometry.lines)for(const p of line)expand(p);
    f.direction?.forEach(expand);
  }
  const w=760,h=330,lonScale=Math.max(.01,Math.cos(source[1]*Math.PI/180));
  const scale=Math.min((w-100)/Math.max((east-west)*lonScale,.001),(h-80)/Math.max(north-south,.001));
  const project=([lon,lat])=>[w/2+(lon-(west+east)/2)*lonScale*scale,h/2-(lat-(south+north)/2)*scale];
  const path=line=>'M'+line.map(p=>project(p).join(',')).join(' L');
  return {w,h,source:project(source),landmarks:points.map(p=>({id:p.id,name:p.name,point:project(p.coordinate)})),
    ...(samplePoints.length?{samples:samplePoints.map(p=>({id:p.id,count:p.count,point:project(p.coordinate)}))}:{}),
    ...(resourcePoints.length?{resources:resourcePoints.map(p=>({id:p.id,name:p.name,point:project(p.coordinate)}))}:{}),
    frames:parsed.map(f=>({id:f.id,skipped:f.features.filter(p=>!p.geometry).length,direction:f.direction?.map(project)??null,
      features:f.features.flatMap(p=>!p.geometry?[]:[{kind:p.geometry.kind,style:p.style,...(p.featureId?{featureId:p.featureId}:{}),
        ...(p.geometry.kind==='point'?{point:project(p.geometry.lines[0][0])}:{path:p.geometry.lines.map(line=>path(line)+(p.geometry.kind==='area'?' Z':'')).join(' ')})}])}))};
}
function riverProjection(frames){
  if(!sharedPeakScale(frames)||!frames.every(({result:r})=>finite(r.river?.range)&&r.river.range>0&&
    Array.isArray(r.river.profile)&&r.river.profile.length>1&&r.river.profile.every((p,i,all)=>finite(p.distance)&&p.distance>=0&&p.distance<=r.river.range&&
      finite(p.concentration)&&p.concentration>=0&&(i===0||p.distance>all[i-1].distance))))return null;
  const range=Math.max(...frames.map(f=>f.result.river.range));
  let max=0;
  for(const {result:r} of frames){
    max=Math.max(max,r.input.mapping.level,r.maximum);
    for(const point of r.river.profile)max=Math.max(max,point.concentration);
  }
  const upper=max>0?(finite(max*1.1)?max*1.1:max):1;
  return {range,upper,unit:frames[0].result.unit,
    frames:frames.map(f=>({id:f.id,range:f.result.river.range,level:f.result.input.mapping.level,
      profile:f.result.river.profile.map(p=>({x:p.distance/range,y:1-p.concentration/upper}))}))};
}
function nextFrame(index,count){
  if(count<2||index>=count-1)return {index:Math.max(0,count-1),done:true};
  return {index:index+1,done:index+1>=count-1};
}
function playStart(index,count){return count<2?0:index>=count-1?0:Math.max(0,index);}
module.exports={MAX_FRAMES,timeKey,identity,capture,replayModes,sameVersion,sameConditions,sharedPeakScale,peakPlot,mapProjection,riverProjection,nextFrame,playStart};
