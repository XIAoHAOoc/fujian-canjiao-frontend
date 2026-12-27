const test=require('node:test');
const assert=require('node:assert/strict');
const expedition=require('./student-expedition.cjs');
const growth=require('./student-growth.cjs');
const challenge=require('./case-challenge.cjs');
const atlas=require('./case-exploration.cjs');
const story=require('./case-story.cjs');
const sandbox=require('./student-sandbox.cjs');
const {publicTeachingCases}=require('./public-teaching-cases.cjs');
const definitions=publicTeachingCases([['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']]).map(row=>({...row,definitionVersion:2}));
const catalog=growth.buildCatalog(definitions);
const item=catalog[0],student='student:expedition';
const routes=[['source-route','source-cross','check-comparison','publish'],['compare-route','compare-only','keep-gaps','pending'],['scope-route','scope-only','keep-gaps','publish']];
const key=engine=>engine===expedition||engine===sandbox?engine.recordKey(student):engine.recordKey(student,item.id,item.version);
function fixture(){
  const records=new Map(),get=k=>records.get(k)??null,put=(k,v)=>records.set(k,JSON.stringify(v));
  const progress=(items=catalog,id=student)=>growth.readProgress(items,id,get);
  const view=()=>expedition.project(progress().expeditionRecord,progress());
  const data=()=>growth.summarize(progress());
  const dispatch=(action)=>{
    const p=progress(),v=view();
    const result=expedition.transition(p.expeditionRecord,p,{caseId:item.id,version:item.version,step:v.step?.id,...action});
    if(result.ok){if(result.record)put(key(expedition),result.record);else records.delete(key(expedition));}
    return result;
  };
  const puzzle=()=>{const total=challenge.buildDeck(item.definition,0).length;put(key(challenge),{schema:1,plays:1,best:{total,firstTry:total,bestStreak:total}});};
  const map=(count=item.deck.length)=>put(key(atlas),{schema:1,signature:atlas.signature(item.deck),completed:count});
  const stories=(count=3)=>{let record=story.emptyRecord();for(const route of routes.slice(0,count))record=story.updateRecord(record,item.story,route);put(key(story),record);};
  const labs=(count=3)=>{let record=null;for(const changes of [{direction:'west'},{spread:2},{frame:6}].slice(0,count))record=sandbox.updateRecord(record,{...sandbox.DEFAULT,...changes},sandbox.DEFAULT,true);put(key(sandbox),record);};
  const all=()=>{puzzle();map();stories();labs();};
  const start=()=>{assert.ok(dispatch({type:'start'}).ok);};
  const claim=()=>assert.ok(dispatch({type:'claim'}).ok);
  const answer=answer=>assert.ok(dispatch({type:'answer',answer}).ok);
  const throughReview=()=>{claim();claim();answer('scope');claim();claim();answer('single');};
  const toFinal=()=>{all();start();throughReview();claim();claim();claim();answer('limits');};
  const finish=()=>{toFinal();assert.ok(dispatch({type:'order',order:['source','compare','label']}).ok);};
  return {records,get,put,progress,view,data,dispatch,puzzle,map,stories,labs,all,start,claim,answer,throughReview,toFinal,finish};
}
test('远征只接受当前可访问且具有三类案例题源的版本；起始章和阶段状态正确',()=>{
  const f=fixture();const v=f.view();assert.equal(v.status,'ready');assert.equal(v.total,11);assert.equal(v.chapters.length,3);
  assert.deepEqual(v.chapters.map(c=>c.state),['ready','locked','locked']);
  assert.equal(expedition.project(null,{cases:[],discoveries:[]}).status,'unavailable');
  assert.ok(expedition.project(null,{cases:[],discoveries:[]}).chapters.every(c=>c.state==='locked'));
  const p=f.progress();assert.equal(expedition.eligible({cases:[{...p.cases[0],map:{total:0}}]}).length,0);
  assert.equal(expedition.eligible({cases:[{...p.cases[0],story:{total:2}}]}).length,0);
  assert.equal(f.dispatch({type:'start',caseId:-1}).ok,false);
  assert.equal(f.dispatch({type:'start',version:1}).ok,false);
  f.start();assert.equal(f.dispatch({type:'start'}).ok,false);assert.equal(f.view().step.id,'index');
  assert.equal(f.view().step.action.caseId,item.id);
});
test('按阶段验收，不可提前跳过、借用其他案例凭证或猜错展签',()=>{
  const f=fixture();f.start();assert.equal(f.dispatch({type:'claim',step:'first-landmark'}).ok,false);
  const other=catalog[1],total=challenge.buildDeck(other.definition,0).length;
  f.put(challenge.recordKey(student,other.id,other.version),{schema:1,plays:1,best:{total,firstTry:total,bestStreak:total}});
  assert.equal(f.dispatch({type:'claim'}).ok,false);f.puzzle();f.claim();
  assert.equal(f.dispatch({type:'claim'}).ok,false);f.map(1);f.claim();
  assert.equal(f.view().step.id,'reference-check');assert.equal(f.dispatch({type:'answer',answer:'route'}).ok,false);
  assert.equal(f.dispatch({type:'answer',answer:'scope',version:1}).ok,false);f.answer('scope');
  assert.equal(f.view().completedChapters,1);assert.equal(f.view().chapters[1].state,'active');
  f.stories(1);f.claim();assert.equal(f.dispatch({type:'claim'}).ok,false);f.labs(1);f.claim();f.answer('single');
  assert.equal(f.view().completedChapters,2);
});
test('实际收藏可继续验收；四个谜题及三枚印章解锁策展人，不增加重复经验',()=>{
  const f=fixture();f.all();const xp=f.data().xp;f.toFinal();
  assert.equal(f.view().cursor,10);assert.equal(f.view().completedChapters,2);
  for(const order of [['label','compare','source'],['source','source','label'],['source','compare']])assert.equal(f.dispatch({type:'order',order}).ok,false);
  assert.equal(f.dispatch({type:'claim'}).ok,false);
  assert.ok(f.dispatch({type:'order',order:['source','compare','label']}).ok);
  const d=f.data();assert.equal(d.expedition.status,'complete');assert.equal(d.expedition.completedChapters,3);assert.equal(d.xp,xp);
  assert.equal(d.badges.length,11);assert.ok(d.badges.find(b=>b.id==='curator').unlocked);
  f.put(growth.titleKey(student),{schema:1,title:'curator'});assert.equal(f.data().title,'档案馆策展人');
  assert.equal(f.dispatch({type:'reset'}).ok,false);assert.equal(f.dispatch({type:'order',order:['source','compare','label']}).ok,false);
});
test('基础凭证撤销时回退到缺失阶段；补齐原始收藏后恢复印章、称号和续玩记录',()=>{
  const f=fixture();f.finish();const receipts=f.get(key(expedition));f.put(growth.titleKey(student),{schema:1,title:'curator'});
  f.records.delete(key(atlas));const v=f.view();assert.equal(v.cursor,1);assert.ok(v.repair);assert.equal(v.step.id,'first-landmark');
  assert.equal(v.completedChapters,0);assert.equal(f.data().chosenTitle,null);assert.equal(f.dispatch({type:'claim'}).ok,false);
  f.map(1);assert.equal(f.view().cursor,item.deck.length===1?11:6);f.map();
  assert.equal(f.view().status,'complete');assert.equal(f.get(key(expedition)),receipts);assert.equal(f.data().chosenTitle,'curator');
});
test('升级或撤销访问不继承远征印章；可选择新版本且原记录互相隔离',()=>{
  const f=fixture();f.finish();
  const newer=growth.buildCatalog([{...definitions[0],definitionVersion:3}]);
  const p=f.progress(newer),v=expedition.project(p.expeditionRecord,p);
  assert.equal(v.status,'stale');assert.equal(v.completedChapters,0);assert.equal(v.choices[0].version,3);
  assert.equal(expedition.project(f.progress([]).expeditionRecord,f.progress([])).status,'stale');
  const next=expedition.transition(p.expeditionRecord,p,{type:'start',caseId:item.id,version:3});
  assert.ok(next.ok);assert.deepEqual(next.record.path,[]);assert.equal(next.record.version,3);
  assert.equal(expedition.project(f.progress(catalog,'other').expeditionRecord,f.progress(catalog,'other')).status,'ready');
  assert.notEqual(expedition.recordKey(student),expedition.recordKey('student%3Aexpedition'));assert.equal(expedition.recordKey(''),null);
});
test('无效收据拒绝；活动远征可重置而四类底层收藏和经验均保留',()=>{
  const f=fixture();f.all();f.start();f.claim();const xp=f.data().xp;
  const raw=f.progress().expeditionRecord;
  assert.equal(expedition.readRecord({...raw,path:['first-landmark']}),null);
  assert.equal(expedition.readRecord({...raw,path:['index','first-landmark','reference-check:route']}),null);
  assert.equal(expedition.readRecord({...raw,path:Array(12).fill('index')}),null);
  assert.equal(expedition.readRecord('bad json'),null);
  assert.ok(f.dispatch({type:'reset'}).ok);assert.equal(f.view().status,'ready');assert.equal(f.data().xp,xp);
  assert.equal(f.records.size,4);
  f.records.set(key(expedition),'bad json');assert.ok(f.data().expedition.issue);assert.equal(f.data().expedition.status,'ready');
  f.start();assert.equal(f.data().expedition.issue,false);
});
