const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-tool-workbench.cjs');
const available=(recordCount=0,frameCount=0,hasLab=false)=>e.availability({recordCount,frameCount,hasLab});
const ids=tools=>tools.filter(t=>t.ready).map(t=>t.id);
const row=(patch={})=>({id:'r',version:2,pointId:'p',point:'测试点',parameter:'测试项目',unit:'mg/L',value:1.23,
  measuredAt:'2025-01-02T02:00:00Z',source:'测试夹具',quality:'accepted',...patch});
const old=(patch={})=>row({id:'b',phase:'initial',configVersion:3,measuredAt:'2025-01-01T02:00:00Z',...patch});

test('工具只依赖已开放记录和已保存计算，复盘始终可用，不增加游戏门槛',()=>{
  assert.deepEqual(ids(available()),['recap']);
  assert.deepEqual(ids(available(1)),['monitoring','reader','recap']);
  assert.deepEqual(ids(available(0,1,true)),['replay','controlled','recap','board']);
  assert.deepEqual(ids(available(1,1,true)),['monitoring','reader','replay','controlled','recap','board']);
  assert.deepEqual(ids(available(NaN,-1,false)),['recap']);
});
test('首次进入不挂载工具，切换和收起保留已访问工具，拒绝不可用工具',()=>{
  const tools=available(2,0,false),fresh=e.fresh('scope');
  assert.equal(e.panels(fresh,'scope',tools).filter(t=>t.mount).length,0);
  assert.equal(e.activate(fresh,'scope','replay',tools),fresh);
  assert.equal(e.activate(fresh,'scope','unknown',tools),fresh);
  const first=e.activate(fresh,'scope','reader',tools);
  const next=e.activate(first,'scope','monitoring',tools);
  assert.deepEqual(fresh.visited,[]);
  assert.deepEqual(next.visited,['reader','monitoring']);
  assert.deepEqual(e.panels(next,'scope',tools).filter(t=>t.visible).map(t=>t.id),['monitoring']);
  assert.equal(e.panels(next,'scope',tools).find(t=>t.id==='reader').mount,true);
  const closed=e.close(next,'scope');
  assert.equal(closed.active,null);
  assert.deepEqual(closed.visited,next.visited);
  assert.equal(e.recommended(closed,'scope',tools),'monitoring');
  assert.deepEqual(e.activate(closed,'scope','reader',tools).visited,next.visited);
});
test('切换用户、事件、配置或版本范围前不展示旧工具状态',()=>{
  const tools=available(1,2,true),state=e.activate(e.fresh('user-a|version-1'),'user-a|version-1','board',tools);
  for(const scope of ['user-b|version-1','user-a|version-2','other-event']){
    assert.deepEqual(e.current(state,scope),e.fresh(scope));
    assert.ok(e.panels(state,scope,tools).every(t=>!t.mount&&!t.visible));
    assert.equal(e.recommended(state,scope,tools),'replay');
    assert.deepEqual(e.activate(state,scope,'reader',tools).visited,['reader']);
  }
});
test('数据不再可用时卸载相应工具，其他已访问工具仍保留；不会自动切换选项',()=>{
  const scope='s',full=available(1,2,true);
  let state=e.activate(e.fresh(scope),scope,'reader',full);
  state=e.activate(state,scope,'replay',full);
  const reduced=available(1,0,true),panels=e.panels(state,scope,reduced);
  assert.equal(panels.find(t=>t.id==='replay').visible,true);
  assert.equal(panels.find(t=>t.id==='replay').mount,false);
  assert.equal(panels.find(t=>t.id==='reader').mount,true);
  assert.equal(e.recommended(state,scope,reduced),'monitoring');
  assert.equal(e.panels(state,scope,full).find(t=>t.id==='replay').mount,true);
});
test('快捷入口先恢复上次工具，否则按实际可用数据推荐',()=>{
  const scope='s',state=e.fresh(scope);
  assert.equal(e.recommended(state,scope,available()),'recap');
  assert.equal(e.recommended(state,scope,available(1)),'monitoring');
  assert.equal(e.recommended(state,scope,available(1,3,true)),'replay');
  const chosen=e.activate(state,scope,'recap',available(1,3,true));
  assert.equal(e.recommended(e.close(chosen,scope),scope,available(1,3,true)),'recap');
});
test('正式引用只接收唯一有效本阶段记录和显式版本核对，不改写记录',()=>{
  const record=row(),baseline=old(),snapshot=structuredClone([record,baseline]);
  assert.deepEqual(e.resolveSelection([record],[baseline],'r','b'),{record,measurementId:'r',baselineId:'b'});
  assert.deepEqual(e.resolveSelection([record],[baseline],'r',undefined,2),{record,measurementId:'r',baselineId:undefined});
  assert.equal(e.resolveSelection([record],[baseline],'r',undefined,1),null);
  assert.equal(e.resolveSelection([record],[baseline],'b'),null);
  assert.equal(e.resolveSelection([record,record],[baseline],'r'),null);
  for(const patch of [{quality:'rejected'},{value:NaN},{version:0},{measuredAt:'invalid'},{unit:''}])
    assert.equal(e.resolveSelection([row(patch)],[baseline],'r'),null);
  assert.deepEqual([record,baseline],snapshot);
});
test('对照必须属于唯一同点位、项目、原始单位且较早的有效快照',()=>{
  const record=row(),baseline=old();
  assert.equal(e.resolveSelection([record],[baseline,baseline],'r','b'),null);
  for(const patch of [{pointId:'other'},{pointId:undefined},{parameter:'other'},{unit:'ug/L'},{quality:'rejected'},
    {measuredAt:record.measuredAt},{measuredAt:'2025-01-03T02:00:00Z'},{phase:'unknown'},{configVersion:0},{value:Infinity}])
    assert.equal(e.resolveSelection([record],[old(patch)],'r','b'),null);
  assert.equal(e.resolveSelection([row({pointId:undefined})],[baseline],'r','b'),null);
  assert.ok(e.resolveSelection([row({pointId:undefined})],[baseline],'r'));
});
