const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-sandbox.cjs');
const trial=(changes={})=>({...e.DEFAULT,...changes});
const near=(a,b,tolerance=1e-10)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
const discovered=(base,current)=>e.evaluate(base,current).filter(task=>task.complete).map(task=>task.id);

test('沙盒所有固定参数组合和每一帧的颜料份额非负、有限并守恒',()=>{
  for(const direction of Object.keys(e.DIRECTIONS))for(let drift=0;drift<=2;drift++)for(let spread=0;spread<=2;spread++){
    const result=e.simulate(trial({direction,drift,spread,frame:6}));
    assert.equal(result.frames.length,e.MAX_FRAME+1);
    for(const frame of result.frames){
      assert.equal(frame.grid.length,e.SIZE**2);
      assert.ok(frame.grid.every(value=>Number.isFinite(value)&&value>=0));
      near(frame.mass,1);near(frame.grid.reduce((sum,value)=>sum+value,0),1);
      assert.ok(frame.peak<=1&&frame.radius>=0);
      for(const point of e.STATIONS)near(frame.samples[point.id],frame.grid[point.y*e.SIZE+point.x]);
    }
    assert.equal(result.frames[0].samples.A,1);
    assert.equal(result.frames[0].radius,0);
  }
});

test('方向翻转与零流动、散开程度改变、时间回放均符合实际网格',()=>{
  const east=e.simulate(trial()).current;
  const west=e.simulate(trial({direction:'west'})).current;
  const north=e.simulate(trial({direction:'north'})).current;
  const south=e.simulate(trial({direction:'south'})).current;
  near(east.mx,-west.mx);near(east.mx,-north.my);near(south.my,-north.my);near(east.my,0);
  near(east.radius,west.radius);
  const still=e.simulate(trial({drift:0,spread:0,frame:6})).current;
  near(still.samples.A,1);near(still.radius,0);near(still.mx,0);
  const wider=e.simulate(trial({spread:2})).current;
  assert.ok(wider.radius>east.radius);
  const later=e.simulate(trial({frame:6})).current;
  assert.notEqual(later.samples.A,east.samples.A);
  near(east.samples.B,west.samples.D);
});

test('三个发现可通过单变量对照达成，禁止多参数、静止、同帧伪对照',()=>{
  assert.deepEqual(discovered(trial(),trial({direction:'west'})),['reverse']);
  assert.deepEqual(discovered(trial(),trial({spread:2})),['spread']);
  assert.deepEqual(discovered(trial(),trial({frame:6})),['timeline']);
  assert.deepEqual(discovered(trial(),trial()),[]);
  assert.deepEqual(discovered(null,trial()),[]);
  assert.deepEqual(discovered(trial(),trial({direction:'west',spread:2})),[]);
  assert.deepEqual(discovered(trial({drift:0}),trial({drift:0,direction:'west'})),[]);
  assert.deepEqual(discovered(trial({frame:0}),trial({frame:0,spread:2})),[]);
  assert.deepEqual(discovered(trial({drift:0,spread:0}),trial({drift:0,spread:0,frame:6})),[]);
  assert.deepEqual(discovered(trial(),trial({frame:6,sensor:'B'})),[]);
  assert.deepEqual(discovered(trial({frame:6}),trial({frame:3})),[]);
});

test('本机记录保存参数及对照，收藏仅在收录时产生且可复验',()=>{
  let saved=e.updateRecord(null,trial(),trial());
  saved=e.updateRecord(saved,trial({direction:'west'}),trial(),false);
  assert.deepEqual(saved.findings,{});
  saved=e.updateRecord(saved,trial({direction:'west'}),trial(),true);
  assert.ok(saved.findings.reverse);
  saved=e.updateRecord(saved,trial({spread:2}),trial(),true);
  assert.ok(saved.findings.spread);
  const other=e.updateRecord(null,trial({frame:6}),trial(),true);
  saved=e.updateRecord(saved,trial(),null,false,other);
  assert.deepEqual(Object.keys(saved.findings).sort(),['reverse','spread','timeline']);
  assert.deepEqual(e.readRecord(JSON.stringify(saved)),saved);
  assert.equal(saved.baseline,null);
  for(const [id,finding] of Object.entries(saved.findings))assert.ok(discovered(finding.baseline,finding.current).includes(id));
});

test('损坏记录、不受支持参数与伪造成果不会进入计算，账号独立',()=>{
  for(const bad of [null,{},trial({direction:'northwest'}),trial({direction:{toString:null}}),trial({frame:99}),
    trial({drift:NaN}),trial({spread:-1}),trial({sensor:'X'}),trial({frame:1.1}),trial({drift:'1'})]){
    assert.equal(e.validateTrial(bad),null);assert.equal(e.simulate(bad),null);
  }
  for(const raw of ['not json','null',JSON.stringify({...e.emptyRecord(),schema:0}),JSON.stringify({...e.emptyRecord(),current:trial({frame:8})})])assert.equal(e.readRecord(raw),null);
  const forged=e.readRecord(JSON.stringify({...e.emptyRecord(),findings:{
    reverse:{baseline:trial(),current:trial()},spread:{baseline:trial(),current:trial({spread:2})},fake:{baseline:trial(),current:trial({frame:6})}
  }}));
  assert.deepEqual(Object.keys(forged.findings),['spread']);
  assert.equal(e.updateRecord(null,trial({frame:9}),null),null);
  assert.notEqual(e.recordKey('a:b'),e.recordKey('a%3Ab'));
  assert.equal(e.recordKey(null),null);
  assert.equal(e.recordKey(''),null);
});
