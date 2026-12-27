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

const scenario={lon:119,lat:26};
const pair=(f,a,b,n=2)=>link.requestPair(scope,n,[f.byId(a),f.byId(b)]);
test('两项原证据产生同范围、同工具的独立请求，拒绝重复、混合及伪造身份',()=>{
  const f=fixture(),a=f.byId('r1'),b=f.byId('b1'),p=pair(f,'r1','b1');
  assert.deepEqual(p,{scope,sequence:2,target:'monitoring',mode:'pair',references:[a,b].map(({kind,key,token})=>({kind,key,token}))});
  for(const refs of [[a],[a,b,b],[a,a],[a,f.byId('c1')],[a,{...b,token:''}],[a,{...b,key:'bad'}],null])
    assert.equal(link.requestPair(scope,2,refs),null);
  assert.equal(link.requestPair('',2,[a,b]),null);
  assert.equal(link.requestPair(scope,0,[a,b]),null);
  assert.equal(link.resolveMonitoring(scope,p,f.series),null);
  assert.equal(link.resolveMonitoringPair(scope,{...p,target:'replay'},f.series),null);
});
test('原时间图同时选中两项确切记录，不选最新本阶段记录，无论笔记 A/B 方向',()=>{
  const f=fixture(),entries=f.series.flatMap(g=>g.entries),current=entries.find(e=>e.id==='r1'),baseline=entries.find(e=>e.id==='b1');
  for(const [a,b] of [['r1','b1'],['b1','r1']]){
    const p=pair(f,a,b),result=link.resolveMonitoringPair(scope,p,f.series);
    assert.equal(result.entry.id,'r1');assert.equal(result.selection.currentKey,current.key);
    assert.equal(result.selection.baselineKey,baseline.key);assert.equal(result.selection.focusKey,current.key);
    assert.deepEqual(link.pairStatus(scope,p.references,f.series,f.input.frames,scenario),{target:'monitoring',code:'ready'});
  }
});
test('同阶段记录和较晚的实际采样时间不冒充直接差值',()=>{
  const f=fixture();
  for(const [a,b,code] of [['r1','r2','monitoring-stage'],['b1','b2','monitoring-stage'],['r1','b2','monitoring-conditions'],['r3','b1','monitoring-conditions']]){
    const p=pair(f,a,b);
    assert.equal(link.resolveMonitoringPair(scope,p,f.series),null);
    assert.equal(link.pairStatus(scope,p.references,f.series,[],scenario).code,code);
  }
});
test('点位、项目、单位、较早时间及有限差值必须符合原工具条件',()=>{
  for(const patch of [{pointId:'p2'},{parameter:'COD'},{unit:'μg/L'},{measuredAt:'2026-01-02T10:00:00Z'}]){
    const f=fixture({records:[record('r1'),record('r2',patch)],baselines:[earlier('b1',patch)]});
    // r1 remains the intended current; other rows must not substitute.
    const p=pair(f,'r1','b1');
    assert.ok(p);assert.equal(link.resolveMonitoringPair(scope,p,f.series),null);
  }
  const noPoint=fixture({records:[record('r1',{pointId:null}),record('r2')],baselines:[earlier('b1')]});
  assert.equal(link.resolveMonitoringPair(scope,pair(noPoint,'r1','b1'),noPoint.series),null);
  const f=fixture({records:[record('r1',{value:Number.MAX_VALUE})],baselines:[earlier('b1',{value:-Number.MAX_VALUE})]});
  assert.equal(link.resolveMonitoringPair(scope,pair(f,'r1','b1'),f.series),null);
});
test('坐标缺失或变化不推断位置；原时间图仍可核对合法读数',()=>{
  const f=fixture({records:[record('r1',{lon:null,lat:null})],baselines:[earlier('b1',{lon:118,lat:25})]});
  const r=link.resolveMonitoringPair(scope,pair(f,'r1','b1'),f.series);
  assert.equal(r.entry.lon,null);assert.equal(r.entry.lat,null);assert.ok(r.selection.baselineKey);
});
test('原记录被撤回、冲突或同身份内容改变后整组失效，不另选合法比较对象',()=>{
  const f=fixture(),p=pair(f,'r1','b1');
  for(const baselines of [[earlier('b3')],[earlier('b1',{value:0.9})],[earlier('b1'),earlier('b1',{value:0.9})]]){
    const series=monitoring.buildSeries(f.input.records,baselines).series;
    assert.equal(link.resolveMonitoringPair(scope,p,series),null);
  }
  assert.equal(link.resolveMonitoringPair('different',p,f.series),null);
  assert.equal(link.pairStatus(scope,[p.references[0],{...p.references[1],token:'changed'}],f.series,[],scenario).code,'stale');
});
test('空间图层按 A 固定对照组、B 实验组，不按保存顺序或回放时间重排',()=>{
  const f=fixture(),before=structuredClone(f.input),p=pair(f,'c2','c1'),frames=replay.replayModes(f.input.frames).comparisonFrames;
  const result=link.resolveReplayPair(scope,p,frames,scenario);
  assert.equal(result.base.id,'c2');assert.equal(result.candidate.id,'c1');assert.equal(result.index,0);
  assert.equal(link.pairStatus(scope,p.references,f.series,frames,scenario).code,'ready');
  const moved=link.resolveReplayPair(scope,p,[...frames].reverse(),scenario);
  assert.equal(moved.index,1);assert.equal(moved.base.id,'c2');assert.deepEqual(f.input,before);
});
test('空间图层遵循原模型、计算版本、来源、单位、课堂阈值和场景规则',()=>{
  for(const patch of [{unit:'mg/L'},{version:'different'},{source:{model:'原计算模型',version:'different'}},
    {source:{model:'another',version:'v1'}},{parameters:{level:2}},{input:{model:'本地高斯烟羽',mode:'calculation',mapping:{level:1}}}]){
    const f=fixture({frames:[frame('c1'),frame('c2',patch)]}),p=pair(f,'c1','c2');
    assert.ok(p);assert.equal(link.resolveReplayPair(scope,p,f.input.frames,scenario),null);
    assert.equal(link.pairStatus(scope,p.references,f.series,f.input.frames,scenario).code,'calculation-conditions');
  }
  const f=fixture(),p=pair(f,'c1','c2');
  for(const bad of [null,{lon:181,lat:26},{lon:119,lat:NaN}]){
    assert.equal(link.resolveReplayPair(scope,p,f.input.frames,bad),null);
    assert.equal(link.pairStatus(scope,p.references,f.series,f.input.frames,bad).code,'calculation-map');
  }
});
test('任一原计算移出、重复编号、内容 token 变化或范围变化都拒绝整组',()=>{
  const f=fixture(),p=pair(f,'c1','c2');
  for(const frames of [[frame('c1'),frame('c3')],[...f.input.frames,f.input.frames[1]],[f.input.frames[0],frame('c2',{parameters:{wind:9}})]]){
    assert.equal(link.resolveReplayPair(scope,p,frames,scenario),null);
    assert.equal(link.pairStatus(scope,p.references,[],frames,scenario).code,'stale');
  }
  assert.equal(link.resolveReplayPair('other',p,f.input.frames,scenario),null);
  assert.equal(link.resolveReplayPair(scope,{...p,mode:undefined},f.input.frames,scenario),null);
});
