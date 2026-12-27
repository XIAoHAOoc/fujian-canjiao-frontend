const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-exploration-route.cjs');
const sampling=require('./student-sampling-overlay.cjs');
const placement=require('./student-monitoring-placement.cjs');
const plan=require('./student-sampling-plan-comparison.cjs');
const resource=require('./student-resource-comparison.cjs');
const workbench=require('./student-tool-workbench.cjs');
const evidence=require('./student-evidence-board.cjs');
const monitoring=require('./monitoring-explorer.cjs');
const scope='student:stage:lab',sampleScope=scope+':now',scenario={lon:119,lat:26};
const rectangle=(x1,y1,x2,y2)=>({type:'Polygon',coordinates:[[[x1,y1],[x2,y1],[x2,y2],[x1,y2],[x1,y1]]]});
const frame=(id,patch={})=>({id,parameters:{level:1,wind:2},result:{id,input:{model:'本地高斯烟羽',mode:'calculation',mapping:{level:1}},source:{model:'gas',version:'v1'},version:'v1',unit:'mg/m³',maximum:4,features:[],coverage:rectangle(119,26,119.04,26.04),...patch}});
const record=(id='r1',patch={})=>({id,version:1,pointId:'point-a',point:'原始采样点',parameter:'氨氮',unit:'mg/L',value:0.123456789,measuredAt:'2026-04-03T10:00:00Z',source:'课堂原记录',quality:'accepted',lon:119.015,lat:26.015,...patch});
const point=(id,lon)=>({id,geometry:{type:'Point',coordinates:[lon,26.015]},properties:{name:'参照'+id}});
const resourceItem=(id,patch={})=>({id,name:'资源'+id,available:5,unit:'箱',source:'冻结课堂资料',version:1,recordVersion:null,lon:119.015,lat:26.015,landmarkId:'a',location:'原登记',...patch});
function fixture(){
  const frames=[frame('old'),frame('now')],current=frames.at(-1),records=[record(),record('r2',{parameter:'总磷',value:0.5})];
  const points=[point('a',119.015),point('b',119.025)],resources=[resourceItem('a'),resourceItem('b'),resourceItem('c')];
  const sampleCatalog=sampling.catalog(records);
  const selected=sampling.reference(sampleCatalog.entries.find(item=>item.id==='r1'));
  const sampleState=sampling.locate(sampling.fresh(sampleScope),sampleScope,sampleCatalog,selected);
  const placementCatalog=placement.catalog({scenario,frame:current,landmarks:points,records,baselines:[],referencePoints:[]});
  let placementState=placement.add(placement.fresh(scope),scope,placementCatalog,'a');
  placementState=placement.add(placementState,scope,placementCatalog,'b');
  const planData=plan.catalog(plan.runs(frames,current.id),placementCatalog,placement.view(placementState,scope,placementCatalog));
  let planState=plan.setOpen(plan.fresh(scope),scope,planData,true);
  planState=plan.toggle(planState,scope,planData,'A',planData.points[0],true);
  planState=plan.toggle(planState,scope,planData,'B',planData.points[1],true);
  const resourceCatalog=resource.catalog({scenario,frame:current,resources,landmarks:points,placementCatalog,targetIds:['a']});
  let resourceState=resource.changeQuantity(resource.fresh(scope),scope,resourceCatalog,'A',resourceCatalog.items[0].token,'2');
  resourceState=resource.changeQuantity(resourceState,scope,resourceCatalog,'B',resourceCatalog.items[1].token,'1');
  resourceState=resource.changeQuantity(resourceState,scope,resourceCatalog,'A',resourceCatalog.items[2].token,'6');
  return {frames,currentId:'now',mapReady:true,hasLab:true,tools:workbench.availability({recordCount:records.length,frameCount:frames.length,hasLab:true}),
    records,sampleCatalog,sampleState,sampleScope,sampleAvailable:true,placementScope:scope,placementCatalog,placementState,planData,planState,placementAvailable:true,
    resourceCatalog,resourceState,resourceAvailable:true};
}
const detail=(view,id)=>view.groups.find(group=>group.id===id).detail;
const ready=(view,id)=>!!e.resolveAction(view,id);
test('读原状态而非新任务或进度，显示实际记录、有效候选和有效正用量，不修改原内容',()=>{
  const f=fixture(),before=structuredClone(f),view=e.build(f);
  assert.deepEqual(view.groups.map(g=>g.id),['model','sample','placement','resource','recap']);
  assert.match(detail(view,'model'),/稳态.*2 次保存计算/);
  assert.match(detail(view,'sample'),/原始采样点.*氨氮.*0.123456789 mg\/L/);
  assert.match(detail(view,'placement'),/2 个有效课堂备选 · A 1 \/ B 1/);
  assert.match(detail(view,'resource'),/A 1 \/ B 1 项资源/);
  assert.equal(view.selected.id,'r1');assert.equal(view.selected.version,1);
  assert.deepEqual(view.current,{id:'now'});
  assert.deepEqual(f,before);assert.equal(Object.hasOwn(view,'score'),false);
});
test('原记录与当前计算必须明确加入，复用已有证据板的精确引用与去重规则',()=>{
  const f=fixture(),refs=e.handoff(f);
  assert.equal(refs.length,2);
  assert.deepEqual(refs,evidence.refsForPair(sampling.resolve(f.sampleCatalog,f.sampleState.record),f.frames.at(-1)));
  const catalog=evidence.catalog({records:f.records,frames:f.frames,phaseName:'事故初期',version:1});
  const original=evidence.fresh(),added=evidence.addSources(original,refs,catalog.entries);
  assert.equal(original.items.length,0);assert.equal(added.items.length,2);
  assert.equal(evidence.addSources(added,refs,catalog.entries).notice.code,'duplicate');
  const newCatalog=evidence.catalog({records:[record('r1',{version:2}),f.records[1]],frames:f.frames,version:1});
  assert.equal(evidence.addSources(original,refs,newCatalog.entries).notice.code,'stale');
});
test('时间图转交精确身份并清除地标筛选前的路由请求依据，同坐标不自动另选',()=>{
  const f=fixture(),before=structuredClone(f),request=e.monitoringRequest(f,1);
  assert.equal(request.scope,sampleScope);assert.equal(request.reference.key,f.sampleState.record.key);
  const series=monitoring.buildSeries(f.records,[]).series;
  assert.equal(sampling.resolveRequest(sampleScope,f.sampleCatalog,series,request).id,'r1');
  assert.equal(sampling.resolveRequest(sampleScope,f.sampleCatalog,monitoring.buildSeries([f.records[1]],[]).series,request),null);
  assert.equal(e.monitoringRequest(f,0),null);assert.deepEqual(f,before);
});
test('选中坐标但未明确选择同坐标的单条记录时不交接',()=>{
  const f=fixture(),state=sampling.setOpen(sampling.fresh(sampleScope),sampleScope,f.sampleCatalog,true);
  f.sampleState=sampling.selectPosition(state,sampleScope,f.sampleCatalog,f.sampleCatalog.positions[0].id);
  assert.equal(f.sampleState.record,null);
  assert.equal(e.build(f).selected,null);assert.equal(e.handoff(f),null);assert.equal(e.monitoringRequest(f,1),null);
});
test('关闭观察层保留同一有效已选身份；路线仅生成请求，不自动修改观察层',()=>{
  const f=fixture();f.sampleState=sampling.setOpen(f.sampleState,sampleScope,f.sampleCatalog,false);
  assert.equal(e.build(f).selected.id,'r1');assert.equal(e.monitoringRequest(f,1).reference.key,f.sampleState.record.key);
  assert.equal(f.sampleState.enabled,false);
});
test('原记录内容、版本或坐标变化和重复身份使旧交接失效，不选其他记录',()=>{
  const base=fixture();
  for(const records of [[record('r1',{version:2}),base.records[1]],[record('r1',{lon:119.016}),base.records[1]],[record('r1',{value:9}),base.records[1]],[...base.records,record()]]){
    const f={...base,sampleCatalog:sampling.catalog(records)};
    assert.equal(e.build(f).selected,null);assert.equal(e.handoff(f),null);assert.equal(e.monitoringRequest(f,1),null);
  }
});
test('参数草稿、旧帧、不唯一和非个人计算不可冒充本次已保存结果；原历史工具仍可用',()=>{
  const base=fixture();
  for(const patch of [{mapReady:false},{currentId:'old'},{frames:[...base.frames,base.frames[1]]},
    {frames:[base.frames[0],frame('now',{input:{model:'本地高斯烟羽',mode:'reference',mapping:{level:1}}})]}]){
    const f={...base,...patch},v=e.build(f);
    assert.equal(v.current,null);assert.equal(v.selected,null);assert.equal(e.handoff(f),null);
    for(const id of ['map','sample','placement','plan','resource','resource-run','pair'])assert.equal(ready(v,id),false,id);
    assert.equal(ready(v,'replay'),true);assert.equal(ready(v,'monitoring'),true);
  }
});
test('跨学生/阶段/计算 scope 时不展示旧记录、方案计数或资源试选',()=>{
  const f=fixture(),next={...f,sampleScope:'other-now',placementScope:'other'};
  const view=e.build(next);
  assert.equal(view.selected,null);assert.equal(e.handoff(next),null);
  assert.match(detail(view,'placement'),/0 个有效课堂备选 · A 0 \/ B 0/);
  assert.match(detail(view,'resource'),/A 0 \/ B 0 项资源/);
});
test('地标身份已变化、资源版本已变化时不统计旧试选；旧目录不恢复',()=>{
  const f=fixture(),changedPoints=[point('a',119.019),point('b',119.025)],current=f.frames.at(-1);
  f.placementCatalog=placement.catalog({scenario,frame:current,landmarks:changedPoints,records:f.records,baselines:[],referencePoints:[]});
  f.resourceCatalog=resource.catalog({scenario,frame:current,landmarks:changedPoints,resources:[resourceItem('a',{version:2}),resourceItem('b'),resourceItem('c')],placementCatalog:f.placementCatalog,targetIds:['a']});
  const view=e.build(f);
  assert.match(detail(view,'placement'),/1 个有效课堂备选 · A 0 \/ B 1/);
  assert.match(detail(view,'resource'),/A 0 \/ B 1 项资源/);
});
test('无数据或旧目录帧时只保留可用原入口；拒绝未知动作与无权交接',()=>{
  const f=fixture(),empty={...f,frames:[],mapReady:false,hasLab:false,tools:workbench.availability({recordCount:0,frameCount:0,hasLab:false}),
    sampleAvailable:false,placementAvailable:false,resourceAvailable:false};
  const view=e.build(empty);assert.equal(ready(view,'parameters'),true);assert.equal(ready(view,'recap'),true);
  assert.equal(ready(view,'board'),false);assert.equal(ready(view,'reader'),false);assert.equal(e.resolveAction(view,'not-a-tool'),null);
  assert.equal(e.handoff({...f,hasLab:false}),null);
  assert.equal(e.handoff({...f,tools:f.tools.filter(x=>x.id!=='board')}),null);
  const stale=e.build({...f,placementCatalog:{...f.placementCatalog,frameToken:'old'},resourceCatalog:{...f.resourceCatalog,frameToken:'old'}});
  assert.equal(ready(stale,'plan'),false);assert.equal(ready(stale,'resource-run'),false);
});
