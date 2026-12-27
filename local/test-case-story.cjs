const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./case-story.cjs');
const {publicTeachingCases}=require('./public-teaching-cases.cjs');
const {caseDisplay}=require('./case-display.cjs');
const story=e.buildStory({eventName:'案例 A',pollutantName:'主题物质',pollutionType:'水体污染'});
const route=['source-route','source-cross','check-comparison','publish'];
const openRoute=['compare-route','compare-only','keep-gaps','pending'];
const revisionRoute=['scope-route','scope-only','keep-gaps','publish'];

function enumerate(story,session=e.newSession()){
  if(session.ending)return [session];
  const choices=e.optionsFor(story,session);
  assert.ok(choices.length>0,session.node);
  assert.equal(new Set(choices.map(choice=>choice.id)).size,choices.length);
  return choices.flatMap(choice=>enumerate(story,e.applyChoice(story,session,choice.id)));
}

test('情景路线真正分支且所有分支有限、可达三个结局',()=>{
  const states=enumerate(story);
  const firstRoutes=new Set(states.map(state=>state.path[0]));
  assert.equal(firstRoutes.size,3);
  assert.deepEqual([...new Set(states.map(state=>state.ending))].sort(),e.ENDINGS.map(ending=>ending.id).sort());
  for(const first of firstRoutes){
    const subset=states.filter(state=>state.path[0]===first);
    assert.deepEqual([...new Set(subset.map(state=>state.ending))].sort(),e.ENDINGS.map(ending=>ending.id).sort());
  }
  assert.equal(new Set(states.map(state=>state.path.join('/'))).size,states.length);
  for(const state of states){
    assert.equal(state.path.length,4);
    assert.equal(state.journal.length,4);
    assert.equal(new Set(state.cards).size,state.cards.length);
    assert.deepEqual(e.replay(story,state.path),state);
    assert.equal(e.optionsFor(story,state).length,0);
    assert.equal(e.applyChoice(story,state,'publish'),state);
    if(state.ending==='archive')assert.equal(state.cards.length,3);
  }
});

test('凭证来自所走路线，交换站只展示尚未完成的核对项目',()=>{
  const a=e.replay(story,route.slice(0,2));
  const b=e.replay(story,openRoute.slice(0,2));
  assert.deepEqual(a.cards,['provenance','scope']);
  assert.deepEqual(b.cards,['comparison']);
  assert.deepEqual(e.optionsFor(story,a).map(x=>x.id),['check-comparison','keep-gaps']);
  assert.deepEqual(e.optionsFor(story,b).map(x=>x.id),['check-provenance','check-scope','keep-gaps']);
  assert.equal(e.applyChoice(story,a,'check-provenance'),a);
  assert.equal(e.replay(story,route).ending,'archive');
  assert.equal(e.replay(story,openRoute).ending,'open');
  assert.equal(e.replay(story,revisionRoute).ending,'revision');
  assert.equal(e.replay(story,[...route.slice(0,3),'overstate']).ending,'revision');
});

test('所有结局都可复盘，重玩不清除收藏，恢复未完成剧情',()=>{
  let saved=e.updateRecord(null,story,route);
  saved=e.updateRecord(saved,story,[]);
  assert.deepEqual(saved.routes.archive,route);
  saved=e.updateRecord(saved,story,openRoute.slice(0,2));
  const loaded=e.readRecord(JSON.stringify(saved),story);
  assert.deepEqual(loaded,saved);
  assert.equal(e.replay(story,loaded.path).node,'exchange');
  saved=e.updateRecord(loaded,story,openRoute);
  const separate=e.updateRecord(null,story,revisionRoute);
  saved=e.updateRecord(saved,story,[],separate);
  assert.deepEqual(Object.keys(saved.routes).sort(),['archive','open','revision']);
  for(const [id,path] of Object.entries(saved.routes))assert.equal(e.replay(story,path).ending,id);
  assert.deepEqual(e.readRecord(JSON.stringify(saved),story),saved);
});

test('拒绝跨分支、超前、重复和损坏记录，不能伪造结局',()=>{
  for(const path of [null,{},['publish'],['source-route','scope-cross'],['source-route','source-route'],
    ['source-route','source-cross','check-provenance'],[...route,'pending'],[1]])
    assert.equal(e.replay(story,path),null);
  assert.equal(e.readRecord('not JSON',story),null);
  assert.equal(e.readRecord('null',story),null);
  assert.equal(e.readRecord(JSON.stringify({...e.emptyRecord(),revision:'old'}),story),null);
  assert.equal(e.readRecord(JSON.stringify({...e.emptyRecord(),path:['publish']}),story),null);
  const forged=e.readRecord(JSON.stringify({...e.emptyRecord(),routes:{archive:openRoute,open:openRoute,revision:['publish'],fake:route}}),story);
  assert.deepEqual(forged.routes,{open:openRoute});
  assert.equal(e.updateRecord(null,story,['publish']),null);
});

test('案例情景复用显示主题，记录键隔离学生、案例、版本',()=>{
  const stages=[['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']];
  const definitions=caseDisplay(publicTeachingCases(stages));
  assert.ok(definitions.length>=5);
  for(const definition of definitions){
    const built=e.buildStory(definition);
    assert.ok(built);
    assert.equal(built.caseName,definition.eventName);
    assert.ok(built.nodes.inbox.story.includes(built.subject));
    assert.match(built.nodes.inbox.story,/模拟展稿/);
    assert.equal(e.replay(built,route).ending,'archive');
  }
  assert.equal(e.buildStory(null),null);
  assert.equal(e.buildStory({eventName:' '}),null);
  const keys=[e.recordKey('a:b',2,1),e.recordKey('a:b',2,2),e.recordKey('a:b',3,1),e.recordKey('a%3Ab',2,1)];
  assert.equal(new Set(keys).size,keys.length);
  assert.ok(keys.every(Boolean));
  for(const key of [e.recordKey(null,2,1),e.recordKey('a',0,1),e.recordKey('a',2,0),e.recordKey('a',2,1.5)])assert.equal(key,null);
});
