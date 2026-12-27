const test=require('node:test');
const assert=require('node:assert/strict');
const board=require('./student-evidence-board.cjs');
const notebook=require('./student-exploration-notebook.cjs');
const link=require('./student-exploration-source-link.cjs');
const monitoring=require('./monitoring-explorer.cjs');
const replay=require('./diffusion-replay.cjs');
const scope='student:case:phase:config:lab';
const record=(id,patch={})=>({id,version:1,pointId:'p1',point:'原课堂采样点',parameter:'氨氮',unit:'mg/L',value:0.23,
  measuredAt:'2026-01-02T10:00:00Z',source:'原监测记录',quality:'accepted',lon:119,lat:26,...patch});
const earlier=(id,patch={})=>record(id,{phase:'initial',configVersion:1,measuredAt:'2026-01-01T09:00:00Z',...patch});
const frame=(id,patch={})=>{
  const {parameters={},...result}=patch,p={level:1,wind:3,elapsed:60,...parameters};
  return {id,parameters:p,result:{id,input:{model:'本地高斯烟团',mode:'calculation',mapping:{level:p.level}},source:{model:'原计算模型',version:'v1'},
    version:'v2',unit:'mg/m³',maximum:2,features:[],clipped:false,...result}};
};
function fixture(patch={}){
  const input={phaseName:'事故中期',version:2,caseVersion:'v1',
    records:[record('r1'),record('r2',{value:0.35,measuredAt:'2026-01-02T11:00:00Z'}),record('r3',{pointId:'p2',point:'另一点',lon:null,lat:null})],
    baselines:[earlier('b1'),earlier('b2',{measuredAt:'2026-01-03T10:00:00Z',value:0.77})],
    frames:[frame('c1'),frame('c2',{parameters:{wind:5}})],...patch};
  const c=board.catalog(input),series=monitoring.buildSeries(input.records,input.baselines).series;
  const refs=c.entries.filter(e=>['monitoring','calculation'].includes(e.kind));
  const byId=id=>refs.find(e=>e.details.some(d=>(d.label==='记录编号'||d.label==='计算编号')&&d.value===id));
  return {input,c,series,byId};
}
const req=(f,id,n=1)=>link.request(scope,n,f.byId(id));
test('从原证据板的完整身份生成只读范围化请求，不复制资料或修改板',()=>{
  const f=fixture(),before=structuredClone(f.input),source=f.byId('r1'),r=link.request(scope,1,source);
  assert.deepEqual(r,{scope,sequence:1,target:'monitoring',reference:{kind:'monitoring',key:source.key,token:source.token}});
  assert.equal(req(f,'c1').target,'replay');
  assert.deepEqual(f.input,before);
  assert.equal(link.request(scope,1,{kind:'reading',key:'["reading","r1"]',token:'x'}),null);
  for(const bad of [null,{}, {...source,key:'invalid'},{...source,kind:'calculation'},{...source,key:'["monitoring","r",1]'}])
    assert.equal(link.request(scope,1,bad),null);
  assert.equal(link.request(scope,0,source),null);assert.equal(link.request('',1,source),null);
});
test('同点位同项目多条记录精确选择原 key/token，不以最新或同坐标替代',()=>{
  const f=fixture(),r=req(f,'r1'),result=link.resolveMonitoring(scope,r,f.series);
  assert.equal(result.entry.id,'r1');
  assert.equal(result.selection.currentKey,result.entry.key);
  assert.equal(result.selection.focusKey,result.entry.key);
  assert.equal(result.selection.baselineKey,undefined);
  assert.notEqual(result.entry.id,'r2');
});
test('原本阶段记录缺少有效坐标仍可精确查看时间图，不推断坐标',()=>{
  const f=fixture(),result=link.resolveMonitoring(scope,req(f,'r3'),f.series);
  assert.equal(result.entry.id,'r3');assert.equal(result.entry.lon,null);assert.equal(result.entry.lat,null);
  assert.equal(result.selection.focusKey,result.entry.key);
});
test('较早原记录沿用原监测工具可比条件并聚焦确切基准，不影响正式引用',()=>{
  const f=fixture(),r=req(f,'b1'),current=f.series.flatMap(g=>g.entries).find(e=>e.id==='r1');
  const result=link.resolveMonitoring(scope,r,f.series,current.key);
  assert.equal(result.entry.kind,'baseline');assert.equal(result.entry.id,'b1');
  assert.equal(result.selection.baselineKey,result.entry.key);assert.equal(result.selection.currentKey,current.key);
  assert.equal(result.selection.unpaired,false);
});
test('较早阶段但实际采样时间不可直接配对时仍聚焦该条，不制造基准或差值',()=>{
  const f=fixture(),r=req(f,'b2'),result=link.resolveMonitoring(scope,r,f.series);
  assert.equal(result.entry.id,'b2');assert.equal(result.selection.focusKey,result.entry.key);
  assert.equal(result.selection.baselineKey,undefined);assert.equal(result.selection.unpaired,true);
});
test('原记录失效、同 key 内容变更、质控撤回、当前列表过滤及冲突均拒绝定位',()=>{
  const f=fixture(),r=req(f,'r1');
  for(const records of [f.input.records.slice(1),[record('r1',{value:9}),...f.input.records.slice(1)],
    [record('r1',{version:2}),...f.input.records.slice(1)],[record('r1',{quality:'rejected'}),...f.input.records.slice(1)],
    [...f.input.records,record('r1',{value:10})]]){
    assert.equal(link.resolveMonitoring(scope,r,monitoring.buildSeries(records,f.input.baselines).series),null);
  }
  assert.equal(link.resolveMonitoring(scope,r,[]),null);
  assert.equal(link.resolveMonitoring(scope,{...r,reference:{...r.reference,token:'tampered'}},f.series),null);
});
test('伪造范围、工具目标或重复来源不能获得定位',()=>{
  const f=fixture(),r=req(f,'r1');
  assert.equal(link.resolveMonitoring('other',r,f.series),null);
  assert.equal(link.resolveMonitoring(scope,{...r,target:'replay'},f.series),null);
  assert.equal(link.resolveReplay(scope,r,f.input.frames),null);
  assert.equal(link.resolveMonitoring(scope,r,[...f.series,f.series.find(g=>g.entries.some(e=>e.id==='r1'))]),null);
});
test('回放定位按原保存顺序全量快照，不受同条件时间去重或当前最新结果影响',()=>{
  const f=fixture(),modes=replay.replayModes(f.input.frames);
  assert.deepEqual(modes.timeFrames.map(f=>f.id),['c2'],'两次计算不同参数只能用全快照定位');
  assert.deepEqual(modes.comparisonFrames.map(f=>f.id),['c1','c2']);
  const result=link.resolveReplay(scope,req(f,'c1'),modes.comparisonFrames);
  assert.equal(result.frame.id,'c1');assert.equal(result.index,0);
  assert.equal(link.resolveReplay(scope,req(f,'c2'),modes.comparisonFrames).index,1);
});
test('仅一次已保存计算也能精确定位；移出、同编号参数/峰值改变和重复编号均拒绝',()=>{
  const f=fixture(),r=req(f,'c1');
  assert.equal(link.resolveReplay(scope,r,[f.input.frames[0]]).index,0);
  for(const frames of [[f.input.frames[1]],[frame('c1',{parameters:{wind:9}})],[frame('c1',{maximum:9})],[f.input.frames[0],f.input.frames[0]]]){
    assert.equal(link.resolveReplay(scope,r,frames),null);
  }
  assert.equal(link.resolveReplay('other',r,f.input.frames),null);
});
test('失效源不会被最近快照或原位置相似的记录替代；笔记原文字保持',()=>{
  const f=fixture(),sources=[f.byId('r1'),f.byId('c1')],b=board.addSources(board.fresh(),sources.map(e=>({key:e.key,token:e.token})),f.c.entries);
  const rows=board.view(b,f.c.entries),refs=notebook.choices(rows).map(choice=>choice.ref);
  let state=notebook.create(notebook.fresh(scope),scope,rows,refs[0],refs[1]);
  state=notebook.edit(state,scope,rows,1,'observation','本人对原数据的观察');
  const saved=structuredClone(state);
  assert.equal(link.resolveReplay(scope,req(f,'c1'),[f.input.frames[1]]),null);
  assert.deepEqual(state,saved);
});
test('返回精确的原笔记，不能跳至第一条、同编号的其他范围或已删除笔记',()=>{
  const notes=[{id:3,question:'新的问题'},{id:1,question:'原问题'}],r=link.returnRequest(scope,3,1);
  assert.equal(link.returnTarget(scope,r,notes),notes[1]);
  assert.equal(link.returnTarget(scope,r,notes.slice(0,1)),null);
  assert.equal(link.returnTarget('different student/phase',r,notes),null);
  assert.equal(link.returnTarget(scope,r,[...notes,notes[1]]),null);
  assert.equal(link.returnRequest(scope,0,1),null);assert.equal(link.returnRequest(scope,1,0),null);
});
test('旧接收端清理只清除自身范围及请求，不能覆盖同一更新中的新定位',()=>{
  const prior={scope,sequence:1,key:'old'},next={scope,sequence:2,key:'new'},other={scope:'other',sequence:1};
  assert.equal(link.clearPending(prior,prior),null);
  assert.equal(link.clearPending(next,prior),next);
  assert.equal(link.clearPending(other,prior),other);
  assert.equal(link.clearPending(null,prior),null);
});
