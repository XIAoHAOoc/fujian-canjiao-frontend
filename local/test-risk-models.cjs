const assert=require('assert/strict');
const {runRiskModel}=require('./risk-models.cjs'),{runModel}=require('./models.cjs'),catalog=require('./risk-catalog.json');
const input=id=>({...catalog.find(c=>c.id===id).example,parameterSource:'独立公式验证：虚构参数'});
const metric=(r,k)=>r.metrics.find(m=>m.key===k).value;
const near=(x,y,t=1e-10)=>assert.ok(Math.abs(x-y)<=t*Math.max(1,Math.abs(y)),`${x} != ${y}`);
const pool={vaporPressure:2000,ambientPressure:101325,molarMass:.06,temperature:300,wind:2,radius:3,stability:'D',duration:600,availableMass:20,parameterSource:'虚构液池手算'};
const evaporation=runModel('pool-evaporation',pool);
// D 类下的风速和半径指数分别是 7/9 和 17/9。
near(metric(evaporation,'rate'),0.003078385779448288,1e-13);
near(metric(evaporation,'mass'),1.847031467668973);
near(metric(evaporation,'remainingMass'),18.152968532331027);
assert.equal(evaporation.version,'pool-evaporation-1.0');
assert.equal(evaporation.series.length,41);
near(evaporation.series.at(-1).mass,metric(evaporation,'mass'));
const emptyPool=runModel('pool-evaporation',{...pool,availableMass:.5});
near(metric(emptyPool,'mass'),.5);
near(metric(emptyPool,'effectiveDuration'),.5/metric(evaporation,'rate'));
near(emptyPool.series.at(-1).mass,.5);
assert.deepEqual(emptyPool.series.find(point=>point.time===metric(emptyPool,'effectiveDuration')),{time:metric(emptyPool,'effectiveDuration'),mass:.5});
assert.ok(emptyPool.series.every((point,i,points)=>!i||point.time>points[i-1].time));
for(const [stability,n,alpha] of [['A/B',.2,.003846],['D',.25,.004685],['E/F',.3,.005285]]){
 const scenario=runModel('pool-evaporation',{...pool,stability});
 near(metric(scenario,'stabilityExponent'),n);
 near(metric(scenario,'stabilityCoefficient'),alpha);
 near(metric(runModel('pool-evaporation',{...pool,stability,wind:4}),'rate'),metric(scenario,'rate')*2**((2-n)/(2+n)),1e-13);
}
assert.throws(()=>runModel('pool-evaporation',{...pool,stability:'C'}),/表 F.3/);
assert.throws(()=>runModel('pool-evaporation',{...pool,vaporPressure:pool.ambientPressure}),/沸腾/);
assert.throws(()=>runModel('pool-evaporation',{...pool,wind:0}));
console.log('PASS 液池质量蒸发手算、稳定度系数、风速敏感性、质量上限与适用性校验');
const heatInput=input('pool-heat-evaporation');
const heat=runModel('pool-heat-evaporation',heatInput);
// At 100 s, F.11 gives about 0.069117 kg/s. The integral is twice the end rate times 100 s.
near(metric(heat,'endRate'),0.06911668258282085);
near(metric(heat,'mass'),13.823336516564169);
near(metric(heat,'meanRate'),2*metric(heat,'endRate'));
near(metric(heat,'remainingMass')+metric(heat,'mass'),30);
assert.deepEqual(heat.series[0],{time:0,mass:0});
assert.equal(heat.version,'pool-heat-evaporation-1.0');
const shortHeat=runModel('pool-heat-evaporation',{...heatInput,duration:25});
near(metric(shortHeat,'mass'),metric(heat,'mass')/2);
near(metric(shortHeat,'endRate'),metric(heat,'endRate')*2);
const exhaustedHeat=runModel('pool-heat-evaporation',{...heatInput,availableMass:1});
const depletionTime=metric(exhaustedHeat,'effectiveDuration');
near(depletionTime,0.5233283216852831);
assert.equal(metric(exhaustedHeat,'poolState'),'已耗尽');
assert.equal(metric(exhaustedHeat,'endRate'),0);
near(metric(exhaustedHeat,'meanRate'),.01);
assert.deepEqual(exhaustedHeat.series.find(point=>point.time===depletionTime),{time:depletionTime,mass:1});
assert.equal(exhaustedHeat.series.at(-1).mass,1);
for(const ambientTemperature of [289,290])assert.throws(()=>runModel('pool-heat-evaporation',{...heatInput,ambientTemperature}),{status:400});
assert.throws(()=>runModel('pool-heat-evaporation',{...heatInput,duration:0}),{status:400});
assert.throws(()=>runModel('pool-heat-evaporation',{...heatInput,diffusivity:0}),{status:400});
console.log('PASS 地面导热手算、平方根时间关系、库存耗尽与适用工况');
const flashInput=input('flash-evaporation');
const flash=runModel('flash-evaporation',flashInput);
// 2500 × 20 / 250000 = 0.2. 30 kg of inventory lasts 60 s at 0.5 kg/s.
near(metric(flash,'fraction'),20);
near(metric(flash,'rate'),0.1);
near(metric(flash,'effectiveDuration'),60);
near(metric(flash,'mass'),6);
near(metric(flash,'remainingMass'),24);
assert.deepEqual(flash.series.find(point=>point.time===60),{time:60,mass:6});
assert.equal(flash.series.at(-1).mass,6);
near(metric(runModel('flash-evaporation',{...flashInput,duration:30}),'mass'),3);
assert.throws(()=>runModel('flash-evaporation',{...flashInput,storageTemperature:290}),/高于/);
assert.throws(()=>runModel('flash-evaporation',{...flashInput,storageTemperature:390}),/100%/);
console.log('PASS 闪蒸比例、两相分配质量平衡、库存耗尽和温度适用范围');
let p=input('liquid-leak'),r=runRiskModel('liquid-leak',p);
near(metric(r,'rate'),0.2879140496745514,1e-8); // 0.65 * 0.0001 * 1000 * sqrt(19.62)
near(metric(runRiskModel('liquid-leak',{...p,area:p.area*2}),'rate'),metric(r,'rate')*2);
near(metric(runRiskModel('liquid-leak',{...p,head:4}),'rate'),metric(r,'rate')*2);
const capped=runRiskModel('liquid-leak',{...p,inventory:1});near(metric(capped,'mass'),1);near(capped.series.at(-1).mass,1);assert.ok(capped.series.every((x,i,a)=>!i||x.mass>=a[i-1].mass));
near(metric(runRiskModel('liquid-leak',{...p,head:0}),'rate'),0);
console.log('PASS 液体独立手算、裂口线性、液位平方根、零压头及库存质量上限');
p=input('gas-leak');r=runModel('gas-leak',p);assert.match(metric(r,'regime'),/^临界流/);
// Independent isentropic nozzle expression using specific gas constant.
const rs=8.314/p.molarMass,expected=p.coefficient*p.area*p.pressure/Math.sqrt(rs*p.temperature)*Math.sqrt(p.gamma)*(2/(p.gamma+1))**((p.gamma+1)/(2*(p.gamma-1)));
near(metric(r,'rate'),expected);const sub={...p,pressure:120000};const ratio=sub.ambientPressure/sub.pressure;
const subExpected=sub.coefficient*sub.area*sub.pressure*Math.sqrt(2*sub.gamma/(rs*sub.temperature*(sub.gamma-1))*(ratio**(2/sub.gamma)-ratio**((sub.gamma+1)/sub.gamma)));
r=runRiskModel('gas-leak',sub);assert.match(metric(r,'regime'),/^次临界流/);near(metric(r,'rate'),subExpected);
const critical=(2/(p.gamma+1))**(p.gamma/(p.gamma-1)),boundary=p.ambientPressure/critical;
near(metric(runRiskModel('gas-leak',{...p,pressure:boundary*(1-1e-9)}),'rate'),metric(runRiskModel('gas-leak',{...p,pressure:boundary*(1+1e-9)}),'rate'),1e-8);
near(metric(runRiskModel('gas-leak',{...p,pressure:p.ambientPressure}),'rate'),0);
console.log('PASS 理想气体临界/次临界流独立喷嘴式、临界连续性、压差为零与单位换算');
p=input('richardson');r=runRiskModel('richardson',p);assert.equal(metric(r,'releaseType'),'连续排放');near(metric(r,'ri'),Math.cbrt(9.81*.05*2/3)/2);
r=runRiskModel('richardson',{...p,duration:100});assert.equal(metric(r,'releaseType'),'瞬时排放');near(metric(r,'ri'),9.81*Math.cbrt(5)*(2/3)/4);
assert.match(metric(runRiskModel('richardson',{...p,releaseDensity:1}),'classification'),/^轻质/);
near(metric(runRiskModel('richardson',{...p,releaseDensity:1.2}),'ri'),0);
assert.notEqual(metric(runRiskModel('richardson',{...p,distance:1000}),'releaseType'),metric(runRiskModel('richardson',p),'releaseType'));
// Threshold sides: solve Q or Qt for known Ri, then perturb rather than rely on floating equality.
for(const continuous of [true,false]){const d=continuous?600:10,target=continuous?1/6:.04,delta=(p.releaseDensity-p.airDensity)/p.airDensity;
 const q=continuous?(target*p.wind10)**3*p.sourceDiameter*p.releaseDensity/(9.81*delta):p.releaseDensity*(target*p.wind10**2/(9.81*delta))**3/d;
 assert.match(metric(runRiskModel('richardson',{...p,duration:d,rate:q*.99}),'classification'),/^轻质/);
 assert.match(metric(runRiskModel('richardson',{...p,duration:d,rate:q*1.01}),'classification'),/^重质/);
 assert.equal(metric(runRiskModel('richardson',{...p,duration:d,rate:q*.99}),'candidateModel'),'AFTOX');
 assert.equal(metric(runRiskModel('richardson',{...p,duration:d,rate:q*1.01}),'candidateModel'),'SLAB');
}
console.log('PASS Ri两种排放、Td等于T、受体距离影响、轻气/等密度及两个判别阈值两侧');
for(const c of catalog){const v=input(c.id);assert.throws(()=>runRiskModel(c.id,{...v,parameterSource:''}));assert.throws(()=>runRiskModel(c.id,{...v,unknown:1}));for(const [k]of c.fields){assert.throws(()=>runRiskModel(c.id,{...v,[k]:NaN}));assert.throws(()=>runRiskModel(c.id,{...v,[k]:'1'}));}}
assert.throws(()=>runRiskModel('gas-leak',{...input('gas-leak'),pressure:1}));assert.throws(()=>runRiskModel('gas-leak',{...input('gas-leak'),gamma:1}));assert.throws(()=>runRiskModel('richardson',{...input('richardson'),wind10:0}));
console.log('PASS 三类计算必需参数、数值边界、绝压约束、零风速、来源与未知字段校验');

const grade=(quantity,overrides={})=>runModel('risk-grade',{
 parameterSource:'虚构的库存台账、附录B临界量、表C.1工艺评分和附录D调查依据',
 substances:[{name:'物质A',quantity,threshold:1,basis:'课堂给定'}],
 processScore:15,air:'E1',surface:'E2',ground:'E3',...overrides
});
assert.equal(metric(grade(0.999999),'potential'),'I');
assert.equal(metric(grade(1),'hazard'),'P3');
assert.equal(metric(grade(9.999999),'hazard'),'P3');
assert.equal(metric(grade(10),'hazard'),'P2');
assert.equal(metric(grade(99.999999),'hazard'),'P2');
assert.equal(metric(grade(100),'hazard'),'P1');
const sum=grade(0,{substances:[{name:'物质A',quantity:.3,threshold:.1,basis:'课堂A'},{name:'物质B',quantity:.7,threshold:.1,basis:'课堂B'}]});
assert.equal(metric(sum,'q'),10);
assert.equal(metric(sum,'hazard'),'P2');
assert.equal(metric(grade(.5,{processScore:undefined,air:undefined,surface:undefined,ground:undefined}),'grade'),'简单分析');
assert.equal(metric(grade(100,{air:'excluded',surface:'E3',ground:'E2'}),'potential'),'IV');
assert.equal(metric(grade(100),'potential'),'IV+');
assert.equal(metric(grade(100),'grade'),'一级');
console.log('PASS 评价初判 Q 精确边界、物质求和、分要素取高值及简单分析分支');

const hazardMatrix=[['P1','P1','P2','P3'],['P1','P2','P3','P4'],['P2','P3','P4','P4']];
const potentialMatrix=[['IV+','IV','III','III'],['IV','III','III','II'],['III','III','II','I']];
const grades={I:'简单分析',II:'三级',III:'二级',IV:'一级','IV+':'一级'};
for(const [qIndex,q] of [100,10,1].entries())for(const [mIndex,score] of [25,20,10,5].entries()){
 const hazard=hazardMatrix[qIndex][mIndex];
 for(const [eIndex,air] of ['E1','E2','E3'].entries()){
  const result=grade(q,{processScore:score,air,surface:'excluded',ground:'excluded'});
  const potential=potentialMatrix[eIndex][Number(hazard[1])-1];
  assert.equal(metric(result,'hazard'),hazard);
  assert.equal(metric(result,'potential'),potential);
  assert.equal(metric(result,'grade'),grades[potential]);
 }
}
assert.throws(()=>grade(10,{processScore:4}),{status:400});
assert.throws(()=>grade(10,{air:'E4'}),{status:400});
assert.throws(()=>grade(10,{air:'excluded',surface:'excluded',ground:'excluded'}),{status:400});
assert.throws(()=>grade(10,{air:undefined}),{status:400});
assert.throws(()=>grade(10,{substances:[{name:'物质A',quantity:10,threshold:0,basis:'课堂'}]}),{status:400});
assert.throws(()=>grade(10,{substances:[{name:'物质A',quantity:.0000009,threshold:1,basis:'课堂'}]}),{status:400});
assert.throws(()=>grade(10,{substances:[{name:'物质A',quantity:1,threshold:1,basis:' '}]}),{status:400});
console.log('PASS 表C.2、表2与表1组合覆盖、介质缺失和数量来源校验');
