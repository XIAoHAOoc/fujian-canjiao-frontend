const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./diffusion-investigation.cjs');
const board=require('./student-evidence-board.cjs');
const replay=require('./diffusion-replay.cjs');
const model='本地高斯烟团';
const fields=[{key:'elapsed',editable:true},{key:'control',editable:true},{key:'level',editable:true},{key:'fixed',editable:false}];
const make=(id,patch={},result={})=>{
  const parameters={elapsed:10,control:2,level:1,fixed:3,...patch};
  return {id,parameters,result:{id,input:{model,mapping:{level:parameters.level}},source:{model:'fixture',version:'v1'},
    version:'v1',unit:'mg/m³',maximum:4,features:[],...result}};
};
const base=make('baseline'),newRun=make('new',{control:5},{maximum:6}),scope='student/event/config/version/model/lab';
const draft={...base.parameters,control:5},signal=(id='new',sequence=3,owner=scope)=>({scope:owner,id,sequence});
const create=(overrides={})=>e.create({scope,frames:[base],baselineId:base.id,target:'control',fields,draft,expectation:'increase',reason:'我的事前预期',sequence:2,...overrides});
const verify=(plan,frames=[base,newRun],s=signal())=>e.confirm(plan,scope,frames,fields,s);

test('只有唯一有效已保存基准、开放变量、完整单变量草稿和明确预期才可记录',()=>{
  const p=create();assert.ok(p);assert.equal(p.plannedValue,5);assert.equal(p.result,null);
  for(const overrides of [{frames:[]},{frames:[base,base]},{scope:''},{sequence:-1},{expectation:undefined},
    {expectation:'invented'},{draft:base.parameters},{draft:{...draft,level:2}},{draft:{...draft,fixed:9}},
    {draft:{...draft,elapsed:null}},{target:'level'},{target:'fixed'},{target:'unknown'}])assert.equal(create(overrides),null);
  assert.ok(create({expectation:'unsure'}));
});
test('事前记录独立保存精确计划和已有ID，修改草稿不改变计划',()=>{
  const input={...draft},p=create({draft:input,reason:'a'.repeat(400)});
  const snapshot=structuredClone(p);input.control=7;
  assert.deepEqual(p,snapshot);assert.equal(p.reason.length,e.MAX_REASON);
  assert.equal(e.draftMatches(p,scope,[base],fields,input),false);
  assert.equal(e.draftMatches(p,scope,[base],fields,draft),true);
  assert.equal(e.draftMatches(p,scope,[base],fields,{...draft,elapsed:20}),false);
});
test('只能由本范围创建后真正成功的当前新运行事件触发验证；浏览既有快照不能代替',()=>{
  const p=create({frames:[base,make('old',{control:5},{maximum:6})]});
  for(const s of [null,signal('new',2),signal('new',1),signal('new',3,'other-user'),signal('unknown'),signal('old')])
    assert.equal(verify(p,[base,make('old',{control:5},{maximum:6}),newRun],s),p);
  assert.equal(verify(p,[base,make('old',{control:5},{maximum:6})],signal('old')),p);
  assert.equal(verify(p,[base,newRun,make('later',{control:8})]),p);
  assert.equal(e.inspect(p,scope,[base,newRun],fields).status,'waiting');
  assert.equal(verify(p).result.id,'new');
});
test('错误取值、不同阈值、其他变量、不同模型版本、重复id均不能验证',()=>{
  const p=create();
  for(const f of [make('new',{control:4}),make('new',{control:5,level:2}),make('new',{control:5,elapsed:20}),
    make('new',{control:5},{version:'v2'}),make('new',{control:5},{unit:'mg/L'}),make('new',{control:5},{maximum:Infinity})])
    assert.equal(verify(p,[base,f]),p);
  assert.equal(verify(p,[base,newRun,newRun]),p);
  assert.equal(verify(p,[base,base,newRun]),p);
});
test('锁定第一个确切结果；之后其他运行不替换已核对的快照',()=>{
  const p=verify(create()),next=make('second',{control:5},{maximum:1});
  assert.equal(verify(p,[base,newRun,next],signal('second',4)),p);
  const view=e.inspect(p,scope,[base,newRun,next],fields);
  assert.equal(view.status,'verified');assert.equal(view.direction,'increase');assert.equal(view.agreement,'match');
  assert.equal(view.metrics.delta,2);
  assert.equal(view.candidate,newRun);
});
test('基准与结果失效、内容改变、变量取消开放或跨范围不展示旧计算',()=>{
  const p=verify(create());
  for(const frames of [[newRun],[make('baseline',{}, {maximum:9}),newRun],[base,base,newRun]])assert.deepEqual(e.inspect(p,scope,frames,fields),{status:'baseline-unavailable'});
  for(const frames of [[base],[base,make('new',{control:5},{maximum:99})],[base,newRun,newRun]]){
    const view=e.inspect(p,scope,frames,fields);assert.equal(view.status,'result-unavailable');assert.equal(view.metrics,undefined);
  }
  assert.deepEqual(e.inspect(p,'different-lab',[base,newRun],fields),{status:'empty'});
  assert.equal(e.inspect(p,scope,[base,newRun],fields.map(f=>({...f,editable:false}))).status,'baseline-unavailable');
});
test('仅依据计算域峰值的实际方向表达一致或不同，不进行评分与风险判断',()=>{
  for(const [maximum,expectation,direction,agreement] of [[6,'increase','increase','match'],[2,'increase','decrease','different'],[4,'same','same','match'],[4,'unsure','same','unsure'],[4+Number.EPSILON*4,'same','increase','different']]){
    const f=make('new',{control:5},{maximum}),p=verify(create({expectation}),[base,f]);
    const view=e.inspect(p,scope,[base,f],fields);
    assert.equal(view.direction,direction);assert.equal(view.agreement,agreement);
    assert.equal(view.score,undefined);
  }
});
test('自写反思只更新本次会话笔记，失效资料不自动替换；跨范围不修改',()=>{
  const p=verify(create()),reflection=e.reflect(p,scope,'反思'.repeat(500));
  assert.equal(reflection.reflection.length,e.MAX_REFLECTION);assert.equal(p.reflection,'');
  assert.equal(reflection.result,p.result);assert.equal(e.reflect(p,'other','x'),p);
  assert.equal(e.inspect(reflection,scope,[base],fields).status,'result-unavailable');
});
test('复用正式回放的成功保存和范围隔离，未运行表单及教师结果不成为验证证据',()=>{
  const ctx={studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'scenario',phase:'middle',model,fieldKeys:fields.map(f=>f.key)};
  const lab=(f,extra={})=>({id:'lab',studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'scenario',phase:'middle',
    input:{legacy:false,parameters:f.parameters},result:f.result,...extra});
  const history=replay.capture(null,lab(base),ctx),p=create({scope:history.scope,frames:history.frames,sequence:0});
  const still=replay.capture(history,lab(base,{teacherComparison:newRun,unsavedDraft:draft}),ctx);
  assert.equal(e.confirm(p,history.scope,still.frames,fields,signal('new',1,history.scope)),p);
  const next=replay.capture(still,lab(newRun),ctx);
  assert.equal(e.confirm(p,history.scope,next.frames,fields,signal('new',1,history.scope)).result.id,'new');
  assert.equal(replay.capture(next,lab(newRun,{studentId:'other'}),ctx).frames.length,0);
});
test('明确传送两次计算到证据组织台只创建原始引用，重复、过期和超容量整体拒绝',()=>{
  const refs=board.refsForCalculations(base,newRun);
  assert.equal(refs.length,2);assert.equal(board.refsForCalculations(base,base),null);assert.equal(board.refsForCalculations(base,null),null);
  const catalog=frames=>board.catalog({frames}).entries;
  const state=board.addSources(board.fresh(),refs,catalog([base,newRun]));
  assert.equal(state.notice.code,'added');assert.deepEqual(state.items.map(item=>item.note),['','']);
  assert.equal(board.addSources(state,refs,catalog([base,newRun])).notice.code,'duplicate');
  assert.equal(board.addSources(board.fresh(),refs,catalog([base])).notice.code,'stale');
  const many=Array.from({length:11},(_,i)=>make('other'+i)),entries=catalog([...many,base,newRun]);
  let full=board.addSources(board.fresh(),entries.slice(0,11).map(item=>({key:item.key,token:item.token})),entries);
  const denied=board.addSources(full,refs,entries);
  assert.equal(denied.notice.code,'full');assert.deepEqual(denied.items,full.items);
});

test('只有真正核对完成的事前预测可交接笔记；以当时固定基准 A 和确切验证 B 为顺序',()=>{
  const later=make('later',{control:5},{maximum:9}),frames=[base,newRun,later];
  const p=e.reflect(verify(create()),scope,'本人的实际观察\n还需核对风向');
  const before=structuredClone({p,frames});
  const handoff=e.prepareHandoff(p,scope,frames,fields);
  assert.deepEqual(handoff,{scope,refs:board.refsForCalculations(base,newRun),plannedValue:5,prediction:{
    target:'control',label:'control',expectation:'increase',reason:'我的事前预期',reflection:'本人的实际观察\n还需核对风向'}});
  assert.deepEqual({p,frames},before);
  assert.equal(e.prepareHandoff(create(),scope,frames,fields),null);
  assert.equal(e.prepareHandoff(p,'other',frames,fields),null);
  assert.equal(e.prepareHandoff(p,scope,[base,later],fields),null);
  assert.equal(e.prepareHandoff({...p,result:{...p.result,sequence:p.sequence}},scope,frames,fields),null);
  assert.equal(e.prepareHandoff({...p,knownIds:[newRun.id]},scope,frames,fields),null);
});
test('交接接收前再次核对范围、完整 token、唯一 ID、固定条件和计划值，不能把新近快照当成原验证',()=>{
  const p=verify(create()),handoff=e.prepareHandoff(p,scope,[base,newRun],fields);
  assert.ok(handoff);assert.deepEqual(e.validateHandoff(scope,handoff,[base,newRun],fields),handoff);
  const later=make('later',{control:5},{maximum:8});
  for(const frames of [[base,later],[newRun],[base,newRun,newRun],[base,make('new',{control:5},{maximum:9})]])
    assert.equal(e.validateHandoff(scope,handoff,frames,fields),null);
  for(const payload of [{...handoff,scope:'other'},{...handoff,refs:[...handoff.refs].reverse()},
    {...handoff,plannedValue:4},{...handoff,refs:[handoff.refs[0],handoff.refs[0]]},
    {...handoff,prediction:{...handoff.prediction,target:'elapsed'}},
    {...handoff,prediction:{...handoff.prediction,expectation:'invented'}}])
    assert.equal(e.validateHandoff(scope,payload,[base,newRun,later],fields),null);
  assert.equal(e.validateHandoff(scope,handoff,[base,newRun],fields.map(f=>({...f,editable:false}))),null);
  const relabel=e.validateHandoff(scope,handoff,[base,newRun],fields.map(f=>f.key==='control'?{...f,label:'当前课堂变量'}:f));
  assert.equal(relabel.prediction.label,'当前课堂变量');
});
test('预测交接只携带本人文字和方向，不编造实验问题、结论、结果数值或评分',()=>{
  const p=verify(create({reason:'',expectation:'unsure'})),handoff=e.prepareHandoff(p,scope,[base,newRun],fields);
  assert.deepEqual(handoff.prediction,{target:'control',label:'control',reason:'',expectation:'unsure',reflection:''});
  for(const patch of [{reason:'x'.repeat(e.MAX_REASON+1)},{reflection:'x'.repeat(e.MAX_REFLECTION+1)},{reason:null},{target:''}]){
    assert.equal(e.validateHandoff(scope,{...handoff,prediction:{...handoff.prediction,...patch}},[base,newRun],fields),null);
  }
});

test('证据板接收端在自己的范围内再次校验原回放范围、计划值及当前有效计算',()=>{
  const plan=verify(create()),handoff=e.prepareHandoff(plan,scope,[base,newRun],fields);
  const boardScope='student/experiment/board',request={scope:boardScope,sequence:4,refs:handoff.refs,prediction:handoff.prediction,
    predictionSource:{scope:handoff.scope,plannedValue:handoff.plannedValue}};
  assert.deepEqual(e.validateBoardHandoff(boardScope,scope,request,[base,newRun],fields),handoff);
  assert.equal(e.validateBoardHandoff('other-board',scope,request,[base,newRun],fields),null);
  assert.equal(e.validateBoardHandoff(boardScope,'other-replay',request,[base,newRun],fields),null);
  assert.equal(e.validateBoardHandoff(boardScope,scope,{...request,predictionSource:undefined},[base,newRun],fields),null);
  assert.equal(e.validateBoardHandoff(boardScope,scope,request,[base,newRun,newRun],fields),null);
  assert.equal(e.validateBoardHandoff(boardScope,scope,request,[base,newRun],fields.map(f=>({...f,editable:false}))),null);
});
