const test=require('node:test');
const assert=require('node:assert/strict');
const growth=require('./student-growth.cjs');
const challenge=require('./case-challenge.cjs');
const atlas=require('./case-exploration.cjs');
const story=require('./case-story.cjs');
const sandbox=require('./student-sandbox.cjs');
const {publicTeachingCases}=require('./public-teaching-cases.cjs');
const stageNames=[['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']];
const definitions=publicTeachingCases(stageNames).map(item=>({...item,definitionVersion:2}));
const catalog=growth.buildCatalog(definitions);
const first=catalog[0];
const user='student:a';
const routes={
  archive:['source-route','source-cross','check-comparison','publish'],
  open:['compare-route','compare-only','keep-gaps','pending'],
  revision:['scope-route','scope-only','keep-gaps','publish'],
};
const trial=changes=>({...sandbox.DEFAULT,...changes});
function storage(){
  const items=new Map(),requests=[];
  return {items,requests,read(key){requests.push(key);return items.get(key)??null;},write(key,value){items.set(key,JSON.stringify(value));}};
}
function recordKey(engine,item=first,id=user){return engine.recordKey(id,item.id,item.version);}
function putChallenge(store,plays=1,item=first){
  const total=challenge.buildDeck(item.definition,0).length;
  store.write(recordKey(challenge,item),{schema:1,plays,best:{total,firstTry:total,bestStreak:total}});
}
function putMap(store,count,item=first){store.write(recordKey(atlas,item),{schema:1,signature:atlas.signature(item.deck),completed:count});}
function putStory(store,ids,item=first,path=[]){
  let record=story.emptyRecord();
  for(const id of ids)record=story.updateRecord(record,item.story,routes[id]);
  record=story.updateRecord(record,item.story,path);
  store.write(recordKey(story,item),record);
}
function putLab(store,all=false){
  let record=sandbox.updateRecord(null,trial({direction:'west'}),trial(),true);
  if(all){record=sandbox.updateRecord(record,trial({spread:2}),trial(),true);record=sandbox.updateRecord(record,trial({frame:6}),trial(),true);}
  store.write(sandbox.recordKey(user),record);
}
function summary(store,items=catalog,id=user){return growth.summarize(growth.readProgress(items,id,store.read));}
const badge=(data,id)=>data.badges.find(b=>b.id===id);
const mission=(data,id)=>data.missions.find(m=>m.id===id);

test('成长目录从实际当前案例构建，重复 ID 只保留最新合法版本',()=>{
  assert.ok(catalog.length>=5);
  assert.ok(catalog.every(item=>item.challenge&&item.deck.length>0&&item.story));
  const [one]=definitions;
  const versioned=growth.buildCatalog([one,{...one,definitionVersion:1},{...one,definitionVersion:3},
    {...one,definitionVersion:3},null,{eventId:0,eventName:'坏数据',definitionVersion:2},{eventId:8,eventName:'无版本'}]);
  assert.equal(versioned.length,1);
  assert.equal(versioned[0].id,one.eventId);
  assert.equal(versioned[0].version,3);
});

test('四类已有成果只计唯一收藏；经验、进度、称号来源可解释',()=>{
  const store=storage();
  putChallenge(store);putMap(store,1);putStory(store,['archive']);putLab(store);
  const data=summary(store);
  assert.deepEqual(Object.values(data.metrics).map(item=>item.count),[1,1,1,1]);
  assert.equal(data.xp,100);
  assert.equal(data.level.number,2);
  assert.equal(data.level.remaining,60);
  assert.equal(data.level.progress,40);
  assert.equal(data.title,'线索学徒');
  assert.ok(badge(data,'all-round').unlocked);
  assert.ok(badge(data,'perfect').unlocked);
  assert.equal(data.cases[0].map.landmarks.filter(item=>item.found).length,1);
  assert.ok(data.cases[0].map.landmarks.slice(1).every(item=>item.title===null));
  assert.deepEqual(data.cases[0].story.endings.map(item=>item.id),['archive']);
  putChallenge(store,50000);
  assert.equal(summary(store).xp,data.xp);
  putStory(store,['archive'],first,routes.archive);
  assert.equal(summary(store).xp,data.xp);
  assert.equal(growth.levelFor(0).number,1);
  assert.equal(growth.levelFor(60).number,2);
  assert.equal(growth.levelFor(1000).next,null);
  assert.equal(growth.levelFor(1005).progress,100);
});

test('使用指定账号和当前可访问版本的精确记录键，拒绝跨账号、旧版本、无效记录',()=>{
  const store=storage();
  const old={...first,version:1};
  store.write(recordKey(challenge,old),{schema:1,plays:1,best:{total:8,firstTry:8,bestStreak:8}});
  store.write(recordKey(challenge,first,'other'),{schema:1,plays:1,best:{total:8,firstTry:8,bestStreak:8}});
  store.write(recordKey(challenge),{schema:1,plays:1,best:{total:99,firstTry:99,bestStreak:99}});
  store.write(recordKey(atlas),{schema:1,signature:'bad',completed:1});
  store.write(recordKey(story),{...story.emptyRecord(),path:['publish'],routes:{archive:['publish']}});
  store.write(sandbox.recordKey(user),{...sandbox.emptyRecord(),findings:{reverse:{baseline:trial(),current:trial()}}});
  assert.equal(summary(store).xp,0);
  assert.ok(!store.requests.includes(recordKey(challenge,old)));
  assert.ok(!store.requests.includes(recordKey(challenge,first,'other')));
  assert.ok(store.requests.every(key=>typeof key==='string'&&key.includes(encodeURIComponent(user))));
  assert.equal(growth.readProgress(catalog,'',store.read),null);
  assert.equal(growth.readProgress(catalog,user,()=>{throw Error('storage denied');}),null);
  assert.equal(growth.summarize(null),null);
  assert.notEqual(growth.titleKey(user),growth.titleKey('student%3Aa'));
});

test('新手任务、进阶收藏与续玩推荐随真实成果解锁，不限制自由玩法',()=>{
  const store=storage();
  let data=summary(store);
  assert.equal(mission(data,'starter').state,'ready');
  assert.equal(mission(data,'landmark').state,'locked');
  assert.equal(mission(data,'ending').state,'locked');
  putChallenge(store);data=summary(store);assert.equal(mission(data,'landmark').state,'ready');
  putMap(store,1,catalog[1]);data=summary(store);
  assert.equal(mission(data,'ending').state,'ready');
  const advanced=mission(data,'map-collection');
  // If there is only one land-mark on the second case the collection is
  // immediately complete; otherwise it should be the next suggested target.
  if(catalog[1].deck.length>1)assert.equal(advanced.action.caseId,catalog[1].id);
  else assert.equal(advanced.state,'complete');
  putStory(store,[],catalog[2],routes.archive.slice(0,2));data=summary(store);
  assert.equal(mission(data,'ending').action.caseId,catalog[2].id);
  putStory(store,['archive'],catalog[2]);data=summary(store);
  assert.equal(mission(data,'experiment').state,'ready');
  assert.equal(mission(data,'story-collection').action.caseId,catalog[2].id);
  putLab(store);data=summary(store);
  assert.equal(mission(data,'lab-collection').state,'ready');
  const none=summary(storage(),[]);
  assert.equal(mission(none,'landmark').state,'unavailable');
  assert.equal(mission(none,'experiment').state,'ready');
});

test('完整收藏解锁徽章，允许佩戴已解锁称号且不写经验余额',()=>{
  const store=storage();
  putChallenge(store);putMap(store,first.deck.length);putStory(store,Object.keys(routes));putLab(store,true);
  store.write(growth.titleKey(user),{schema:1,title:'case-master'});
  let data=summary(store);
  assert.ok(badge(data,'map-master').unlocked&&badge(data,'story-master').unlocked&&badge(data,'lab-master').unlocked);
  assert.ok(badge(data,'case-master').unlocked);
  assert.equal(data.title,'案例收藏家');
  assert.equal(data.chosenTitle,'case-master');
  assert.equal(data.xp,30+first.deck.length*10+3*20+3*40);
  assert.equal(mission(data,'map-collection').state,'complete');
  assert.equal(mission(data,'story-collection').state,'complete');
  assert.equal(mission(data,'lab-collection').state,'complete');
  const blank=storage();blank.write(growth.titleKey(user),{schema:1,title:'case-master'});
  data=summary(blank);
  assert.equal(data.chosenTitle,null);assert.equal(data.title,'探索新手');
  assert.equal(growth.readTitle('not json',[]),null);
  assert.deepEqual([...store.items.keys()].sort(),[recordKey(challenge),recordKey(atlas),recordKey(story),sandbox.recordKey(user),growth.titleKey(user)].sort());
});
