const test=require('node:test');
const assert=require('node:assert/strict');
const board=require('./student-evidence-board.cjs');
const reader=require('./monitoring-reader.cjs');
const review=require('./student-evidence-review.cjs');
const row=(patch={})=>({id:'r1',version:2,pointId:'p1',point:'教学点',parameter:'教学项目',unit:'mg/L',value:1.23,
  measuredAt:'2025-01-02T00:00:00Z',source:'教学监测来源',quality:'accepted',lon:116,lat:24,...patch});
const baseline=(patch={})=>row({id:'earlier',phase:'initial',configVersion:1,measuredAt:'2025-01-01T00:00:00Z',...patch});
const frame=(id='calc1',patch={})=>{
 const {model='本地高斯烟团',parameters:change={},...resultPatch}=patch;
 const params={level:1,control:5,...(model==='本地高斯烟团'?{elapsed:60}:model==='河流一维对流扩散'?{time:60}:{}),...change};
 return {id,parameters:params,result:{id,input:{model,mapping:{level:params.level}},source:{model:'fixture',version:'v1'},version:'v2',
  unit:model==='河流一维对流扩散'?'mg/L':'mg/m³',maximum:2,features:[],clipped:false,...resultPatch}};
};
const fixture=(patch={})=>({phaseName:'事故中期',version:3,caseVersion:'教学版-v1',
 plan:{fields:[{key:'background',label:'背景',value:'原始课堂资料',source:'原资料来源'}]},
 fields:[{key:'control',label:'操纵参数',value:3,unit:'m/s',source:'冻结参数来源',editable:true}],
 readings:[{id:'material',category:'教学资料',title:'已指定资料',version:4,source:'资料库来源',
  fields:[{key:'guide',label:'说明',value:'已开放内容'}]}],
 records:[row()],baselines:[baseline()],frames:[frame()],...patch});
const ref=e=>({key:e.key,token:e.token});
const details=e=>Object.fromEntries(e.details.map(item=>[item.label,item.value]));
const entry=(catalog,kind)=>catalog.entries.find(e=>e.kind===kind);
test('catalog projects only existing five source categories with exact provenance; all source inputs unmodified',()=>{
 const data=fixture(),before=structuredClone(data),c=board.catalog(data);
 assert.equal(c.entries.length,6);
 assert.deepEqual([...new Set(c.entries.map(e=>e.kind))],board.KINDS);
 assert.equal(c.excluded,0);
 assert.equal(entry(c,'case').source,'原资料来源');
 assert.equal(details(entry(c,'case')).原始资料,'原始课堂资料');
 assert.equal(details(entry(c,'reading')).说明,'已开放内容');
 assert.equal(details(entry(c,'parameter')).发布初值,'3 m/s');
 assert.equal(details(entry(c,'calculation'))['参数 · 操纵参数'],'5 m/s');
 assert.equal(details(entry(c,'calculation')).计算域最大值,'2 mg/m³');
 assert.equal(details(entry(c,'calculation')).模型时间,'60 秒（模型推演时长）');
 assert.deepEqual(data,before);
 assert.doesNotMatch(JSON.stringify(c),/答案正确|自动评分/);
});
test('exact samples retain raw unit, time, record/config versions; missing coordinates are not inferred',()=>{
 const c=board.catalog(fixture({records:[row({lon:null,lat:null})],baselines:[baseline()]}));
 const samples=c.entries.filter(e=>e.kind==='monitoring');
 assert.equal(samples.length,2);
 const current=samples.find(e=>e.version.startsWith('事故中期'));
 assert.equal(current.version,'事故中期 · 配置 v3 · 记录 v2');
 assert.equal(details(current).原始读数,'1.23 mg/L');
 assert.equal(details(current).原始采样时间,'2025-01-02T00:00:00Z');
 assert.equal(details(current).采样坐标,'未记录');
 assert.equal(samples.find(e=>e.version.startsWith('事故初期')).version,'事故初期 · 配置 v1 · 记录 v2');
});
test('missing source is visible and original declared source placeholder is preserved, not fabricated',()=>{
 const c=board.catalog(fixture({plan:{fields:[{key:'a',label:'来源缺失',value:'内容'},{key:'b',label:'明确无来源',value:'内容',source:'无'}]}}));
 const a=c.entries.find(e=>e.title==='来源缺失'),b=c.entries.find(e=>e.title==='明确无来源');
 assert.equal(a.sourceKnown,false);assert.equal(a.source,'未记录');
 assert.equal(b.sourceKnown,false);assert.equal(b.source,'无');
});
test('invalid, rejected, conflicting and baseline-only observations, conflicting source keys and invalid frames are excluded',()=>{
 const c=board.catalog(fixture({plan:{fields:[{key:'x',label:'同一字段',value:'A',source:'S'},{key:'x',label:'同一字段',value:'B',source:'S'}]},
  readings:[{id:'r',version:1,title:'冲突阅读',source:'S',fields:[{key:'k',label:'K',value:'A'},{key:'k',label:'K',value:'B'}]}],
  records:[row(),row(),row({id:'bad',quality:'rejected'}),row({id:'conflict'}),row({id:'conflict',value:9})],
  baselines:[baseline({pointId:'not-in-current'})],frames:[frame('invalid',{parameters:{elapsed:0}})]}));
 assert.equal(c.excluded,7);
 assert.deepEqual(c.entries.map(e=>e.kind),['parameter','monitoring']);
 assert.equal(c.entries.find(e=>e.kind==='monitoring').title,'教学点 · 教学项目');
 assert.equal(board.catalog({}).entries.length,0);
});
test('same identity equal snapshots coalesce, changed versions and distinct records are independent',()=>{
 const data=fixture(),c=board.catalog(fixture({plan:{fields:[data.plan.fields[0],data.plan.fields[0]]},readings:[data.readings[0],data.readings[0],{...data.readings[0],version:5}],
 records:[row(),row({version:3})],baselines:[],frames:[frame(),frame()]}));
 assert.equal(c.entries.filter(e=>e.kind==='case').length,1);
 assert.equal(c.entries.filter(e=>e.kind==='reading').length,2);
 assert.equal(c.entries.filter(e=>e.kind==='monitoring').length,2);
 assert.equal(c.entries.filter(e=>e.kind==='calculation').length,1);
});
test('calculation and monitoring refs from the previous recap use exact identities and an explicit pair add',()=>{
 const data=fixture(),c=board.catalog(data),record=reader.project(data.records,data.baselines).entries.find(e=>e.kind==='current');
 const refs=board.refsForPair(record,data.frames[0]);
 assert.equal(refs.length,2);assert.equal(refs[0].token,reader.token(record));assert.equal(refs[1].token,review.frameToken(data.frames[0]));
 assert.equal(board.refsForPair(record,null),null);
 const fresh=board.fresh(),state=board.addSources(fresh,refs,c.entries);
 assert.equal(state.items.length,2);assert.equal(state.notice.added,2);
 assert.deepEqual(state.items.map(item=>item.role),['unassigned','unassigned']);
 assert.deepEqual(state.items.map(item=>item.note),['','']);
 assert.equal(board.addSources(state,refs,c.entries).notice.code,'duplicate');
 assert.deepEqual(fresh.items,[]);
});
test('request must match current user/config/lab scope and be newer than the handled sequence',()=>{
 const c=board.catalog(fixture()),refs=[ref(c.entries[0])],request={scope:'student/event/config/version/lab',sequence:2,refs};
 assert.equal(board.requestMatches(request,request.scope,1),true);
 assert.equal(board.requestMatches(request,'other-student/event/config/version/lab',1),false);
 assert.equal(board.requestMatches(request,request.scope,2),false);
 assert.equal(board.requestMatches(request,request.scope,3),false);
 assert.equal(board.requestMatches({...request,refs:[{key:'x'}]},request.scope,null),false);
 assert.equal(board.requestMatches({...request,sequence:0},request.scope,null),false);
});
test('pair add is atomic on stale references or capacity, with no partial result or silent replacement',()=>{
 const data=fixture({frames:Array.from({length:12},(_,i)=>frame('c'+i))}),c=board.catalog(data);
 const wanted=c.entries.filter(e=>e.kind==='calculation').slice(0,11);
 let state=board.addSources(board.fresh(),wanted.map(ref),c.entries);
 const record=c.entries.find(e=>e.kind==='monitoring'),newFrame=c.entries.filter(e=>e.kind==='calculation').at(-1);
 assert.equal(state.items.length,11);
 let blocked=board.addSources(state,[ref(record),ref(newFrame)],c.entries);
 assert.equal(blocked.notice.code,'full');assert.deepEqual(blocked.items,state.items);
 blocked=board.addSources(state,[ref(record),{...ref(newFrame),token:'forged'}],c.entries);
 assert.equal(blocked.notice.code,'stale');assert.deepEqual(blocked.items,state.items);
 // Already placed source + one missing consumes only one slot.
 state=board.addSources(state,[ref(wanted[0]),ref(newFrame)],c.entries);
 assert.equal(state.items.length,12);assert.equal(state.notice.added,1);
 assert.equal(board.addSources(state,[ref(record)],c.entries).notice.code,'full');
});
test('student-authored role, note and manual checks are separate from original evidence and move in the requested order',()=>{
 const c=board.catalog(fixture()),state=board.addSources(board.fresh(),c.entries.slice(0,2).map(ref),c.entries);
 const first=state.items[0].id,second=state.items[1].id;
 const annotated=board.edit(state,first,{role:'limit',note:'我需核对实际模型条件。',sourceChecked:true,boundaryChecked:true,title:'伪造证据标题'},c.entries);
 assert.equal(annotated.items[0].note,'我需核对实际模型条件。');
 assert.equal(annotated.items[0].role,'limit');
 assert.equal(annotated.items[0].title,undefined);
 assert.equal(board.view(annotated,c.entries)[0].evidence.title,c.entries[0].title);
 assert.equal(state.items[0].note,'');
 assert.deepEqual(board.move(annotated,first,1).items.map(i=>i.id),[second,first]);
 assert.equal(board.move(annotated,first,-1),annotated);
 const bounded=board.edit(annotated,first,{note:'x'.repeat(900),role:'forged',sourceChecked:'true'},c.entries);
 assert.equal(bounded.items[0].note.length,board.MAX_NOTE);
 assert.equal(bounded.items[0].role,'limit');
 assert.equal(bounded.items[0].sourceChecked,true);
});
test('stale snapshots hide old source and invalidate visible counts while preserving only student notes; new evidence can be explicitly re-added',()=>{
 const data=fixture(),c=board.catalog(data),sample=c.entries.find(e=>e.kind==='monitoring'&&e.version.startsWith('事故中期'));
 let state=board.addSources(board.fresh(),[ref(sample)],c.entries);
 const id=state.items[0].id;
 state=board.edit(state,id,{role:'observation',note:'我的原有笔记',sourceChecked:true,boundaryChecked:true},c.entries);
 const changed=board.catalog(fixture({records:[row({source:'改变来源'})]}));
 const stale=board.view(state,changed.entries)[0];
 assert.equal(stale.evidence,null);assert.equal(stale.item.note,'我的原有笔记');
 assert.equal(board.summary(state,changed.entries).active,0);
 assert.equal(board.summary(state,changed.entries).stale,1);
 assert.equal(board.summary(state,changed.entries).sourceChecked,0);
 assert.equal(board.summary(state,changed.entries).notes,0);
 const newSource=changed.entries.find(e=>e.key===sample.key);
 assert.notEqual(newSource.token,sample.token);
 const combined=board.addSources(state,[ref(newSource)],changed.entries);
 assert.equal(combined.items.length,2);assert.equal(combined.items[1].note,'');
 assert.equal(board.view(combined,changed.entries)[0].evidence,null);
 assert.equal(board.view(combined,changed.entries)[1].evidence.source,'改变来源');
 assert.equal(board.remove(combined,id).items.length,1);
 assert.equal(board.clear(combined).items.length,0);
});
test('failed or evicted calculation and changed plan versions never silently resolve old references',()=>{
 const c=board.catalog(fixture()),data=fixture();
 let state=board.addSources(board.fresh(),[ref(entry(c,'case')),ref(entry(c,'calculation'))],c.entries);
 const invalid=board.catalog({...data,version:4,frames:[]});
 assert.deepEqual(board.view(state,invalid.entries).map(row=>row.evidence),[null,null]);
 assert.equal(board.summary(state,invalid.entries).stale,2);
 const changed=board.catalog({...data,frames:[frame('calc1',{parameters:{elapsed:120}})]});
 assert.equal(board.view(state,changed.entries)[1].evidence,null);
 // New data must be explicitly chosen. Stale rows can't set new source check flags.
 const id=state.items[1].id;
 const next=board.edit(state,id,{sourceChecked:true,boundaryChecked:true,note:'仍可保留自己的问题'},changed.entries);
 assert.equal(next.items[1].sourceChecked,false);assert.equal(next.items[1].boundaryChecked,false);
 assert.equal(next.items[1].note,'仍可保留自己的问题');
});
test('the board summary is a count of active manual annotations, not any grade, correctness or required submission',()=>{
 const c=board.catalog(fixture()),state=board.addSources(board.fresh(),[ref(entry(c,'case')),ref(entry(c,'reading'))],c.entries);
 const marked=board.edit(state,state.items[0].id,{role:'basis',note:'自写解释',sourceChecked:true,boundaryChecked:false},c.entries);
 assert.deepEqual(board.summary(marked,c.entries),{
 active:2,stale:0,counts:{case:1,parameter:0,reading:1,monitoring:0,calculation:0},labelled:1,notes:1,sourceChecked:1,boundaryChecked:0});
});
