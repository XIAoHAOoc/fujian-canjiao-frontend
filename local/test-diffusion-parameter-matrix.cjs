const test=require('node:test');
const assert=require('node:assert/strict');
const m=require('./diffusion-parameter-matrix.cjs');
const replay=require('./diffusion-replay.cjs');
const fields=[{key:'wind',label:'风速',unit:'m/s',editable:true},{key:'other',label:'变量 B',unit:'s',editable:true},
  {key:'level',label:'课堂阈值',unit:'mg/m³',editable:true},{key:'fixed',label:'固定参数',unit:'m',editable:false}];
const model='本地高斯烟羽';
const make=(id,patch={},result={})=>{
  const parameters={wind:2,other:10,level:1,fixed:5,...patch};
  return {id,parameters,result:{id,input:{model,mapping:{level:parameters.level}},source:{model:'课堂模型',version:'s1'},
    version:'v1',unit:'mg/m³',maximum:4,features:[{geometry:{type:'Point',coordinates:[118.2,25.1]},properties:{}}],...result}};
};
const get=(matrix,id)=>matrix.entries.find(entry=>entry.frame.id===id);
const grid=(frames,base='base',x='wind',y='other')=>m.project(frames,base,x,y,fields);
const ctx=matrix=>m.context('student/event/config/version/lab',matrix,fields);
const choose=(matrix,id)=>m.ref(get(matrix,id));

test('两个轴必须是唯一、不同、已开放且非阈值的原有字段',()=>{
  const frames=[make('base')];
  assert.deepEqual(m.variables(fields).map(field=>field.key),['wind','other']);
  assert.deepEqual(m.variables([...fields,{...fields[0],editable:false}]).map(field=>field.key),['other']);
  for(const [x,y] of [['wind','wind'],['level','other'],['wind','fixed'],['wind','unknown']])assert.equal(grid(frames,'base',x,y),null);
  assert.equal(grid([make('base'),make('base')]),null);
  assert.equal(grid(frames,'missing'),null);
});
test('同固定参数、源和计算版本、模型、单位及阈值的已保存组合才进入矩阵',()=>{
  const frames=[make('base'),make('x',{wind:8}),make('y',{other:20}),make('xy',{wind:8,other:20}),
    make('repeat',{wind:8}),make('fixed',{wind:6,fixed:9}),make('threshold',{level:2}),
    make('version',{wind:6},{version:'v2'}),make('source',{wind:6},{source:{model:'课堂模型',version:'s2'}}),
    make('unit',{wind:6},{unit:'other'}),make('model',{wind:6},{input:{model:'本地高斯烟团',mapping:{level:1}}}),
    make('extra',{wind:6,extra:4}),make('bad',{wind:NaN}),make('bad-feature',{wind:4},{features:null}),
    make('bad-max',{wind:4},{maximum:Infinity}),make('duplicate',{wind:9}),make('duplicate',{wind:10})];
  const before=structuredClone(frames),matrix=grid(frames);
  assert.deepEqual(matrix.entries.map(entry=>entry.frame.id),['base','x','y','xy','repeat']);
  assert.equal(matrix.excluded,12);
  assert.deepEqual(matrix.columns,[2,8]);
  assert.deepEqual(matrix.rows,[10,20]);
  assert.equal(matrix.occupied,4);
  assert.deepEqual(matrix.cells.find(cell=>cell.x===8&&cell.y===10).entries.map(entry=>entry.frame.id),['x','repeat']);
  assert.deepEqual(frames,before);
});
test('矩阵仅依据真实存在的参数档位并逐条保存，未保存组合保持空白',()=>{
  const matrix=grid([make('base'),make('high',{wind:12,other:20}),make('mid',{wind:5,other:10}),make('mid-repeat',{wind:5,other:10},{maximum:6})]);
  assert.deepEqual(matrix.columns,[2,5,12]);
  assert.deepEqual(matrix.rows,[10,20]);
  assert.equal(matrix.cells.length,6);
  assert.equal(matrix.occupied,3);
  assert.equal(matrix.cells.find(cell=>cell.x===2&&cell.y===20).entries.length,0);
  assert.equal(matrix.cells.find(cell=>cell.x===5&&cell.y===10).entries.length,2);
  assert.equal(grid([make('base')]).cells.length,1);
  const extreme=grid([make('base',{wind:Number.MAX_VALUE}),make('other',{wind:-Number.MAX_VALUE,other:15})]);
  assert.deepEqual(extreme.columns,[-Number.MAX_VALUE,Number.MAX_VALUE]);
});
test('单格只有一条时显式点击可定位原记录，重复组合必须明确选定其中一条',()=>{
  const matrix=grid([make('base'),make('a',{wind:4}),make('repeat',{wind:4}),make('b',{other:15})]);
  const c=ctx(matrix);
  let state=m.pickCell(null,c,matrix,matrix.cells.find(cell=>cell.x===4&&cell.y===10).key);
  assert.equal(state.focus,null);
  state=m.pickFrame(state,c,matrix,'repeat');
  assert.equal(m.resolve(matrix,state.focus).frame.id,'repeat');
  const empty=matrix.cells.find(cell=>cell.x===4&&cell.y===15);
  assert.equal(m.pickCell(state,c,matrix,empty.key),state);
  state=m.pickCell(state,c,matrix,matrix.cells.find(cell=>cell.x===2&&cell.y===15).key);
  assert.equal(m.resolve(matrix,state.focus).frame.id,'b');
  assert.equal(m.pickFrame(state,c,matrix,'not-saved'),state);
});
test('A/B 严格同一行或列且只变化目标变量才计算峰值差；不同两轴及相同档位只分别浏览',()=>{
  const matrix=grid([make('base'),make('a',{wind:4},{maximum:6}),make('b',{other:20},{maximum:3}),
    make('both',{wind:4,other:20},{maximum:8}),make('repeat',{wind:4},{maximum:7})]);
  assert.deepEqual(m.compare(matrix,choose(matrix,'base'),choose(matrix,'a'),fields),{
    kind:'single',target:'wind',metrics:{before:4,after:6,delta:2,percent:50,unit:'mg/m³'}});
  assert.equal(m.compare(matrix,choose(matrix,'both'),choose(matrix,'a'),fields).target,'other');
  assert.equal(m.compare(matrix,choose(matrix,'both'),choose(matrix,'a'),fields).metrics.delta,-2);
  assert.equal(m.compare(matrix,choose(matrix,'base'),choose(matrix,'both'),fields).kind,'two-variables');
  assert.equal(m.compare(matrix,choose(matrix,'a'),choose(matrix,'repeat'),fields).kind,'same-cell');
  assert.equal(m.compare(matrix,choose(matrix,'a'),choose(matrix,'a'),fields).kind,'same-frame');
  assert.equal(m.compare(matrix,null,choose(matrix,'a'),fields).kind,'incomplete');
  assert.equal(m.compare(matrix,choose(matrix,'base'),choose(matrix,'a'),fields.map(field=>({...field,editable:false}))).kind,'unavailable');
});
test('留存快照、基准、参数轴、学生实验范围均须匹配，失效的身份不会自动替换',()=>{
  const base=make('base'),a=make('a',{wind:4}),b=make('b',{other:20}),frames=[base,a,b];
  const matrix=grid(frames),c=ctx(matrix);
  let state=m.pickFrame(null,c,matrix,'a');
  state=m.slot(state,c,matrix,'a','a');state=m.slot(state,c,matrix,'b','b');
  const added=grid([...frames,make('new',{wind:9})]);
  assert.equal(m.current(state,ctx(added),added),state);
  const removed=grid([base,b]);
  const valid=m.current(state,ctx(removed),removed);
  assert.equal(valid.a,null);assert.equal(valid.focus,null);assert.equal(valid.cell,null);assert.equal(valid.b.id,'b');
  const replaced=grid([base,make('a',{wind:4}),b]);
  assert.equal(m.current(state,ctx(replaced),replaced).a,null);
  const changedBase=grid([make('base'),a,b]);
  assert.equal(m.current(state,ctx(changedBase),changedBase).b,null);
  const axis=grid(frames,'base','other','wind');
  assert.equal(m.current(state,ctx(axis),axis).b,null);
  assert.equal(m.current(state,m.context('another/student',matrix,fields),matrix).b,null);
  assert.equal(m.current(state,null,null),null);
  assert.equal(m.slot(state,c,matrix,'a',undefined).a,null);
  assert.equal(m.slot(state,c,matrix,'b','not-found'),state);
});
test('共用地图视野包括所有可比原图层与有效原始采样坐标，不用选中格子改变或生成几何',()=>{
  const base=make('base'),a=make('a',{wind:4},{features:[{geometry:{type:'Point',coordinates:[119,26]},properties:{}}]});
  const matrix=grid([base,a,make('bad',{fixed:9},{features:[{geometry:{type:'Point',coordinates:[150,36]},properties:{}}]})]);
  const scenario={lon:118,lat:25},landmarks=[{id:'l',geometry:{type:'Point',coordinates:[118.4,25.4]},properties:{name:'原参照'}}];
  const rec={id:'r',version:1,pointId:'p',point:'原采样',parameter:'项目',unit:'mg/m³',value:1,measuredAt:'2025-01-01T00:00:00Z',source:'教学记录',lon:118.3,lat:25.3,quality:'accepted'};
  const projection=m.maps(matrix,scenario,landmarks,[rec],[]);
  assert.deepEqual(projection.frames.map(layer=>layer.id),['base','a']);
  assert.equal(projection.samples.length,1);
  assert.equal(projection.landmarks.length,1);
  assert.equal(projection.frames[0].features.length,1);
  const state=m.pickFrame(null,ctx(matrix),matrix,'a');
  assert.equal(state.focus.id,'a');
  assert.deepEqual(m.maps(matrix,scenario,landmarks,[rec],[]),projection);
  assert.equal(m.maps(matrix,{lon:NaN,lat:25},landmarks,[rec],[]),null);
});
test('只消费现有回放隔离后的本阶段个人保存结果，不将草稿、教师方案或跨范围快照纳入',()=>{
  const context={studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'case',phase:'initial',model,fieldKeys:fields.map(f=>f.key)};
  const toLab=(frame,patch={})=>({id:'lab',studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'case',phase:'initial',
    input:{legacy:false,parameters:frame.parameters},result:frame.result,...patch});
  const history=replay.capture(replay.capture(null,toLab(make('base')),context),toLab(make('a',{wind:5}),{
    unsavedDraft:{wind:10},teacherComparison:make('teacher',{wind:12})}),context);
  assert.deepEqual(grid(history.frames).entries.map(e=>e.frame.id),['base','a']);
  assert.equal(grid(replay.capture(history,toLab(make('foreign'),{studentId:'other'}),context).frames),null);
});
