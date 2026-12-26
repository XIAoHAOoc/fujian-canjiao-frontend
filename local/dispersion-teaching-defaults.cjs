// Form defaults only. No stored solver output or historical snapshot is modified.
const gasExample=require('./aftox-native-example.json');
const {classroomPlanFor}=require('./diffusion-phase-defaults.cjs');
const slabReference={idspl:1,ncalc:1,wms:.016043,cps:2238,tbp:111.7,cmed0:0,dhe:509900,cpsl:3348.5,rhosl:424.1,spb:-1,spc:0,ts:111.7,qs:117,as:657,tsd:107,qtis:0,hs:0,tav:10,xffm:1000,zp1:0,zp2:0,zp3:0,zp4:0,meteorology:[{z0:.0002,za:2.88,ua:1.92,ta:306,rh:4.6,stab:0,ala:.0665}],basis:'EPA官方INPR1气象1参考输入，用于程序和参数练习；独立于当前事故，不代表当前事故复算。'};
const clone=v=>JSON.parse(JSON.stringify(v));
const identified=s=>s?.id==='ach-hcn'||s?.id==='trichloroethylene';
function aftoxTeachingDefaults(scenario){
 const input={...clone(gasExample),sourceType:'gas',output:'contours',knownMolecularWeight:true,knownPoolTemperature:false,rateKgMinute:.6,durationMinutes:10,poolArea:10,poolTemperature:18,stackHeight:50,stackTemperature:80,volumeFlowMinute:600,molecularWeight:28.01,contourUnit:'mgM3',levels:[1,5],times:[.5,1,2,4],thresholdBasis:'1和5 mg/m³为虚构教学阈值，1分钟平均，仅用于操作练习，不作为核定毒性终点。'};
 let name='AFTOX · 虚构CO教学默认值',description='已载入完整虚构CO算例。它与当前事故独立，学生可直接修改并运行。';
 if(identified(scenario)){
  const hcn=scenario.id==='ach-hcn';
  Object.assign(input,{sourceType:'liquid',chemicalId:hcn?75:122,release:'instantaneous',mass:hcn?300:500,poolArea:hcn?8.83:342.47,knownPoolTemperature:true,poolTemperature:18,lat:scenario.lat,lon:scenario.lon,utcOffset:8,localTime:'2022-10-20T18:00',temperature:18,wind:1.47,roughness:3,height:0,averageMinutes:10,elapsedMinutes:10,receptorZ:0,elevation:0,windHeight:10,windFrom:270,levels:hcn?[2.2,7.8,17]:[700,2400,20000],
   thresholdBasis:'阈值沿用原案例的mg/m³标签，仅供教学浓度范围练习；平均时间10分钟为教学假设，未确认标签与该平均时间的适用性，不作为核定安全或疏散依据。',
   basis:`${scenario.name}教学默认值。物质、液体泄出质量、液池面积、事故时地、18℃、1.47m/s、粗糙度3cm取自原案例；原包物性需复核。补充值：站点海拔0m、测风高10m、西风270°、无云/积雪/湿地/低层逆温、10分钟平均与事后时刻、地面受体。按原程序落地液池源高0m处理${hcn?'，区别于资料文字的释放高度5m':''}。这些补充值不是现场实测，不保证复现原图距离。`});
  name=`${scenario.name} · AFTOX教学计算`;description='默认值已按本案例填入：液体泄出量、液池面积和气象优先采用原资料；站点、风向和时间口径等缺项按教学假设补齐。阈值标签未作现行毒性终点核定。';
 }
 return {name,input,description};
}
function slabTeachingDefaults(scenario,phase){
 let input=clone(slabReference),name='SLAB · EPA INPR1教学默认值',description='已载入EPA INPR1甲烷蒸发池参考输入，可直接运行；这是独立参考算例，不代表当前事故。';
 if(scenario?.id==='trichloroethylene'){
  input={idspl:1,ncalc:1,wms:.13134,cps:666.2236,tbp:360.25,cmed0:0,dhe:237576.4,cpsl:955.5189,rhosl:1460,spb:-1,spc:0,ts:291.15,qs:.8333333,as:342.47,tsd:600,qtis:0,hs:0,tav:600,xffm:5000,zp1:0,zp2:0,zp3:0,zp4:0,meteorology:[{z0:.03,za:10,ua:1.47,ta:291.15,rh:79.51,stab:4,ala:0}],
   basis:'三氯乙烯案例教学等效源：沸点、比热、汽化热、面积及气象沿用原案例；摩尔质量0.13134kg/mol参照本地AFTOX原包物性。教学补充值：液相密度1460kg/m³，饱和蒸气压系数采用模型默认；假设500kg全部在600s内以蒸气进入空气，源强500/600≈0.833333kg/s、初始液相分数0、源温291.15K、源高0，测风高10m、平均时间600s、地面受体、计算5000m。此源强不是液池蒸发求解值；未套用资料中173.41kg/s的矛盾源强，不宣称复算原事故或原图。'};
  name='三氯乙烯案例 · SLAB教学等效源';description='已填入三氯乙烯物性与原案例气象。源强按“500kg在600秒内进入空气”的教学等效源设定，缺失物性采用标注的教学补充值；不代表真实液池蒸发过程或原事故复算。';
 }
 if(phase){
  name=`${name} · ${phase.name}`;
  input={...input,...phase.solverDefaults};
 }
 return {name,input,description};
}
function gasTeachingDefaults(scenario,phase='initial'){
 const plan=classroomPlanFor(scenario?.id,phase);
 if(plan)return {input:plan.solverDefaults,description:`${plan.name} · ${plan.parameters.weather}${plan.parameters.release} 数据来源为内置教学假设，可修改后比较计算结果。`};
 return {input:{rate:10,wind:2,horizontalDiffusion:10,verticalDiffusion:5,height:0,background:0,decayRate:0,range:2000,crossRange:500,lon:scenario?.lon??119.3,lat:scenario?.lat??26.08,bearing:90},description:'完整虚构连续源默认值：10g/s、地面排放、风速2m/s、向东输送，Dy=10、Dz=5m²/s。仅源点取当前案例；其余为教学假设，可自行修改，不是原事故源强。'};
}
function teachingMapping(model,plan){
 if(model==='本地高斯烟羽'&&plan?.teachingThreshold)return {level:plan.teachingThreshold,basis:plan.basis};
 return model==='SLAB'?{weatherIndex:0,planeIndex:0,windFrom:270,level:1,level2:10,basis:'采用气象组0、地面高度组0及西风270°；1和10ppmv为教学绘图阈值，不等同原案例mg/m³标签，不作为安全限值。'}:model==='本地高斯烟羽'?{level:1,basis:'采用当前案例源点；1mg/m³为虚构教学阈值。其余数值见本次计算输入，不作为原事故复算或安全限值。'}:{basis:'源点采用本案例WGS84坐标，阈值及平均时间见所选AFTOX计算。数值含教学补充值，未核定为真实事故或安全阈值。'};
}
module.exports={aftoxTeachingDefaults,slabTeachingDefaults,gasTeachingDefaults,teachingMapping};
