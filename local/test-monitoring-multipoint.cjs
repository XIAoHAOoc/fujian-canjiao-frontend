const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./monitoring-multipoint.cjs');
const plot=require('./monitoring-explorer.cjs').plot;
const current=(id,patch={})=>({id,version:1,pointId:'p1',point:'一',parameter:'项目',unit:'mg/L',value:12,
  measuredAt:'2025-01-01T03:00:00Z',quality:'accepted',source:'教学原始记录',lon:118,lat:25,...patch});
const second=(id,patch={})=>current(id,{pointId:'p2',point:'二',lon:119,value:16,...patch});
const entries=group=>group.points.flatMap(point=>point.entries);
test('只按相同项目、原始单位及稳定标识聚合本阶段多个点位，不按点名猜测',()=>{
  const rows=[current('a'),second('b',{point:'一'}),current('a2',{measuredAt:'2025-01-01T04:00:00Z'}),
    second('different-unit',{unit:'μg/L'}),second('different-param',{parameter:'另一项目'}),second('unlinked',{pointId:null})];
  const before=structuredClone(rows),groups=e.project(rows);
  assert.equal(groups.length,1);
  assert.deepEqual(groups[0].points.map(p=>p.id).sort(),['p1','p2']);
  assert.deepEqual(entries(groups[0]).map(r=>r.id).sort(),['a','a2','b']);
  assert.deepEqual(rows,before);
  assert.deepEqual(e.project([current('a'),current('b')]),[]);
});
test('精确重复只收一条；同记录 ID 的冲突版本、时间、内容、质控失败全部排除',()=>{
  const group=e.project([current('a'),current('a'),second('b'),current('x'),current('x',{version:2}),
    current('time'),current('time',{measuredAt:'2025-01-01T04:00:00Z'}),
    current('value'),current('value',{value:5}),current('bad'),current('bad',{quality:'rejected'}),
    current('no-point'),current('no-point',{pointId:undefined}),current('nan',{value:NaN}),current('date',{measuredAt:'invalid'})])[0];
  assert.deepEqual(entries(group).map(r=>r.id).sort(),['a','b']);
  assert.deepEqual(e.project([current('a'),second('b'),second('b',{source:'其他来源'})]),[]);
});
test('学生可自主叠加最多四个唯一有效点位，取消选择不变更原记录',()=>{
  const group=e.project(Array.from({length:6},(_,i)=>current('id'+i,{pointId:'p'+i})))[0];
  let selected=[];
  for(let i=0;i<6;i++)selected=e.toggle(group,selected,'p'+i);
  assert.deepEqual(selected,['p0','p1','p2','p3']);
  assert.deepEqual(e.toggle(group,['missing','p0','p0'],'p1'),['p0','p1']);
  selected=e.toggle(group,selected,'p1');
  assert.deepEqual(e.toggle(group,selected,'p4'),['p0','p2','p3','p4']);
  assert.equal(e.selected(group,['p1','p1','missing','p2','p3','p4','p5']).length,4);
});
test('叠加散点使用真实采样间距和公共数值轴，不补造记录',()=>{
  const group=e.project([current('a',{value:8}),second('b',{value:12,measuredAt:'2025-01-01T04:00:00Z'}),
    current('c',{value:16,measuredAt:'2025-01-01T07:00:00Z'})])[0];
  const rows=entries(group),chart=plot(rows),a=chart.points.find(p=>p.key===rows.find(i=>i.id==='a').key),
    b=chart.points.find(p=>p.key===rows.find(i=>i.id==='b').key),c=chart.points.find(p=>p.key===rows.find(i=>i.id==='c').key);
  assert.equal(chart.points.length,3);
  assert.deepEqual([a.x,b.x,c.x],[0,.25,1]);
  assert.deepEqual([a.y,b.y,c.y],[1,.5,0]);
});
test('只允许同实际时刻、同项目、原始单位、不同点位及明确不同坐标的原始数值差',()=>{
  const a=entries(e.project([current('a'),second('b')])[0]).find(row=>row.id==='a');
  const b=entries(e.project([current('a'),second('b',{measuredAt:'2025-01-01T11:00:00+08:00'})])[0]).find(row=>row.id==='b');
  assert.deepEqual(e.compare(a,b),{kind:'comparable',delta:4,unit:'mg/L'});
  assert.deepEqual(e.compare(b,a),{kind:'comparable',delta:-4,unit:'mg/L'});
  assert.equal(e.compare(a,{...b,value:12}).delta,0);
  for(const [patch,kind] of [
    [{pointId:a.pointId},'same-point'],[{id:a.id},'same-point'],[{pointId:null},'same-point'],
    [{kind:'baseline'},'same-point'],[{parameter:'其他'},'different-series'],[{unit:'μg/L'},'different-series'],
    [{time:a.time+1},'different-time'],[{lon:a.lon,lat:a.lat},'position'],[{lon:null},'position'],[{lon:181},'position']
  ])assert.equal(e.compare(a,{...b,...patch}).kind,kind);
  assert.equal(e.compare({...a,value:-Number.MAX_VALUE},{...b,value:Number.MAX_VALUE}).kind,'unavailable');
  assert.equal(e.compare(null,b).kind,'incomplete');
});
test('取消点位、快照更新和冲突隐藏旧选择，不继承修改后的相同记录标识',()=>{
  const rows=entries(e.project([current('a'),second('b')])[0]),a=rows.find(row=>row.id==='a'),reference=e.ref(a);
  assert.equal(e.resolve(rows,reference),a);
  for(const patch of [{source:'新来源'},{value:99},{lon:120},{point:'改名'},{version:2},{measuredAt:'2025-01-01T04:00:00Z'}]){
    const revised=entries(e.project([current('a',patch),second('b')])[0]);
    assert.equal(e.resolve(revised,reference),null);
  }
  assert.equal(e.resolve(rows.filter(row=>row.id!=='a'),reference),null);
  assert.equal(e.resolve([a,a],reference),null);
  assert.equal(e.ref(undefined),null);
});
