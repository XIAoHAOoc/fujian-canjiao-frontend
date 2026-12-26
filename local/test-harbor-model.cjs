const assert = require('node:assert/strict');
const { test } = require('node:test');
const timeline = require('./harbor-timeline.json');
const { moments } = require('./harbor-reconstruction.cjs');
const models = file => import('../next/public/jiao-xue/harbor/' + file + '.mjs');

test('软管随固定岸端与移动船端变形，单因素对照不会生成新的泄漏', async () => {
  const { stateAt } = await models('water');
  const { shapeFor, shoreEnd, freeLength } = await models('incident');
  const { shipLink } = await models('vessel');
  for (let index = 0; index < 112; index++) {
    const s = stateAt(21 + index / 3);
    const shape = shapeFor(s.vessel);
    assert.deepEqual(shape.at(0).toArray(), shoreEnd);
    assert.ok(Math.abs(shape.at(1).y - (7.53 + s.vessel)) < 1e-6);
    assert.ok(Math.abs(shape.at(1).x - shipLink) < 1e-6);
    const pts = Array.from({ length: 101 }, (_, i) => shape.at(i / 100));
    const length = pts.slice(1).reduce((sum, p, i) => sum + p.distanceTo(pts[i]), 0);
    assert.ok(Math.abs(length - Math.max(shape.chord, freeLength)) < .001);
  }
  const beginning = stateAt(29), tide = stateAt(50, 'tide'), cargo = stateAt(50, 'cargo'), both = stateAt(50);
  assert.ok(tide.water < beginning.water && tide.board === 0);
  assert.ok(cargo.water === beginning.water && cargo.board > 0);
  assert.ok(both.vessel < tide.vessel && both.vessel < cargo.vessel);
  assert.ok(shapeFor(tide.vessel).sag > .1 && shapeFor(cargo.vessel).sag > .1);
  assert.ok(shapeFor(both.vessel).stretch > 0 && shapeFor(both.vessel).sag === 0);
  assert.ok([tide,cargo,both].every(s => !s.spill && !s.sheen));
  assert.deepEqual(stateAt(59,'tide'), stateAt(59));
});

test('破裂前无外泄，发现时仍在泄漏，止漏后仍有油膜，清污后消退', async () => {
  const { stateAt } = await models('water');
  const [loss,respond,stop] = moments.map(({time})=>stateAt(time));
  assert.equal(stateAt(56.7).spill,0);
  assert.ok(loss.spill > 0 && respond.spill > 0);
  assert.ok(stateAt(70).spill < respond.spill);
  assert.ok(!stop.spill && !stop.flow && stop.sheen > 0);
  assert.ok(stateAt(97).drift > stop.drift);
  assert.equal(stateAt(158).sheen,0);
});

test('罐区装船管线、泵、引桥与泊位共用模型坐标，回看处置时有可核实的状态变化',async()=>{
  const {feed,pumpAt,wharfLine}=await models('layout');
  const {stateAt}=await models('water');
  const {shotAt}=await models('director');
  const {pump,valve,residual}=timeline.observations;
  assert.deepEqual(feed[6],pumpAt());
  assert.deepEqual(feed[11],wharfLine(0));
  assert.equal(feed[10][2],wharfLine(0)[2]);
  assert.ok(feed.every(p=>p.length===3&&p.every(Number.isFinite)));
  assert.equal(shotAt(timeline.chapters[1].focus).start,21);
  assert.equal(shotAt(27).mode,'pump');
  assert.equal(stateAt(25).flow,0);
  assert.equal(stateAt(28).flow,1);
  assert.equal(shotAt(pump.begin).mode,'pump');
  assert.equal(shotAt(pump.end).mode,'pump');
  assert.equal(stateAt(pump.begin).flow,1);
  assert.equal(stateAt(pump.end).flow,0);
  assert.ok(stateAt(valve.begin).valve<.2);
  assert.equal(stateAt(valve.end).valve,1);
  assert.ok(stateAt(residual.begin).spill>0);
  assert.equal(stateAt(residual.end).spill,0);
  assert.ok(stateAt(residual.end).sheen>0);
  for(const item of Object.values(timeline.observations)){
    assert.ok(item.begin<item.end);
    assert.equal(shotAt(item.begin).start,shotAt(item.end).start);
    assert.ok(Math.abs(Math.round(item.end*25)-item.end*25)<1e-6);
  }
});

test('演示、字幕、交互章节与实训节点共用一条完整时间线', async () => {
  const { cuts, shotAt, atView, views } = await models('director');
  const { captions, narration } = await import('../tools/harbor-film/script.mjs');
  assert.equal(timeline.chapters.length,8);
  assert.equal(timeline.chapters[0].time,0);
  timeline.chapters.forEach(({time,focus},i) => {
    assert.ok(time <= focus && focus < (timeline.chapters[i+1]?.time ?? timeline.duration));
  });
  assert.equal(cuts[0],0);
  for(let t = 0; t < timeline.duration; t += .25) {
    const frame=shotAt(t);
    assert.ok(frame.start <= t && frame.end > t && frame.look.distanceTo(frame.eye) > 1);
  }
  for(const camera of Object.keys(views)){
    const a=atView(camera),b=atView(camera,{zoom:.6,yaw:.25},16/9);
    assert.ok(a.eye.distanceTo(a.look) > b.eye.distanceTo(b.look));
  }
  captions.forEach(([start,end,text],i)=>{
    assert.ok(end>start && end<=timeline.duration && (!i || start>=captions[i-1][1]));
    assert.doesNotMatch(text,/泉州|泉港|肖厝|上西|峰前/);
  });
  assert.deepEqual(narration.map(([id])=>id).sort((a,b)=>a-b),Array.from({length:17},(_,i)=>i));
});
