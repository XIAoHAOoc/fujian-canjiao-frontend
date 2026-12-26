const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./monitoring-explorer.cjs');
const m=require('./monitoring-location.cjs');
const base={id:'sample',version:1,pointId:'p1',point:'教学采样点',parameter:'项目 A',unit:'mg/L',value:12,measuredAt:'2025-01-01T03:00:00Z',quality:'accepted',source:'教学资料',lon:119,lat:26};
const current=(id,props={})=>({...base,id,...props});
const baseline=(id,props={})=>current(id,{phase:'initial',configVersion:1,measuredAt:'2025-01-01T00:00:00Z',value:8,...props});
const entry=(series,id)=>series.flatMap(g=>g.entries).find(r=>r.id===id);
const project=(current=[],baseline=[])=>e.buildSeries(current,baseline).series;
test('采样点地图按记录原始坐标绘制，同坐标分项目逐条保留，移动点位不合并',()=>{
  const series=project([current('a'),current('b',{parameter:'项目 B',unit:'µg/L'}),current('c',{pointId:'p2'}),current('d',{lon:119.2,lat:26.2})],[baseline('old',{lon:118.8,lat:25.8})]);
  const input=structuredClone(series),map=m.locationMap(series);
  assert.equal(map.locations.length,3);
  assert.equal(map.locatedCount,5);
  assert.equal(map.unlocated.length,0);
  const p=map.locations.find(p=>p.lon===119),east=map.locations.find(p=>p.lon===119.2),west=map.locations.find(p=>p.lon===118.8);
  assert.equal(p.records.length,3);assert.equal(new Set(p.records.map(r=>r.seriesId)).size,3);
  assert.equal(east.records[0].id,'d');assert.equal(west.records[0].id,'old');
  assert.ok(west.x<p.x&&p.x<east.x);assert.ok(east.y<p.y&&p.y<west.y);
  assert.deepEqual(series,input);
});
test('无坐标、半坐标、越界、非数值不定位；无标识仍按单独记录保留',()=>{
  const series=project([current('none',{lon:null,lat:null}),current('half',{lat:null}),current('out',{lat:91}),current('string',{lon:'119'}),current('no-id',{pointId:null}),current('valid')]);
  const map=m.locationMap(series);
  assert.equal(map.locatedCount,2);assert.equal(map.locations.length,1);
  assert.deepEqual(map.unlocated.map(r=>r.id).sort(),['half','none','out','string']);
  assert.notEqual(map.locations[0].records[0].seriesId,map.locations[0].records[1].seriesId);
  assert.equal(m.locationMap(project([current('missing',{lon:null})])).bounds,null);
  assert.deepEqual(m.locationMap([]),{locations:[],unlocated:[],bounds:null,locatedCount:0});
});
test('单点及合法经纬度边界均有有限坐标和有效图轴，位置不按显示精度合并',()=>{
  for(const pos of [{lon:0,lat:0},{lon:180,lat:90},{lon:-180,lat:-90}]){
    const map=m.locationMap(project([current('only',pos)]));
    const p=map.locations[0];
    assert.ok(Number.isFinite(p.x)&&p.x>=0&&p.x<=1&&Number.isFinite(p.y)&&p.y>=0&&p.y<=1);
    assert.ok(map.bounds.lon.max>map.bounds.lon.min&&map.bounds.lat.max>map.bounds.lat.min);
  }
  assert.equal(m.locationMap(project([current('a'),current('b',{lon:119.00000001})])).locations.length,2);
});
test('地图只消费已通过判读投影的记录，不恢复质控未通过或冲突快照',()=>{
  const map=m.locationMap(project([current('good'),current('good'),current('bad',{quality:'rejected'}),current('conflict'),current('conflict',{value:42})],[baseline('bad-baseline',{pointId:'not-current'})]));
  assert.equal(map.locatedCount,1);assert.equal(map.locations[0].records[0].id,'good');
});
test('地图点击本阶段记录精确切换对应序列与样本，不保留旧基准',()=>{
  const series=project([current('a'),current('b',{pointId:'p2'}),current('c',{parameter:'项目 B'})]);
  for(const id of ['a','b','c']){
    const r=entry(series,id),selection=m.selectRecord(series,r.key,entry(series,'a').key);
    assert.equal(selection.seriesId,series.find(g=>g.entries.some(t=>t.key===r.key)).id);
    assert.equal(selection.currentKey,r.key);assert.equal(selection.focusKey,r.key);assert.equal(selection.baselineKey,undefined);
  }
  assert.equal(m.selectRecord(series,'stale-key'),null);
});
test('较早采样只配对同标识项目单位且采样时间更晚的本阶段记录',()=>{
  const series=project([current('early',{measuredAt:'2025-01-01T01:00:00Z'}),current('latest',{measuredAt:'2025-01-01T05:00:00Z'}),current('compatible',{measuredAt:'2025-01-01T04:00:00Z'}),current('other',{pointId:'p2'})],[baseline('old',{measuredAt:'2025-01-01T02:00:00Z'}),baseline('future',{measuredAt:'2025-01-01T06:00:00Z'})]);
  const at=id=>entry(series,id).key;
  assert.equal(m.selectRecord(series,at('old'),at('compatible')).currentKey,at('compatible'));
  for(const id of ['early','other']){const s=m.selectRecord(series,at('old'),at(id));assert.equal(s.currentKey,at('latest'));assert.equal(s.baselineKey,at('old'));assert.equal(s.unpaired,false);}
  const unpaired=m.selectRecord(series,at('future'),at('latest'));assert.equal(unpaired.baselineKey,undefined);assert.equal(unpaired.focusKey,at('future'));assert.equal(unpaired.unpaired,true);
});
test('同标识但坐标不同或缺失，明确区分采样位置可核对性',()=>{
  assert.equal(m.positionRelation(current('a'),baseline('b')),'same');
  assert.equal(m.positionRelation(current('a'),baseline('b',{lat:26.00000001})),'different');
  assert.equal(m.positionRelation(current('a'),baseline('b',{lon:null})),'unknown');
  assert.equal(m.positionRelation(current('a'),undefined),'unknown');
});
test('反向定位仅匹配唯一同名同坐标模型参照，不使用参考布点补填坐标',()=>{
  const point=(id,lon=119,lat=26,name=base.point)=>({id,geometry:{type:'Point',coordinates:[lon,lat]},properties:{name}});
  const sample=current('a'),target=point('target');
  assert.equal(m.matchingLandmark(sample,[target,point('different-name',119,26,'别名')]).id,'target');
  assert.equal(m.matchingLandmark(sample,[target,point('duplicate-name')]),null);
  assert.equal(m.matchingLandmark(sample,[point('far',120,26)]),null);
  assert.equal(m.matchingLandmark({...sample,lat:null},[target]),null);
  assert.equal(m.matchingLandmark(sample,[{},null,{geometry:{coordinates:{}},properties:{name:base.point}}]),null);
});
