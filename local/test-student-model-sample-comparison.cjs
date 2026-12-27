const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('./student-model-sample-comparison.cjs');
const samples=require('./student-sampling-overlay.cjs');
const {runModel}=require('./models.cjs');
const {concentrationFill}=require('./diffusion-display.cjs');
const replay=require('./diffusion-replay.cjs');
const rectangle=(x1,y1,x2,y2)=>({type:'Polygon',coordinates:[[[x1,y1],[x2,y1],[x2,y2],[x1,y2],[x1,y1]]]});
const coverage=rectangle(119,26,119.04,26.04);
const area=rectangle(119.01,26.01,119.02,26.02);
const feature=(geometry=area,patch={})=>({geometry,properties:{data:{'模型记录':'saved','阈值（mg/m³）':'1','绘图版本':'grid-threshold-fill-1.0','范围类别':'本次模型输出的网格内超阈值区域',...patch}}});
const line={geometry:{type:'LineString',coordinates:[[119,26],[119.04,26.04]]}};
const gas=(patch={},parameters={level:1,wind:2})=>({id:'saved',parameters,result:{id:'saved',version:'v1',source:{model:'gas',version:'v1'},
  input:{model:'本地高斯烟羽',mode:'calculation',mapping:{level:parameters.level}},unit:'mg/m³',maximum:4,coverage,features:[feature(),line],clipped:false,...patch}});
const raw=(id,lon=119.015,lat=26.015,patch={})=>({id,lon,lat,point:'课堂原采样点',pointId:'P',parameter:'氨氮',unit:'mg/L',value:0.123456789,
  version:1,source:'课堂原记录',measuredAt:'2026-04-03T10:00:00Z',quality:'accepted',...patch});
const data=(frame,records,landmarks=[])=>engine.compare(frame,samples.catalog(records),landmarks);
const byId=result=>Object.fromEntries(result.rows.map(row=>[row.entry.id,row]));
const state=(frame,record=raw('a'),landmarks=[])=>data(frame,[record],landmarks).rows[0]?.status;
const river=(interval=[10,50],patch={})=>({id:'river-run',parameters:{level:2,time:300},result:{id:'river-run',version:'river-v1',source:{model:'river',version:'v1'},input:{model:'河流一维对流扩散',mode:'calculation',mapping:{level:2}},unit:'mg/L',maximum:3,features:[],river:{range:100,interval},...patch}});
const landmark=(id,distance,patch={})=>({id,geometry:{type:'Point',coordinates:[119.015,26.015]},properties:{name:'课堂原采样点',riverDistance:distance},...patch});

test('原气体计算区分填色、网格内未落入及网格外；不更改原采样值或原图层',()=>{
  const records=[raw('inside'),raw('inside-other',119.015,26.015,{parameter:'pH',unit:'无量纲',value:7}),raw('edge',119.01,26.02),raw('not-filled',119.03,26.03),raw('outside',119.05,26.05),raw('domain-edge',119,26)];
  const frame=gas(),before=structuredClone({frame,records});
  const result=data(frame,records),rows=byId(result);
  for(const id of ['inside','inside-other','edge'])assert.equal(rows[id].status,'in-range');
  for(const id of ['not-filled','domain-edge'])assert.equal(rows[id].status,'in-domain');
  assert.equal(rows.outside.status,'outside-domain');
  assert.deepEqual(result.domain,coverage.coordinates[0]);assert.equal(rows.inside.entry.value,records[0].value);
  assert.equal(rows.inside.number,rows['inside-other'].number);assert.equal(rows.inside.reference.key,samples.catalog(records).entries[0].key);
  assert.equal(result.summary.time.kind,'steady');assert.deepEqual({frame,records},before);
});

test('同坐标极近的外部点不会仅因在多边形包围盒内被认为落入原填色',()=>{
  const triangle={type:'Polygon',coordinates:[[[119.01,26.01],[119.02,26.01],[119.01,26.02],[119.01,26.01]]]};
  const frame=gas({features:[feature(triangle)]});
  assert.equal(state(frame,raw('inside',119.012,26.012)),'in-range');
  assert.equal(state(frame,raw('outside',119.019,26.019)),'in-domain');
  assert.equal(state(frame,raw('just-outside',119.019,26.01100001)),'in-domain');
});

test('严格核对填色原记录编号、阈值、绘图版本和范围标签；线段不被当作填色',()=>{
  const variants=[{'模型记录':'other'},{'阈值（mg/m³）':'2'},{'绘图版本':'unknown'},{'范围类别':'原版内置演示图层'}];
  for(const patch of variants)assert.equal(state(gas({features:[feature(area,patch),line]})),'unavailable');
  assert.equal(state(gas({features:[line]})),'unavailable');
  assert.equal(state(gas({features:[feature(),{geometry:null}]})),'unavailable');
  assert.equal(state(gas({features:[line],maximum:0.5})),'no-fill');
  assert.equal(state(gas({features:[],maximum:1})),'unavailable');
  assert.equal(state(gas({features:[feature()],maximum:0.5})),'unavailable');
});

test('缺少、跨反经线、退化、自交或非四角的计算边界不能用于域内外核对',()=>{
  const bad=[null,rectangle(179,25,-179,27),rectangle(119,26,119,26.04),
    {type:'Polygon',coordinates:[[[119,26],[119.04,26.04],[119.04,26],[119,26.04],[119,26]]]},
    {type:'Polygon',coordinates:[[[119,26],[119.04,26],[119,26.04],[119,26]]]}];
  for(const cov of bad){
    const result=data(gas({coverage:cov}),[raw('a')]);assert.equal(result.domain,null);assert.equal(result.rows[0].status,'unavailable');
  }
  assert.equal(state(gas({features:[feature(area,{'模型记录':'other'})]}),raw('out',120,27)),'outside-domain');
});

test('拒绝带洞、非凸、未闭合及非原填色图形，不依据缺损资料推断范围',()=>{
  const notConvex={type:'Polygon',coordinates:[[[119,26],[119.04,26],[119.01,26.01],[119.04,26.04],[119,26.04],[119,26]]]};
  const hole={type:'Polygon',coordinates:[...area.coordinates,rectangle(119.012,26.012,119.013,26.013).coordinates[0]]};
  for(const geometry of [hole,notConvex,{type:'Polygon',coordinates:[area.coordinates[0].slice(0,-1)]},{type:'MultiPolygon',coordinates:[area.coordinates]}]){
    assert.equal(state(gas({features:[feature(geometry)]})),'unavailable');
  }
});

test('河流只核对同名且原坐标完全匹配的唯一课堂断面及发布的沿河距离',()=>{
  assert.equal(state(river(),raw('a'),[landmark('p',10)]),'in-range');
  assert.equal(state(river(),raw('a'),[landmark('p',50)]),'in-range');
  assert.equal(state(river(),raw('a'),[landmark('p',51)]),'in-domain');
  assert.equal(state(river(),raw('a'),[landmark('p',101)]),'outside-domain');
  assert.equal(state(river(null),raw('a'),[landmark('p',10)]),'no-fill');
  for(const list of [[],[landmark('a',10),landmark('b',10)],[landmark('p',10),landmark('p',10,{geometry:{type:'Point',coordinates:[119.02,26.02]}})],
    [landmark('p',10,{geometry:{type:'Point',coordinates:[119.0150001,26.015]}})],[landmark('p',10,{properties:{name:'另一个点',riverDistance:10}})],[landmark('p',-1)]]){
    assert.equal(state(river(),raw('a'),list),'unavailable');
  }
  assert.equal(data(river(),[raw('a')],[landmark('p',10)]).summary.time.seconds,300);
  assert.equal(state(river([50,10]),raw('a'),[landmark('p',10)]),'unavailable');
  assert.equal(state(river([0,101]),raw('a'),[landmark('p',10)]),'unavailable');
});

test('无有效保存计算、不同模型来源、单位口径或非计算模式不展示模型空间关系',()=>{
  for(const frame of [null,gas({source:{model:'river',version:'v1'}}),gas({unit:'mg/L'}),gas({input:{model:'本地高斯烟羽',mode:'reference',mapping:{level:1}}}),gas({id:'wrong'}),gas({}, {level:0,wind:2})]){
    const result=data(frame,[raw('a')]);assert.equal(result.summary,null);assert.equal(result.rows[0].status,'unavailable');
  }
});

test('仅当前有效可定位记录可进入空间对照，筛选不改变原记录、位置或所选引用',()=>{
  const records=[raw('a'),raw('b',119.03,26.03,{point:'另一课堂点',parameter:'pH'}),raw('repeat'),raw('repeat'),raw('missing',null,26),raw('quality',119.01,26.01,{quality:'rejected'})];
  const catalog=samples.catalog(records),result=engine.compare(gas(),catalog,[]);
  assert.equal(result.rows.length,2);
  assert.deepEqual(engine.filter(result.rows,'in-range','氨氮').map(row=>row.entry.id),['a']);
  assert.deepEqual(engine.filter(result.rows,'all',' PH ').map(row=>row.entry.id),['b']);
  assert.deepEqual(engine.filter(result.rows,'outside-domain',''),[]);
  for(const row of result.rows)assert.equal(samples.resolve(catalog,row.reference).id,row.entry.id);
  assert.equal(engine.filter(result.rows,'all','课堂点').length,1);
});

test('复用实际高斯烟羽求解和现有填色生成器的结果，读图不新增浓度或插值',()=>{
  const output=runModel('gas',{rate:10,wind:2,horizontalDiffusion:10,verticalDiffusion:10,height:0,lon:119.3,lat:26.08,bearing:90});
  const level=output.maximum*0.25,grid=output.grid;
  const filled=concentrationFill(grid,level,{id:'saved'});
  const actualCoverage={type:'Polygon',coordinates:[[grid[0],grid[40],grid.at(-1),grid.at(-41),grid[0]].map(p=>[p.lon,p.lat])]};
  const inside=grid.filter(p=>p.x>output.input.range/40&&p.x<output.input.range&&p.y===0&&p.concentration>level)[0];
  const frame=gas({version:output.version,source:{model:'gas',version:output.version},maximum:output.maximum,features:filled.features,coverage:actualCoverage,clipped:filled.clipped},{level,wind:2});
  assert.ok(filled.features.length>0);assert.ok(inside);
  const result=data(frame,[raw('actual',inside.lon,inside.lat),raw('distant',120,27)]);
  assert.equal(byId(result).actual.status,'in-range');assert.equal(byId(result).distant.status,'outside-domain');
  assert.equal(result.summary.maximum,output.maximum);
  assert.equal('concentration' in byId(result).actual,false);
});

test('只有已核对个人保存快照进入原计算对照，草稿和其他学生记录不会替代',()=>{
  const frame=gas(),context={studentId:'a',eventId:'event',configId:'c',configVersion:1,scenarioId:'scene',phase:'middle',model:'本地高斯烟羽',fieldKeys:Object.keys(frame.parameters)};
  const lab={id:'lab',studentId:'a',eventId:'event',configId:'c',configVersion:1,scenarioId:'scene',phase:'middle',input:{legacy:false,parameters:frame.parameters},result:frame.result};
  const saved=replay.capture(null,lab,context);
  assert.equal(state(saved.frames.at(-1)),'in-range');
  const other=replay.capture(saved,{...lab,studentId:'b'},context);
  assert.equal(state(other.frames.at(-1)),'unavailable');
});

test('真实教学烟团保存图层使用独立模型时长，原采样时间保持原值',()=>{
  const {calculatePuff}=require('./classroom-puff.cjs');
  const parameters={mass:2,elapsed:180,wind:2,sigmaX:50,sigmaY:40,sigmaZ:20,height:0};
  const output=calculatePuff(parameters,{lon:119.3,lat:26.08},90);
  const level=output.maximum*0.25,grid=output.grid,id='puff-run';
  const filled=concentrationFill(grid,level,{id});
  const coverage={type:'Polygon',coordinates:[[grid[0],grid[40],grid.at(-1),grid.at(-41),grid[0]].map(p=>[p.lon,p.lat])]};
  const centre=grid.find(p=>p.x===output.centreDistance&&p.y===0);
  const frame={id,parameters:{...parameters,level},result:{id,version:output.version,source:{model:'gaussian-puff',version:output.version},
    input:{model:'本地高斯烟团',mode:'calculation',mapping:{level}},unit:output.unit,coverage,maximum:output.maximum,features:filled.features,clipped:filled.clipped}};
  const record=raw('sample',centre.lon,centre.lat);
  const result=data(frame,[record]);
  assert.equal(result.rows[0].status,'in-range');
  assert.equal(result.summary.time.seconds,180);
  assert.equal(result.rows[0].entry.measuredAt,record.measuredAt);
});

test('真实青湾河计算原阈值段与发布的断面资料一致，岸上参照不套用一维模型',()=>{
  const classroom=require('./classroom-river.cjs');
  const parameters=classroom.defaults(1,{offsetMinutes:20}).values;
  const result=classroom.calculate(classroom.scenario,parameters,'river-real');
  const frame={id:result.id,parameters,result};
  const landmarks=classroom.scenario.landmarks;
  const records=landmarks.map(item=>raw(item.id,...item.geometry.coordinates,{point:item.properties.name}));
  const rows=byId(data(frame,records,landmarks));
  for(const item of landmarks){
    const expected=classroom.classify(item.properties.riverDistance,result);
    if(expected==='unavailable')assert.equal(rows[item.id].status,'unavailable');
    else if(expected==='inside')assert.equal(rows[item.id].status,'in-range');
    else assert.equal(rows[item.id].status,result.river.interval?'in-domain':'no-fill');
  }
});

test('空间列表不保留与当前全量原记录不吻合的旧坐标分组、旧值或重复标识',()=>{
  const old=samples.catalog([raw('a'),raw('b')]);
  const changed=samples.catalog([raw('a',119.015,26.015,{value:8}),raw('b')]);
  assert.deepEqual(engine.compare(gas(),{...changed,positions:old.positions},[]).rows.map(row=>row.entry.id),['b']);
  assert.deepEqual(engine.compare(gas(),{...old,entries:[...old.entries,...old.entries]},[]).rows,[]);
  assert.deepEqual(engine.compare(gas(),{...old,positions:[...old.positions,...old.positions]},[]).rows.map(row=>row.entry.id).sort(),['a','b']);
});
