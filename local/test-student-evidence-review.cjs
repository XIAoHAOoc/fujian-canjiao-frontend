const test=require('node:test');
const assert=require('node:assert/strict');
const review=require('./student-evidence-review.cjs');
const replay=require('./diffusion-replay.cjs');
const row=(patch={})=>({id:'m1',version:1,pointId:'p1',point:'教学点',parameter:'教学项目',unit:'mg/L',value:1.23,
  measuredAt:'2025-01-01T01:00:00Z',source:'教学夹具',quality:'accepted',lon:116,lat:24,...patch});
const baseline=(patch={})=>row({id:'old',phase:'initial',configVersion:2,measuredAt:'2025-01-01T00:00:00Z',...patch});
const run=(id,patch={},model='本地高斯烟团')=>{
 const key=model==='本地高斯烟团'?'elapsed':model==='河流一维对流扩散'?'time':null;
 const parameters={level:1,control:3,...(key?{[key]:60}:{}),...patch};
 return {id,parameters,result:{id,version:'v2',source:{model:'fixture',version:'v1'},input:{model,mapping:{level:parameters.level}},
   unit:model==='河流一维对流扩散'?'mg/L':'mg/m³',maximum:2,features:[],clipped:false}};
};
const caseData=()=>({caseId:12,caseVersion:3,stage:0,updatedAt:'2025-01-01',completedActions:['a1','a1','not-in-case'],
 definition:{eventId:12,eventName:'福建泉港教学案例',eventTime:'2025年1月1日',source:'教学夹具',
 stages:[{key:'k1',name:'第一幕',description:'INTRO_NOT_PROJECTED',actions:[{id:'a1',actionValue:'HIDDEN_SOLUTION',reviewQuestion:{answer:'ANSWER'}},{id:'a2'}]},
 {key:'k2',name:'第二幕',actions:[]}]}});

test('frozen case outline validates both IDs and exact version, projects only safe overview metadata',()=>{
 const data=caseData(),before=structuredClone(data),outline=review.caseOutline(data,{id:'12',version:3});
 assert.deepEqual(outline,{id:'12',version:3,name:'福建省Q市QG区教学案例',time:'2025年1月1日',source:'教学夹具',
 chapters:[{key:'k1',number:1,name:'第一幕',read:1,total:2,resume:true},{key:'k2',number:2,name:'第二幕',read:0,total:0,resume:false}]});
 assert.deepEqual(data,before);
 assert.doesNotMatch(JSON.stringify(outline),/HIDDEN_SOLUTION|ANSWER|INTRO_NOT_PROJECTED|not-in-case|a1/);
 assert.equal(review.caseOutline(data,{id:'13',version:3}),null);
 assert.equal(review.caseOutline(data,{id:'12',version:4}),null);
 assert.equal(review.caseOutline({...data,definition:{...data.definition,eventId:13}},{id:'12',version:3}),null);
 assert.equal(review.caseOutline({...data,definition:{...data.definition,stages:[...data.definition.stages,data.definition.stages[0]]}},{id:'12',version:3}),null);
 assert.equal(review.caseOutline(null,{id:'12',version:3}),null);
});
test('sampling timeline sorts actual timestamps and positions marks proportionally, retaining simultaneous observations',()=>{
 const a=row(),b=row({id:'m2',measuredAt:'2025-01-01T04:00:00Z'}),same=row({id:'m3',measuredAt:'2025-01-01T09:00:00+08:00',value:2});
 const p=review.monitoringTimeline([b,same,a],[baseline()]);
 assert.deepEqual(p.times.map(t=>t.fraction),[0,.25,1]);
 assert.deepEqual(p.times.map(t=>t.entries.length),[1,2,1]);
 assert.deepEqual(p.times[1].entries.map(r=>r.value).sort(),[1.23,2]);
 const key=p.times[1].entries[1].key;
 assert.equal(review.chosenRecord(p,p.times[1].time,key).key,key);
 assert.equal(review.chosenRecord(p,p.times[1].time,'missing').key,p.times[1].entries[0].key);
 assert.equal(review.chosenRecord(p,9999,key),null);
});
test('timeline excludes invalid/conflicting/baseline-only data without inventing samples or coordinates',()=>{
 const p=review.monitoringTimeline([row(),row(),row({id:'bad',quality:'rejected'}),
 row({id:'conflict'}),row({id:'conflict',value:7}),row({id:'missing',pointId:undefined,lon:null,lat:null})],
 [baseline({id:'unlinked',pointId:'not-open'}),baseline({id:'actually-earlier',lon:117,lat:24})]);
 assert.equal(p.excluded,3);
 assert.deepEqual(p.entries.map(r=>r.id).sort(),['actually-earlier','m1','missing']);
 assert.deepEqual(p.locations.map(p=>p.coordinate),[[117,24],[116,24]]);
 assert.equal(review.samplePosition(p.entries.find(r=>r.id==='missing')),null);
 const empty=review.monitoringTimeline([],[baseline()]);
 assert.deepEqual(empty.times,[]);assert.equal(empty.first,null);assert.equal(empty.last,null);
 const one=review.monitoringTimeline([row()],[]);
 assert.equal(one.times[0].fraction,.5);
});
test('exact original sampling positions aggregate only identical coordinates and preserve different recorded positions',()=>{
 const p=review.monitoringTimeline([row(),row({id:'m2',lon:116.000001}),row({id:'m3'}),row({id:'bad-coord',lon:200,lat:24})],[]);
 assert.equal(p.locations.length,2);
 assert.deepEqual(p.locations.map(p=>p.count).sort(),[1,2]);
 assert.equal(review.samplePosition(p.entries.find(r=>r.id==='bad-coord')),null);
 assert.equal(review.samplePosition(p.entries.find(r=>r.id==='m1')),JSON.stringify([116,24]));
});
test('map projection keeps sample coordinates separate from model features and landmarks across a fixed frame',()=>{
 const frames=[run('a'),run('b',{elapsed:120})];
 frames[0].result.features=[{geometry:{type:'Point',coordinates:[116.1,24.1]},properties:{}}];
 const landmarks=[{id:'hypothetical',geometry:{coordinates:[116.05,24.05]},properties:{name:'假设参照'}}];
 const {locations}=review.monitoringTimeline([row(),row({id:'other',lon:117}),row({id:'missing',lon:null})],[]);
 const noSamples=replay.mapProjection(frames,{lon:116,lat:24},landmarks);
 assert.equal(noSamples.samples,undefined);
 const map=replay.mapProjection(frames,{lon:116,lat:24},landmarks,[...locations,{id:'invalid',coordinate:[500,24],count:1}]);
 assert.equal(map.samples.length,2);
 assert.equal(map.landmarks.length,1);
 assert.deepEqual(map.frames.map(f=>f.features.length),[1,0]);
 assert.deepEqual(map.samples.find(p=>p.id===JSON.stringify([116,24])).point,map.source);
 for(const item of map.samples){assert(item.point[0]>=0&&item.point[0]<=map.w);assert(item.point[1]>=0&&item.point[1]<=map.h);}
 assert.deepEqual(map,replay.mapProjection(frames,{lon:116,lat:24},landmarks,locations));
});
test('model time names are independent of sample timestamps; steady model has no simulated timestamp',()=>{
 assert.deepEqual(review.modelLabel(run('a',{elapsed:360})),{kind:'duration',seconds:360});
 assert.deepEqual(review.modelLabel(run('b',{time:900},'河流一维对流扩散')),{kind:'duration',seconds:900});
 assert.deepEqual(review.modelLabel(run('c',{},'本地高斯烟羽')),{kind:'steady',seconds:null});
 assert.deepEqual(review.modelLabel(run('d',{elapsed:0})),{kind:'unknown',seconds:null});
 assert.equal(review.frameToken(run('d',{elapsed:0})),null);
 assert.equal(review.frameToken({...run('c'),id:'not-the-server-result'}),null);
});
test('explicit pin requires both exact authorized snapshot identities, deduplicates and detects stale data',()=>{
 const entries=review.monitoringTimeline([row()],[baseline()]).entries,frames=[run('a')],record=entries.at(-1),frame=frames[0];
 const log=review.pin([],record,frame,entries,frames);
 assert.equal(log.length,1);
 assert.deepEqual(review.pin(log,record,frame,entries,frames),log);
 assert.deepEqual(review.pin([],record,frame,[],frames),[]);
 assert.deepEqual(review.pin([],record,frame,entries,[]),[]);
 assert.deepEqual(review.pin([],undefined,frame,entries,frames),[]);
 assert.deepEqual(review.validPairs(log,review.monitoringTimeline([row({source:'changed'})],[baseline()]).entries,frames),[]);
 assert.deepEqual(review.validPairs(log,entries,[run('a',{elapsed:90})]),[]);
 assert.deepEqual(review.validPairs(log,entries,[run('b')]),[]);
 assert.deepEqual(review.validPairs([{...log[0],key:'fake-key'}],entries,frames),log);
});
test('retained pair list is limited to six and dropped when a snapshot or original sample is gone; no mutation',()=>{
 const {entries}=review.monitoringTimeline([row()],[]),frames=Array.from({length:10},(_,i)=>run('c'+i,{elapsed:i+1}));
 const before=structuredClone({entries,frames});
 let log=[];
 for(const frame of frames)log=review.pin(log,entries[0],frame,entries,frames);
 assert.deepEqual(log.map(item=>item.frameId),['c4','c5','c6','c7','c8','c9']);
 assert.deepEqual(review.validPairs(log,entries,frames.slice(-2)).map(item=>item.frameId),['c8','c9']);
 assert.deepEqual(review.validPairs(log,[],frames),[]);
 assert.deepEqual({entries,frames},before);
});
