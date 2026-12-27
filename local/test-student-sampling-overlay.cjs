const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('./student-sampling-overlay.cjs');
const monitoring=require('./monitoring-explorer.cjs');
const scope='student/event/config/lab/saved-run';
const raw=(id,extra={})=>({id,version:1,pointId:'P1',point:'下游采样点',parameter:'氨氮',unit:'mg/L',value:2,
  measuredAt:'2026-04-03T09:00:00Z',source:'课堂原始记录',quality:'accepted',lon:119.1,lat:26.2,...extra});
const start=data=>engine.setOpen(engine.fresh(scope),scope,data,true);
const projection=records=>monitoring.buildSeries(records,[]).series;

test('only unique, accepted current identities with original coordinates are plotted',()=>{
  const records=[raw('a'),raw('b',{lon:119.100001}),raw('no',{lon:null}),raw('bad',{lat:91}),raw('rejected',{quality:'rejected'}),
    raw('repeat'),raw('repeat',{version:2}),raw('exact'),raw('exact'),raw('format',{value:NaN}),raw('zero',{lon:0,lat:0})];
  const before=structuredClone(records);
  const data=engine.catalog(records);
  assert.equal(data.entries.length,3);assert.equal(data.positions.length,3);
  assert.equal(data.excluded,6);assert.equal(data.unlocated,2);
  assert.deepEqual(data.positions.map(p=>p.coordinate),[[119.1,26.2],[119.100001,26.2],[0,0]]);
  assert.deepEqual(records,before);
});

test('exact same coordinate groups distinct names, times and parameters without averaging',()=>{
  const data=engine.catalog([raw('a'),raw('b',{pointId:'P2',point:'独立点位',parameter:'pH',unit:'无量纲',value:7,measuredAt:'2026-04-03T10:00:00Z'}),raw('c',{lon:119.10000001})]);
  assert.equal(data.positions.length,2);
  assert.deepEqual(data.positions[0].entries.map(e=>e.id),['b','a']);
  assert.deepEqual(data.positions[0].entries.map(e=>e.value),[7,2]);
  assert.match(data.positions[0].name,/独立点位/);
  assert.deepEqual(data.positions.map(p=>p.number),[1,2]);
});

test('closed overlay cannot select; multiple records require explicit choice, single position selects exactly one',()=>{
  const data=engine.catalog([raw('a'),raw('b',{parameter:'pH'}),raw('c',{lon:119.2})]);
  const [first,second]=data.positions;
  const closed=engine.fresh(scope);
  assert.strictEqual(engine.selectPosition(closed,scope,data,first.id),closed);
  let s=engine.selectPosition(start(data),scope,data,first.id);
  assert.equal(s.record,null);assert.equal(engine.request(s,scope,data,1),null);
  assert.strictEqual(engine.selectRecord(s,scope,data,engine.reference(second.entries[0])),s);
  s=engine.selectRecord(s,scope,data,engine.reference(first.entries.find(e=>e.id==='b')));
  assert.equal(engine.resolve(data,s.record).id,'b');
  s=engine.selectPosition(s,scope,data,second.id);assert.equal(engine.resolve(data,s.record).id,'c');
  s=engine.selectPosition(s,scope,data,first.id);assert.equal(s.record,null);
});

test('close and reopen preserves an unchanged exact selection but scope changes reset all browsing state',()=>{
  const data=engine.catalog([raw('a')]);
  let s=engine.selectPosition(start(data),scope,data,data.positions[0].id);
  const ref=s.record;
  s=engine.setOpen(s,scope,data,false);assert.equal(s.enabled,false);
  assert.equal(engine.request(s,scope,data,1),null);
  s=engine.setOpen(s,scope,data,true);assert.strictEqual(s.record,ref);
  assert.deepEqual(engine.current(s,'another-run',data),engine.fresh('another-run'));
});

test('stale record contents never silently switch to another record at the same coordinate',()=>{
  const data=engine.catalog([raw('a'),raw('b')]);
  const s=engine.locate(engine.fresh(scope),scope,data,engine.reference(data.entries[0]));
  for(const change of [{version:2},{value:3},{source:'校订来源'},{measuredAt:'2026-04-03T10:00:00Z'},{pointId:'P9'},{point:'改名'},{lon:119.5},{quality:'rejected'}]){
    const next=engine.catalog([raw('a',change),raw('b')]);
    const reconciled=engine.current(s,scope,next);
    assert.equal(reconciled.record,null);assert.equal(engine.request(reconciled,scope,next,1),null);
  }
  const duplicate=engine.catalog([raw('a'),raw('a'),raw('b')]);
  assert.equal(engine.current(s,scope,duplicate).record,null);
  const empty=engine.current(s,scope,engine.catalog([]));
  assert.equal(empty.enabled,false);assert.equal(empty.position,null);assert.equal(empty.record,null);
});

test('forward jump checks scope, sequence, exact current snapshot and target projection',()=>{
  const records=[raw('a'),raw('b',{parameter:'pH'})],data=engine.catalog(records);
  const s=engine.locate(engine.fresh(scope),scope,data,engine.reference(data.entries[1]));
  const req=engine.request(s,scope,data,7);
  assert.equal(engine.resolveRequest(scope,data,projection(records),req).id,'b');
  assert.equal(engine.resolveRequest('different',data,projection(records),req),null);
  assert.equal(engine.request(s,scope,data,0),null);
  assert.equal(engine.resolveRequest(scope,data,projection(records),{...req,sequence:NaN}),null);
  assert.equal(engine.resolveRequest(scope,data,projection([records[0]]),req),null);
  const edited=[raw('a'),raw('b',{parameter:'pH',value:4})];
  assert.equal(engine.resolveRequest(scope,engine.catalog(edited),projection(edited),req),null);
  assert.equal(engine.resolveRequest(scope,data,projection(edited),req),null);
  const series=projection(records);assert.equal(engine.resolveRequest(scope,data,[...series,...series],req),null);
});

test('reverse jump accepts only exact current located identities, never baseline or guessed coordinate',()=>{
  const records=[raw('a'),raw('b',{lon:undefined})];
  const data=engine.catalog(records);
  const current=monitoring.normalize(records[0],'current');
  const earlier=monitoring.normalize({...records[0],phase:'initial',configVersion:1},'baseline');
  assert.equal(engine.reference(earlier),null);
  assert.equal(engine.reference(monitoring.normalize(records[1],'current')),null);
  const initial=engine.fresh(scope);
  assert.strictEqual(engine.locate(initial,scope,data,engine.reference({...current,lon:119.2})),initial);
  const s=engine.locate(initial,scope,data,engine.reference({...current,seriesId:'series'}));
  assert.equal(s.enabled,true);assert.equal(engine.resolve(data,s.record).id,'a');
  assert.deepEqual(Object.keys(s).sort(),['enabled','position','record','scope']);
});

test('empty, entirely unlocated or ambiguous records do not open observation overlay',()=>{
  for(const records of [null,[],[raw('x',{lat:null})],[raw('x'),raw('x')]]){
    const data=engine.catalog(records);
    assert.equal(engine.setOpen(engine.fresh(scope),scope,data,true).enabled,false);
    assert.equal(engine.resolve(data,null),null);
  }
});
