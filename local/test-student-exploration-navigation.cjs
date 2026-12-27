const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-exploration-navigation.cjs');
const route=require('./student-exploration-route.cjs');
const scope='student:stage:version:lab';
const view=()=>({groups:[
  {id:'model',label:'计算',actions:[{id:'parameters',label:'参数',ready:true},{id:'replay',label:'回放',ready:true}]},
  {id:'sample',label:'监测',actions:[{id:'monitoring',label:'原采样时间图',ready:true},{id:'reader',label:'虚拟读数',ready:true}]},
  {id:'resource',label:'资源',actions:[{id:'resource',label:'资源',ready:false}]},
  {id:'recap',label:'观察',actions:[{id:'board',label:'证据板',ready:true},{id:'pair',label:'加入原记录',ready:true}]}
]});
const start=(s,id,sample=null,v=view())=>e.begin(s,scope,v,id,sample);
const finish=(s,v=view(),ok=true)=>e.settle(s,scope,s.request.sequence,ok,v);
const visit=(s,id)=>finish(start(s,id));
test('快捷菜单只保留原工具及可用状态，排除有证据写入副作用的动作',()=>{
  const v=view(),before=structuredClone(v),groups=e.menuGroups(v);
  assert.deepEqual(groups.flatMap(item=>item.actions.map(a=>a.id)),['parameters','replay','monitoring','reader','resource','board']);
  assert.equal(groups[2].actions[0].ready,false);
  const s=e.fresh(scope);
  for(const id of ['resource','pair','unknown','constructor','__proto__'])assert.equal(start(s,id),s);
  assert.deepEqual(v,before);
});
test('近期只在定位成功后增加，去重且最多三项',()=>{
  let s=e.fresh(scope);
  s=start(s,'parameters');assert.deepEqual(s.recent,[]);
  s=finish(s);for(const id of ['replay','reader','board','reader'])s=visit(s,id);
  assert.deepEqual(s.recent,['reader','board','replay']);
  assert.deepEqual(e.recent(s,scope,view()).map(a=>a.id),s.recent);
  assert.equal(e.MAX_RECENT,3);
});
test('当前不可用历史隐藏，使用当前标签而非旧标签，不改变本页历史',()=>{
  let s=visit(visit(e.fresh(scope),'monitoring'),'reader');
  const v=view();v.groups[1].actions[1].ready=false;v.groups[1].actions[0].label='采样点位与时间图';
  assert.deepEqual(e.recent(s,scope,v).map(a=>[a.id,a.label]),[['monitoring','采样点位与时间图']]);
  assert.deepEqual(s.recent,['reader','monitoring']);
});
test('返回探索路线不是工具历史，也不丢原有最近入口',()=>{
  let s=visit(e.fresh(scope),'reader');s=visit(s,'route');
  assert.deepEqual(s.recent,['reader']);
  assert.equal(s.notice.text,'已定位：自主实验探索路线');
});
test('尚未定位、超过等待或目标变为无效不能记录成功',()=>{
  let s=start(e.fresh(scope),'reader');s=finish(s,view(),false);
  assert.deepEqual(s.recent,[]);assert.equal(s.notice.kind,'failure');assert.equal(s.request,null);
  const v=view();v.groups[1].actions[1].ready=false;
  s=finish(start(s,'reader'),v);
  assert.equal(s.notice.kind,'failure');assert.equal(e.MAX_WAIT_MS,1500);
});
test('新请求与主动取消使旧定位结果失效',()=>{
  const old=start(e.fresh(scope),'reader'),next=start(old,'board');
  assert.equal(e.settle(next,scope,old.request.sequence,true,view()),next);
  const cancelled=e.cancel(next,scope);
  assert.equal(e.settle(cancelled,scope,next.request.sequence,true,view()),cancelled);
  assert.deepEqual(cancelled.recent,[]);assert.equal(cancelled.notice,null);
});
test('学生、阶段、版本或实验范围变化清空历史，旧回调不能重置新范围',()=>{
  const old=start(visit(e.fresh(scope),'reader'),'monitoring',5),other='other';
  const fresh=e.current(old,other);assert.deepEqual(fresh,e.fresh(other));assert.deepEqual(e.recent(old,other,view()),[]);
  const next=e.begin(fresh,other,view(),'board');
  assert.equal(e.settle(next,scope,old.request.sequence,true,view()),next);
  assert.equal(e.finishSample(next,scope,5,true,view()),next);
});
test('原采样记录须对应具体请求序号，其他工具不能接受采样定位请求',()=>{
  const s=e.fresh(scope);
  for(const value of [0,-1,1.1,NaN,'1'])assert.equal(start(s,'monitoring',value),s);
  assert.equal(start(s,'reader',1),s);
  let n=start(s,'monitoring',24);assert.equal(n.request.sampleSequence,24);
  assert.equal(e.finishSample(n,scope,23,true,view()),n);
  n=e.finishSample(n,scope,24,true,view());assert.deepEqual(n.recent,['monitoring']);
});
test('失效原记录的确认不记录成功；新的普通监测跳转不吃旧确认',()=>{
  const old=start(e.fresh(scope),'monitoring',4);
  let s=e.finishSample(old,scope,4,false,view());
  assert.match(s.notice.text,/原采样记录/);assert.deepEqual(s.recent,[]);
  s=start(s,'monitoring');assert.equal(e.finishSample(s,scope,4,true,view()),s);
  assert.deepEqual(finish(s).recent,['monitoring']);
});
test('原路线中的读数练习仅在原工具真正可用时开放',()=>{
  const input={tools:[{id:'reader',ready:true}]};
  assert.equal(e.actionInfo(route.build(input),'reader').field,'tool-workbench-reader');
  assert.equal(e.actionInfo(route.build({...input,tools:[{id:'reader',ready:false}]}),'reader'),null);
});
test('原笔记精确跳转委托给监测/回放/原笔记接收端，拒绝普通入口或重复请求类型',()=>{
  const s=e.fresh(scope),v=view();
  for(const id of ['monitoring','replay','board']){
    const next=e.begin(s,scope,v,id,null,7);
    assert.equal(next.request.detailSequence,7);
    assert.equal(next.request.sampleSequence,null);assert.deepEqual(next.recent,[]);
  }
  for(const id of ['reader','parameters','route','pair'])assert.equal(e.begin(s,scope,v,id,null,7),s);
  for(const seq of [0,-1,1.1,'2',NaN])assert.equal(e.begin(s,scope,v,'replay',null,seq),s);
  assert.equal(e.begin(s,scope,v,'monitoring',2,7),s);
});
test('仅精确目标和请求序号的接收端确认成功才能进入最近查看',()=>{
  const v=view(),old=e.begin(e.fresh(scope),scope,v,'monitoring',null,4),next=e.begin(old,scope,v,'replay',null,5);
  assert.equal(e.finishDetail(next,scope,'monitoring',4,true,v),next);
  assert.equal(e.finishDetail(next,scope,'replay',4,true,v),next);
  assert.equal(e.finishSample(next,scope,5,true,v),next);
  const finished=e.finishDetail(next,scope,'replay',5,true,v);
  assert.deepEqual(finished.recent,['replay']);assert.equal(finished.notice.kind,'success');
  const ret=e.begin(finished,scope,v,'board',null,6),failure=e.finishDetail(ret,scope,'board',6,false,v);
  assert.deepEqual(failure.recent,['replay']);assert.equal(failure.notice.kind,'failure');assert.match(failure.notice.text,/原资料或原笔记/);
});
test('取消、范围改变、超时及普通跳转后，原笔记旧确认不抢新焦点或历史',()=>{
  const v=view(),old=e.begin(e.fresh(scope),scope,v,'monitoring',null,4),cancelled=e.cancel(old,scope);
  assert.equal(e.finishDetail(cancelled,scope,'monitoring',4,true,v),cancelled);
  const other=e.begin(e.fresh('other'),'other',v,'board',null,4);
  assert.equal(e.finishDetail(other,scope,'monitoring',4,true,v),other);
  const timeout=e.settle(old,scope,old.request.sequence,false,v);
  assert.equal(e.finishDetail(timeout,scope,'monitoring',4,true,v),timeout);
  const normal=e.begin(old,scope,v,'monitoring',null);
  assert.equal(e.finishDetail(normal,scope,'monitoring',4,true,v),normal);
});
