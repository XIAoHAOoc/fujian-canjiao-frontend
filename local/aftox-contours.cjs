const scope='阈值范围直接读取原DOS的AFT.DAT与CONCXY.DAT。边界是指定高度和时刻的原生离散点，连线仅用于呈现，不是连续精确解。毒性走廊为原程序另算的风向不确定性范围，与该时刻等值线分别解读；不是实测概率或法定疏散边界。阈值及平均时间须核定，不自动采用历史STEL/TWA。超过100km的截断边界不闭合、不外推。';
const parserVersion='aftox-native-contours-1.0';
const need=(v,m)=>{if(!v)throw Object.assign(new Error(m),{status:422});};
const num='[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:E[+-]?\\d+)?';
function parseSummary(report){
 const rows=[];
 const pattern=new RegExp('THE MAXIMUM DISTANCE FOR\\s*('+num+')\\s*(PPM|MG/M3) IS\\s*('+num+')\\s*(KM|M)\\b|('+num+')\\s*(PPM|MG/M3) IS TOO HIGH','g');
 for(const m of report.matchAll(pattern))rows.push(m[1]?{reportedThreshold:Number(m[1]),unit:m[2]==='PPM'?'ppm':'mgM3',status:'computed',printedDistance:Number(m[3]),printedDistanceUnit:m[4],maximumDistance:Number(m[3])*(m[4]==='KM'?1000:1)}:{reportedThreshold:Number(m[5]),unit:m[6]==='PPM'?'ppm':'mgM3',status:'not-reached',maximumDistance:null});
 need(rows.length>=1&&rows.length<=3,'无法解析原程序阈值距离结果');
 const corridor=report.match(new RegExp('MAXIMUM TOXIC CORRIDOR LENGTH =\\s*('+num+')\\s*(KM|M)(?:\\s+AT\\s*('+num+')\\s*MIN)?'));
 const direction=report.match(new RegExp('DIRECTION & WIDTH\\s*('+num+')\\s*\\+/-\\s*('+num+')\\s*DEG'));
 const time=report.match(new RegExp('CONCENTRATION AVERAGING TIME IS\\s*('+num+')'));
 return {kind:'contours',parserVersion,thresholds:rows,actualAverageMinutes:time?Number(time[1]):null,truncated:/PLOT DISCONTINUED/.test(report),corridor:corridor?{length:Number(corridor[1])*(corridor[2]==='KM'?1000:1),printedLength:Number(corridor[1]),printedUnit:corridor[2],maximumTime:corridor[3]?Number(corridor[3]):null,downwind:direction?Number(direction[1]):null,halfAngle:direction?Number(direction[2]):null}:null};
}
function parseCoordinates(text){
 need(typeof text==='string'&&text.length<=2e6,'原程序等值线文件缺失或过大');
 const parts=text.split(/(?=CONC \((?:mg\/m3|ppm)\) =)/).filter(s=>s.trim());
 return parts.map(part=>{
  const header=part.match(new RegExp('^CONC \\((mg/m3|ppm)\\) =\\s*('+num+')\\s*:'));
  need(header,'原生等值线表头不符');
  const rows=part.split(/\r?\n/).slice(1).filter(s=>s.trim()&&!/DIST \(m\)|WIDTH \(m\)/.test(s)).map(line=>{
   const values=line.trim().split(/\s+/);need(values.length===2||values.length===3,'原生等值线坐标列数不符');
   need(values.every(v=>new RegExp('^'+num+'$').test(v)),'原生等值线坐标无效');
   const [x,y,peak]=values.map(Number);need([x,y].every(v=>Number.isFinite(v)&&v>=0)&& (peak===undefined||Number.isFinite(peak)&&peak>=0),'原生等值线坐标或浓度无效');
   return {x,y,...(peak!==undefined?{peak}:{} )};
  });
  need(rows.length<=500,'原生等值线坐标数量异常');
  return {threshold:Number(header[2]),unit:header[1]==='ppm'?'ppm':'mgM3',points:rows};
 });
}
function parseResult(artifact,input){
 const summary=parseSummary(artifact.report),curves=parseCoordinates(artifact.contours);
 need(summary.thresholds.length===curves.length&&curves.length<=input.levels.length,'原生距离与等值线表数量不符');
 const thresholds=input.levels.map((threshold,i)=>{
  const curve=curves[i],row=summary.thresholds[i];
  if(!curve)return {requestedThreshold:threshold,unit:input.contourUnit,status:'not-reported',maximumDistance:null,points:[],closed:false};
  need(curve.unit===input.contourUnit&&row.unit===curve.unit&&Math.abs(curve.threshold-threshold)<=Math.max(1e-10,Math.abs(threshold)*1e-5),'原生等值线阈值与输入不符');
  need(row.status!=='computed'||curve.points.length>=2,'原生阈值距离缺少对应坐标');
  const points=curve.points;
  const closed=row.status==='computed'&&!summary.truncated&&points.length>=3&&points[0].y===0&&points.at(-1).y===0;
  return {...row,requestedThreshold:threshold,coordinateThreshold:curve.threshold,points,closed};
 });
 const read=expression=>{const m=artifact.report.match(new RegExp(expression+'\\s*('+num+')'));return m?Number(m[1]):null;};
 const evaporation=read('EVAPORATION RATE IS'),plume=artifact.report.match(/EFFECTIVE PLUME HEIGHT\(M\) =\s*(\d+)\s*AT DISTANCE\(M\) =\s*(\d+)/);
 return {...summary,thresholds,...(evaporation!==null?{evaporationRateKgMinute:evaporation,evaporationMinutes:read('THE CHEMICAL WILL EVAPORATE IN')}:{}),...(plume?{effectiveHeight:Number(plume[1]),equilibriumDistance:Number(plume[2])}:{})};
}
function georeference(result,source,input){
 const summary=require('./aftox-native.cjs').verify(result);
 need(summary.kind==='contours','此记录没有原生阈值范围');
 const valid=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 if(!valid(input.lon,-180,180)||!valid(input.lat,-85,85)||typeof input.basis!=='string'||input.basis.trim().length<10||input.basis.length>2000)throw Object.assign(new Error('请填写WGS84源点经纬度及10～2000字的坐标和范围适用依据'),{status:400});
 const downwind=(result.input.windFrom+180)%360,{destination}=require('./models.cjs');
 const project=(p,sign)=>destination(input.lon,input.lat,Math.hypot(p.x,p.y),downwind+Math.atan2(sign*p.y,p.x)*180/Math.PI);
 const features=summary.thresholds.flatMap((t,i)=>{
  if(t.status!=='computed'||t.points.length<2)return [];
  const upper=t.points.map(p=>project(p,1)),lower=[...t.points].reverse().map(p=>project(p,-1));
  return (t.closed?[upper.concat(lower)]:[upper,lower]).map((coordinates,j)=>({type:'Feature',geometry:{type:'LineString',coordinates},properties:{
   name:`AFTOX 阈值${i+1} · ${t.requestedThreshold} ${t.unit==='ppm'?'ppm':'mg/m³'} · ${j+1}`,description:scope,
   data:{'模型记录':source.id,'模型名称':source.name,'模型版本':source.version,'解析版本':parserVersion,'阈值序号':String(i+1),'核定阈值':String(t.requestedThreshold),'单位':t.unit==='ppm'?'ppm':'mg/m³','阈值依据':result.input.thresholdBasis,'源点经度':String(input.lon),'源点纬度':String(input.lat),'风向来向':String(result.input.windFrom),'源点与范围依据':input.basis.trim(),'受体高度(m)':String(result.input.receptorZ),'事故后时刻(min)':/ELAPSED TIME SINCE START OF SPILL IS/.test(result.artifact.report)?String(result.input.elapsedMinutes):'持续源稳态','实际平均时间(min)':String(summary.actualAverageMinutes),'原范围截断':summary.truncated?'是':'否','报告SHA-256':result.artifact.reportSha256,'原生坐标SHA-256':result.artifact.contoursSha256}
  }}));
 });
 return {type:'FeatureCollection',features,scope,sourcePoint:{lon:input.lon,lat:input.lat},input:{lon:input.lon,lat:input.lat,basis:input.basis.trim()},summary};
}
module.exports={scope,parserVersion,parseSummary,parseCoordinates,parseResult,georeference};
