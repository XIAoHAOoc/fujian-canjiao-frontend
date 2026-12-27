const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./case-challenge.cjs');
const {publicTeachingCases}=require('./public-teaching-cases.cjs');
const {caseDisplay}=require('./case-display.cjs');

const stages=[['find','发现事故'],['control','控制源头'],['response','应急响应'],
  ['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']];
const demo={
  stages:stages.map(([key,name],index)=>({key,name,actions:[
    {id:'common',eventAction:'共同线索'},
    {id:'unique',eventAction:'线索 '+index,infoName:'档案 '+index},
    {id:'question',eventAction:'研判题',reviewQuestion:{prompt:'证据判断 '+index,answer:'资料 A',choices:['资料 A','资料 B','资料 C']}}
  ]}))
};
function finish(deck,session=e.newSession(deck)){
  for(let index=session.index;index<deck.length;index++){
    session=e.choose(deck,session,deck[index].correct);
    session=e.advance(deck,session);
  }
  return session;
}

test('案例挑战抽取明确归属的线索和已编写的研判题，重开可换题',()=>{
  const snapshot=structuredClone(demo);
  const deck=e.buildDeck(demo,1);
  assert.deepEqual(deck,e.buildDeck(demo,1));
  assert.notDeepEqual(deck,e.buildDeck(demo,2));
  assert.deepEqual(demo,snapshot);
  assert.equal(deck.length,8);
  assert.equal(deck.filter(round=>round.kind==='archive').length,6);
  assert.equal(deck.filter(round=>round.kind==='evidence').length,2);
  for(const round of deck){
    assert.ok(round.choices.some(choice=>choice.id===round.correct));
    assert.equal(new Set(round.choices.map(choice=>choice.id)).size,round.choices.length);
    assert.ok(!round.clue.includes('共同线索'));
    assert.ok(round.source);
  }
  const invalid={stages:[{name:'重复',actions:[{eventAction:'不明确'}]},{name:'重复',actions:[
    {eventAction:'不明确'},
    {eventAction:'错误题',reviewQuestion:{prompt:'错误题',answer:'C',choices:['A','B']}},
    {eventAction:'重复选项',reviewQuestion:{prompt:'重复选项',answer:'A',choices:['A','A']}}
  ]}]};
  assert.deepEqual(e.buildDeck(invalid),[]);
  assert.deepEqual(e.buildDeck(null),[]);
});

test('挑战使用现有公开案例的课堂资料，不凭空生成判读答案',()=>{
  const cases=caseDisplay(publicTeachingCases(stages));
  assert.ok(cases.length>=5);
  for(const item of cases){
    const deck=e.buildDeck(item,1234);
    assert.ok(deck.length>=4,item.eventName);
    assert.ok(deck.some(question=>question.kind==='evidence'),item.eventName);
    assert.ok(deck.some(question=>question.kind==='archive'),item.eventName);
    for(const round of deck.filter(round=>round.kind==='evidence')){
      const [,stageIndex,actionIndex]=round.id.split(':');
      const original=item.stages[Number(stageIndex)].actions[Number(actionIndex)].reviewQuestion;
      assert.equal(round.choices.find(choice=>choice.id===round.correct).label,original.answer.trim().replace(/\s+/g,' '));
    }
  }
});

test('挑战需答对才能前进，错误尝试与提示不能被重复点击刷分',()=>{
  const deck=e.buildDeck(demo,1),first=deck[0];
  let session=e.newSession(deck);
  assert.equal(e.advance(deck,session),session);
  assert.equal(e.choose(deck,session,'invalid'),session);
  const wrong=first.choices.find(choice=>choice.id!==first.correct).id;
  session=e.choose(deck,session,wrong);
  assert.equal(e.choose(deck,session,wrong),session);
  assert.equal(e.result(deck,session).solved,0);
  session=e.choose(deck,session,first.correct);
  assert.equal(e.choose(deck,session,first.correct),session);
  assert.equal(e.result(deck,session).firstTry,0);
  session=e.advance(deck,session);
  session=e.choose(deck,session,deck[1].correct);
  assert.equal(e.result(deck,session).streak,1);
  session=e.advance(deck,session);
  session=e.hint(deck,session);
  assert.equal(e.result(deck,session).streak,0);
  assert.equal(e.hint(deck,session),session);
  session=e.choose(deck,session,deck[2].correct);
  assert.equal(e.result(deck,session).firstTry,1);
  session=e.advance(deck,session);
  session=finish(deck,session);
  const result=e.result(deck,session);
  assert.equal(result.complete,true);
  assert.equal(result.solved,8);
  assert.equal(result.firstTry,6);
  assert.equal(result.bestStreak,5);
  assert.equal(e.achievement(result),'敏锐探员');
  assert.equal(e.advance(deck,session),session);
  assert.equal(e.choose(deck,session,'invalid'),session);
});

test('个人记录只接受完成的挑战，隔离账号与案例版本，且重开不覆盖更佳纪录',()=>{
  const deck=e.buildDeck(demo,42);
  const perfect=e.result(deck,finish(deck));
  assert.equal(e.achievement(perfect),'完美档案');
  assert.equal(e.updateRecord(null,e.result(deck,e.newSession(deck))),null);
  let record=e.updateRecord(null,perfect);
  assert.deepEqual(record,{schema:1,plays:1,best:{total:8,firstTry:8,bestStreak:8}});
  let rough=e.newSession(deck);
  rough=e.hint(deck,rough);
  rough=finish(deck,rough);
  record=e.updateRecord(record,e.result(deck,rough));
  assert.equal(record.plays,2);
  assert.equal(record.best.firstTry,8);
  assert.deepEqual(e.readRecord(JSON.stringify(record)),record);
  assert.equal(e.readRecord('not JSON'),null);
  assert.equal(e.readRecord({schema:1,plays:1,best:{total:8,firstTry:9,bestStreak:9}}),null);
  assert.notEqual(e.recordKey('a',1,1),e.recordKey('b',1,1));
  assert.notEqual(e.recordKey('a',1,1),e.recordKey('a',1,2));
  assert.notEqual(e.recordKey('a',1,1),e.recordKey('a',2,1));
  assert.equal(e.recordKey(undefined,1,1),null);
});
