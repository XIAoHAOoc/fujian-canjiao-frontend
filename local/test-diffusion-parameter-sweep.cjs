const test=require('node:test');
const assert=require('node:assert/strict');
const s=require('./diffusion-parameter-sweep.cjs');
const review=require('./student-evidence-review.cjs');
const board=require('./student-evidence-board.cjs');
const replay=require('./diffusion-replay.cjs');
const scope='student/event/stage/config/lab/model';
const fields=[
  {key:'wind',label:'风速',unit:'m/s',editable:true},
  {key:'windFrom',label:'来向',unit:'°',editable:true},
  {key:'elapsed',label:'模型时间',unit:'s',editable:true},
  {key:'level',label:'课堂阈值',unit:'mg/m³',editable:true},
  {key:'fixed',label:'固定条件',unit:'m',editable:false}
];
const frame=(id,wind,maximum,patch={},result={})=>{
  const parameters={wind,windFrom:90,elapsed:60,level:1,fixed:3,...patch};
  return {id,parameters,result:{id,input:{model:'本地高斯烟团',mapping:{level:parameters.level}},
    source:{model:'原求解器',version:'v1'},version:'v2',unit:'mg/m³',maximum,features:[],...result}};
};
const base=frame('base',4,10),low=frame('low',1,14),high=frame('high',9,6),repeat=frame('repeat',4,8),newMiddle=frame('middle',6,7);
const project=(frames,patch={})=>s.project(patch.scope??scope,frames,patch.baseId??base.id,patch.target??'wind',patch.fields??fields);
const g=(model,val)=>model.groups.find(group=>group.value===val);
const choose=(state,model,value,id)=>s.select(state,model,g(model,value).key,id);
const open=(state,model,a,b)=>s.openPair(state,model,g(model,a).key,g(model,b).key,fields);
const pair=(state,model)=>s.activePair(state,model,fields);
test('仅按实际数值排序，不按运行顺序、不生成缺失取值；固定基准取值的重复计算也逐条保留',()=>{
  const rows=[high,repeat,low,base],original=structuredClone(rows),m=project(rows);
  assert.deepEqual(m.groups.map(group=>group.value),[1,4,9]);
  assert.deepEqual(g(m,4).entries.map(e=>[e.frame.id,e.index]),[['repeat',1],['base',3]]);
  assert.deepEqual(m.groups.flatMap(group=>group.entries.map(e=>e.frame.id)),['low','repeat','base','high']);
  assert.equal(m.count,4);assert.equal(m.excluded,0);
  assert.deepEqual(s.intervals(m,null,fields).map(i=>[i.low,i.high]),[[1,4],[4,9]]);
  assert.deepEqual(rows,original);
});
test('排除不同固定条件、模型、求解版本、单位、课堂阈值、字段口径、无效快照及重复编号',()=>{
  const another=frame('dup',7,5);
  const rows=[base,low,high,frame('other-fixed',6,1,{fixed:9}),frame('other-time',6,1,{elapsed:70}),
    frame('other-threshold',6,1,{level:2}),frame('other-unit',6,1,{}, {unit:'mg/L'}),
    frame('other-source',6,1,{}, {source:{model:'原求解器',version:'v2'}}),
    frame('other-version',6,1,{}, {version:'v3'}),frame('unknown-model',6,1,{}, {input:{model:'未知',mapping:{level:1}}}),
    frame('different-keys',6,1,{extra:1}),frame('invalid-param',NaN,1),frame('invalid-peak',5,Infinity),
    frame('invalid-layer',5,1,{}, {features:null}),another,{...another},null];
  const m=project(rows);
  assert.deepEqual(m.groups.flatMap(group=>group.entries.map(e=>e.frame.id)),['low','base','high']);
  assert.equal(m.excluded,rows.length-3);
  assert.equal(project([base,base,low]),null);assert.equal(project([low,high]),null);
});
test('不使用关闭的变量、阈值、风向或角度作为线性相邻取值；缺失范围与歧义字段拒绝',()=>{
  for(const target of ['windFrom','fixed','level','unknown'])assert.equal(project([base,low],{target}),null);
  assert.equal(project([base,low],{scope:''}),null);
  assert.equal(project([base,low],{fields:[...fields,fields[0]]}),null);
  assert.equal(project([base,low],{fields:fields.map(field=>field.key==='wind'?{...field,unit:'rad'}:field)}),null);
  assert.equal(s.project(scope,[null,base],undefined,'wind',fields),null);
  assert.equal(s.isAngular({key:'temperature',unit:'°C'}),false);
});
test('同取值存在多个原快照时不默认使用固定基准、最近快照或平均值，等待明确选择',()=>{
  const m=project([base,high,repeat,low]),initial=s.current(null,m);
  assert.equal(s.selected(g(m,4),initial,m).entry,null);
  assert.equal(s.selected(g(m,4),initial,m).status,'choose');
  assert.equal(s.selected(g(m,1),initial,m).entry.frame,low);
  assert.ok(s.intervals(m,initial,fields).every(interval=>interval.metrics===null));
  assert.equal(open(initial,m,1,4),initial);
  assert.equal(choose(initial,m,4,'low'),initial,'跨取值选择不能误选');
  const selected=choose(initial,m,4,'repeat');
  assert.equal(s.selected(g(m,4),selected,m).entry.frame,repeat);
  assert.deepEqual(s.intervals(m,selected,fields).map(i=>i.metrics.delta),[-6,-2]);
});
test('相邻区间展示高取值减低取值的原数值差；非固定基准的相邻组也可独立比较',()=>{
  const m=project([base,low,newMiddle,high]),initial=s.current(null,m),intervals=s.intervals(m,initial,fields);
  assert.deepEqual(intervals.map(i=>[i.low,i.high,i.metrics.before,i.metrics.after,i.metrics.delta,i.direction]),[
    [1,4,14,10,-4,'decrease'],[4,6,10,7,-3,'decrease'],[6,9,7,6,-1,'decrease']]);
  const picked=open(initial,m,6,9),p=pair(picked,m);
  assert.equal(p.left.frame,newMiddle);assert.equal(p.right.frame,high);
  assert.equal(m.context.base,base,'不能改变原工作台固定基准');
  assert.deepEqual(board.refsForCalculations(p.left.frame,p.right.frame),board.refsForCalculations(newMiddle,high));
  assert.equal(open(initial,m,1,9),initial,'不允许跳过中间已保存取值');
  const reversed=open(initial,m,9,6);assert.equal(reversed,initial);
});
test('相同输入的不同快照选择作用于前后两段，点击明确区间后原图层锁定；改选相关组解除对照',()=>{
  const m=project([base,repeat,low,high]),a=choose(null,m,4,'base'),b=open(a,m,1,4);
  assert.equal(pair(b,m).right.frame,base);
  const changed=choose(b,m,4,'repeat');
  assert.equal(changed.pair,null);
  assert.deepEqual(s.intervals(m,changed,fields).map(i=>i.metrics.delta),[-6,-2]);
  const c=open(changed,m,4,9);assert.equal(pair(c,m).left.frame,repeat);
  const closed=s.closePair(c,m);assert.equal(closed.pair,null);assert.equal(s.selected(g(m,4),closed,m).entry.frame,repeat);
});
test('打开区间后即使新增同取值快照，也保留已经明确固定的原计算',()=>{
  const m=project([base,low,high]),state=open(null,m,4,9);
  const updated=project([base,low,high,frame('another-high',9,3)]);
  assert.equal(pair(state,updated).right.frame,high);
  assert.equal(s.selected(g(updated,9),s.current(state,updated),updated).entry.frame,high);
});
test('原快照被淘汰、同组仍有其他快照也不自动替换，重新出现后仍须明确重选',()=>{
  const oldModel=project([base,low,high]),state=open(null,oldModel,4,9),replacement=frame('another-high',9,3);
  const updated=project([base,low,replacement]),lost=s.current(state,updated);
  assert.equal(lost.pair.lost,true);assert.equal(pair(lost,updated),null);
  assert.deepEqual(s.selected(g(updated,9),lost,updated),{entry:null,status:'stale'});
  const restored=project([base,low,high,replacement]);
  assert.equal(s.selected(g(restored,9),s.current(lost,restored),restored).entry,null);
  const chosen=choose(lost,restored,9,'another-high');assert.equal(chosen.pair,null);
  const reopened=open(chosen,restored,4,9);
  assert.equal(pair(reopened,restored).right.frame,replacement);
});
test('保留原编号和 token 的不同回放对象、重复编号同样失效，不重新绑定其他几何图层',()=>{
  const original=project([base,low,high]),state=open(null,original,4,9);
  const replacement={...high,result:{...high.result,features:[{id:'changed-layer'}]}};
  assert.equal(review.frameToken(replacement),review.frameToken(high));
  const updated=project([base,low,replacement]);
  assert.equal(pair(state,updated),null);
  assert.equal(s.current(state,updated).choices.find(r=>r.id===high.id).lost,true);
  assert.equal(pair(state,project([base,low,high,high])),null);
});
test('加入新中间取值后，两项不再相邻会使原区间失效；不会自动改成新邻居',()=>{
  const m=project([base,low,high]),state=open(null,m,4,9),updated=project([base,low,high,newMiddle]);
  const lost=s.current(state,updated);
  assert.equal(lost.pair.lost,true);assert.equal(pair(lost,updated),null);
  assert.equal(s.selected(g(updated,9),lost,updated).entry.frame,high);
  assert.deepEqual(s.intervals(updated,lost,fields).map(i=>[i.low,i.high]),[[1,4],[4,6],[6,9]]);
  assert.equal(open(lost,updated,4,9),lost);
  const newPair=open(lost,updated,4,6);assert.equal(pair(newPair,updated).right.frame,newMiddle);
  assert.equal(pair(lost,m),null,'后续移出新中间取值也不自动恢复旧区间');
});
test('改变实验范围、原基准身份、目标变量和字段口径时清空选择，不跨范围复用',()=>{
  const m=project([base,low,high]),state=open(null,m,4,9);
  for(const model of [project([base,low,high],{scope:'other'}),project([base,low,high],{baseId:low.id}),
    project([structuredClone(base),low,high]),project([base,low,high],{target:'elapsed'}),
    project([base,low,high],{fields:fields.map(f=>f.key==='wind'?{...f,label:'更换标签'}:f)})]){
    assert.deepEqual(s.current(state,model).choices,[]);
    assert.equal(pair(state,model),null);
  }
  assert.equal(s.current(state,null),null);
});
test('极端实际取值仍按有限数值排序，不计算参数步长斜率；零基准不计算百分比，峰值相同不假定规律',()=>{
  const z=frame('zero',-Number.MAX_VALUE,0),p=frame('positive',1,Number.MAX_VALUE),same=frame('same',Number.MAX_VALUE,Number.MAX_VALUE);
  const m=project([same,z,p],{baseId:z.id});
  assert.deepEqual(m.groups.map(group=>group.value),[-Number.MAX_VALUE,1,Number.MAX_VALUE]);
  const i=s.intervals(m,null,fields);
  assert.equal(i[0].direction,'increase');assert.equal(i[0].metrics.percent,null);assert.equal(i[0].metrics.delta,Number.MAX_VALUE);
  assert.equal(i[1].direction,'same');assert.equal(i[1].metrics.delta,0);
  assert.ok(!Object.hasOwn(i[0],'slope'));
});
test('只浏览原有确认回放数据，不能从教师对照、草稿或其他账号产生取值',()=>{
  const model='本地高斯烟团',context={studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'scenario',phase:'middle',model,fieldKeys:fields.map(f=>f.key)};
  const lab=(f,extra={})=>({id:'lab',studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'scenario',phase:'middle',input:{legacy:false,parameters:f.parameters},result:f.result,...extra});
  let history=replay.capture(null,lab(base),context);
  history=replay.capture(history,lab(high,{draft:low.parameters,teacherComparison:repeat}),context);
  assert.deepEqual(history.frames.map(f=>f.id),['base','high']);
  assert.deepEqual(project(history.frames,{scope:history.scope}).groups.map(g=>g.value),[4,9]);
  const denied=replay.capture(history,lab(low,{studentId:'other'}),context);
  assert.deepEqual(denied.frames,[]);assert.equal(project(denied.frames),null);
});
