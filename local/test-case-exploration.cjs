const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./case-exploration.cjs');
const {publicTeachingCases}=require('./public-teaching-cases.cjs');
const {quangangIncidentSource}=require('./verified-case-map.cjs');

const stageNames=[['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']];
const stages=stageNames.map(([key,name])=>({key,name,actions:[]}));
const cases=publicTeachingCases(stageNames);
const site=(id,longitude,latitude)=>({id,name:id,coordinate:[longitude,latitude],kind:'地理参照',
  source:'https://example.test/source',evidenceSource:'https://example.test/report',note:'教学参照'});
const fixture=[site('a',118,25),site('b',119,28),site('c',121,26),site('d',120,24)];

test('只使用现有已标注来源的地理参照，公开案例和港区案例可收集地标',()=>{
  assert.equal(cases.length,5);
  for(const definition of [...cases,{sourceUrl:quangangIncidentSource,stages}]){
    const sites=e.explorationSites(definition);
    assert.ok(sites.length>=1,definition.eventName);
    assert.ok(sites.length<=8);
    assert.equal(new Set(sites.map(point=>point.id)).size,sites.length);
    assert.equal(new Set(sites.map(point=>point.coordinate.map(value=>value.toFixed(6)).join(','))).size,sites.length);
    assert.ok(sites.every(point=>point.source.startsWith('https://')&&point.evidenceSource.startsWith('https://')&&point.note));
    assert.ok(sites.every(point=>point.coordinate.length===2&&point.coordinate.every(Number.isFinite)));
    assert.ok(sites.every(point=>!point.kind.includes('路线')&&!point.name.includes('原危险品仓库')));
    assert.ok(e.missionDeck(sites).every(mission=>sites.some(point=>point.id===mission.id)));
  }
  assert.deepEqual(e.explorationSites({sourceUrl:'https://example.test/unverified',stages}),[]);
  assert.deepEqual(e.explorationSites({sourceUrl:'javascript:void(0)',stages}),[]);
  assert.deepEqual(e.explorationSites(null),[]);
});

test('地图线索使用确定的唯一相对方位，遇到并列值改用其他方向或坐标核对',()=>{
  const deck=e.missionDeck(fixture);
  assert.deepEqual(deck.map(m=>m.id),['b','c','d','a']);
  assert.match(deck[0].prompt,/最北/);
  assert.match(deck[1].prompt,/最东/);
  assert.match(deck[2].prompt,/最南/);
  assert.match(deck[3].prompt,/核对坐标/);
  const tied=e.missionDeck([site('a',118,25),site('b',119,25)]);
  assert.match(tied[0].prompt,/最东/);
  assert.equal(tied[0].id,'b');
  assert.deepEqual(e.missionDeck([]),[]);
  assert.ok(deck.every(m=>m.evidence.choices.filter(choice=>choice.id===m.evidence.correct).length===1));
});

test('离线经纬网维持北上东右、含边距，并能显示单点',()=>{
  const {points,extent}=e.plotSites(fixture);
  const at=id=>points.find(point=>point.id===id);
  assert.ok(at('b').y<at('a').y);
  assert.ok(at('c').x>at('a').x);
  assert.ok(points.every(p=>p.x>0&&p.x<100&&p.y>0&&p.y<100));
  assert.ok(extent.north>extent.south&&extent.east>extent.west);
  const single=e.plotSites([fixture[0]]).points[0];
  assert.ok(Math.abs(single.x-50)<0.001&&Math.abs(single.y-50)<0.001);
  assert.deepEqual(e.plotSites([]),{points:[],extent:null});
});

test('地图定位、证据判读与收集分阶段，不允许跳过、重复收集或无效选择',()=>{
  const deck=e.missionDeck(fixture);
  let state=e.newSession(deck);
  assert.equal(e.advance(deck,state),state);
  assert.equal(e.answerEvidence(deck,state,deck[0].evidence.correct),state);
  assert.equal(e.selectPin(deck,state,'invalid'),state);
  const wrong=deck[1].id;
  state=e.selectPin(deck,state,wrong);
  assert.equal(e.selectPin(deck,state,wrong),state);
  assert.equal(e.totalCollected(state),0);
  state=e.showHint(state);
  assert.equal(e.showHint(state),state);
  state=e.selectPin(deck,state,deck[0].id);
  assert.equal(state.phase,'evidence');
  assert.equal(e.advance(deck,state),state);
  const wrongChoice=deck[0].evidence.choices.find(choice=>choice.id!==deck[0].evidence.correct).id;
  state=e.answerEvidence(deck,state,wrongChoice);
  assert.equal(e.answerEvidence(deck,state,wrongChoice),state);
  assert.equal(e.totalCollected(state),0);
  state=e.answerEvidence(deck,state,deck[0].evidence.correct);
  assert.equal(state.phase,'collected');
  assert.equal(e.totalCollected(state),1);
  assert.equal(e.answerEvidence(deck,state,deck[0].evidence.correct),state);
  state=e.advance(deck,state);
  assert.equal(state.index,1);
  assert.equal(e.selectPin(deck,state,deck[0].id),state);
  while(state.phase!=='complete'){
    state=e.selectPin(deck,state,deck[state.index].id);
    state=e.answerEvidence(deck,state,deck[state.index].evidence.correct);
    state=e.advance(deck,state);
  }
  assert.equal(e.totalCollected(state),deck.length);
  assert.equal(e.advance(deck,state),state);
});

test('断点续玩仅记录已收集档案，重玩不降低收藏，并隔离账号、案例及地图版本',()=>{
  const deck=e.missionDeck(fixture);
  let state=e.newSession(deck);
  state=e.selectPin(deck,state,deck[0].id);
  assert.equal(e.updateRecord(null,deck,state).completed,0);
  state=e.answerEvidence(deck,state,deck[0].evidence.correct);
  const record=e.updateRecord(null,deck,state);
  assert.equal(record.completed,1);
  assert.equal(e.newSession(deck,e.readRecord(JSON.stringify(record),deck).completed).index,1);
  assert.equal(e.updateRecord(record,deck,e.newSession(deck)).completed,1);
  assert.equal(e.readRecord({...record,completed:999},deck),null);
  assert.equal(e.readRecord(record,deck.slice(1)),null);
  assert.equal(e.readRecord('malformed',deck),null);
  assert.equal(e.newSession(deck,999).index,0);
  assert.notEqual(e.recordKey('a',1,1),e.recordKey('b',1,1));
  assert.notEqual(e.recordKey('a',1,1),e.recordKey('a',2,1));
  assert.notEqual(e.recordKey('a',1,1),e.recordKey('a',1,2));
  assert.equal(e.recordKey(undefined,1,1),null);
});
