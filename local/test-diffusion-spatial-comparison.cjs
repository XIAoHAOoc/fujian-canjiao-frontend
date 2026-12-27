const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./diffusion-spatial-comparison.cjs');
const replay=require('./diffusion-replay.cjs');
const model='本地高斯烟团',river='河流一维对流扩散';
const scenario={lon:116,lat:24};
const triangle={geometry:{type:'Polygon',coordinates:[[[116,24],[116.01,24],[116.01,24.01],[116,24]]]},properties:{style:{outline:false,fillColor:'#ffa244'}}};
const line={id:'contour',geometry:{type:'LineString',coordinates:[[116,24],[116.01,24.01]]},properties:{style:{lineColor:'#ffaa44'}}};
const frame=(id,patch={},result={})=>{
  const parameters={elapsed:60,level:1,control:2,...patch};
  return {id,parameters,result:{id,input:{model,mapping:{level:parameters.level}},source:{model:'fixture',version:'v1'},version:'v1',unit:'mg/m³',maximum:4,
    bearing:30,features:[triangle,line],...result}};
};
const base=frame('base'),candidate=frame('new',{control:3},{bearing:60,maximum:5});
const landmark=(id='place',patch={})=>({id,geometry:{type:'Point',coordinates:[116.02,24.01]},properties:{name:'教学参照',description:'课堂位置'},...patch});
const record=(id='sample',patch={})=>({id,version:2,pointId:'p',point:'采样点',parameter:'项目',unit:'mg/L',value:1.23,
 measuredAt:'2025-01-02T00:00:00Z',source:'原始记录',quality:'accepted',lon:116.02,lat:24.01,...patch});
const baseline=(id='older',patch={})=>record(id,{phase:'initial',configVersion:1,measuredAt:'2025-01-01T00:00:00Z',...patch});

test('只允许不同的已保存ID且同模型、源版本、计算版本、单位和课堂阈值的快照',()=>{
  assert.equal(e.compatible(base,candidate),true);
  for(const other of [base,frame('threshold',{level:2}),frame('unit',{}, {unit:'mg/L'}),frame('version',{}, {version:'v2'}),
    frame('source',{}, {source:{model:'fixture',version:'v2'}}),frame('bad',{}, {features:null}),frame('invalid',{elapsed:0})])
    assert.equal(e.compatible(base,other),false);
  assert.equal(e.compatible(null,candidate),false);
});
test('选项只列出唯一且同口径的另一帧，拒绝重复或已撤出范围的ID',()=>{
  const different=frame('threshold',{level:2});
  assert.deepEqual(e.choices([base,candidate,different],candidate.id).map(f=>f.id),[base.id]);
  assert.deepEqual(e.choices([base,base,candidate],candidate.id),[]);
  assert.deepEqual(e.choices([base,candidate,candidate],candidate.id),[]);
  assert.deepEqual(e.choices([base,candidate],'stale'),[]);
});
test('同坐标课堂参照与原始采样保留独立身份；同坐标原记录聚合、不补造采样位置',()=>{
  const refs=e.references([landmark()],[record(),record('second',{value:2}),record('missing',{lon:null}),record('rejected',{quality:'rejected'})],[baseline()]);
  assert.equal(refs.items.length,2);
  assert.deepEqual(refs.items.map(item=>item.kind),['landmark','sample']);
  assert.notEqual(refs.items[0].key,refs.items[1].key);
  assert.deepEqual(refs.items[0].coordinate,refs.items[1].coordinate);
  assert.equal(refs.items[1].records.length,3);assert.equal(refs.unlocatedCount,1);
  assert.deepEqual(refs.items[1].records.map(item=>item.id).sort(),['older','sample','second']);
});
test('拒绝重复地标标识、无效坐标、冲突监测快照以及独立历史组，不猜同名点位',()=>{
  const refs=e.references([landmark(),landmark(),landmark('bad',{geometry:{coordinates:[181,24]}})],
    [record(),record('conflict'),record('conflict',{value:99}),record('other',{lon:undefined})],
    [baseline('unrelated',{pointId:'not-current'})]);
  assert.equal(refs.points.length,0);
  assert.equal(refs.items.length,1);
  assert.equal(refs.items[0].records[0].id,'sample');assert.equal(refs.unlocatedCount,1);
});
test('重新投影仅复用两组原始几何和同一坐标视野，保留填色角色和原始采样坐标',()=>{
  const initial=structuredClone([base,candidate]);
  const view=e.project(base,candidate,scenario,[landmark()],[record()],[]);
  assert.equal(view.projection.frames.length,2);
  assert.deepEqual(view.projection.frames[0].features.map(f=>f.role),['fill','shape']);
  assert.equal(view.projection.frames[0].features[1].path,view.projection.frames[1].features[1].path);
  assert.deepEqual(view.projection.landmarks[0].point,view.projection.samples[0].point);
  assert.deepEqual([base,candidate],initial);
  assert.equal(e.project(base,frame('different',{level:2}),scenario,[],[],[]),null);
  assert.equal(e.project(base,candidate,{lon:NaN,lat:24},[],[],[]),null);
});
test('河道轴线与阈值段只按求解器原标识分类，网格填色不被当作轮廓',()=>{
  const rframe=(id,features)=>frame(id,{time:60},{input:{model:river,mapping:{level:1}},unit:'mg/L',features,river:{range:100,interval:[0,20]}});
  const axis={...line,id:'river-axis'},threshold={...line,id:'river-threshold'};
  const view=e.project(rframe('r1',[axis,threshold]),rframe('r2',[axis]),scenario,[],[],[]);
  assert.deepEqual(view.projection.frames.map(f=>f.features.map(p=>p.role)),[['river-axis','river-threshold'],['river-axis']]);
  assert.equal(e.featureRole({kind:'area',style:{lineOpacity:0}}),'fill');
  assert.equal(e.featureRole({kind:'line',style:{lineColor:'#ffad42'}}),'shape');
  assert.equal(e.featureRole({kind:'area',featureId:'river-axis'}),'shape');
});
test('无效图形保留跳过计数，不生成替代轮廓；断面距离只消费已提供值',()=>{
  const broken=frame('broken',{}, {features:[{geometry:{type:'Polygon',coordinates:[[[0,0],[1,0],[1,1]]]},properties:{}}]});
  const p=e.project(base,broken,scenario,[landmark('river',{properties:{name:'断面',riverDistance:125}}),landmark('negative',{properties:{name:'负值',riverDistance:-2}})],[],[]);
  assert.equal(p.projection.frames[1].skipped,1);
  assert.equal(p.projection.frames[1].features.length,0);
  assert.deepEqual(p.items.map(row=>row.riverDistance),[125,null]);
});
test('卷帘比例严格分割同一视野，边界不产生负尺寸或中间数值',()=>{
  assert.deepEqual(e.clip(760,50),{divider:380,left:380,right:380,percent:50});
  for(const pct of [-10,0,25,100,120,NaN]){
    const q=e.clip(760,pct);
    assert.equal(q.left+q.right,760);assert.ok(q.left>=0&&q.right>=0);
  }
  assert.deepEqual(e.clip(760,100),{divider:760,left:760,right:0,percent:100});
});
test('位置选择独立于图层比例，隐藏或撤回采样资料不再显示旧记录',()=>{
  const refs=e.references([landmark()],[record()],[]);
  const [point,sample]=refs.items;
  assert.equal(e.selectedReference(refs.items,point.key,false),point);
  assert.equal(e.selectedReference(refs.items,sample.key,true),sample);
  assert.equal(e.selectedReference(refs.items,sample.key,false),null);
  assert.equal(e.selectedReference([point],sample.key,true),null);
  assert.equal(e.selectedReference(refs.items,'invalid',true),null);
});
test('直线测距及方位采用原始地理坐标；同点、极点、反经线和最小夹角有明确定义',()=>{
  assert.deepEqual(e.sourceRelation([116,24],[116,24]),{distance:0,bearing:null});
  const east=e.sourceRelation([0,0],[1,0]),north=e.sourceRelation([0,0],[0,1]),wrap=e.sourceRelation([179,0],[-179,0]);
  assert.ok(Math.abs(east.distance-111195)<1);assert.equal(east.bearing,90);assert.equal(north.bearing,0);
  assert.equal(wrap.bearing,90);assert.ok(Math.abs(wrap.distance-222390)<1);
  assert.equal(e.sourceRelation([0,0],[180,0]).bearing,null);assert.equal(e.sourceRelation([0,90],[0,89]).bearing,null);
  assert.equal(e.sourceRelation([181,0],[0,0]),null);
  assert.equal(e.directionDifference(350,10),20);assert.equal(e.directionDifference(0,180),180);assert.equal(e.directionDifference(null,30),null);
});
test('从个人保存回放取得两组快照，其他账号和教师对照不进入空间候选',()=>{
  const ctx={studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'scene',phase:'middle',model,fieldKeys:Object.keys(base.parameters)};
  const lab=(f,patch={})=>({id:'lab',studentId:'s',eventId:'e',configId:'c',configVersion:1,scenarioId:'scene',phase:'middle',
    input:{legacy:false,parameters:f.parameters},result:f.result,...patch});
  const history=replay.capture(replay.capture(null,lab(base),ctx),lab(candidate,{teacherComparison:frame('teacher')}),ctx);
  assert.deepEqual(e.choices(history.frames,candidate.id).map(f=>f.id),[base.id]);
  assert.deepEqual(e.choices(replay.capture(history,lab(candidate,{studentId:'other'}),ctx).frames,candidate.id),[]);
});
