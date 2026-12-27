const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-resource-run-comparison.cjs');
const r=require('./student-resource-comparison.cjs');
const p=require('./student-monitoring-placement.cjs');
const g=require('./student-model-sample-comparison.cjs');
const scope='s:case:phase:version:lab',scenario={lon:119,lat:26};
const rectangle=(x1,y1,x2,y2)=>({type:'Polygon',coordinates:[[[x1,y1],[x2,y1],[x2,y2],[x1,y2],[x1,y1]]]});
const coverage=rectangle(119,26,119.04,26.04),area=rectangle(119.01,26.01,119.02,26.02);
const tile=(id,geometry=area)=>({geometry,properties:{style:{fillColor:'#ff762f'},data:{'模型记录':id,'阈值（mg/m³）':'1','绘图版本':'grid-threshold-fill-1.0','范围类别':'本次模型输出的网格内超阈值区域'}}});
const gas=(id,values={},patch={})=>{
  const parameters={level:1,wind:2,windFrom:90,...values};
  return {id,parameters,result:{id,input:{model:'本地高斯烟羽',mode:'calculation',mapping:{level:parameters.level}},source:{model:'gas',version:'v1'},version:'v1',unit:'mg/m³',maximum:4,coverage,features:[tile(id)],...patch}};
};
const point=(id,lon,lat,extra={})=>({id,geometry:{type:'Point',coordinates:[lon,lat]},properties:{name:'课堂'+id,...extra}});
const a=point('a',119.015,26.015,{riverDistance:20}),b=point('b',119.025,26.025,{riverDistance:60}),c=point('c',119.05,26.05),landmarks=[a,b,c];
const resource=(id,patch={})=>({id,name:'资源'+id,available:5,unit:'箱',source:'冻结课堂资料',version:1,recordVersion:null,lon:119.015,lat:26.015,landmarkId:'a',location:'原登记a',...patch});
const resources=[resource('r1'),resource('r2',{lon:119.025,lat:26.025,landmarkId:'b'}),resource('r3',{lon:null,lat:null}),resource('r4',{lon:119.05,lat:26.05,landmarkId:'c'})];
function fixture(frames=[gas('old'),gas('now')],options={}){
  const frame=frames.at(-1),scene=options.scenario??scenario,points=options.landmarks??landmarks,list=options.resources??resources;
  const placement=p.catalog({scenario:scene,frame,landmarks:points,records:[],baselines:[],referencePoints:[]});
  const catalog=r.catalog({scenario:scene,frame,resources:list,landmarks:points,placementCatalog:placement,targetIds:options.targetIds??['a','b']});
  return {frames,frame,scene,catalog,data:e.catalog(frames,frame.id,catalog)};
}
const open=d=>e.setOpen(e.fresh(scope),scope,d,true);
const choose=(s,d,id)=>r.selectResource(s,scope,d.catalog,d.catalog.items.find(row=>row.id===id).token);
const qty=(s,d,key,id,value)=>r.changeQuantity(s,scope,d.catalog,key,d.catalog.items.find(row=>row.id===id).token,value);
const target=(s,d,id)=>r.selectTarget(s,scope,d.catalog,d.catalog.targets.find(row=>row.id===id).token);
const build=(d,s,refs=open(d.data).runRefs,who=scope)=>e.build(d.data,refs,d.catalog,s,who,d.scene);
const byId=v=>Object.fromEntries(v.rows.map(row=>[row.id,row.cells.map(cell=>cell.status)]));
const river=(id,interval=[10,50],patch={})=>({id,parameters:{level:2,time:300},result:{id,input:{model:'河流一维对流扩散',mode:'calculation',mapping:{level:2}},source:{model:'river',version:'v1'},version:'v1',unit:'mg/L',maximum:3,features:[{id:'river-axis',geometry:{type:'LineString',coordinates:[[119,26],[119.04,26.04]]}},...(interval?[{id:'river-threshold',geometry:{type:'LineString',coordinates:[[119.01,26.01],[119.02,26.02]]}}]:[])],river:{range:100,interval},...patch}});

test('只列现有资源试选有效正用量及正在浏览的资源，未填、0、超量和无坐标严格区分',()=>{
  const f=fixture();let s=r.fresh(scope);
  s=qty(s,f,'A','r1','2');s=qty(s,f,'B','r2','6');s=qty(s,f,'A','r3','1');s=qty(s,f,'B','r4','0');s=choose(s,f,'r2');
  const v=build(f,s);
  assert.deepEqual(v.rows.map(row=>row.id),['r1','r2','r3']);
  assert.deepEqual(v.rows[0].A,{status:'valid',milli:2000,included:true});
  assert.deepEqual(v.rows[1].B,{status:'excess',milli:null,included:false});
  assert.deepEqual(v.rows[2].cells.map(cell=>cell.status),['unavailable','unavailable']);
  assert.equal(v.rows[2].position,null);
  assert.deepEqual(v.projection.resources.map(row=>row.id),['r1','r2']);
  assert.equal(v.selectedId,'r2');
  assert.equal(v.rows.some(row=>row.id==='r4'),false);
});
test('气体逐次使用原网格和原填色，和本次类别不同才标变化，量和来源不变',()=>{
  const f=fixture([gas('old',{wind:3}),gas('now',{}, {features:[tile('now',rectangle(119.02,26.02,119.03,26.03))]})]);
  let s=qty(qty(qty(r.fresh(scope),f,'A','r1','2'),f,'B','r2','1'),f,'B','r4','1');
  s=target(s,f,'a');const before=structuredClone({f,s}),v=build(f,s);
  assert.deepEqual(byId(v),{r1:['in-range','in-domain'],r2:['in-domain','in-range'],r4:['outside-domain','outside-domain']});
  assert.equal(v.rows[0].cells[0].change,'changed');assert.equal(v.rows[2].cells[0].change,'same');
  assert.deepEqual(v.target.cells.map(c=>c.status),['in-range','in-domain']);assert.equal(v.target.cells[0].change,'changed');
  assert.equal(v.rows[0].resource.source,'冻结课堂资料');assert.match(v.rows[0].cells[0].reason,/原发布资源坐标/);assert.equal(v.rows[0].cells[0].entry,undefined);
  assert.deepEqual(v.frames[0].changes,[{key:'wind',before:3,after:2}]);
  assert.deepEqual({f,s},before);
  assert.equal(e.filter(v.rows,'changed','').length,2);assert.equal(e.filter(v.rows,'all','r4').length,1);
});
test('所有可绘制快照共用视野及原位置，不同坐标图层和原边界不混为采样',()=>{
  const f=fixture([gas('old',{wind:3}),gas('now',{}, {features:[tile('now',rectangle(119.02,26.02,119.03,26.03))]})]);
  const s=target(qty(qty(r.fresh(scope),f,'A','r1','1'),f,'B','r2','1'),f,'a');
  const v=build(f,s),projection=v.projection;
  assert.equal(projection.frames.length,2);
  assert.deepEqual(projection.landmarks.map(p=>p.id),['a']);assert.deepEqual(projection.resources.map(p=>p.id),['r1','r2']);
  assert.equal(projection.samples,undefined);assert.deepEqual(projection.resources[0].point,projection.landmarks[0].point);
  const outlines=projection.frames.map(frame=>frame.features.find(feature=>feature.featureId==='student-original-coverage-outline').path);
  assert.equal(outlines[0],outlines[1]);
  assert.equal(f.frames.some(frame=>frame.result.features.some(feature=>feature.id==='student-original-coverage-outline')),false);
});
test('无填色、缺失边界与失效图层不补画，不声称类别变化',()=>{
  const f=fixture([gas('empty',{}, {maximum:0.2,features:[]}),gas('missing',{}, {features:[]}),gas('now',{}, {coverage:null})]);
  const state=e.selectRun(open(f.data),scope,f.data,'empty',true),s=qty(r.fresh(scope),f,'A','r1','1');
  const v=build(f,s,state.runRefs);
  assert.deepEqual(byId(v),{r1:['no-fill','unavailable','unavailable']});
  assert.deepEqual(v.rows[0].cells.map(c=>c.change),['unavailable','unavailable','current']);
  assert.deepEqual(v.projection.frames.map(x=>x.id),['empty']);
  assert.deepEqual(v.overview,{changed:0,unavailable:1});assert.equal(e.filter(v.rows,'unavailable','原登记a').length,1);
});
test('跨反经线共同视野拒绝绘制但保留已核对空间类别',()=>{
  const far=resource('far',{lon:-179,lat:26,landmarkId:null});
  const f=fixture(undefined,{resources:[far]});
  const v=build(f,r.fresh(scope));
  assert.equal(v.projection,null);assert.deepEqual(byId(v),{far:['outside-domain','outside-domain']});
});
test('河流必须明确唯一地标关联且坐标完全一致，禁止按名称、近似或无坐标推断断面',()=>{
  const list=[resource('match'),resource('not-linked',{landmarkId:null}),resource('near',{lon:119.015001}),resource('none',{lon:null,lat:null}),resource('outside',{lon:119.025,lat:26.025,landmarkId:'b'})];
  const f=fixture([river('old'),river('now',[50,80])],{resources:list});
  let s=r.fresh(scope);for(const item of list)s=qty(s,f,'A',item.id,'1');
  s=target(s,f,'b');const v=build(f,s);
  assert.deepEqual(byId(v),{match:['in-range','in-domain'],'not-linked':['unavailable','unavailable'],near:['unavailable','unavailable'],none:['unavailable','unavailable'],outside:['in-domain','in-range']});
  assert.deepEqual(v.target.cells.map(c=>c.status),['in-domain','in-range']);assert.equal(v.rows[0].cells[0].distance,20);
  const duplicate=g.compareResourceLocations(river('old'),[list[0]],[a,{...a}]);assert.equal(duplicate.rows[0].status,'unavailable');
});
test('历史口径、当前帧身份、默认最近选择及最多三次限制复用原回放校验',()=>{
  const frames=[gas('a'),gas('b'),gas('c'),gas('d'),gas('bad',{level:2}),gas('version',{}, {version:'v2'}),gas('now')],f=fixture(frames);
  let s=open(f.data);assert.deepEqual(s.runRefs.map(x=>x.id),['d']);
  for(const id of ['a','b','c','bad','version','now'])s=e.selectRun(s,scope,f.data,id,true);
  assert.deepEqual(s.runRefs.map(x=>x.id),['a','b','d']);
  assert.deepEqual(build(f,r.fresh(scope),s.runRefs).frames.map(x=>x.frame.id),['a','b','d','now']);
  for(const id of ['a','b','d'])s=e.selectRun(s,scope,f.data,id,false);
  assert.deepEqual(build(f,r.fresh(scope),s.runRefs).frames.map(x=>x.frame.id),['now']);
  assert.equal(e.catalog(frames,'a',f.catalog),null);assert.equal(e.catalog(frames,'now',{...f.catalog,frameToken:'stale'}),null);
});
test('仅当前选中历史可切换地图；退出历史选择或原帧身份变更回到本次，不替换旧记录',()=>{
  const f=fixture([gas('one'),gas('two'),gas('now')]);let s=open(f.data);
  assert.equal(e.selectMap(s,scope,f.data,'one'),s);
  s=e.selectMap(s,scope,f.data,'two');assert.equal(s.mapRef.id,'two');
  const deselected=e.selectRun(s,scope,f.data,'two',false);assert.equal(deselected.mapRef,null);
  assert.deepEqual(deselected.runRefs,[]);
  const modified=fixture([gas('two',{wind:7}),gas('new')]);
  const n=e.reconcile(s,scope,modified.data);assert.equal(n.mapRef,null);assert.deepEqual(n.runRefs,[]);
  assert.equal(e.reconcile(s,scope,null),s);assert.deepEqual(e.reconcile(s,'other',null),e.fresh('other'));
});
test('目录内部原地图内容被改变时拒绝旧快照，不将失效历史静默视为当前',()=>{
  const f=fixture();const refs=open(f.data).runRefs,s=r.fresh(scope);
  f.frames[0].result.features[0].geometry=rectangle(119.03,26.03,119.04,26.04);
  assert.equal(build(f,s,refs),null);assert.ok(build(f,s,[]));
  f.frame.result.coverage=rectangle(119,26,119.05,26.05);
  assert.equal(build(f,s,[]),null);
});
test('资源版本与身份改变不继承旧试选用量，不显示失效目标或原浏览资料',()=>{
  const base=fixture();let s=qty(qty(r.fresh(scope),base,'A','r1','1'),base,'B','r2','2');s=choose(s,base,'r1');s=target(s,base,'a');
  const next=fixture([gas('old'),gas('new')],{resources:[resource('r1',{version:2,source:'新版本'}),resources[1]],landmarks:[point('a',119.017,26.017),b]});
  const v=build(next,s);
  assert.deepEqual(v.rows.map(x=>x.id),['r2']);assert.equal(v.selectedId,'');assert.equal(v.target,null);assert.equal(v.targetMissing,true);
  assert.equal(s.plans.A.rows.length,1);assert.equal(v.rows[0].B.milli,2000);
  const other=build(base,s,open(base.data).runRefs,'other');
  assert.equal(other.rows[0].A.status,'blank');assert.equal(other.target,null);
});
test('重复、伪造或原资源属性变动的缓存行不进入联动；不影响原方案状态',()=>{
  const f=fixture();let s=qty(qty(r.fresh(scope),f,'A','r1','1'),f,'A','r2','2');
  f.catalog.items[0].resource={...f.catalog.items[0].resource,lon:119.035};
  const v=build(f,s);assert.deepEqual(v.rows.map(row=>row.id),['r2']);
  f.catalog.items.push({...f.catalog.items[1]});assert.deepEqual(build(f,s).rows,[]);
  assert.equal(s.plans.A.rows.length,2);
});
test('真实课堂河流计算复用原发布地标并与原断面判读一致',()=>{
  const classroom=require('./classroom-river.cjs'),params=classroom.defaults(1,{offsetMinutes:20}).values;
  const make=(id,time)=>{const parameters={...params,time};return {id,parameters,result:classroom.calculate(classroom.scenario,parameters,id)};};
  const section=classroom.scenario.landmarks[0],position=section.geometry.coordinates;
  const list=[resource('real',{lon:position[0],lat:position[1],landmarkId:section.id})];
  const f=fixture([make('a',600),make('b',1200)],{scenario:classroom.scenario,landmarks:classroom.scenario.landmarks,resources:list,targetIds:[section.id]});
  const v=build(f,target(qty(r.fresh(scope),f,'A','real','1'),f,section.id));
  assert.equal(v.projection.frames.length,2);
  for(const [i,cell] of v.rows[0].cells.entries()){
    const expected=classroom.classify(section.properties.riverDistance,f.frames[i].result);
    assert.equal(cell.status,expected==='inside'?'in-range':expected==='outside'?(f.frames[i].result.river.interval?'in-domain':'no-fill'):'unavailable');
    assert.equal(v.target.cells[i].status,cell.status);
  }
});

test('真实高斯烟团保存结果保留各次模型时长及固定原资源坐标',()=>{
  const {calculatePuff}=require('./classroom-puff.cjs'),{concentrationFill}=require('./diffusion-display.cjs');
  const scene={lon:119.3,lat:26.08};
  const make=(id,elapsed)=>{
    const parameters={mass:2,elapsed,wind:2,sigmaX:50,sigmaY:40,sigmaZ:20,height:0,level:1};
    const output=calculatePuff(parameters,scene,90),grid=output.grid,filled=concentrationFill(grid,parameters.level,{id});
    const centre=grid.find(point=>point.x===output.centreDistance&&point.y===0);
    return {centre,frame:{id,parameters,result:{id,input:{model:'本地高斯烟团',mode:'calculation',mapping:{level:parameters.level}},
      source:{model:'gaussian-puff',version:output.version},version:output.version,unit:output.unit,maximum:output.maximum,features:filled.features,clipped:filled.clipped,
      coverage:{type:'Polygon',coordinates:[[grid[0],grid[40],grid.at(-1),grid.at(-41),grid[0]].map(p=>[p.lon,p.lat])]}}}};
  };
  const earlier=make('puff-a',120),now=make('puff-b',180);
  const item=resource('puff-test',{lon:now.centre.lon,lat:now.centre.lat,landmarkId:null});
  const f=fixture([earlier.frame,now.frame],{scenario:scene,landmarks:[],resources:[item],targetIds:[]});
  const view=build(f,qty(r.fresh(scope),f,'A','puff-test','1'));
  assert.deepEqual(view.frames.map(row=>row.summary.time.seconds),[120,180]);
  assert.deepEqual(view.rows[0].position,[item.lon,item.lat]);
  assert.equal(view.projection.frames.length,2);assert.equal(view.projection.resources.length,1);
  assert.ok(view.frames[0].changes.some(change=>change.key==='elapsed'&&change.before===120&&change.after===180));
});
