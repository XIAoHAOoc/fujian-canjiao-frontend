// HJ 169-2018, F.1-F.5, F.9-F.12 and G.2-G.4.
const VERSION='risk-teaching-1.0';
const standard={name:'生态环境部：HJ 169-2018 附录F、G（印刷页29–35）',url:'https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/other/pjjsdz/201810/W020181026519881869834.pdf'};
const catalog=require('./risk-catalog.json');
const kinds=catalog.filter(entry=>!entry.stages).map(entry=>entry.id);
const evaporationDefinition=catalog.find(entry=>entry.id==='pool-evaporation');
const heatEvaporationDefinition=catalog.find(entry=>entry.id==='pool-heat-evaporation');
const flashDefinition=catalog.find(entry=>entry.id==='flash-evaporation');
const stabilityParameters=new Map([['A/B',[.2,.003846]],['D',[.25,.004685]],['E/F',[.3,.005285]]]);
const invalid=m=>{const e=new Error(m);e.status=400;throw e;};
function num(o,k,min,max){const v=o[k];if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)invalid(`${k}须为${min}～${max}之间的数值`);return v;}
function runRiskModel(model,input){
 if(!input||typeof input!=='object'||Array.isArray(input))invalid('请填写计算参数');
 if(!kinds.includes(model))invalid('未知风险教学模型');
 const p={}, metric=(key,label,value,unit='')=>({key,label,value,unit});let metrics=[],formula='',scope='',name='',series,inputRows,version=VERSION;
 if(typeof input.parameterSource!=='string'||!input.parameterSource.trim()||input.parameterSource.length>2000)invalid('请注明参数来源和适用工况（最多2000字）');
 p.parameterSource=input.parameterSource.trim();
 if(model==='risk-grade')return require('./risk-grade.cjs').runRiskGrade(input,p.parameterSource,standard,invalid);
 if(model==='liquid-leak'||model==='gas-leak'){
  for(const [k,min,max] of [['pressure',1,1e9],['ambientPressure',1,1e7],['area',1e-12,100],['coefficient',.0001,1],['duration',.001,2592000],['inventory',1e-9,1e12]])p[k]=num(input,k,min,max);
  if(p.pressure<p.ambientPressure)invalid('容器绝压不能低于环境绝压；不支持倒灌工况');
  let rate=0;
  if(model==='liquid-leak'){
   p.density=num(input,'density',.001,50000);p.head=num(input,'head',0,1000);
   rate=p.coefficient*p.area*p.density*Math.sqrt(2*(p.pressure-p.ambientPressure)/p.density+2*9.81*p.head);
   name='非闪蒸液体小孔泄漏';formula='QL=Cd·A·ρ·√[2(P−P0)/ρ+2gh]（F.1）；g=9.81 m/s²。';
   scope='非闪蒸、单相不可压缩液体，小孔流出；液位、压力和系数保持不变。未计算液池蒸发、两相流及液位下降。液体泄漏量不能直接当作进入空气的气体源强。';
  }else{
   p.molarMass=num(input,'molarMass',.0001,10);p.temperature=num(input,'temperature',1,5000);p.gamma=num(input,'gamma',1.001,2);
   const ratio=p.ambientPressure/p.pressure,critical=(2/(p.gamma+1))**(p.gamma/(p.gamma-1));
   const flow=ratio<=critical?'临界流（音速）':'次临界流（亚音速）';
   const Y=ratio<=critical?1:ratio**(1/p.gamma)*Math.sqrt((1-ratio**((p.gamma-1)/p.gamma))*2/(p.gamma-1)*((p.gamma+1)/2)**((p.gamma+1)/(p.gamma-1)));
   rate=Y*p.coefficient*p.area*p.pressure*Math.sqrt(p.molarMass*p.gamma/(8.314*p.temperature)*(2/(p.gamma+1))**((p.gamma+1)/(p.gamma-1)));
   metrics.push(metric('regime','流动分支',flow),metric('pressureRatio','P0/P',ratio),metric('criticalRatio','临界压力比',critical),metric('Y','流出系数 Y',Y));
   name='理想气体小孔泄漏';formula='r=P0/P；r≤[2/(γ+1)]^[γ/(γ−1)] 时Y=1，否则按F.5计算Y；QG=Y·Cd·A·P·√{Mγ/(RT)·[2/(γ+1)]^[(γ+1)/(γ−1)]}；R=8.314 J/(mol·K)。';
   scope='理想气体、单相小孔泄漏，容器压力及温度恒定。输出为指定初始工况速率及恒定速率假设下的质量估算；不模拟容器降压、绝热冷却、闪蒸或两相泄漏。';
  }
  const mass=Math.min(rate*p.duration,p.inventory),duration=rate>0?Math.min(p.duration,p.inventory/rate):p.duration;
  metrics.unshift(metric('rate','工况泄漏速率',rate,'kg/s'),metric('rateGrams','工况泄漏速率',rate*1000,'g/s'),metric('mass','恒定速率估算释放量（受库存上限约束）',mass,'kg'),metric('effectiveDuration','恒定速率假设下有效持续时间',duration,'s'));
  series=Array.from({length:41},(_,i)=>({time:p.duration*i/40,mass:Math.min(rate*p.duration*i/40,p.inventory)}));
 }else if(model==='pool-heat-evaporation'){
  const {fields,title}=heatEvaporationDefinition;
  for(const [key,,min,max] of fields)p[key]=num(input,key,min,max);
  const temperatureDifference=p.ambientTemperature-p.boilingTemperature;
  if(temperatureDifference<=0)invalid('环境温度须高于当地绝压下的沸点，才适用本地面供热估算');

  // F.11 gives K / sqrt(t). Its integral is finite at zero even though the rate is not.
  const rateFactor=p.conductivity*p.area*temperatureDifference/(p.latentHeat*Math.sqrt(Math.PI*p.diffusivity));
  const potentialMass=2*rateFactor*Math.sqrt(p.duration);
  const depleted=potentialMass>=p.availableMass;
  const mass=Math.min(p.availableMass,potentialMass);
  const effectiveDuration=depleted?Math.min(p.duration,(p.availableMass/(2*rateFactor))**2):p.duration;
  metrics=[
   metric('temperatureDifference','地面初温与沸点之差',temperatureDifference,'K'),
   metric('endRate','时段末蒸发速率（耗尽时为 0）',depleted?0:rateFactor/Math.sqrt(p.duration),'kg/s'),
   metric('meanRate','全时段平均蒸发速率',mass/p.duration,'kg/s'),
   metric('mass','热量蒸发累计质量（受液池质量约束）',mass,'kg'),
   metric('remainingMass','时段末剩余液体',p.availableMass-mass,'kg'),
   metric('effectiveDuration','时段内实际计入蒸发的时长',effectiveDuration,'s'),
   metric('poolState','时段末液池状态',depleted?'已耗尽':'尚有剩余液体')
  ];
  const times=new Set([...Array.from({length:41},(_,i)=>p.duration*(i/40)),effectiveDuration]);
  series=[...times].sort((a,b)=>a-b).map(time=>({
   time,mass:time>=effectiveDuration?mass:Math.min(mass,2*rateFactor*Math.sqrt(time))
  }));
  inputRows=[...fields.map(([key,label])=>[label,p[key]]),['参数来源与假设',p.parameterSource]];
  version='pool-heat-evaporation-1.0';
  name=title;
  formula='F.11 地面导热项：令 K*=λ·S·(T₀−Tᵦ)/(H·√(π·α))，则 Q₂(t)=K*/√t（t>0）。对速率积分，累计蒸发量 W₂=min(液池初始质量, 2·K*·√t)；液池耗尽后蒸发量保持上限。';
  scope='适用于地面初温高于沸点、液池已形成且早期蒸发由地面导热主导的教学情景。假定地面均质且足够厚、接触面积和沸点固定、地面初温取环境温度、无持续补液。仅实现式 F.11 的导热项，对流、辐射、液池冷却及阶段转换需另行论证。t=0 仅定义累计量为零。平均速率只用于物料衡算，不直接用于恒定源强筛选或安全距离判断。';
 }else if(model==='pool-evaporation'){
  const {fields,choices,title}=evaporationDefinition;
  for(const [key,,min,max] of fields)p[key]=num(input,key,min,max);
  const coefficients=stabilityParameters.get(input.stability);
  if(!coefficients)invalid('请选择表 F.3 提供系数的稳定度 A/B、D 或 E/F；C 类无对应系数');
  if(p.vaporPressure>=p.ambientPressure)invalid('液池表面蒸气压须低于环境绝压；本模型不适用于沸腾条件');
  p.stability=input.stability;
  const [n,alpha]=coefficients;
  const rate=alpha*p.vaporPressure*p.molarMass/(8.314*p.temperature)*p.wind**((2-n)/(2+n))*p.radius**((4+n)/(2+n));
  const mass=Math.min(rate*p.duration,p.availableMass);
  const effectiveDuration=Math.min(p.duration,p.availableMass/rate);
  metrics=[
   metric('rate','液池质量蒸发速率 Q₃',rate,'kg/s'),
   metric('rateGrams','液池质量蒸发速率 Q₃',rate*1000,'g/s'),
   metric('mass','时段累计蒸发量（受液池质量约束）',mass,'kg'),
   metric('remainingMass','时段结束时剩余液体',p.availableMass-mass,'kg'),
   metric('effectiveDuration','恒定工况假设下有效蒸发时长',effectiveDuration,'s'),
   metric('stabilityExponent','表 F.3 系数 n',n),
   metric('stabilityCoefficient','表 F.3 系数 α（经验系数）',alpha)
  ];
  const times=Array.from({length:41},(_,i)=>p.duration*(i/40));
  if(!times.includes(effectiveDuration))times.push(effectiveDuration);
  series=times.sort((a,b)=>a-b).map(time=>({time,mass:time>=effectiveDuration?mass:rate*time}));
  inputRows=[...fields.map(([key,label])=>[label,p[key]]),...choices.map(({key,label})=>[label,p[key]]),['参数来源与假设',p.parameterSource]];
  name=title;
  version='pool-evaporation-1.0';
  formula='F.12：Q₃=α·p·M/(R·T₀)·u^[(2−n)/(2+n)]·r^[(4+n)/(2+n)]，R=8.314 J/(mol·K)。累计量=min(Q₃×时段长度, 液池初始质量)。';
  scope='仅估算非沸腾液池在热量蒸发阶段结束后的质量蒸发。液池面积、物性和气象在计算时段内固定，且无持续补液。蒸气压取液池表面温度对应值。未计入闪蒸、热量蒸发、液池缩小和大气扩散。结果为该阶段入空气源强的课堂估算，不能直接用于确定影响或安全距离。';
 }else if(model==='flash-evaporation'){
  for(const [key,,min,max] of flashDefinition.fields)p[key]=num(input,key,min,max);
  const superheat=p.storageTemperature-p.boilingTemperature;
  if(superheat<=0)invalid('储存温度须高于释放压力下的沸点，才能采用过热液体闪蒸估算');
  const fraction=p.specificHeat*superheat/p.latentHeat;
  if(fraction>=1)invalid('估算闪蒸比例已达 100%，请核对物性、相态与泄漏计算方法');

  const liquidMass=Math.min(p.liquidRate*p.duration,p.inventory);
  const effectiveDuration=Math.min(p.duration,p.inventory/p.liquidRate);
  const rate=p.liquidRate*fraction;
  const vaporMass=liquidMass*fraction;
  metrics=[
   metric('fraction','闪蒸质量比例',fraction*100,'%'),
   metric('rate','闪蒸蒸气速率 Q₁',rate,'kg/s'),
   metric('effectiveDuration','受库存约束的有效泄漏时长',effectiveDuration,'s'),
   metric('liquidMass','本时段泄出的液体总量',liquidMass,'kg'),
   metric('mass','闪蒸蒸气累计质量',vaporMass,'kg'),
   metric('remainingMass','闪蒸后尚为液相的质量',liquidMass-vaporMass,'kg')
  ];
  const times=new Set([...Array.from({length:41},(_,i)=>p.duration*(i/40)),effectiveDuration]);
  series=[...times].sort((a,b)=>a-b).map(time=>({time,mass:time>=effectiveDuration?vaporMass:rate*time}));
  inputRows=[...flashDefinition.fields.map(([key,label])=>[label,p[key]]),['参数来源与假设',p.parameterSource]];
  version='flash-evaporation-1.0';
  name=flashDefinition.title;
  formula='F.9：Fv=Cp·(TT−Tb)/Hv。F.10：Q₁=QL·Fv。累计闪蒸质量=Fv·min(QL·时长, 可泄漏库存)。';
  scope='适用于给定液体泄漏速率和物性参数的部分闪蒸估算。估算以恒定工况为前提，完整源项还需分别核算容器两相泄漏、液滴夹带、液池热量蒸发及质量蒸发。';
 }else{
  for(const [k,min,max] of [['releaseDensity',.0001,50000],['airDensity',.0001,100],['wind10',.1,100],['duration',.001,2592000],['distance',.001,1e7],['rate',1e-12,1e9],['sourceDiameter',.0001,10000]])p[k]=num(input,k,min,max);
  const travel=2*p.distance/p.wind10,continuous=p.duration>travel,delta=(p.releaseDensity-p.airDensity)/p.airDensity,mass=p.rate*p.duration;
  const ri=continuous?Math.cbrt(9.81*(p.rate/p.releaseDensity)/p.sourceDiameter*delta)/p.wind10:9.81*Math.cbrt(mass/p.releaseDensity)*delta/p.wind10**2;
  const threshold=continuous?1/6:.04,heavy=continuous?ri>=threshold:ri>threshold;
  metrics=[metric('travel','排放时长比较基准 T=2X/Ur',travel,'s'),metric('releaseType','当前受体对应排放类型',continuous?'连续排放':'瞬时排放'),metric('mass','排放质量 Qt=Q·Td',mass,'kg'),metric('ri','理查德森数 Ri',ri),metric('threshold','本分支判别阈值',threshold),metric('classification','模型筛选结果',heavy?'重质气体分支：需使用经验证的重气模型':'轻质/中性气体分支：仍需核验扩散条件')];
  metrics.push(metric('candidateModel','平坦地形下待核验的候选模型',heavy?'SLAB':'AFTOX'));
  name='理查德森数与模型筛选';formula='T=2X/Ur；Td>T取连续排放，Ri=∛{g(Q/ρrel)(ρrel−ρa)/(Drel·ρa)}/Ur；否则取瞬时排放，Ri=g·∛(Qt/ρrel)·(ρrel−ρa)/(Ur²·ρa)。连续Ri≥1/6、瞬时Ri>0.04进入重质气体分支。';
  scope='按HJ 169-2018 G.2–G.4进行教学筛选。ρrel为进入大气后的初始密度，不能直接用储罐内密度代替；Q、Td须表示实际进入大气的释放。时长分类依赖所选受体距离。临界附近需开展敏感性分析。本工具不执行SLAB或AFTOX，也不计算安全距离。';
 }
 const allowed=new Set(Object.keys(p));if(Object.keys(input).some(k=>!allowed.has(k)))invalid('包含不适用于当前模型的参数');
 return {category:'risk-source',modelType:model,version,name,input:p,metrics,series,formula,scope,sources:[standard],...(inputRows?{inputRows}:{})};
}
module.exports={runRiskModel,kinds,VERSION,standard};
