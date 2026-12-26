const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-monitoring-placement.cjs');
const point=(id,lon=116.1,lat=24,name='参照'+id,extra={})=>({id,geometry:{type:'Point',coordinates:[lon,lat]},properties:{name,kind:'课堂参照',...extra}});
const frame=(id='saved',patch={})=>({id,parameters:{elapsed:60,level:1,control:2},result:{id,input:{model:'本地高斯烟团',mapping:{level:1}},source:{model:'fixture',version:'v1'},version:'v1',unit:'mg/m³',maximum:4,features:[],bearing:90,...patch}});
const record=(id,patch={})=>({id,version:2,pointId:'p-a',point:'参照a',parameter:'项目 A',unit:'mg/L',value:2,measuredAt:'2025-01-01T03:00:00Z',source:'教学资料',quality:'accepted',lon:116.1,lat:24,...patch});
const baseline=(id,patch={})=>record(id,{phase:'initial',configVersion:1,measuredAt:'2025-01-01T00:00:00Z',value:1,...patch});
const plan=(id,patch={})=>({id,name:'参照a',lon:116.1,lat:24,parameter:'项目 A',unit:'mg/L',method:'采集',frequencyMinutes:20,...patch});
const fixture=(patch={})=>({scenario:{lon:116,lat:24},frame:frame(),landmarks:[point('a'),point('b',116,24.1),point('c',116.2,24)],records:[],baselines:[],referencePoints:[],...patch});
const make=(patch)=>e.catalog(fixture(patch));
const byId=(catalog,id)=>catalog.items.find(item=>item.id===id);
const add=(state,catalog,id,scope='lesson')=>e.add(state,scope,catalog,id);
test('备选位置仅保留原地标，原监测、可比较较早资料与发布布点分别投影，输入不变',()=>{
 const input=fixture({records:[record('actual'),record('another',{pointId:'other',parameter:'项目 B'})],
  baselines:[baseline('earlier'),baseline('wrong-unit',{unit:'µg/L'}),baseline('wrong-project',{parameter:'项目 C'}),
   baseline('later',{measuredAt:'2025-01-01T04:00:00Z'}),baseline('moved',{lon:116.3})],
  referencePoints:[plan('published'),plan('wrong-place',{lat:25}),plan('wrong-name',{name:'其他'})]});
 const before=structuredClone(input),c=e.catalog(input),a=byId(c,'a');
 assert.deepEqual(c.points,input.landmarks);assert.deepEqual(a.current.map(r=>r.id).sort(),['actual','another']);
 assert.deepEqual(a.earlier.map(r=>r.id),['earlier']);assert.deepEqual(a.plans.map(r=>r.id),['published']);
 assert.equal(byId(c,'b').current.length,0);assert.equal(byId(c,'b').plans.length,0);
 assert.deepEqual(input,before);
});
test('不补填坐标或名称，拒绝冲突、质控失败、重复地标标识及重复参考标识',()=>{
 const c=make({landmarks:[point('a'),point('b',116,24.1),point('duplicate',116.2),point('duplicate',116.3),point('invalid',200)],
  records:[record('good'),record('good'),record('none',{lon:null}),record('different',{point:'别名'}),
   record('far',{lon:117}),record('bad',{quality:'rejected'}),record('conflict'),record('conflict',{value:10})],
  baselines:[baseline('unpaired',{pointId:'not-open'})],referencePoints:[plan('good'),plan('duplicated'),plan('duplicated',{method:'其他'})]});
 assert.deepEqual(c.items.map(p=>p.id),['a','b']);assert.deepEqual(byId(c,'a').current.map(r=>r.id),['good']);
 assert.deepEqual(byId(c,'a').earlier,[]);assert.deepEqual(byId(c,'a').plans.map(r=>r.id),['good']);
 const ambiguous=make({landmarks:[point('a'),point('other',116.1,24,'参照a')],records:[record('good')],referencePoints:[plan('p')]});
 assert(ambiguous.items.every(p=>!p.current.length&&!p.plans.length));
});
test('距离、方位与原始模型方向独立，河流仅用原发布沿河距离',()=>{
 const a=byId(make(),'a'),b=byId(make(),'b');
 assert(a.relation.distance>10000&&a.relation.distance<10500);assert(a.modelAngle<1);
 assert.equal(b.relation.bearing,0);assert.equal(b.modelAngle,90);assert.equal(a.riverDistance,null);
 const river=make({frame:frame('river',{river:{}}),landmarks:[point('a',116.1,24,'参照a',{riverDistance:432}),point('b',116,24.1)]});
 assert.equal(byId(river,'a').riverDistance,432);assert.equal(byId(river,'b').riverDistance,null);
 assert.equal(byId(river,'a').modelAngle,null);assert.equal(byId(river,'b').modelAngle,null);
 const origin=byId(make({landmarks:[point('a',116,24)]}),'a');assert.equal(origin.relation.distance,0);assert.equal(origin.relation.bearing,null);assert.equal(origin.modelAngle,null);
});
test('只有有效的保存计算及起点可以建立备选目录',()=>{
 assert.equal(make({frame:null}),null);assert.equal(make({frame:{...frame(),id:'other'}}),null);
 assert.equal(make({frame:frame('invalid',{features:null})}),null);assert.equal(make({scenario:{lon:'116',lat:24}}),null);
 assert.equal(make({scenario:{lon:116,lat:91}}),null);assert.equal(make({frame:frame('bad',{maximum:NaN})}),null);
 assert.deepEqual(make({landmarks:[]}).items,[]);
});
test('最多四个不同的已发布位置，未知、重复、超额操作不修改存档',()=>{
 const c=make({landmarks:['a','b','c','d','e'].map((id,i)=>point(id,116+i/100))});
 const empty=e.fresh('lesson');
 assert.equal(add(empty,c,'missing').notice,'unavailable');assert.equal(empty.items.length,0);
 let s=add(empty,c,'a');assert.equal(s.open,true);assert.equal(s.notice,'added');
 assert.equal(add(s,c,'a').notice,'duplicate');assert.equal(s.items.length,1);
 for(const id of ['b','c','d'])s=add(s,c,id);
 assert.equal(add(s,c,'e').notice,'full');assert.equal(s.items.length,e.MAX_POINTS);
 assert.deepEqual(e.setOpen(e.setOpen(s,'lesson',false),'lesson',true).items,s.items);
});
test('跨个人范围不显示、不选用、不编辑上一范围备选',()=>{
 const c=make(),s=e.edit(add(e.fresh('lesson'),c,'a'),'lesson','a','个人笔记');
 assert.deepEqual(e.view(s,'other',c),[]);assert.equal(e.resolve(s,'other',c,'a',true),null);
 assert.deepEqual(e.edit(s,'other','a','其他').items,[]);
 const other=add(s,c,'a','other');assert.equal(other.scope,'other');assert.equal(other.items[0].note,'');
 assert.equal(s.items[0].note,'个人笔记');
});
test('地标身份或坐标改变时保留笔记，但不显示旧资料、不允许重合并和正式选用',()=>{
 const c=make(),s=e.edit(add(e.fresh('lesson'),c,'a'),'lesson','a','旧位置观察');
 const changed=make({landmarks:[point('a',116.2,24),point('b',116,24.1)]});
 const [row]=e.view(s,'lesson',changed);assert.equal(row.point,null);assert.equal(row.reviewed,false);
 assert.equal(row.item.note,'旧位置观察');assert.equal(e.resolve(s,'lesson',changed,'a',true),null);
 assert.deepEqual(e.recheck(s,'lesson',changed,'a'),s);assert.equal(add(s,changed,'a').notice,'duplicate');
 const replacement=add(e.remove(s,'lesson','a'),changed,'a');assert.equal(e.view(replacement,'lesson',changed)[0].reviewed,true);
 assert.equal(replacement.items[0].note,'');assert.equal(e.view(s,'lesson',make({landmarks:[]}))[0].point,null);
});
test('本次计算更新后笔记不变，必须明确复核才能选用，不因编辑而自动复核',()=>{
 const c=make(),s=e.edit(add(e.fresh('lesson'),c,'a'),'lesson','a','个人观察');
 const next=make({frame:frame('next',{maximum:7})});
 assert.equal(e.view(s,'lesson',next)[0].reviewed,false);assert.equal(e.resolve(s,'lesson',next,'a',true),null);
 assert.equal(e.view(e.edit(s,'lesson','a','新笔记'),'lesson',next)[0].reviewed,false);
 const reviewed=e.recheck(s,'lesson',next,'a');assert.equal(reviewed.items[0].note,'个人观察');
 assert.equal(e.view(reviewed,'lesson',next)[0].reviewed,true);
 assert.deepEqual(e.resolve(reviewed,'lesson',next,'a',true),point('a'));
 assert.equal(e.resolve(reviewed,'lesson',c,'a',true),null);
});
test('正式选用严格依赖当前有效目录、可写权限和明确选择，只返回实际地标',()=>{
 const c=make(),s=add(e.fresh('lesson'),c,'a');
 for(const guard of [false,null,undefined,1])assert.equal(e.resolve(s,'lesson',c,'a',guard),null);
 assert.equal(e.resolve(s,'lesson',null,'a',true),null);
 assert.equal(e.resolve(s,'lesson',c,'b',true),null);
 assert.deepEqual(e.resolve(s,'lesson',c,'a',true),point('a'));
 assert.equal(Object.hasOwn(e.resolve(s,'lesson',c,'a',true),'reason'),false);
});
test('备选间距离只计算有效位置的唯一两两组合，包括同坐标，不推断覆盖',()=>{
 const c=make({landmarks:[point('a'),point('b',116,24.1),point('c',116.1,24)]});
 let s=e.fresh('lesson');for(const id of ['a','b','c'])s=add(s,c,id);
 const rows=e.view(s,'lesson',c),pairs=e.spacing(rows);
 assert.deepEqual(pairs.map(p=>[p.first,p.second]),[['a','b'],['a','c'],['b','c']]);
 assert.equal(pairs[1].distance,0);assert.equal(pairs[0].distance,pairs[2].distance);
 assert(e.spacing(e.view(s,'lesson',make({landmarks:[point('a'),point('b',116,24.1)]}))).length===1);
 assert.deepEqual(e.spacing(e.view(s,'other',c)),[]);
});
test('个人笔记长度有限、非文本不写入，删除只影响该备选',()=>{
 const c=make(),s=add(add(e.fresh('lesson'),c,'a'),c,'b');
 const note=e.edit(s,'lesson','a','字'.repeat(e.MAX_NOTE+3));
 assert.equal(note.items[0].note.length,e.MAX_NOTE);assert.equal(s.items[0].note,'');
 assert.deepEqual(e.edit(note,'lesson','a',null),note);
 assert.deepEqual(e.remove(note,'lesson','a').items.map(item=>item.id),['b']);
});
