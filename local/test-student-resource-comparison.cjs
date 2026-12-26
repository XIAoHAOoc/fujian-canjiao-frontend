const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-resource-comparison.cjs');
const p=require('./student-monitoring-placement.cjs');
const replay=require('./diffusion-replay.cjs');
const scenario={lon:116,lat:24};
const point=(id,lon,lat=24)=>({id,geometry:{type:'Point',coordinates:[lon,lat]},properties:{name:'参照'+id,kind:'课堂参照'}});
const a=point('a',116.1),b=point('b',116.2),landmarks=[a,b];
const frame=(id='saved',patch={})=>({id,parameters:{elapsed:60,level:1,control:2},result:{id,input:{model:'本地高斯烟团',mapping:{level:1}},source:{model:'fixture',version:'v1'},version:'v1',unit:'mg/m³',maximum:4,features:[],bearing:90,...patch}});
const resource=(id,patch={})=>({id,name:'资源'+id,unit:'箱',available:4.125,version:1,recordVersion:null,source:'课堂样例',location:'参照a',lon:116.1,lat:24,landmarkId:'a',...patch});
const record=(id,patch={})=>({id,version:1,pointId:'p-a',point:'参照a',parameter:'教学项目',unit:'mg/L',value:1.23,measuredAt:'2025-01-01T03:00:00Z',source:'教学资料',quality:'accepted',lon:116.1,lat:24,...patch});
const resources=[resource('r1'),resource('r2',{unit:'套',available:2,recordVersion:2,lon:null,lat:null,landmarkId:undefined}),resource('r3',{available:0,lon:116.2,landmarkId:'b'})];
const fixture=(patch={})=>({scenario,frame:frame(),resources,landmarks,targetIds:['a'],...patch});
const make=(patch={})=>{
 const input=fixture(patch);
 return e.catalog({...input,placementCatalog:p.catalog({scenario:input.scenario,frame:input.frame,landmarks:input.landmarks,records:[record('good'),record('wrong',{lon:116.3}),record('bad',{quality:'rejected'})]})});
};
const row=(data,id)=>data.items.find(item=>item.id===id);
const view=(s,d)=>e.view(s,'lesson',d);
const change=(s,d,key,id,raw)=>e.changeQuantity(s,'lesson',d,key,row(d,id).token,raw);
const planRow=(s,d,key,id)=>view(s,d).plans[key].rows.find(item=>item.id===id);
test('原发布资源的身份、版本、来源、数量及原始坐标保持独立，不修改输入',()=>{
 const input=fixture(),before=structuredClone(input),d=e.catalog(input);
 assert.deepEqual(d.items.map(r=>r.id),['r1','r2','r3']);assert.equal(d.excluded,0);
 assert.equal(row(d,'r1').availableMilli,4125);assert.equal(row(d,'r2').availableMilli,2000);assert.equal(row(d,'r3').availableMilli,0);
 assert.equal(row(d,'r1').resource.source,'课堂样例');assert.equal(row(d,'r2').resource.recordVersion,2);
 assert.deepEqual(d.mapResources.map(r=>r.id),['r1','r3']);assert.equal(row(d,'r2').position,null);
 assert.equal(row(d,'r2').sourceRelation,null);assert.deepEqual(input,before);
});
test('缺坐标、越界及名称重复不推断位置；无效版本、重复 ID 和非法用量拒绝',()=>{
 const d=make({resources:[resource('valid'),resource('no-coord',{lon:null}),resource('wrong-type',{lon:'116.1'}),
   resource('out',{lat:92}),resource('negative',{available:-1}),resource('fraction',{available:1.0001}),
   resource('version',{version:0}),resource('record',{recordVersion:0}),resource('source',{source:''}),
   resource('unit',{unit:''}),resource('duplicated'),resource('duplicated',{available:2}),resource('same-name',{name:'资源valid'})]});
 assert.deepEqual(d.items.map(r=>r.id),['valid','no-coord','wrong-type','out','same-name']);
 assert.equal(d.excluded,8);assert.deepEqual(d.mapResources.map(r=>r.id),['valid','same-name']);
 assert(d.items.filter(r=>r.position===null).every(r=>r.landmarkId===null&&r.sourceRelation===null));
});
test('仅原明确关联且坐标完全一致的唯一路标可定位，不同库存/采样位置不代填',()=>{
 const d=make({resources:[resource('linked'),resource('moved',{lon:116.100001}),resource('no-id',{landmarkId:undefined}),
   resource('wrong-id',{landmarkId:'b'}),resource('missing',{lon:null})]});
 assert.equal(row(d,'linked').landmarkId,'a');assert.equal(row(d,'linked').recordCount,1);
 for(const id of ['moved','no-id','wrong-id','missing']){
   assert.equal(row(d,id).landmarkId,null);assert.equal(row(d,id).recordCount,0);
 }
 const dup=make({landmarks:[a,point('a',116.1),b]});
 assert.equal(row(dup,'r1').landmarkId,null);assert.equal(dup.targets.length,0);
});
test('已选监测参照仅来自有效的已有地标，距离只由原始坐标计算，不使用监测浓度',()=>{
 const d=make({targetIds:['a','not-open']});assert.deepEqual(d.targets.map(t=>t.id),['a']);assert.equal(d.targets[0].recordCount,1);
 let s=e.selectTarget(e.fresh('lesson'),'lesson',d,d.targets[0].token);
 const aRow=planRow(s,d,'A','r1'),bRow=planRow(s,d,'A','r3');
 assert(aRow.sourceRelation.distance>10000&&aRow.sourceRelation.distance<10500);
 assert.equal(aRow.targetRelation.distance,0);assert(bRow.targetRelation.distance>10000);
 assert.equal(planRow(s,d,'A','r2').targetRelation,null);
 assert.equal(e.selectTarget(s,'lesson',d,'unknown'),s);
 s=e.selectTarget(s,'lesson',d,null);assert.equal(view(s,d).target,null);
});
test('仅授权当前有效保存计算的目录，失效参数或起点不建立比较',()=>{
 assert.equal(make({frame:null}),null);assert.equal(make({frame:{...frame(),id:'other'}}),null);
 assert.equal(make({frame:frame('invalid',{features:null})}),null);
 assert.equal(make({scenario:{lon:116,lat:91}}),null);
 const d=make({resources:[]});assert.deepEqual(d.items,[]);assert.equal(d.excluded,0);
});
test('精确千分位转换：空白与0不同，拒绝负数、指数、过精度、超发布量及不安全数值',()=>{
 assert.equal(e.toMilli(0.001),1);assert.equal(e.toMilli(4.125),4125);assert.equal(e.toMilli(1.0001),null);
 assert.equal(e.toMilli(-1),null);assert.equal(e.toMilli(Infinity),null);assert.equal(e.toMilli('1'),null);
 assert.deepEqual(e.parseQuantity(' ',4125),{status:'blank',milli:null});
 for(const [raw,milli] of [['0',0],['0.001',1],['1.2',1200],['4.125',4125],[' 2.01 ',2010]])assert.deepEqual(e.parseQuantity(raw,4125),{status:'valid',milli});
 for(const raw of ['-1','1.0001','1e2','Infinity','NaN','1,2','+1','1.','999999999999999999999999','abc'])assert.equal(e.parseQuantity(raw,4125).status,'invalid');
 assert.equal(e.parseQuantity('4.126',4125).status,'excess');assert.equal(e.parseQuantity('0.001',0).status,'excess');
});
test('A/B 独立比较，分别计算各资源剩余和差值，未填或非法不计差值、不合计不同资源',()=>{
 const d=make(),s0=e.fresh('lesson');
 let s=change(s0,d,'A','r1','2.125');s=change(s,d,'B','r1','4.125');s=change(s,d,'A','r2','0');s=change(s,d,'B','r2','1.5');
 const v=view(s,d);assert.equal(v.plans.A.positiveCount,1);assert.equal(v.plans.B.positiveCount,2);
 assert.equal(planRow(s,d,'A','r1').remaining,2000);assert.equal(planRow(s,d,'B','r1').remaining,0);
 assert.equal(v.comparison.find(r=>r.item.id==='r1').delta,2000);assert.equal(v.comparison.find(r=>r.item.id==='r2').delta,1500);
 assert.equal(v.comparison.find(r=>r.item.id==='r3').delta,null);assert.equal(s0.plans.A.rows.length,0);
 s=change(s,d,'B','r1','4.126');assert.equal(view(s,d).plans.B.invalid,1);
 assert.equal(view(s,d).comparison.find(r=>r.item.id==='r1').delta,null);
 assert.equal(planRow(s,d,'A','r1').milli,2125);assert.equal(row(d,'r1').availableMilli,4125);
});
test('空白/0/非法/正量的状态以及删除和方案切换均保留独立笔记',()=>{
 const d=make();let s=e.fresh('lesson');
 s=change(s,d,'A','r1','0');assert.equal(planRow(s,d,'A','r1').remaining,4125);assert.equal(view(s,d).plans.A.canReview,false);
 s=change(s,d,'A','r1','abc');assert.equal(view(s,d).plans.A.invalid,1);
 s=change(s,d,'A','r1','1');s=e.editNote(s,'lesson','A','方案 A 观察');s=e.editNote(s,'lesson','B','另一种考量');
 s=e.selectPlan(s,'lesson','B');assert.equal(view(s,d).active,'B');assert.equal(view(s,d).plans.A.note,'方案 A 观察');
 s=change(s,d,'A','r1','');assert.equal(planRow(s,d,'A','r1').status,'blank');assert.equal(s.plans.A.rows.length,0);
 assert.equal(s.plans.B.note,'另一种考量');assert.equal(e.editNote(s,'lesson','C','无效'),s);
});
test('明确核对当前图层和方案后，仅可选用有效正量资源且正式可写，不生成正式理由或用量',()=>{
 const d=make();let s=change(e.fresh('lesson'),d,'A','r1','1.25');s=change(s,d,'A','r2','0');
 assert.equal(e.resolve(s,'lesson',d,'A',row(d,'r1').token,true),null);
 s=e.confirmReview(s,'lesson',d,'A');assert.equal(view(s,d).plans.A.reviewed,true);
 assert.deepEqual(e.resolve(s,'lesson',d,'A',row(d,'r1').token,true),resources[0]);
 assert.equal(e.resolve(s,'lesson',d,'A',row(d,'r2').token,true),null);
 assert.equal(e.resolve(s,'lesson',d,'B',row(d,'r1').token,true),null);
 for(const guard of [false,null,undefined,1])assert.equal(e.resolve(s,'lesson',d,'A',row(d,'r1').token,guard),null);
 const invalid=change(s,d,'A','r2','3');assert.equal(e.confirmReview(invalid,'lesson',d,'A'),invalid);
 assert.equal(e.resolve(invalid,'lesson',d,'A',row(d,'r1').token,true),null);
});
test('改变用量、笔记或所选监测参照后必须再次核对，另一方案独立',()=>{
 const d=make();let s=change(change(e.fresh('lesson'),d,'A','r1','1'),d,'B','r2','1');
 s=e.confirmReview(e.confirmReview(s,'lesson',d,'A'),'lesson',d,'B');
 assert.equal(view(s,d).plans.A.reviewed,true);assert.equal(view(s,d).plans.B.reviewed,true);
 s=e.editNote(s,'lesson','A','新考虑');assert.equal(view(s,d).plans.A.reviewed,false);assert.equal(view(s,d).plans.B.reviewed,true);
 s=e.confirmReview(s,'lesson',d,'A');s=change(s,d,'A','r1','2');
 assert.equal(view(s,d).plans.A.reviewed,false);assert.equal(view(s,d).plans.B.reviewed,true);
 s=e.confirmReview(s,'lesson',d,'A');s=e.selectTarget(s,'lesson',d,d.targets[0].token);
 assert.equal(view(s,d).plans.A.reviewed,false);assert.equal(view(s,d).plans.B.reviewed,false);
});
test('新计算保留课堂试选用量及个人笔记，但旧核对失效，临时草稿不移除记录，不能自动恢复核对',()=>{
 const d=make();let s=change(e.fresh('lesson'),d,'A','r1','2');s=e.editNote(s,'lesson','A','我的依据');s=e.confirmReview(s,'lesson',d,'A');
 const next=make({frame:frame('next',{maximum:6})});assert.equal(e.reconcile(s,'lesson',null),s);
 assert.equal(view(s,next).plans.A.reviewed,false);assert.equal(planRow(s,next,'A','r1').milli,2000);
 s=e.reconcile(s,'lesson',next);assert.equal(s.plans.A.reviewToken,null);assert.equal(view(s,d).plans.A.reviewed,false);
 assert.equal(s.plans.A.note,'我的依据');s=e.confirmReview(s,'lesson',next,'A');assert.equal(view(s,next).plans.A.reviewed,true);
 assert.equal(e.resolve(s,'lesson',d,'A',row(d,'r1').token,true),null);
});
test('失效资源快照移除旧用量、不显示旧来源或旧资源、保留笔记，新资源不自动继承旧量',()=>{
 const d=make();let s=change(change(e.fresh('lesson'),d,'A','r1','2'),d,'A','r2','1');
 s=e.editNote(s,'lesson','A','原方案笔记');s=e.confirmReview(s,'lesson',d,'A');
 const next=make({resources:[resource('r1',{version:2,available:6,source:'新记录'}),resources[1]]});
 const v=view(s,next);assert.equal(v.plans.A.reviewed,false);assert.equal(v.plans.A.retired,1);
 assert.equal(planRow(s,next,'A','r1').status,'blank');assert.equal(planRow(s,next,'A','r2').milli,1000);
 assert.equal(e.resolve(s,'lesson',next,'A',row(next,'r1').token,true),null);
 s=e.reconcile(s,'lesson',next);assert.equal(s.plans.A.rows.length,1);assert.equal(s.plans.A.retired,1);assert.equal(s.plans.A.note,'原方案笔记');
 assert.equal(planRow(s,d,'A','r1').status,'blank');
 assert.equal(e.reconcile(s,'lesson',next),s);
 const empty=make({resources:[]});s=e.reconcile(s,'lesson',empty);assert.equal(s.plans.A.retired,2);assert.equal(view(s,empty).plans.A.rows.length,0);
 assert.equal(e.hasDraft(s,'lesson'),true);
});
test('监测参照身份改变不会静默替换，须清除或重选；跨范围不显示或选用原资料',()=>{
 const d=make();let s=change(e.fresh('lesson'),d,'A','r1','1');s=e.editNote(s,'lesson','A','个人笔记');
 s=e.selectTarget(s,'lesson',d,d.targets[0].token);s=e.confirmReview(s,'lesson',d,'A');
 const next=make({landmarks:[point('a',117),b],targetIds:['a']});
 assert.equal(view(s,next).targetMissing,true);assert.equal(view(s,next).plans.A.canReview,false);
 assert.equal(e.resolve(s,'lesson',next,'A',row(next,'r1').token,true),null);
 s=e.selectTarget(e.reconcile(s,'lesson',next),'lesson',next,null);assert.equal(view(s,next).plans.A.canReview,true);
 assert.equal(e.view(s,'other',next).plans.A.note,'');assert.equal(e.resolve(s,'other',next,'A',row(next,'r1').token,true),null);
 assert.equal(e.reconcile(s,'other',null).scope,'other');assert.equal(e.hasDraft(s,'other'),false);
});
test('个人笔记上限，非法操作无效，清空只作用指定方案',()=>{
 const d=make();let s=e.fresh('lesson');
 assert.equal(e.changeQuantity(s,'lesson',d,'A','unknown','1'),s);
 assert.equal(e.changeQuantity(s,'lesson',d,'bad',row(d,'r1').token,'1'),s);
 assert.equal(e.changeQuantity(s,'lesson',d,'A',row(d,'r1').token,1),s);
 s=change(change(s,d,'A','r1','1'),d,'B','r2','1');s=e.editNote(s,'lesson','A','字'.repeat(700));
 assert.equal(s.plans.A.note.length,e.MAX_NOTE);assert.equal(e.setOpen(s,'lesson',true).open,true);
 const cleared=e.clearPlan(s,'lesson','A');assert.equal(cleared.plans.A.rows.length,0);assert.equal(cleared.plans.A.note,'');
 assert.equal(cleared.plans.B.rows.length,1);assert.equal(s.plans.A.rows.length,1);
});
test('资源原坐标是独立图层，不混同地标或采样，固定视野包含全部有效资源，传统回放不新增资源属性',()=>{
 const d=make(),f=frame(),samples=[{id:'sample',coordinate:[116.1,24],count:1}];
 const map=replay.mapProjection([f],scenario,d.points,samples,d.mapResources);
 assert.deepEqual(map.resources.map(r=>r.id),['r1','r3']);assert.equal(map.samples.length,1);assert.equal(map.landmarks.length,2);
 assert.deepEqual(map.resources[0].point,map.samples[0].point);assert.deepEqual(map.resources[0].point,map.landmarks[0].point);
 assert.equal(Object.hasOwn(replay.mapProjection([f],scenario,d.points,samples),'resources'),false);
 const distinct=replay.mapProjection([f],scenario,d.points,samples,[{id:'far',name:'远处资源',coordinate:[117,25]},{id:'invalid',name:'非法坐标',coordinate:[200,24]}]);
 assert.equal(distinct.resources.length,1);assert(distinct.resources[0].point[0]<=distinct.w);
});
