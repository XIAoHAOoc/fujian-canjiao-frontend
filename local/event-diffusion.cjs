const {createHash}=require('crypto'),{isDeepStrictEqual}=require('util');
const scenarios=require('./diffusion-scenarios.json'),maps=require('./diffusion-scenario-maps.json');
const {phasePlanFor}=require('./diffusion-phase-defaults.cjs');
const {feature,toKml}=require('./map-files.cjs');
const VERSION='event-diffusion-1.0';
const fail=(ok,message,status=400)=>{if(!ok)throw Object.assign(new Error(message),{status});};
const text=(v,label,max=10000)=>{fail(typeof v==='string'&&v.trim().length>0&&v.length<=max,`请填写${label}（最多${max}字）`);return v.trim();};
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const clean=v=>JSON.parse(JSON.stringify(v));
const phases=['initial','middle','late'];
const phaseNames={initial:'事故初期',middle:'事故中期',late:'事故后期'};
function preset(id){const item=scenarios.items.find(i=>i.id===id);fail(item,'事故案例不存在');const [lon,lat]=item.location.split(',').map(Number);return {id:item.id,name:item.name,pollutant:item.monName,lon,lat,occurredAt:item.date,scale:item.scale};}
function parameterPreset(id){const item=scenarios.items.find(i=>i.id===id);fail(item,'事故案例不存在');return {source:item.risk+'\n'+item.scene+'\n'+item.material,weather:item.environmental,release:item.leakage};}
function catalog(){return {version:VERSION,items:scenarios.items.map(i=>({scenario:preset(i.id),parameters:parameterPreset(i.id),phases:phasePlanFor(i.id),model:i.modelType,result:i.modelResult,source:i.source||scenarios.source,locationBasis:i.locationBasis})),source:scenarios.source};}
function paint(features,original=false){return features.map((f,i)=>feature({...f,properties:{...f.properties,style:{
 lineColor:f.geometry.type==='LineString'?'#fabe01':'#ff671a',lineWidth:2,lineOpacity:1,fillColor:'#ff0000',fillOpacity:.2,fill:true,outline:true,
 pointColor:'#ff6556',pointOpacity:1,pointScale:1,labelColor:'#ffffff',labelOpacity:1,labelScale:1,
 },data:{...f.properties.data,'范围类别':original?'原版内置演示图层':'本次模型输出'}}}));}
async function run(input,load){
 fail(input&&typeof input==='object'&&!Array.isArray(input),'请填写事故推演');
 fail(Object.keys(input).every(k=>['scenario','phase','mode','model','parameters','modelId','mapping'].includes(k)),'包含不支持的事故推演字段');
 fail(phases.includes(input.phase),'请选择事故初期、中期或后期');fail(['reference','calculation'].includes(input.mode),'请选择原案例演示或重新计算');
 fail(['AFTOX','SLAB','本地高斯烟羽'].includes(input.model),'请选择已接入的扩散模型');
 const raw=input.scenario;fail(raw&&typeof raw==='object'&&!Array.isArray(raw),'请选择事故案例');
 fail(Object.keys(raw).every(k=>['id','name','pollutant','lon','lat','occurredAt','scale'].includes(k)),'事故资料包含未知字段');
 const scenario={id:text(raw.id,'案例编号',80),name:text(raw.name,'事件名称',200),pollutant:text(raw.pollutant,'污染物',100),lon:raw.lon,lat:raw.lat,occurredAt:text(raw.occurredAt,'发生时间',100),scale:text(raw.scale,'事故规模',1000)};
 fail(typeof raw.lon==='number'&&Number.isFinite(raw.lon)&&Math.abs(raw.lon)<=180&&typeof raw.lat==='number'&&Number.isFinite(raw.lat)&&Math.abs(raw.lat)<=85,'事故坐标须为WGS84经纬度');
 const parameters={};fail(input.parameters&&typeof input.parameters==='object'&&!Array.isArray(input.parameters),'请填写模型参数');
 fail(Object.keys(input.parameters).every(k=>['source','weather','release'].includes(k)),'模型参数说明包含未知字段');
 for(const [key,label]of [['source','风险源、物性和情景'],['weather','气象参数及来源'],['release','泄漏参数及来源']])parameters[key]=text(input.parameters[key],label);
 const p={scenario,phase:input.phase,mode:input.mode,model:input.model,parameters};
 let features,resultNote,scope,source=null;
 if(input.mode==='reference'){
  fail(input.modelId===undefined&&input.mapping===undefined,'原版演示不接受新计算编号或绘图参数');
  const original=scenarios.items.find(i=>i.id===scenario.id);fail(original,'自建事故须使用实际计算结果');
  const map=maps.items.find(i=>i.id===scenario.id);fail(map,'此内置教学案例须运行模型生成范围');
  fail(isDeepStrictEqual(scenario,preset(scenario.id))&&isDeepStrictEqual(parameters,parameterPreset(scenario.id))&&input.model===original.modelType,'案例、模型或参数已改变，请切换重新计算；不能继续套用原版范围图');
  features=paint(map.features,true);resultNote=original.modelResult;
  scope='原前端内置演示范围，按PAC标签匹配案例，不是用本页参数重新求解的结果。原图层参考点与事故资料坐标分别保留，不作平移。初中后期查看同一参考图不表示污染范围随时间的计算。'+maps.matching;
 }else{
  fail(typeof input.modelId==='string'&&/^[0-9a-f-]{36}$/i.test(input.modelId),'请先运行模型或选择已保存的计算');
  const record=await load(input.modelId);fail(record,'所选计算不存在',404);
  const expected={AFTOX:'aftox-native',SLAB:'slab','本地高斯烟羽':'gas'}[input.model];fail(record.model===expected,'计算记录与所选模型不匹配');
  fail(record.version===record.output?.version,'来源计算版本不一致',409);
  source=clean({id:record.id,name:record.name,model:record.model,version:record.version,output:record.output});
  const m=input.mapping;fail(m&&typeof m==='object'&&!Array.isArray(m),'请填写范围绘图参数');
  let result;
  if(expected==='gas'){
   fail(Object.keys(m).every(k=>['level','basis'].includes(k)),'高斯绘图参数包含未知字段');
   const fresh=clean(require('./models.cjs').runModel('gas',record.output.input));fail(isDeepStrictEqual(fresh,record.output),'高斯来源结果与输入不一致',409);
   fail(Math.abs(fresh.input.lon-scenario.lon)<1e-7&&Math.abs(fresh.input.lat-scenario.lat)<1e-7,'高斯计算源点与事故坐标不一致，请修改源点后重新计算');
   result=require('./gas-contours.cjs').gasContour(record.output,source,m.level);
  }else if(expected==='aftox-native'){
   fail(Object.keys(m).every(k=>['basis'].includes(k)),'AFTOX绘图只接受源点对应依据');
   result=require('./aftox-contours.cjs').georeference(record.output,source,{lon:scenario.lon,lat:scenario.lat,basis:m.basis});
  }else{
   fail(Object.keys(m).every(k=>['weatherIndex','planeIndex','windFrom','levels','unit','basis'].includes(k)),'SLAB范围绘图参数包含未知字段');
   result=require('./slab-contours.cjs').slabContours(record.output,source,{...m,lon:scenario.lon,lat:scenario.lat});
  }
  text(m.basis,'源点、阈值和本阶段采用依据',4000);fail(m.basis.trim().length>=10,'请说明源点、阈值和本阶段采用依据（至少10字）');
  p.modelId=input.modelId;p.mapping=clean(m);
  features=paint(result.features);scope=result.scope||'基于已保存高斯地面网格的阈值插值，仅在计算网格范围内显示。'+(result.touchesBoundary?'等值线触及网格边缘，请扩大范围复算。':'');
  resultNote=features.length?`已生成${features.length}项影响范围标注。各边界的阈值、单位和来源保留在标注属性中。`:'本次计算没有形成可绘制的阈值边界。请核对阈值、计算范围和原程序报告，不能解释为零风险。';
 }
 const result=clean({category:'event-diffusion',modelType:'event-diffusion',name:'事故案例扩散推演',version:VERSION,input:p,features,resultNote,scope,
  source,sourceSha256:source?hash(source.output):null,referenceSource:input.mode==='reference'?maps.source:null,phaseName:phaseNames[input.phase]});
 return {...result,sha256:hash(result)};
}
async function verify(result){
 try{fail(result?.version===VERSION,'推演版本不支持',409);const fresh=await run(result.input,async id=>{fail(id===result.source?.id,'来源编号不一致',409);return result.source;});fail(isDeepStrictEqual(fresh,result),'推演范围或来源快照已改变',409);return result;}catch(e){throw Object.assign(new Error('影响范围复核失败：'+e.message),{status:409});}
}
async function report(record,result){await verify(result);return [{text:`记录：${record.name}\n编号：${record.id}\n版本：${VERSION}\n快照SHA-256：${result.sha256}`},{heading:true,text:result.input.scenario.name+' · '+result.phaseName},
 {table:true,headers:['事故资料','内容'],rows:Object.entries(result.input.scenario).map(([k,v])=>[k,String(v)])},
 {text:`模型：${result.input.model}\n范围来源：${result.input.mode==='reference'?'原版内置演示':'实际计算结果'}\n${result.resultNote}`},
 ...Object.entries(result.input.parameters).map(([k,v])=>({text:k+'\n'+v})),{text:result.scope},
 ...(result.source?[{text:`原求解记录：${result.source.id}\n求解版本：${result.source.version}\n求解快照SHA-256：${result.sourceSha256}\n绘图参数：${JSON.stringify(result.input.mapping)}`},{heading:true,text:'实际求解输入（优先于案例背景文字，须核对相态和来源）'},{text:JSON.stringify(result.source.output.input,null,2)}]:[{text:'图层来源：'+result.referenceSource}]),
 {table:true,headers:['范围标注','类型'],rows:result.features.map(f=>[f.properties.name,f.geometry.type])}];}
function register(app,c){const {base,pool,route,one,parse,check,event}=c;
 app.get(`${base}/models/diffusion/catalog`,route(async(_,res)=>res.json(catalog())));
 app.get(`${base}/models/:id/diffusion`,route(async(req,res)=>{
  const r=await one(pool,'SELECT * FROM operation_model WHERE id=?',[req.params.id]);check(r,'推演记录不存在',404);if(r.event_id)await event(pool,r.event_id,req.localUser);else check(r.author_id===req.localUser.id,'无权读取此推演',403);
  check(r.model==='event-diffusion','此记录不是事件扩散推演',422);const result=await verify(parse(r.output_json));
  check(req.query.format===undefined||req.query.format==='kml','只支持KML导出');if(req.query.format==='kml'){check(result.features.length>0,'当前结果无可导出边界',422);res.type('application/vnd.google-earth.kml+xml');res.setHeader('Content-Disposition','attachment; filename="event-diffusion.kml"');return res.send(toKml(result.features,r.name));}
  res.json({...result,id:r.id,name:r.name,createdAt:r.created_at});
 }));
}
module.exports={run,verify,catalog,preset,parameterPreset,report,register,VERSION};
