const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-phase-review.cjs');
const context={studentId:'student-a',eventId:'event-a',scenarioId:'scenario-a'},scope=e.identity(context);
const phase=(id,stage,patch={})=>({id,eventId:context.eventId,scenarioId:context.scenarioId,phase:stage,published:true,status:'draft',...patch});
const initial=phase('initial-id','initial'),middle=phase('mid-id','middle'),late=phase('late-id','late',{status:null});
const choices=()=>e.choices([initial,middle,late],context,'no-current',null);
const choice=(entry)=>choices().find(item=>item.id===entry.id);
const point=(id,lon,lat=24)=>({id,geometry:{type:'Point',coordinates:[lon,lat]},properties:{name:'课堂'+id,kind:'假设地标'}});
const a=point('a',116.1),b=point('b',116.2),points=[a,b];
const scenario={id:context.scenarioId,name:'课堂样例',pollutant:'示踪物',lon:116,lat:24};
const record=(id,patch={})=>({id,version:1,pointId:'point-a',point:'课堂a',parameter:'示例项目',unit:'mg/L',value:1.25,source:'原始监测来源',quality:'accepted',
 measuredAt:'2025-01-01T00:00:00Z',lon:116.1,lat:24,...patch});
const resource=(id,patch={})=>({id,name:'资源'+id,unit:'套',available:3,version:2,recordVersion:1,source:'原始资源来源',location:'课堂a',lon:116.1,lat:24,...patch});
const oldRecord=record('m1'),newRecord=record('m2',{value:2.5,measuredAt:'2025-01-01T02:00:00Z'});
const oldRes=resource('r1'),newRes=resource('r2');
const model='本地高斯烟团';
function detail(entry,patch={}){
 const isEarly=entry.phase==='initial',r=isEarly?oldRecord:newRecord,res=isEarly?oldRes:newRes,
   parameters={elapsed:isEarly?60:120,control:isEarly?2:3,level:1};
 const result={id:'calculation-'+entry.id,input:{model,mapping:{level:1}},version:'v1',source:{model:'fixture',version:'v1'},unit:'mg/m³',maximum:isEarly?4:6,
   features:[{geometry:{type:'Point',coordinates:[116.02,24]},properties:{}}],bearing:90,clipped:false};
 const observations={mapViewed:true,windTo:90,landmarks:[{id:'a',state:isEarly?'outside':'inside'}],
  monitoring:{landmarkId:isEarly?'a':'b',measurementId:r.id,baselineId:isEarly?'':'m1',reason:'本人布点理由',analysis:'本人监测分析'},
  resource:{id:res.id,reason:'本人资源说明'},reading:{id:'reading',explanation:'本人阅读说明'},
  basis:'本人来源局限',conclusion:'本人保存结论'};
 const settings={scenario,model,caseVersion:'v1',monitoring:[r],monitoringBaselines:isEarly?[]:[{...oldRecord,phase:'initial',configVersion:1}],
  resources:[res],readings:[{id:'reading',title:'开放阅读',version:1,source:'原始阅读',fields:[{secret:'未投影内容'}]}],
  teacherReference:'隐藏教师参考',comparisons:[{secret:'隐藏教师对照'}]};
 const cfg={id:entry.id,eventId:context.eventId,scenarioId:context.scenarioId,phase:entry.phase,version:2,published:true,config:{...settings,...patch.settings},...patch.config};
 const lab={id:'lab-'+entry.id,studentId:context.studentId,eventId:context.eventId,scenarioId:context.scenarioId,configId:entry.id,phase:entry.phase,
   version:3,configVersion:2,status:'draft',input:{legacy:false,parameters},result,observations,checks:[{judgments:['隐藏答案']}],score:99,...patch.lab};
 return {config:cfg,lab,landmarks:patch.points??points,fields:[{key:'elapsed',label:'计算时长',unit:'s'},{key:'control',label:'控制量',unit:'m'},{key:'level',label:'阈值',unit:'mg/m³'}],teacherReference:'隐藏私有资料'};
}
const snap=(entry,patch={},ctx=context)=>e.snapshot(detail(entry,patch),ctx,{...choice(entry),hasSaved:true});
const get=(entry,patch={})=>snap(entry,patch).snapshot;
const both=()=>e.compare(get(initial),get(middle));
test('仅同一事件同一案例的授权阶段，关闭且无个人记录不进入；当前确认保存覆盖过期列表状态',()=>{
 const list=[initial,middle,late,phase('other-event','initial',{eventId:'other'}),phase('other-case','middle',{scenarioId:'other'}),
   phase('disabled','invalid',{published:false,status:null})];
 assert.deepEqual(e.choices(list,context,'x',null).map(x=>[x.id,x.hasSaved]),[['initial-id',true],['mid-id',true],['late-id',false]]);
 const saved=detail(initial).lab;
 const current=e.choices([{...initial,status:null,published:false},middle],context,initial.id,saved);
 assert.equal(current[0].hasSaved,true);assert.equal(current[0].published,false);
 assert.deepEqual(e.choices([{...initial,status:null,published:false}],context,initial.id,{...saved,studentId:'other'}),[]);
 assert.deepEqual(e.choices(list,{...context,studentId:''},'x',null),[]);
});
test('重复阶段或重复ID拒绝歧义，不从未开始阶段读取本人记录',()=>{
 assert.deepEqual(e.choices([initial,{...initial,id:'duplicate-phase'},middle],context,'x',null).map(x=>x.id),['mid-id']);
 assert.deepEqual(e.choices([initial,initial,middle],context,'x',null).map(x=>x.id),['mid-id']);
 assert.equal(e.snapshot(detail(late),context,choice(late)).status,'unavailable');
});
test('响应严格核对学生、事件、案例、配置、阶段、实验版本和冻结配置',()=>{
 for(const patch of [{studentId:'other'},{eventId:'other'},{scenarioId:'other'},{configId:'other'},{phase:'late'},{version:0},{status:'notStarted'},{id:''}]){
  assert.equal(snap(initial,{lab:patch}).status,'unavailable');
 }
 for(const patch of [{id:'other'},{eventId:'other'},{scenarioId:'other'},{phase:'late'}])assert.equal(snap(initial,{config:patch}).status,'unavailable');
 assert.equal(snap(initial,{settings:{scenario:{...scenario,id:'other'}}}).status,'unavailable');
 assert.equal(snap(initial,{lab:{input:{legacy:true}}}).status,'legacy');assert.equal(snap(initial,{lab:{configVersion:1}}).status,'legacy');
 assert.equal(snap(initial,{config:{version:1}}).status,'legacy');
});
test('仅投影本人保存观察、同阶段冻结引用和来源，不暴露教师参考、判读答案、评分或未投影资料',()=>{
 const input=detail(middle),before=structuredClone(input),output=e.snapshot(input,context,choice(middle));
 assert.equal(output.status,'ready');
 const s=output.snapshot;
 assert.equal(s.monitoring.proposed.id,'b');assert.equal(s.monitoring.measurement.id,'m2');assert.equal(s.monitoring.baseline.id,'m1');
 assert.equal(s.resourceAnswer.resource.id,'r2');assert.equal(s.conclusion,'本人保存结论');
 assert.equal(s.readingAnswer.reading.title,'开放阅读');assert.equal(s.viewed,true);assert.equal(s.windTo,90);
 assert.doesNotMatch(JSON.stringify(s),/隐藏|未投影内容|teacherReference|checks|score/);
 assert.deepEqual(input,before);
});
test('缺失和冲突引用不补造证据，基准必须属于更早阶段且同点位项目单位和更早采样',()=>{
 const input=detail(middle),obs=input.lab.observations;
 const s=get(middle,{settings:{monitoring:[newRecord,{...newRecord,value:90}],resources:[newRes,{...newRes,available:4}],readings:[]},points:[a],lab:{observations:{...obs,landmarks:[{id:'a',state:'inside'},{id:'a',state:'outside'}]}}});
 assert.equal(s.monitoring.proposed,null);assert.equal(s.monitoring.missingPoint,true);
 assert.equal(s.monitoring.measurement,null);assert.equal(s.monitoring.missingMeasurement,true);assert.equal(s.monitoring.baseline,null);
 assert.equal(s.resourceAnswer.resource,null);assert.equal(s.resourceAnswer.missing,true);assert.equal(s.readingAnswer.reading,null);
 assert.equal(s.invalidJudgments,2);assert.equal(s.judgments.length,0);
 for(const baseline of [{...oldRecord,phase:'middle',configVersion:1},{...oldRecord,phase:'initial',configVersion:1,unit:'µg/L'},
   {...oldRecord,phase:'initial',configVersion:1,measuredAt:newRecord.measuredAt}]){
   const result=get(middle,{settings:{monitoringBaselines:[baseline]}});
   assert.equal(result.monitoring.baseline,null);assert.equal(result.monitoring.missingBaseline,true);
 }
});
test('旧记录可回顾有效选择，但无有效计算图层时不构造模型输出',()=>{
 const original=detail(initial).lab;
 for(const lab of [{result:null},{result:{...original.result,id:''}},{result:{...original.result,features:null}},{input:{...original.input,parameters:{elapsed:0,level:1}}}]){
   const s=get(initial,{lab});assert.equal(s.frame,null);assert.equal(s.monitoring.measurement.id,'m1');
 }
 const s=get(initial,{settings:{scenario:{...scenario,lon:200}}});assert.equal(s.frame,null);
});
test('按事故阶段顺序核对原模型参数和域峰值变化，只在严格相同模型/源/计算版本/单位/阈值与案例源时计算差',()=>{
 const pair=both(),reverse=e.compare(pair.b,pair.a);
 assert.equal(pair.a.phase,'initial');assert.equal(pair.b.phase,'middle');assert.equal(pair.compatible,true);
 assert.equal(pair.peakDelta,2);assert.deepEqual(pair.changes.map(x=>[x.key,x.from,x.to]),[['control',2,3],['elapsed',60,120]]);
 assert.equal(reverse.token,pair.token);assert.equal(pair.judgmentChanges.length,1);
 const lab=detail(middle).lab;
 for(const result of [{...lab.result,unit:'mg/L'},{...lab.result,version:'v2'},{...lab.result,source:{model:'fixture',version:'v2'}},
   {...lab.result,input:{model,mapping:{level:2}}},{...lab.result,id:pair.a.frame.id}]){
  const p=e.compare(pair.a,get(middle,{lab:{result,input:result.input.mapping.level===2?{...lab.input,parameters:{...lab.input.parameters,level:2}}:lab.input}}));
  assert.equal(p.compatible,false);assert.equal(p.peakDelta,null);
 }
 assert.equal(e.compare(pair.a,get(middle,{settings:{caseVersion:'v2'}})).compatible,false);
 assert.equal(e.compare(pair.a,get(middle,{settings:{scenario:{...scenario,lon:116.01}}})).compatible,false);
 assert.equal(e.compare(pair.a,get(middle,{settings:{scenario:{...scenario,pollutant:'other'}}})).compatible,false);
});
test('不同学生范围、同阶段或同记录不允许组合为对照',()=>{
 const pair=both();
 assert.equal(e.compare(pair.a,pair.a),null);assert.equal(e.compare(pair.a,{...pair.b,phase:'initial'}),null);
 assert.equal(e.compare(pair.a,{...pair.b,scope:e.identity({...context,studentId:'other'})}),null);
 assert.equal(e.compare(pair.a,{...pair.b,scenario:{...scenario,id:'other'}}),null);
});
test('监测原记录仅在独立ID、同点位标识、同项目、原单位、坐标且真实采样时间递增时计算差值',()=>{
 const p=both();assert.deepEqual(p.measurement,{kind:'comparable',delta:1.25,unit:'mg/L'});
 const a=p.a.monitoring.measurement,b=p.b.monitoring.measurement;
 assert.equal(e.measurementComparison(a,a).kind,'same-record');
 assert.equal(e.measurementComparison(a,{...a,value:3}).kind,'changed-record');
 assert.equal(e.measurementComparison(a,{...b,pointId:'other'}).kind,'different-series');
 assert.equal(e.measurementComparison(a,{...b,pointId:null}).kind,'different-series');
 assert.equal(e.measurementComparison(a,{...b,unit:'µg/L'}).kind,'different-series');
 assert.equal(e.measurementComparison(a,{...b,parameter:'other'}).kind,'different-series');
 assert.equal(e.measurementComparison(a,{...b,time:a.time}).kind,'time-order');
 assert.equal(e.measurementComparison(a,{...b,lon:116.2}).kind,'position');
 assert.equal(e.measurementComparison(a,{...b,lon:null}).kind,'position');
 assert.equal(e.measurementComparison(a,null).kind,'incomplete');
});
test('原拟布点与资源只比较身份和版本，不从数量或距离推出优劣',()=>{
 const p=both();assert.equal(p.pointChange,'different');assert.equal(p.resourceChange,'different');
 const mid=detail(middle).lab;
 const same=get(middle,{settings:{resources:[oldRes]},lab:{observations:{...mid.observations,monitoring:{...mid.observations.monitoring,landmarkId:'a'},resource:{id:'r1',reason:'不同理由'}}}});
 const compared=e.compare(p.a,same);assert.equal(compared.pointChange,'same');assert.equal(compared.resourceChange,'same');
 const changed=get(middle,{settings:{resources:[{...oldRes,version:3}]},lab:{observations:{...mid.observations,resource:{id:'r1'}}}});
 assert.equal(e.compare(p.a,changed).resourceChange,'changed-version');
});
test('固定视野只有案例和模型口径及地标精确身份一致时共享，各图不泄漏其他阶段的采样位置',()=>{
 const p=both(),m=e.maps(p);assert.equal(m.shared,true);assert.equal(m.a.frames.length,2);assert.equal(m.b.frames.length,2);
 assert.deepEqual(m.a.samples.map(x=>x.id),['[116.1,24]']);assert.equal(m.a.samples[0].count,1);
 assert.equal(m.b.samples[0].count,2);
 const current=detail(middle).lab,shifted=record('m2',{lon:116.25,measuredAt:newRecord.measuredAt});
 const diff=get(middle,{settings:{monitoring:[shifted],monitoringBaselines:[]},lab:{observations:{...current.observations,monitoring:{...current.observations.monitoring,baselineId:''}}}});
 const shared=e.maps(e.compare(p.a,diff));assert.equal(shared.shared,true);assert.deepEqual(shared.a.samples.map(x=>x.id),['[116.1,24]']);assert.deepEqual(shared.b.samples.map(x=>x.id),['[116.25,24]']);
 const changed=e.maps(e.compare(p.a,get(middle,{points:[a,point('b',117)]})));assert.equal(changed.shared,false);assert.equal(changed.a.frames.length,1);assert.equal(changed.b.frames.length,1);
});
test('选择必须来自两条不同本人保存阶段；不自动选择，不用未开始或失效ID替代',()=>{
 const start=e.fresh(scope);assert.equal(start.first,null);assert.equal(e.select(start,scope,choices(),'first',late.id),start);
 const a=e.select(start,scope,choices(),'first',initial.id);assert.equal(e.select(a,scope,choices(),'second',initial.id),a);
 const pair=e.select(a,scope,choices(),'second',middle.id);assert.equal(pair.first,initial.id);assert.equal(pair.second,middle.id);
 assert.equal(e.selectedKey(e.select(pair,scope,choices(),'second',null),scope),null);
});
test('个人笔记按两个阶段记忆、顺序无关且不写正式答案；资料更改时保留笔记但要求重新核对',()=>{
 const p=both();let s=e.select(e.select(e.fresh(scope),scope,choices(),'first',initial.id),scope,choices(),'second',middle.id);
 s=e.edit(s,scope,p,'自己的新观察');
 assert.deepEqual(e.noteView(s,scope,p),{text:'自己的新观察',stale:false});assert.deepEqual(e.noteView(s,scope,null),{text:'自己的新观察',stale:true});
 const revised=e.compare(p.a,get(middle,{lab:{version:4}}));assert.equal(e.noteView(s,scope,revised).stale,true);
 s=e.edit(s,scope,revised,'补充笔记');assert.equal(e.noteView(s,scope,revised).stale,true);
 s=e.recheck(s,scope,revised);assert.deepEqual(e.noteView(s,scope,revised),{text:'补充笔记',stale:false});
 assert.equal(e.noteView(s,'other',revised).text,'');assert.equal(e.edit(s,'other',revised,'不能跨范围').notes.length,0);
 s=e.edit(s,scope,revised,'字'.repeat(900));assert.equal(e.noteView(s,scope,revised).text.length,e.MAX_NOTE);
 assert.equal(e.noteView(e.clear(s,scope),scope,revised).text,'');
});
test('只在面板打开、两条保存记录明确选择且列表仍获授权时加载历史，当前阶段复用已确认保存数据',()=>{
 const opts=choices();let s=e.select(e.select(e.fresh(scope),scope,opts,'first',initial.id),scope,opts,'second',middle.id);
 assert.equal(e.requests(s,scope,opts,initial.id,true).requested,false);
 s=e.setOpen(s,scope,true);
 const current=e.requests(s,scope,opts,initial.id,true);
 assert.equal(current.requested,true);assert.equal(current.loadA,null);assert.equal(current.loadB,middle.id);
 const remote=e.requests(s,scope,opts,late.id,true);assert.equal(remote.loadA,initial.id);assert.equal(remote.loadB,middle.id);
 for(const unavailable of [e.requests(s,scope,opts,initial.id,false),e.requests(s,scope,opts.filter(x=>x.id!==middle.id),initial.id,true),e.requests(s,'other',opts,initial.id,true)]){
  assert.equal(unavailable.requested,false);assert.equal(unavailable.loadA,null);assert.equal(unavailable.loadB,null);
 }
});
