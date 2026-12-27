const test=require('node:test');
const assert=require('node:assert/strict');
const room=require('./student-room.cjs');
const growth=require('./student-growth.cjs');
const expedition=require('./student-expedition.cjs');
const challenge=require('./case-challenge.cjs');
const atlas=require('./case-exploration.cjs');
const story=require('./case-story.cjs');
const sandbox=require('./student-sandbox.cjs');
const {publicTeachingCases}=require('./public-teaching-cases.cjs');
const definitions=publicTeachingCases([['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']]).map(row=>({...row,definitionVersion:2}));
const catalog=growth.buildCatalog(definitions),item=catalog[0],student='room:student';
const routes=[['source-route','source-cross','check-comparison','publish'],['compare-route','compare-only','keep-gaps','pending'],['scope-route','scope-only','keep-gaps','publish']];
const key=engine=>engine===room||engine===expedition||engine===sandbox?engine.recordKey(student):engine.recordKey(student,item.id,item.version);
function fixture(){
  const records=new Map(),get=k=>records.get(k)??null,put=(k,v)=>records.set(k,JSON.stringify(v));
  const progress=(items=catalog,id=student)=>growth.readProgress(items,id,get);
  const data=(items=catalog,id=student)=>growth.summarize(progress(items,id));
  const dispatch=(action)=>{
    const current=data(),result=room.transition(current.roomRecord,current,action);
    if(result.ok)put(key(room),result.record);
    return result;
  };
  const act=(action)=>{const result=dispatch(action);assert.ok(result.ok,result.message);return data().room;};
  const puzzle=()=>{const total=challenge.buildDeck(item.definition,0).length;put(key(challenge),{schema:1,plays:1,best:{total,firstTry:total,bestStreak:total}});};
  const map=(count=item.deck.length)=>put(key(atlas),{schema:1,signature:atlas.signature(item.deck),completed:count});
  const stories=(count=3)=>{let record=story.emptyRecord();for(const route of routes.slice(0,count))record=story.updateRecord(record,item.story,route);put(key(story),record);};
  const labs=(count=3)=>{let record=null;for(const changes of [{direction:'west'},{spread:2},{frame:6}].slice(0,count))record=sandbox.updateRecord(record,{...sandbox.DEFAULT,...changes},sandbox.DEFAULT,true);put(key(sandbox),record);};
  const all=()=>{puzzle();map();stories();labs();};
  const campaign=()=>{
    all();
    for(const [type,answer] of [['start'],['claim'],['claim'],['answer','scope'],['claim'],['claim'],['answer','single'],['claim'],['claim'],['claim'],['answer','limits'],['order']]){
      const p=progress(),view=expedition.project(p.expeditionRecord,p);
      const result=expedition.transition(p.expeditionRecord,p,{type,answer,caseId:item.id,version:item.version,step:view.step?.id,order:['source','compare','label']});
      assert.ok(result.ok,result.message);put(key(expedition),result.record);
    }
  };
  return {records,get,put,progress,data,dispatch,act,puzzle,map,stories,labs,all,campaign};
}
test('初始小屋具有默认主题头像摆件与两个展示位，未获得藏品不可展示',()=>{
  const f=fixture(),v=f.data().room;
  assert.deepEqual(v.equipped,{theme:'studio',avatar:'compass',ornament:'books'});
  assert.equal(v.capacity,2);assert.equal(v.slots.length,4);assert.equal(v.items.length,0);
  assert.deepEqual(v.slots.map(s=>s.locked),[false,false,true,true]);
  assert.deepEqual(Object.values(v.wardrobe).map(list=>list.length),[4,5,4]);
  for(const type of ['theme','avatar','ornament'])assert.equal(v.wardrobe[type].filter(item=>item.unlocked).length,1);
  for(const action of [{type:'theme',id:'museum'},{type:'avatar',id:'scientist'},{type:'ornament',id:'globe'},{type:'place',slot:0,id:'badge:curator'},{type:'clear',slot:2},{type:'place',slot:-1,id:'badge:detective'},{type:'__proto__',slot:0}])
    assert.equal(f.dispatch(action).ok,false);
  assert.equal(f.records.size,0);
});
test('真实成果解锁装扮及藏品；第三级开放四席而不更改经验或称号',()=>{
  const f=fixture();f.puzzle();f.map(1);f.stories(1);
  let d=f.data();assert.equal(d.level.number,2);assert.equal(d.room.capacity,3);
  const icons=d.room.items;
  assert.ok(icons.some(i=>i.id==='badge:detective'));
  assert.ok(icons.some(i=>i.id.startsWith('case:'+item.id+':2:map:')));
  assert.ok(icons.some(i=>i.id==='case:'+item.id+':2:story:archive'));
  assert.equal(icons.filter(i=>i.id.includes(':map:')).length,1);
  assert.equal(icons.filter(i=>i.id.includes(':story:')).length,1);
  f.act({type:'theme',id:'atlas'});f.act({type:'avatar',id:'map'});
  assert.equal(f.dispatch({type:'ornament',id:'flask'}).ok,false);
  f.labs();d=f.data();assert.ok(d.level.number>=3);assert.equal(d.room.capacity,4);
  const xp=d.xp,title=d.title,keys=f.records.size;
  f.act({type:'theme',id:'lab'});f.act({type:'ornament',id:'flask'});
  assert.equal(f.data().xp,xp);assert.equal(f.data().title,title);assert.equal(f.records.size,keys);
  assert.equal(f.data().room.items.filter(i=>i.kind==='lab').length,3);
});
test('远征印章绑定案例版本，完结后三枚印章和策展装扮进入小屋',()=>{
  const f=fixture();f.campaign();const d=f.data(),v=d.room;
  assert.equal(v.items.filter(i=>i.kind==='seal').length,3);
  assert.ok(v.items.filter(i=>i.kind==='seal').every(i=>i.id.startsWith('seal:'+item.id+':2:')));
  const seal=v.items.find(i=>i.kind==='seal');
  f.act({type:'place',slot:0,id:seal.id});f.act({type:'theme',id:'museum'});f.act({type:'avatar',id:'curator'});f.act({type:'ornament',id:'trophy'});
  assert.equal(f.data().room.slots[0].item.id,seal.id);
  assert.deepEqual(f.data().room.equipped,{theme:'museum',avatar:'curator',ornament:'trophy'});
  assert.equal(f.data().xp,d.xp);
});
test('展柜放入、替换、交换、移出都不重复藏品且刷新后不丢失',()=>{
  const f=fixture();f.all();const a='badge:detective',b='lab:reverse',c='lab:spread';
  f.act({type:'place',slot:0,id:a});f.act({type:'place',slot:1,id:b});
  let v=f.act({type:'place',slot:1,id:a});assert.deepEqual(v.slots.slice(0,2).map(s=>s.item.id),[b,a]);
  v=f.act({type:'place',slot:0,id:c});assert.deepEqual(v.slots.slice(0,2).map(s=>s.item.id),[c,a]);
  v=f.act({type:'place',slot:2,id:a});assert.equal(v.slots[1].item,null);assert.equal(v.slots[2].item.id,a);
  v=f.act({type:'clear',slot:2});assert.equal(v.slots[2].item,null);assert.ok(v.items.some(i=>i.id===a));
  assert.equal(v.displayed,1);assert.equal(f.data().room.slots[0].item.id,c);
  assert.ok(!f.dispatch({type:'place',slot:4,id:a}).ok);assert.ok(!f.dispatch({type:'place',slot:0,id:'bad'}).ok);
});
test('丢失收藏、版本变化、降级时隐藏原布置，不暴露旧案例名字；恢复后原布置重现',()=>{
  const f=fixture();f.campaign();const d=f.data(),seal=d.room.items.find(i=>i.kind==='seal'),caseCard=d.room.items.find(i=>i.id.startsWith('case:'));
  f.act({type:'theme',id:'museum'});f.act({type:'avatar',id:'curator'});f.act({type:'ornament',id:'trophy'});
  f.act({type:'place',slot:0,id:caseCard.id});f.act({type:'place',slot:3,id:seal.id});
  const saved=f.get(key(room)),original=f.get(key(challenge));
  f.records.delete(key(challenge));
  let v=f.data().room;assert.deepEqual(v.equipped,{theme:'studio',avatar:'compass',ornament:'books'});assert.equal(v.slots[0].item,null);assert.equal(v.slots[3].item,null);assert.equal(v.hidden,5);
  const newer=growth.buildCatalog([{...definitions[0],definitionVersion:3}]);
  v=f.data(newer).room;assert.ok(!v.items.some(i=>i.id.startsWith('case:'+item.id+':2:')||i.kind==='seal'));assert.equal(v.slots[0].item,null);
  f.put(key(challenge),JSON.parse(original));
  assert.equal(f.data().room.equipped.theme,'museum');assert.equal(f.data().room.slots[3].item.id,seal.id);assert.equal(f.get(key(room)),saved);
  // Reserving a slot beyond the current capacity cannot duplicate an exhibit.
  const low={...f.data(),level:{number:1}};
  const moved=room.transition({...f.data().roomRecord,slots:[null,null,null,'lab:reverse']},low,{type:'place',slot:0,id:'lab:reverse'});
  assert.ok(moved.ok);assert.deepEqual(moved.record.slots,['lab:reverse',null,null,null]);
});
test('装扮账号隔离、损坏记录回退；恢复初始不删除游戏、远征和称号',()=>{
  const f=fixture();f.campaign();f.put(growth.titleKey(student),{schema:1,title:'curator'});f.act({type:'theme',id:'museum'});
  f.act({type:'place',slot:1,id:'badge:curator'});assert.equal(f.data(catalog,'other').room.equipped.theme,'studio');
  assert.equal(f.data(catalog,'other').room.items.length,0);
  assert.notEqual(room.recordKey(student),room.recordKey('room%3Astudent'));assert.equal(room.recordKey(''),null);
  assert.equal(room.readRecord({...room.initial(),theme:'injected'}),null);
  assert.equal(room.readRecord({...room.initial(),slots:['badge:curator','badge:curator',null,null]}),null);
  assert.equal(room.readRecord({...room.initial(),slots:Array(4)}),null);
  f.records.set(key(room),'broken');assert.equal(f.data().room.issue,true);assert.equal(f.data().room.equipped.theme,'studio');
  f.act({type:'theme',id:'museum'});assert.equal(f.data().room.issue,false);
  const before=new Map(f.records),xp=f.data().xp;
  f.act({type:'reset'});assert.equal(f.data().room.displayed,0);assert.equal(f.data().title,'档案馆策展人');assert.equal(f.data().xp,xp);assert.equal(f.data().expedition.status,'complete');
  for(const [k,v] of before)if(k!==key(room))assert.equal(f.get(k),v);
});
