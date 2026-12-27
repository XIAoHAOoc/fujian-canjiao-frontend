const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./diffusion-controlled-study.cjs');
const replay=require('./diffusion-replay.cjs');
const fields=[{key:'level',label:'课堂阈值',unit:'mg/L',editable:true},{key:'time',label:'模型时间',unit:'s',editable:true},
  {key:'control',label:'观察参数',unit:'m',editable:true},{key:'fixed',label:'固定参数',unit:'m',editable:false}];
const model='河流一维对流扩散';
const make=(id,values={},extra={})=>{
  const parameters={level:1,time:10,control:2,fixed:3,...values};
  return {id,parameters,result:{id,input:{model,mapping:{level:parameters.level}},source:{model:'river',version:'v1'},
    version:'v1',unit:'mg/L',maximum:4,features:[],...extra}};
};
test('只开放教师允许的物理模型变量，课堂阈值不作为物理变量',()=>{
  assert.deepEqual(e.variables(fields).map(f=>f.key),['time','control']);
  assert.deepEqual(e.variables([null,{key:'level',editable:true},{key:'closed',editable:false}]),[]);
  const base=make('base');
  assert.equal(e.checkDraft(base,{...base.parameters,level:2},'level',fields).status,'unavailable');
  assert.equal(e.checkDraft(base,{...base.parameters,fixed:5},'fixed',fields).status,'unavailable');
});
test('未运行参数实时核对：只改目标、未改变、阈值变化、其他及多项变化',()=>{
  const base=make('base');
  const status=(patch)=>e.checkDraft(base,{...base.parameters,...patch},'control',fields);
  assert.deepEqual(status({control:5}),{status:'controlled',changed:['control']});
  assert.equal(status({}).status,'unchanged');
  assert.deepEqual(status({level:2,control:5}),{status:'threshold',changed:['level','control']});
  assert.equal(status({time:20}).status,'other');
  assert.equal(status({control:5,fixed:4}).status,'multiple');
  assert.equal(status({control:null}).status,'invalid');
  assert.equal(status({control:NaN}).status,'invalid');
  assert.equal(status({unlisted:1}).status,'invalid');
});
test('保存快照根据模型、源版本、浓度单位、参数键与阈值严格分类',()=>{
  const base=make('base'),status=(frame)=>e.classify(base,frame,'control',fields).status;
  assert.equal(status(base),'baseline');
  assert.equal(status(make('eligible',{control:4})),'controlled');
  assert.equal(status(make('duplicate')),'unchanged');
  assert.equal(status(make('threshold',{control:4,level:2})),'threshold');
  assert.equal(status(make('different-fixed',{control:4,fixed:6})),'multiple');
  assert.equal(status(make('different-time',{time:15})),'other');
  assert.equal(status(make('other-unit',{control:4},{unit:'mg/m³'})),'incompatible');
  assert.equal(status(make('new-version',{control:4},{version:'v2'})),'incompatible');
  assert.equal(status(make('new-source',{control:4},{source:{model:'river',version:'v2'}})),'incompatible');
  assert.equal(status(make('other-model',{control:4},{input:{model:'其他模型',mapping:{level:1}}})),'incompatible');
  assert.equal(status(make('other-param',{control:4,extra:8})),'invalid');
  assert.equal(status(make('bad-threshold',{control:4},{input:{model,mapping:{level:0}}})),'unavailable');
  assert.equal(status(make('bad-maximum',{control:4},{maximum:Infinity})),'unavailable');
});
test('仅单变量可计算峰值差，零基准及异常比率不提供百分比',()=>{
  const base=make('base');
  assert.deepEqual(e.pairMetrics(base,make('a',{control:3},{maximum:6}),'control',fields),{before:4,after:6,delta:2,percent:50,unit:'mg/L'});
  assert.equal(e.pairMetrics(base,make('b',{control:3,time:20}),'control',fields),null);
  assert.equal(e.pairMetrics(base,make('c',{control:3},{unit:'other'}),'control',fields),null);
  assert.deepEqual(e.pairMetrics(make('z',{}, {maximum:0}),make('yes',{control:3},{maximum:2}),'control',fields),{before:0,after:2,delta:2,percent:null,unit:'mg/L'});
  assert.equal(e.pairMetrics(make('small',{}, {maximum:Number.MIN_VALUE}),make('large',{control:3},{maximum:Number.MAX_VALUE}),'control',fields).percent,null);
});
test('固定基准随新增快照保持不变，滚出保留列表不静默替换，比较不修改输入',()=>{
  const base=make('base'),frames=[base,make('a',{control:3}),make('b',{control:4,time:20}),make('c',{control:5})];
  const original=structuredClone(frames);
  const study=e.buildStudy(frames,'base','control',fields);
  assert.equal(study.baseline,base);
  assert.deepEqual(study.eligible.map(r=>r.frame.id),['a','c']);
  assert.deepEqual(e.buildStudy([...frames,make('d',{control:6})],'base','control',fields).eligible.map(r=>r.frame.id),['a','c','d']);
  assert.equal(e.buildStudy(frames.slice(1),'base','control',fields),null);
  assert.equal(e.buildStudy(frames,'base','level',fields),null);
  assert.deepEqual(frames,original);
});
test('散点图只展示基准、同条件结果，按实际参数值缩放；重复取值逐条保留',()=>{
  const frames=[make('base',{control:1}),make('a',{control:3},{maximum:3}),make('b',{control:7},{maximum:5}),
    make('repeat',{control:3},{maximum:4}),make('not',{control:9,time:20}),make('not-version',{control:11},{version:'v2'})];
  const plot=e.plotStudy(e.buildStudy(frames,'base','control',fields),'control');
  assert.deepEqual(plot.points.map(p=>p.id),['base','a','b','repeat']);
  assert.deepEqual(plot.points.map(p=>p.x),[0,1/3,1,1/3]);
  assert.equal(plot.min,1);assert.equal(plot.max,7);
  assert.ok(plot.points.every(p=>Number.isFinite(p.y)&&p.y>=0&&p.y<=1));
  const single=e.plotStudy(e.buildStudy([frames[0]],'base','control',fields),'control');
  assert.equal(single.points[0].x,.5);
});
test('切换目标变量重新判定可比性，不把多个不同参数或相同参数视为实验组',()=>{
  const frames=[make('base'),make('one',{time:20}),make('two',{control:4}),make('same'),make('different',{time:20,control:4})];
  assert.deepEqual(e.buildStudy(frames,'base','time',fields).eligible.map(r=>r.frame.id),['one']);
  assert.deepEqual(e.buildStudy(frames,'base','control',fields).eligible.map(r=>r.frame.id),['two']);
  assert.equal(e.buildStudy(frames,'base','unopened',fields),null);
});
test('极端有限参数及零峰值仍可绘制，结果使用原快照不重新计算',()=>{
  const frames=[make('base',{control:-Number.MAX_VALUE},{maximum:0}),make('other',{control:Number.MAX_VALUE},{maximum:0})];
  const plot=e.plotStudy(e.buildStudy(frames,'base','control',fields),'control');
  assert.deepEqual(plot.points.map(p=>p.x),[0,1]);
  assert.deepEqual(plot.points.map(p=>p.y),[1,1]);
  assert.equal(e.pairMetrics(frames[0],frames[1],'control',fields).percent,null);
});
test('继承原回放的账号与课堂版本隔离，不从未保存草稿或教师对照生成快照',()=>{
  const ctx={studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'scenario',phase:'initial',model,fieldKeys:fields.map(f=>f.key)};
  const toLab=(frame,extra={})=>({id:'lab',studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'scenario',phase:'initial',
    input:{legacy:false,parameters:frame.parameters},result:{...frame.result,river:{range:1,profile:[]}},...extra});
  const base=make('base'),a=make('a',{control:4});
  const history=replay.capture(replay.capture(null,toLab(base),ctx),toLab(a,{unsavedDraft:{control:6},teacherComparison:make('teacher')}),ctx);
  assert.deepEqual(history.frames.map(f=>f.id),['base','a']);
  assert.equal(e.buildStudy(history.frames,'base','control',fields).eligible.length,1);
  const denied=replay.capture(history,toLab(a,{studentId:'other'}),ctx);
  assert.deepEqual(denied.frames,[]);
  assert.equal(e.buildStudy(denied.frames,'base','control',fields),null);
});
