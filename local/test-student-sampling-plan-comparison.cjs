const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-sampling-plan-comparison.cjs');
const placement=require('./student-monitoring-placement.cjs');
const geometry=require('./student-model-sample-comparison.cjs');
const scope='student:case:stage:version:experiment';
const rectangle=(x1,y1,x2,y2)=>({type:'Polygon',coordinates:[[[x1,y1],[x2,y1],[x2,y2],[x1,y2],[x1,y1]]]});
const coverage=rectangle(119,26,119.04,26.04),area=rectangle(119.01,26.01,119.02,26.02);
const tile=(id,g=area)=>({geometry:g,properties:{style:{fillColor:'#ff762f'},data:{'模型记录':id,'阈值（mg/m³）':'1','绘图版本':'grid-threshold-fill-1.0','范围类别':'本次模型输出的网格内超阈值区域'}}});
const gas=(id,values={},patch={})=>{
  const parameters={level:1,wind:2,windFrom:90,...values};
  return {id,parameters,result:{id,input:{model:'本地高斯烟羽',mode:'calculation',mapping:{level:parameters.level}},source:{model:'gas',version:'v1'},version:'v1',unit:'mg/m³',maximum:4,coverage,features:[tile(id)],...patch}};
};
const river=(id,interval=[10,50],patch={})=>({id,parameters:{level:2,time:300},result:{id,input:{model:'河流一维对流扩散',mode:'calculation',mapping:{level:2}},source:{model:'river',version:'v1'},version:'v1',unit:'mg/L',maximum:3,features:[],river:{range:100,interval},...patch}});
const point=(id,x,y,extra={})=>({id,geometry:{type:'Point',coordinates:[x,y]},properties:{name:'参照'+id,...extra}});
const landmarks=[point('a',119.015,26.015),point('b',119.025,26.025),point('c',119.05,26.05),point('d',119.018,26.018),point('e',119.019,26.019)];
function fixture(frames=[gas('old'),gas('now')],points=landmarks,ids=['a','b','c']){
  const frame=frames.at(-1),p=placement.catalog({scenario:{lon:119,lat:26},frame,landmarks:points,records:[],baselines:[],referencePoints:[]});
  let state=placement.fresh(scope);
  for(const id of ids)state=placement.add(state,scope,p,id);
  const rows=placement.view(state,scope,p),runs=e.runs(frames,frame.id);
  return {data:e.catalog(runs,p,rows),runs,p,rows,state};
}
const open=d=>e.setOpen(e.fresh(scope),scope,d,true);
const add=(s,d,k,id)=>e.toggle(s,scope,d,k,d.points.find(p=>p.id===id),true);
const byId=t=>Object.fromEntries(t.rows.map(row=>[row.id,row.cells.map(c=>c.status)]));
test('仅原自主布点已加入的有效课堂位置，原编号、坐标和完整身份保留',()=>{
  const {data,runs,p,rows}=fixture(undefined,landmarks,['b','a','c','d','e']);
  assert.deepEqual(data.points.map(x=>[x.id,x.number]),[['b',1],['a',2],['c',3],['d',4]]);
  assert.equal(data.points[0].point,landmarks[1]);
  assert.deepEqual(e.catalog(runs,p,[{...rows[0],item:{...rows[0].item,token:'forged'}},...rows.slice(1)]).points.map(x=>x.id),['a','c','d']);
  assert.deepEqual(e.catalog(runs,p,[rows[0],rows[0],rows[1]]).points.map(x=>x.id),['a']);
  assert.equal(e.catalog(runs,{...p,frameToken:'old'},rows),null);
  assert.equal(e.catalog(runs,p,[]).points.length,0);
});
test('固定本次、默认最近合格历史、最多三次历史且允许取消全部',()=>{
  const frames=[gas('a'),gas('b'),gas('c'),gas('d'),gas('bad',{level:2}),gas('now')],{data}=fixture(frames);
  let s=open(data);
  assert.deepEqual(s.runRefs.map(x=>x.id),['d']);
  for(const id of ['a','b','c','bad','now'])s=e.selectRun(s,scope,data,id,true);
  assert.deepEqual(s.runRefs.map(x=>x.id),['a','b','d']);
  assert.deepEqual(e.matrix(data,s.runRefs).frames.map(x=>x.id),['a','b','d','now']);
  for(const id of ['a','b','d'])s=e.selectRun(s,scope,data,id,false);
  assert.deepEqual(e.matrix(data,s.runRefs).frames.map(x=>x.id),['now']);
  assert.deepEqual(open(fixture([gas('now')]).data).runRefs,[]);
});
test('A/B 独立选取，可重合，拒绝伪造身份及无效方案；完全不修改原数据',()=>{
  const {data}=fixture(),original=structuredClone(data),s0=open(data);
  let s=add(add(add(add(s0,data,'A','a'),data,'A','b'),data,'B','b'),data,'B','c');
  assert.deepEqual(s0.plans.A.refs,[]);
  assert.equal(e.toggle(s,scope,data,'C',data.points[0],true),s);
  assert.equal(e.toggle(s,scope,data,'A',{id:'c',token:'forged'},true),s);
  assert.equal(add(s,data,'A','a'),s);
  const v=e.describe(s,scope,data,e.matrix(data,s.runRefs));
  assert.deepEqual(v.shared.map(p=>p.id),['b']);assert.deepEqual(v.onlyA.map(p=>p.id),['a']);assert.deepEqual(v.onlyB.map(p=>p.id),['c']);
  s=e.toggle(s,scope,data,'A',data.points[1],false);
  assert.deepEqual(s.plans.A.refs.map(p=>p.id),['a']);assert.deepEqual(s.plans.B.refs.map(p=>p.id),['b','c']);
  assert.deepEqual(data,original);
});
test('按原图层逐次核对、按方案计数，不构造监测值或正式答案',()=>{
  const {data}=fixture([gas('old',{wind:3}),gas('now',{}, {features:[tile('now',rectangle(119.02,26.02,119.03,26.03))]})]);
  const s=add(add(add(add(open(data),data,'A','a'),data,'A','b'),data,'B','a'),data,'B','c');
  const table=e.matrix(data,s.runRefs);
  assert.deepEqual(byId(table),{a:['in-range','in-domain'],b:['in-domain','in-range'],c:['outside-domain','outside-domain']});
  assert.match(table.rows[0].cells[0].reason,/原课堂参照坐标/);
  assert.equal(table.rows[0].cells[0].entry,undefined);assert.equal(table.rows[0].cells[0].value,undefined);
  assert.deepEqual(table.frames[0].changes,[{key:'wind',before:3,after:2}]);
  const v=e.describe(s,scope,data,table);
  assert.equal(v.plans.A.counts[0].values['in-range'],1);assert.equal(v.plans.A.counts[0].values['in-domain'],1);
  assert.equal(v.plans.B.counts[1].values['outside-domain'],1);
  for(const plan of Object.values(v.plans))for(const column of plan.counts)assert.equal(Object.values(column.values).reduce((a,b)=>a+b),plan.members.length);
});
test('无填色且峰值低于阈值、资料不完整与域外严格区分',()=>{
  const {data}=fixture([gas('empty',{}, {maximum:0.5,features:[]}),gas('missing',{}, {features:[]}),gas('now',{}, {coverage:null})]);
  const s=e.selectRun(open(data),scope,data,'empty',true);
  assert.deepEqual(byId(e.matrix(data,s.runRefs)),{a:['no-fill','unavailable','unavailable'],b:['no-fill','unavailable','unavailable'],c:['outside-domain','outside-domain','unavailable']});
});
test('河流只使用原地标给出的有效沿河距离，不从经纬度补造断面',()=>{
  const points=[point('a',119.015,26.015,{riverDistance:10}),point('b',119.025,26.025,{riverDistance:60}),point('c',119.05,26.05),point('d',119.018,26.018,{riverDistance:101})];
  const {data}=fixture([river('old'),river('now',[50,80])],points,['a','b','c','d']);
  assert.deepEqual(byId(e.matrix(data,open(data).runRefs)),{a:['in-range','in-domain'],b:['in-domain','in-range'],c:['unavailable','unavailable'],d:['outside-domain','outside-domain']});
  assert.equal(e.matrix(data,[]).rows[0].cells[0].distance,10);
  assert.deepEqual(geometry.compareLandmarks(river('now'),[points[0],points[0]]).rows,[]);
});
test('显式复核需有效成员和非空笔记；任一选择、依据、历史改变即失效',()=>{
  const {data}=fixture(),s=open(data);
  assert.equal(e.recheck(s,scope,data,'A'),s);
  let next=add(s,data,'A','a');
  assert.equal(e.recheck(next,scope,data,'A'),next);
  next=e.edit(next,scope,'A','字'.repeat(e.MAX_NOTE+1));
  assert.equal(next.plans.A.note.length,e.MAX_NOTE);
  next=e.recheck(next,scope,data,'A');assert(next.plans.A.reviewed);
  assert.equal(e.edit(next,scope,'A','新依据').plans.A.reviewed,false);
  assert.equal(add(next,data,'A','b').plans.A.reviewed,false);
  assert.equal(e.selectRun(next,scope,data,'old',false).plans.A.reviewed,false);
  assert.equal(e.clear(next,scope,'A').plans.A.note,'');
});
test('新保存计算使复核失效、保留确切成员和笔记，不自动替换历史',()=>{
  const {data}=fixture(),s=e.recheck(e.edit(add(open(data),data,'A','a'),scope,'A','待核对'),scope,data,'A');
  const replacement=fixture([gas('old'),gas('now'),gas('new')]).data;
  const n=e.reconcile(s,scope,replacement);
  assert.deepEqual(n.runRefs.map(x=>x.id),['old']);assert.deepEqual(n.plans.A.refs,s.plans.A.refs);
  assert.equal(n.plans.A.note,'待核对');assert.equal(n.plans.A.reviewed,false);
  const changed=fixture([gas('old',{wind:7}),gas('new')]).data;
  assert.deepEqual(e.reconcile(n,scope,changed).runRefs,[]);
});
test('删除或变更地标确切身份时只移除失效成员、保留原笔记，不自动恢复',()=>{
  const {data}=fixture(),s=e.recheck(e.edit(add(add(open(data),data,'A','a'),data,'A','b'),scope,'A','我的依据'),scope,data,'A');
  const changed=fixture(undefined,[point('a',119.017,26.017),...landmarks.slice(1)]).data;
  const n=e.reconcile(s,scope,changed);
  assert.deepEqual(n.plans.A.refs.map(x=>x.id),['b']);assert.equal(n.plans.A.removed,1);
  assert.equal(n.plans.A.note,'我的依据');assert.equal(n.plans.A.reviewed,false);
  assert.deepEqual(e.reconcile(n,scope,data).plans.A.refs.map(x=>x.id),['b']);
});
test('临时草稿不清空，个人范围变更不能复用上一范围的组合',()=>{
  const {data}=fixture(),s=e.edit(add(open(data),data,'A','a'),scope,'A','旧范围');
  assert.equal(e.reconcile(s,scope,null),s);assert.equal(e.hasDraft(s,scope),true);
  assert.deepEqual(e.reconcile(s,'different',null),e.fresh('different'));
  assert.equal(e.hasDraft(s,'different'),false);
});
test('旧目录内原图层变化也不能当作上次已核对结果；拒绝复核',()=>{
  const frames=[gas('old'),gas('now')],{data}=fixture(frames);
  const s=e.edit(add(open(data),data,'A','a'),scope,'A','检查原图层');
  frames[0].result.features[0].geometry=rectangle(119.02,26.02,119.03,26.03);
  assert.equal(e.matrix(data,s.runRefs),null);assert.equal(e.recheck(s,scope,data,'A').plans.A.reviewed,false);
  assert.ok(e.matrix(data,[]));
  frames[1].result.coverage=rectangle(119,26,119.06,26.06);
  assert.equal(e.matrix(data,[]),null);
});

test('真实课堂河流求解结果：复用原发布地标、原河段及阈值区间',()=>{
  const classroom=require('./classroom-river.cjs');
  const parameters=classroom.defaults(1,{offsetMinutes:20}).values;
  const make=(id,time)=>{const values={...parameters,time};return {id,parameters:values,result:classroom.calculate(classroom.scenario,values,id)};};
  const frames=[make('river-a',600),make('river-b',1200)],points=classroom.scenario.landmarks;
  const {data}=fixture(frames,points,points.slice(0,3).map(p=>p.id));
  assert.ok(data&&data.points.length>0);
  const table=e.matrix(data,open(data).runRefs);
  for(const row of table.rows)for(const [i,cell] of row.cells.entries()){
    const distance=row.point.properties.riverDistance;
    const result=frames[i].result,expected=classroom.classify(distance,result);
    assert.equal(cell.status,distance>result.river.range?'outside-domain':expected==='inside'?'in-range':expected==='outside'?(result.river.interval?'in-domain':'no-fill'):'unavailable');
  }
});
