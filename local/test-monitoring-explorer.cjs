const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./monitoring-explorer.cjs');
const base={id:'sample',version:1,pointId:'p1',point:'点位 A',parameter:'项目 A',unit:'mg/L',value:12,measuredAt:'2025-01-01T03:00:00Z',quality:'accepted',source:'教学资料'};
const current=(id,props={})=>({...base,id,...props});
const baseline=(id,props={})=>current(id,{phase:'initial',configVersion:1,measuredAt:'2025-01-01T00:00:00Z',value:8,...props});
test('监测序列按真实标识、项目、单位分组，不按同名归并',()=>{
  const records=[current('a'),current('b',{pointId:'p2'}),current('c',{unit:'μg/L'}),current('d',{parameter:'项目 B'}),current('e',{pointId:null}),current('f',{pointId:null})];
  const earlier=[baseline('old'),baseline('other',{pointId:'p3'}),baseline('unlinked',{pointId:null})];
  const before=structuredClone([records,earlier]);
  const r=e.buildSeries(records,earlier);
  assert.equal(r.series.length,6);
  assert.equal(r.series.filter(g=>g.entries.length===2).length,1);
  const group=r.series.find(g=>g.entries.length===2);
  assert.deepEqual(group.entries.map(p=>p.id),['old','a']);
  assert.deepEqual([records,earlier],before);
});
test('拒绝无效、质控不通过和冲突记录，精确重复仅计一次',()=>{
  const r=e.buildSeries([current('good'),current('good'),current('legacy',{quality:undefined}),current('bad',{quality:'rejected'}),current('date',{measuredAt:'invalid'}),current('nan',{value:NaN}),current('conflict'),current('conflict',{value:1})],[baseline('no-phase',{phase:null}),baseline('bad-v',{configVersion:0})]);
  assert.equal(r.excluded,7);
  assert.deepEqual(r.series[0].entries.map(p=>p.id),['good','legacy']);
  assert.deepEqual(e.buildSeries([], [baseline('only')]).series,[]);
});
test('差值及时间间隔按兼容的实际早期记录计算',()=>{
  const a=e.normalize(current('a'),'current'),b=e.normalize(baseline('b'),'baseline');
  assert.deepEqual(e.compare(a,b),{delta:4,percent:50,direction:'increase',elapsedMs:10800000,unit:'mg/L'});
  for(const props of [{pointId:'other'},{pointId:null},{unit:'other'},{parameter:'other'},{measuredAt:base.measuredAt},{measuredAt:'2025-01-02T00:00:00Z'}])
    assert.equal(e.compare(a,e.normalize(baseline('x',props),'baseline')),null);
  for(const value of [0,-1])assert.equal(e.compare(a,e.normalize(baseline('x',{value}),'baseline')).percent,null);
  assert.equal(e.compare(a,e.normalize(baseline('x',{value:20}),'baseline')).direction,'decrease');
  assert.equal(e.compare(a,e.normalize(baseline('x',{value:12}),'baseline')).direction,'same');
  assert.equal(e.compare(null,b),null);
});
test('散点时间轴保持实际间距、单点及极端有限数值可绘制',()=>{
  const {series}=e.buildSeries([current('a'),current('b',{measuredAt:'2025-01-01T01:00:00Z',value:10})],[baseline('old')]);
  const chart=e.plot(series[0].entries);
  assert.deepEqual(chart.points.map(p=>p.x),[0,1/3,1]);
  assert.ok(chart.points.every((p,i)=>Math.abs(p.y-[1,.5,0][i])<1e-12));
  for(const entries of [[e.normalize(current('only'),'current')],[e.normalize(current('extreme',{value:Number.MAX_VALUE}),'current')]])assert.ok(e.plot(entries).points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  assert.equal(e.plot([]),null);
});
const fields=[{key:'wind',label:'风速',unit:'m/s'},{key:'level',label:'显示阈值',unit:'mg/m³'},{key:'other',label:'参数'}];
const run=(parameters,options={})=>({parameters,result:{input:{model:options.model??'plume',mapping:{level:options.level??2}},unit:options.unit??'mg/m³',maximum:options.maximum??10}});
test('已有模型两次结果对比仅在相同模型单位阈值且单一有效参数变化时视为单变量',()=>{
  const a=run({wind:1,level:2,other:1}),b=run({wind:2,level:2,other:1},{maximum:7});
  assert.deepEqual(e.compareRuns(a,b,fields),{changed:[{key:'wind',label:'风速',unit:'m/s',from:1,to:2}],sameModel:true,sameUnit:true,sameThreshold:true,difference:-3,unit:'mg/m³',controlled:true});
  assert.equal(e.compareRuns(a,run({wind:2,level:3,other:1},{level:3}),fields).controlled,false);
  assert.equal(e.compareRuns(a,run({wind:1,level:3,other:1},{level:3}),fields).controlled,false);
  assert.equal(e.compareRuns(a,run({wind:2,level:2,other:2}),fields).controlled,false);
  assert.equal(e.compareRuns(a,run({level:2,other:1}),fields).controlled,false);
  for(const options of [{model:'river'},{unit:'mg/L'}])assert.equal(e.compareRuns(a,run(b.parameters,options),fields).difference,null);
  assert.equal(e.compareRuns(a,null,fields),null);
});
