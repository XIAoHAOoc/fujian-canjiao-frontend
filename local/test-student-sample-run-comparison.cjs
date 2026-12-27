const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('./student-sample-run-comparison.cjs');
const sample=require('./student-sampling-overlay.cjs');
const replay=require('./diffusion-replay.cjs');
const {runModel}=require('./models.cjs');
const {concentrationFill}=require('./diffusion-display.cjs');
const rectangle=(x1,y1,x2,y2)=>({type:'Polygon',coordinates:[[[x1,y1],[x2,y1],[x2,y2],[x1,y2],[x1,y1]]]});
const coverage=rectangle(119,26,119.04,26.04);
const area=rectangle(119.01,26.01,119.02,26.02);
const feature=(id,geometry=area,patch={})=>({geometry,properties:{style:{fillColor:'#ff762f'},data:{'模型记录':id,
  '阈值（mg/m³）':'1','绘图版本':'grid-threshold-fill-1.0','范围类别':'本次模型输出的网格内超阈值区域',...patch}}});
const gas=(id,values={},patch={})=>{
  const parameters={level:1,wind:2,windFrom:90,...values};
  return {id,parameters,result:{id,input:{model:'本地高斯烟羽',mode:'calculation',mapping:{level:parameters.level}},source:{model:'gas',version:'v1'},version:'v1',unit:'mg/m³',maximum:4,coverage,features:[feature(id)],...patch}};
};
const raw=(id='record',patch={})=>({id,version:1,pointId:'p',point:'原采样点',parameter:'氨氮',unit:'mg/L',value:0.123456789,
  measuredAt:'2026-04-03T10:00:00Z',source:'课堂原记录',quality:'accepted',lon:119.015,lat:26.015,...patch});
const catalog=sample.catalog([raw()]);
const ref=sample.reference(catalog.entries[0]),scenario={lon:119,lat:26};
const build=(frames,recordCatalog=catalog,recordRef=ref,landmarks=[],scene=scenario)=>{
  const data=engine.catalog(frames,frames.at(-1)?.id);
  return engine.build(data,data.choices.map(row=>row.reference),recordCatalog,recordRef,landmarks,scene);
};
const byId=view=>Object.fromEntries(view.rows.map(row=>[row.frame.id,row]));
const river=(id,interval=[10,50],values={},patch={})=>{
  const parameters={level:2,time:300,...values};
  const axis={id:'river-axis',geometry:{type:'LineString',coordinates:[[119,26],[119.04,26.04]]}};
  const threshold=interval===null?[]:[{id:'river-threshold',geometry:interval[0]===interval[1]?{type:'Point',coordinates:[119.015,26.015]}:{type:'LineString',coordinates:[[119.01,26.01],[119.02,26.02]]}}];
  return {id,parameters,result:{id,input:{model:'河流一维对流扩散',mode:'calculation',mapping:{level:parameters.level}},source:{model:'river',version:'v1'},version:'v1',unit:'mg/L',maximum:3,features:[axis,...threshold],river:{range:100,interval},...patch}};
};

test('history only contains unique confirmed compatible frames; current must be the exact last saved identity',()=>{
  const current=gas('current'),a=gas('a',{wind:3}),b=gas('b',{windFrom:120}),bad=[
    gas('threshold',{level:2}),gas('version',{}, {version:'other'}),gas('source',{}, {source:{model:'gas',version:'other'}}),
    gas('unit',{}, {unit:'mg/L'}),gas('fields',{extra:3}),gas('invalid',{wind:NaN}),
    gas('demo',{}, {input:{model:'本地高斯烟羽',mode:'reference',mapping:{level:1}}}),river('river')
  ];
  const frames=[a,...bad,b,current],data=engine.catalog(frames,current.id);
  assert.equal(data.current.index,frames.length);assert.deepEqual(data.choices.map(row=>row.reference.id),['a','b']);
  assert.equal(data.excluded,bad.length);assert.deepEqual(data.choices[0].changes,[{key:'wind',before:3,after:2}]);
  assert.equal(engine.catalog(frames,'a').current,null);
  assert.equal(engine.catalog([current,current],current.id).current,null);
  assert.deepEqual(engine.catalog([a,a,b,current],current.id).choices.map(row=>row.reference.id),['b']);
  assert.equal(engine.catalog([gas('invalid',{level:0})],'invalid').current,null);
});

test('selection is capped at three previous runs, newest compatible default, and output follows retained save order',()=>{
  const frames=['a','b','c','d','e'].map(id=>gas(id)),data=engine.catalog(frames,'e');
  let refs=engine.defaultSelection(data);
  assert.deepEqual(refs.map(r=>r.id),['d']);
  refs=engine.select(data,refs,'b',true);refs=engine.select(data,refs,'a',true);
  assert.deepEqual(refs.map(r=>r.id),['a','b','d']);
  assert.deepEqual(engine.select(data,refs,'c',true),refs);
  assert.deepEqual(engine.select(data,refs,'a',true),refs);
  refs=engine.select(data,refs,'a',false);refs=engine.select(data,refs,'c',true);
  assert.deepEqual(engine.resolved(data,refs).map(r=>r.reference.id),['b','c','d']);
  assert.equal(engine.resolved(data,[...refs,...refs]).length,3);
  assert.equal(engine.build(data,[],catalog,ref,[],scenario),null);
});

test('same ID with changed original geometry, direction, parameters, or coverage cannot reuse a prior selection',()=>{
  const a=gas('a'),b=gas('b'),base=engine.catalog([a,b],'b'),refs=engine.defaultSelection(base);
  const variants=[gas('a',{wind:5}),gas('a',{}, {coverage:rectangle(119,26,119.05,26.05)}),
    gas('a',{}, {features:[feature('a',rectangle(119.02,26.02,119.03,26.03))]}),gas('a',{}, {windLine:[[119,26],[119.01,26.01]]})];
  for(const variant of variants){
    const changed=engine.catalog([variant,b],'b');
    assert.deepEqual(engine.resolved(changed,refs),[]);
    assert.equal(engine.build(changed,refs,catalog,ref,[],scenario),null);
  }
  const stale=structuredClone([a,b]),data=engine.catalog(stale,'b');
  stale[1].result.features[0].geometry=rectangle(119.02,26.02,119.03,26.03);
  assert.equal(engine.build(data,engine.defaultSelection(data),catalog,ref,[],scenario),null);
});

test('one exact record stays fixed across runs; statuses and parameter differences are read-only',()=>{
  const a=gas('a',{wind:3}),b=gas('b',{windFrom:180},{features:[feature('b',rectangle(119.02,26.02,119.03,26.03))]});
  const c=gas('c',{wind:4},{coverage:rectangle(119.03,26.03,119.05,26.05),features:[feature('c',rectangle(119.035,26.035,119.04,26.04))]});
  const before=structuredClone([a,b,c,catalog]);
  const view=build([a,b,c]);const rows=byId(view);
  assert.equal(rows.a.relation.status,'in-range');assert.equal(rows.b.relation.status,'in-domain');assert.equal(rows.c.relation.status,'outside-domain');
  assert.equal(rows.a.change,'changed');assert.equal(rows.b.change,'changed');assert.equal(rows.c.change,'current');
  assert.equal(view.entry.value,catalog.entries[0].value);assert.equal(view.reference.token,ref.token);
  assert.deepEqual(rows.a.changes,[{key:'wind',before:3,after:4}]);
  assert.deepEqual(rows.b.changes,[{key:'wind',before:2,after:4},{key:'windFrom',before:180,after:90}]);
  assert.deepEqual([a,b,c,catalog],before);
  assert.equal(view.projection.samples.length,1);
  assert.equal(view.projection.samples[0].id,ref.position);
  for(const layer of view.projection.frames)assert.equal(layer.features.filter(f=>f.featureId===engine.DOMAIN_FEATURE).length,1);
  // Original rectangle equal in two frames => exact same projected path.
  const outline=layer=>layer.features.find(f=>f.featureId===engine.DOMAIN_FEATURE).path;
  assert.equal(outline(view.projection.frames[0]),outline(view.projection.frames[1]));
});

test('same and unavailable categories are not presented as a proven spatial change',()=>{
  const a=gas('a'),b=gas('b',{wind:3}),missing=gas('missing',{}, {features:[],maximum:4});
  const view=build([a,b]);assert.equal(view.rows[0].change,'same');
  const incomplete=build([a,missing]);
  assert.equal(incomplete.rows[0].change,'unavailable');assert.equal(incomplete.rows[1].relation.status,'unavailable');
  assert.equal(incomplete.rows[1].mapReady,false);assert.deepEqual(incomplete.projection.frames.map(f=>f.id),['a']);
  const invalid=gas('outside',{}, {coverage:rectangle(119.03,26.03,119.04,26.04),features:[feature('wrong')]});
  const partial=build([a,invalid]);assert.equal(partial.rows[1].relation.status,'outside-domain');assert.equal(partial.rows[1].mapReady,false);
});

test('identities of records at the same coordinates are never substituted or combined',()=>{
  const original=sample.catalog([raw('a'),raw('b',{parameter:'pH',value:7})]),a=sample.reference(original.entries[0]),b=sample.reference(original.entries[1]);
  const frames=[gas('old'),gas('new')];
  assert.equal(build(frames,original,a).entry.id,'a');assert.equal(build(frames,original,b).entry.id,'b');
  for(const altered of [sample.catalog([raw('b')]),sample.catalog([raw('a',{value:2}),raw('b')]),
    sample.catalog([raw('a',{version:2}),raw('b')]),sample.catalog([raw('a',{lon:119.016}),raw('b')]),sample.catalog([raw('a'),raw('a'),raw('b')])]){
    assert.equal(build(frames,altered,a),null);
  }
  assert.equal(build(frames,{...original,positions:[]},a),null);
  assert.equal(build(frames,original,null),null);
});

test('river uses exact published classroom section distance against each original threshold segment',()=>{
  const section={id:'section',geometry:{type:'Point',coordinates:[119.015,26.015]},properties:{name:'原采样点',riverDistance:30}};
  const a=river('a',[10,40]),b=river('b',[40,80],{time:600}),c=river('c',null,{time:100});
  const view=build([a,b,c],catalog,ref,[section]);
  assert.deepEqual(view.rows.map(row=>row.relation.status),['in-range','in-domain','no-fill']);
  assert.deepEqual(view.rows.map(row=>row.summary.time.seconds),[300,600,100]); // save order, not sorted by model time
  assert.ok(view.projection.frames.every(layer=>!layer.features.some(f=>f.featureId===engine.DOMAIN_FEATURE)));
  assert.equal(build([a,b],catalog,ref,[{...section,geometry:{type:'Point',coordinates:[119.01500001,26.015]}}]).rows[0].relation.status,'unavailable');
  const noAxis=river('bad',[10,50],{}, {features:[]});
  const incomplete=build([a,noAxis],catalog,ref,[section]);
  assert.equal(incomplete.rows[1].relation.status,'in-range');assert.equal(incomplete.rows[1].mapReady,false);
});

test('wrapped or missing common projection never fabricates maps; per-run spatial statuses remain',()=>{
  const frames=[gas('a'),gas('b')];
  const distant=sample.catalog([raw('other',{lon:-179,lat:26})]);
  assert.equal(build(frames,distant,sample.reference(distant.entries[0])).projection,null);
  assert.equal(build(frames,catalog,ref,[],{lon:NaN,lat:26}).projection,null);
  assert.equal(build(frames,distant,sample.reference(distant.entries[0])).rows[1].relation.status,'outside-domain');
});

test('actual saved gas solver snapshots reuse original threshold tiles and shared projection',()=>{
  const make=(id,wind)=>{
    const output=runModel('gas',{rate:10,wind,horizontalDiffusion:10,verticalDiffusion:10,height:0,lon:119.3,lat:26.08,bearing:90});
    const grid=output.grid,level=1,filled=concentrationFill(grid,level,{id});
    const frame=gas(id,{wind},{source:{model:'gas',version:output.version},version:output.version,maximum:output.maximum,features:filled.features,clipped:filled.clipped,
      coverage:{type:'Polygon',coordinates:[[grid[0],grid[40],grid.at(-1),grid.at(-41),grid[0]].map(p=>[p.lon,p.lat])]}});
    return {frame,point:grid.find(p=>p.y===0&&p.x>output.input.range/40&&p.x<output.input.range)};
  };
  const old=make('old',2),now=make('now',4);
  const records=sample.catalog([raw('actual',{lon:now.point.lon,lat:now.point.lat})]);
  const view=build([old.frame,now.frame],records,sample.reference(records.entries[0]),[],{lon:119.3,lat:26.08});
  assert.equal(view.rows.length,2);assert.ok(view.projection?.frames.length===2);
  assert.ok(view.rows.every(row=>row.relation.status!=='unavailable'));
  assert.ok(view.rows.every(row=>!('concentration' in row.relation)));
});

test('parent replay scope cannot supply previous frames from another student or configuration',()=>{
  const a=gas('a'),b=gas('b'),context={studentId:'s',eventId:'event',configId:'c',configVersion:1,scenarioId:'scene',phase:'middle',model:'本地高斯烟羽',fieldKeys:Object.keys(b.parameters)};
  const make=(frame,patch={})=>({id:'lab',studentId:'s',eventId:'event',configId:'c',configVersion:1,scenarioId:'scene',phase:'middle',
    input:{legacy:false,parameters:frame.parameters},result:frame.result,...patch});
  let history=replay.capture(null,make(a),context);history=replay.capture(history,make(b),context);
  assert.equal(engine.catalog(history.frames,'b').choices.length,1);
  for(const patch of [{studentId:'other'},{configVersion:2},{phase:'late'}]){
    const other=replay.capture(history,make(b,patch),context);assert.equal(engine.catalog(other.frames,'b').current,null);
  }
});

test('actual classroom puff snapshots keep the original model durations and independent sampling timestamp',()=>{
  const {calculatePuff}=require('./classroom-puff.cjs');
  const make=(id,elapsed)=>{
    const parameters={mass:2,elapsed,wind:2,sigmaX:50,sigmaY:40,sigmaZ:20,height:0,level:1};
    const output=calculatePuff(parameters,{lon:119.3,lat:26.08},90);
    const grid=output.grid,filled=concentrationFill(grid,parameters.level,{id});
    const centre=grid.find(p=>p.x===output.centreDistance&&p.y===0);
    return {centre,frame:{id,parameters,result:{id,input:{model:'本地高斯烟团',mode:'calculation',mapping:{level:parameters.level}},
      source:{model:'gaussian-puff',version:output.version},version:output.version,unit:output.unit,maximum:output.maximum,features:filled.features,clipped:filled.clipped,
      coverage:{type:'Polygon',coordinates:[[grid[0],grid[40],grid.at(-1),grid.at(-41),grid[0]].map(p=>[p.lon,p.lat])]}}}};
  };
  const old=make('old',120),now=make('now',180),records=sample.catalog([raw('puff',{lon:now.centre.lon,lat:now.centre.lat})]);
  const view=build([old.frame,now.frame],records,sample.reference(records.entries[0]),[],{lon:119.3,lat:26.08});
  assert.deepEqual(view.rows.map(row=>row.summary.time.seconds),[120,180]);
  assert.equal(view.entry.measuredAt,records.entries[0].measuredAt);
  assert.ok(view.rows[0].changes.some(c=>c.key==='elapsed'&&c.before===120&&c.after===180));
  assert.ok(view.projection.frames.length===2);
});

test('actual classroom river saved snapshots keep valid axis and threshold geometry without inventing measurements',()=>{
  const classroom=require('./classroom-river.cjs');
  const parameters=classroom.defaults(1,{offsetMinutes:20}).values;
  const make=(id,time)=>{const values={...parameters,time};return {id,parameters:values,result:classroom.calculate(classroom.scenario,values,id)};};
  const frames=[make('river-a',600),make('river-b',1200)];
  const section=classroom.scenario.landmarks[0],records=sample.catalog([raw('river-sample',{point:section.properties.name,lon:section.geometry.coordinates[0],lat:section.geometry.coordinates[1]})]);
  const view=build(frames,records,sample.reference(records.entries[0]),classroom.scenario.landmarks,classroom.scenario);
  assert.ok(view.projection.frames.length===2);
  for(const row of view.rows){
    const expected=classroom.classify(section.properties.riverDistance,row.frame.result);
    assert.equal(row.relation.status,expected==='inside'?'in-range':expected==='outside'?(row.frame.result.river.interval?'in-domain':'no-fill'):'unavailable');
  }
});
