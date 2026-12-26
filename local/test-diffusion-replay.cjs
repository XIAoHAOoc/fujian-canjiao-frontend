const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./diffusion-replay.cjs');
const puff='本地高斯烟团',plume='本地高斯烟羽',river='河流一维对流扩散';
const context=(model=puff)=>({studentId:'student-a',eventId:'event',configId:'config',configVersion:2,scenarioId:'scenario',phase:'middle',model,
  fieldKeys:model===river?['time','level','control']:model===puff?['elapsed','level','control']:['level','control']});
const timeField=model=>model===river?'time':model===puff?'elapsed':null;
const run=(id,params={},options={})=>{
  const model=options.model??puff,key=timeField(model);
  const parameters={level:1,control:3,...(key?{[key]:10}:{}),...params};
  const unit=model===river?'mg/L':'mg/m³';
  return {parameters,result:{id,input:{model,mapping:{level:parameters.level}},source:{model:'test-model',version:'v1'},version:'v1',unit,maximum:2,features:[],...options.result}};
};
const lab=(r,previousRun=null,ctx=context(),overrides={})=>({id:'lab-1',studentId:ctx.studentId,eventId:ctx.eventId,configId:ctx.configId,configVersion:ctx.configVersion,
  scenarioId:ctx.scenarioId,phase:ctx.phase,input:{legacy:false,parameters:r.parameters},result:r.result,previousRun,...overrides});
test('仅保留服务端已有上次计算和成功保存结果，重复保存与重载不重复捕获',()=>{
  const ctx=context(),old=run('old',{elapsed:10}),now=run('now',{elapsed:20}),input=lab(now,old,ctx),snapshot=structuredClone(input);
  let history=e.capture(null,input,ctx);
  assert.deepEqual(history.frames.map(f=>f.id),['old','now']);
  assert.equal(e.capture(history,input,ctx),history);
  const next=run('next',{elapsed:30});
  history=e.capture(history,lab(next,now,ctx),ctx);
  assert.deepEqual(history.frames.map(f=>f.id),['old','now','next']);
  assert.deepEqual(input,snapshot);
  assert.notEqual(history.frames[0].parameters,old.parameters);
});
test('服务器退回较早已保留计算时，重置会话快照而不展示超出确认结果的历史',()=>{
  const ctx=context(),old=run('old'),next=run('next',{elapsed:20}),last=run('last',{elapsed:30});
  const history=e.capture(e.capture(null,lab(next,old,ctx),ctx),lab(last,next,ctx),ctx);
  assert.deepEqual(history.frames.map(f=>f.id),['old','next','last']);
  const confirmed=e.capture(history,lab(next,old,ctx),ctx);
  assert.deepEqual(confirmed.frames.map(f=>f.id),['old','next']);
});
test('身份、事件、实验、版本、阶段、场景和记录 ID 隔离，旧记录不跨范围浏览',()=>{
  const ctx=context(),r=run('a'),original=e.capture(null,lab(r,null,ctx),ctx);
  for(const [key,value] of Object.entries({studentId:'other',eventId:'other',configId:'other',scenarioId:'other',phase:'late',configVersion:3})){
    assert.equal(e.capture(original,lab(r,null,ctx,{[key]:value}),ctx).frames.length,0);
    const nextCtx={...ctx,[key]:value};
    const next=e.capture(original,lab(run('b'),null,nextCtx),nextCtx);
    assert.deepEqual(next.frames.map(f=>f.id),['b']);
    assert.notEqual(next.scope,original.scope);
  }
  assert.deepEqual(e.capture(original,lab(run('c'),null,ctx,{id:'new-lab'}),ctx).frames.map(f=>f.id),['c']);
  assert.equal(e.capture(original,lab(r,null,ctx,{input:{legacy:true,parameters:r.parameters}}),ctx).frames.length,0);
  assert.equal(e.capture(original,null,ctx).frames.length,0);
});
test('无有效参数、阈值、单位或版本的快照不纳入；旧帧无效不影响新帧',()=>{
  const ctx=context(),good=run('good');
  for(const bad of [run('bad',{elapsed:NaN}),run('bad',{level:0}),run('bad',{}, {result:{unit:''}}),run('bad',{}, {result:{version:''}}),
    run('bad',{}, {result:{maximum:Infinity}}),run('bad',{}, {result:{input:{model:puff,mapping:{level:2}}}})]){
    assert.equal(e.capture(null,lab(bad,null,ctx),ctx).frames.length,0);
    assert.deepEqual(e.capture(null,lab(good,bad,ctx),ctx).frames.map(f=>f.id),['good']);
  }
});
test('每页最多保留十个成功计算快照，未保存值和历史教师对照不进入回放',()=>{
  const ctx=context();let history=null;
  for(let i=0;i<15;i++)history=e.capture(history,lab(run('r'+i,{elapsed:i+1}),null,ctx,{otherComparisons:[run('never')]}),ctx);
  assert.equal(history.frames.length,e.MAX_FRAMES);
  assert.deepEqual(history.frames.map(f=>f.id),Array.from({length:10},(_,i)=>'r'+(5+i)));
  assert.equal(history.frames.some(f=>f.id==='never'),false);
});
test('烟团时间序列按真实模型时间排序，排除其他参数、版本、单位和阈值不同的结果',()=>{
  const ctx=context();
  const runs=[run('t30',{elapsed:30}),run('other-control',{elapsed:15,control:4}),run('other-threshold',{elapsed:16,level:2}),
    run('other-version',{elapsed:17},{result:{version:'v2',source:{model:'test-model',version:'v2'}}}),
    run('other-unit',{elapsed:18},{result:{unit:'other'}}),
    run('t10',{elapsed:10}),run('t10-repeat',{elapsed:10}),run('t20',{elapsed:20})];
  const h=runs.reduce((history,r)=>e.capture(history,lab(r,null,ctx),ctx),null);
  const modes=e.replayModes(h.frames);
  assert.equal(modes.timeKey,'elapsed');
  assert.deepEqual(modes.timeFrames.map(f=>f.id),['t10-repeat','t20','t30']);
  assert.deepEqual(modes.comparisonFrames.map(f=>f.id),runs.map(f=>f.result.id));
  assert.equal(e.sharedPeakScale(modes.comparisonFrames),null);
  const plot=e.peakPlot(modes.timeFrames,'elapsed');
  assert.deepEqual(plot.points.map(p=>p.x),[0,.5,1]);
  assert.ok(plot.points.every(p=>p.y>=0&&p.y<=1));
});
test('河流读取 time 参数，稳态烟羽没有时间序列；其他参数改变只提供快照对照',()=>{
  const rc=context(river),profile={range:10,profile:[{distance:0,concentration:0},{distance:10,concentration:1}]};
  const runs=[run('late',{time:60},{model:river,result:{river:profile}}),run('early',{time:15},{model:river,result:{river:profile}}),run('middle',{time:30},{model:river,result:{river:profile}})];
  const h=runs.reduce((history,r)=>e.capture(history,lab(r,null,rc),rc),null);
  assert.equal(e.replayModes(h.frames).timeKey,'time');
  const timed=e.replayModes(h.frames).timeFrames;
  assert.deepEqual(timed.map(f=>f.id),['early','middle','late']);
  assert.deepEqual(e.peakPlot(timed,'time').points.map(p=>p.x),[0,1/3,1]);
  const pc=context(plume),pl=[run('p1',{}, {model:plume}),run('p2',{control:4},{model:plume})];
  const p=pl.reduce((history,r)=>e.capture(history,lab(r,null,pc),pc),null);
  assert.equal(e.replayModes(p.frames).timeKey,null);
  assert.deepEqual(e.replayModes(p.frames).timeFrames,[]);
  assert.equal(e.replayModes(p.frames).comparisonFrames.length,2);
});
test('地图使用跨帧的固定坐标投影，只画已有几何，拒绝无效多边形',()=>{
  const ctx=context();
  const point=(lon,lat)=>({geometry:{type:'Point',coordinates:[lon,lat]},properties:{}});
  const line={geometry:{type:'LineString',coordinates:[[0,0],[.2,.2]]},properties:{style:{lineColor:'#55aa99'}}};
  const bad={geometry:{type:'Polygon',coordinates:[[[0,0],[1,0],[1,1]]]},properties:{}};
  const a=run('a',{elapsed:1},{result:{features:[point(0,0),line,bad]}}),b=run('b',{elapsed:2},{result:{features:[point(.5,.5),line]}});
  const h=e.capture(e.capture(null,lab(a,null,ctx),ctx),lab(b,null,ctx),ctx),before=structuredClone(h.frames);
  const map=e.mapProjection(h.frames,{lon:0,lat:0},[{id:'landmark',geometry:{coordinates:[.1,.1]},properties:{name:'假设参照'}}]);
  assert.equal(map.frames[0].skipped,1);
  assert.equal(map.frames[0].features.length,2);assert.equal(map.frames[1].features.length,2);
  assert.deepEqual(map.frames[0].features[0].point,map.source);
  assert.notDeepEqual(map.frames[0].features[0].point,map.frames[1].features[0].point);
  assert.equal(map.frames[0].features[1].path,map.frames[1].features[1].path);
  assert.deepEqual(h.frames,before);
  assert.equal(e.mapProjection(h.frames,{lon:null,lat:0}),null);
});
test('河流浓度剖面使用原有点、共同距离浓度轴，无效或混合单位不画共用剖面',()=>{
  const ctx=context(river);
  const first=run('a',{time:10},{model:river,result:{river:{range:20,profile:[{distance:0,concentration:0},{distance:10,concentration:2},{distance:20,concentration:1}]}}});
  const next=run('b',{time:20},{model:river,result:{maximum:3,river:{range:30,profile:[{distance:0,concentration:0},{distance:10,concentration:1},{distance:30,concentration:3}]}}});
  const h=e.capture(e.capture(null,lab(first,null,ctx),ctx),lab(next,null,ctx),ctx);
  const plot=e.riverProjection(h.frames);
  assert.equal(plot.range,30);assert.equal(plot.unit,'mg/L');assert.ok(plot.upper>3);
  assert.equal(plot.frames[0].profile.length,3);
  assert.equal(plot.frames[0].profile[1].x,plot.frames[1].profile[1].x);
  assert.equal(plot.frames[0].profile.at(-1).x,2/3);
  assert.equal(e.riverProjection([{...h.frames[0],result:{...h.frames[0].result,river:{range:20,profile:[{distance:0,concentration:0},{distance:0,concentration:1}]}}}]),null);
});
test('播放器只前进到已有帧并在最后停止；再次播放从起点开始',()=>{
  assert.equal(e.playStart(2,3),0);assert.equal(e.playStart(1,3),1);assert.equal(e.playStart(0,1),0);
  assert.deepEqual(e.nextFrame(0,3),{index:1,done:false});
  assert.deepEqual(e.nextFrame(1,3),{index:2,done:true});
  assert.deepEqual(e.nextFrame(2,3),{index:2,done:true});
  assert.deepEqual(e.nextFrame(0,1),{index:0,done:true});
});
