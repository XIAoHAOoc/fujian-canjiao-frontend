const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('./monitoring-reader.cjs');
const row=(patch={})=>({id:'r1',version:2,pointId:'p1',point:'教学样点',parameter:'教学项目',unit:'mg/L',value:1.23,
  measuredAt:'2025-01-02T02:00:00Z',source:'教学测试夹具',quality:'accepted',lon:116,lat:24,...patch});
const old=(patch={})=>row({id:'old',phase:'initial',configVersion:3,measuredAt:'2025-01-01T02:00:00Z',...patch});
const reference=(patch={})=>({id:'p1',name:'参考样点',parameter:'教学项目',unit:'mg/L',method:'测试方法',frequencyMinutes:15,lon:116,lat:24,...patch});
const setup=(records=[row()],baselines=[old()])=>{
 const p=engine.project(records,baselines),entry=p.entries.find(r=>r.kind==='current');
 const state=engine.read(engine.power(engine.select(engine.fresh(),entry.key,p.entries)),entry);
 return {...p,entry,state,records};
};
const input=(patch={})=>({value:'1.2300',unit:'mg/L',metadata:true,...patch});
test('reader projects only valid authorized snapshots using existing grouping rules',()=>{
 const actual=engine.project([row(),row(),row({id:'bad',quality:'rejected'}),row({id:'conflict'}),row({id:'conflict',value:999}),
  row({id:'missing-id',pointId:undefined})],[old(),old({id:'unrelated',pointId:'p9'}),old({id:'missing',pointId:undefined})]);
 assert.equal(actual.excluded,3);
 assert.equal(actual.series.length,2);
 assert.equal(actual.entries.length,3);
 assert.deepEqual(actual.entries.map(r=>r.id).sort(),['missing-id','old','r1']);
});
test('power, selection and explicit reading gate display',()=>{
 const {entries,entry}=setup(),baseline=entries.find(r=>r.kind==='baseline');
 let s=engine.select(engine.fresh(),entry.key,entries);
 assert.equal(engine.isReading(engine.read(s,entry),entry),false);
 s=engine.power(s);
 assert.equal(engine.isReading(s,entry),false);
 assert.equal(engine.isReading(engine.read(s,baseline),baseline),false);
 s=engine.read(s,entry);
 assert.equal(engine.isReading(s,entry),true);
 assert.equal(engine.isReading(engine.power(s),entry),false);
 s=engine.select(s,baseline.key,entries);
 assert.equal(engine.isReading(s,baseline),false);
 assert.equal(engine.isReading(engine.read(s,baseline),baseline),true);
 assert.equal(engine.select(s,'not-authorized',entries).selectedKey,null);
});
test('changed snapshot contents invalidate the display and practice verification',()=>{
 const {entry,state}=setup();
 for(const patch of [{value:2},{source:'new source'},{version:3},{lon:115},{measuredAt:'2025-01-03T02:00:00Z'}]){
  const changed=setup([row(patch)]).entry;
  assert.notEqual(engine.token(changed),engine.token(entry));
  assert.equal(engine.isReading(state,changed),false);
  assert.equal(engine.verify(state,changed,input()).status,'not-read');
 }
});
test('numeric literals compare as exact decimals; no rounding, underflow or unit suffix',()=>{
 const canonical=engine.literal('1.23');
 for(const value of ['1.2300','+01.23','123e-2','0.123e1',' 1.23 '])assert.equal(engine.literal(value),canonical,value);
 for(const value of ['',' ','0x1','Infinity','1.23 mg/L','1..23','1e1001','1e','NaN'])assert.equal(engine.literal(value),null,value);
 assert.notEqual(engine.literal('1.2300000000000000001'),canonical);
 assert.notEqual(engine.literal('1e-1000'),engine.literal('0'));
 assert.equal(engine.literal('-0'),engine.literal('0.000'));
});
test('verification requires the exact numeric value, original unit and explicit metadata confirmation',()=>{
 const {entry,state}=setup();
 assert.deepEqual(engine.verify(state,entry,input()),{status:'verified',valueMatch:true,unitMatch:true,metadata:true,complete:true});
 assert.equal(engine.verify(state,entry,input({value:'1.230000001'})).valueMatch,false);
 assert.equal(engine.verify(state,entry,input({unit:'ug/L',value:'1230'})).unitMatch,false);
 assert.equal(engine.verify(state,entry,input({metadata:false})).complete,false);
 assert.equal(engine.verify(engine.power(state),entry,input()).status,'not-read');
});
test('collect only verified authorized data; preserve source, time and exact value, deduplicate',()=>{
 const {state,entry,entries}=setup();
 assert.deepEqual(engine.collect([],state,entry,input({metadata:false}),entries),[]);
 assert.deepEqual(engine.collect([],state,entry,input(),[]),[]);
 const log=engine.collect([],state,entry,input({value:'123e-2'}),entries);
 assert.equal(log.length,1);
 assert.equal(log[0].value,1.23);
 assert.equal(log[0].source,entry.source);
 assert.equal(log[0].measuredAt,entry.measuredAt);
 assert.deepEqual(engine.collect(log,state,entry,input(),entries),log);
 assert.deepEqual(engine.validReceipts([{...log[0],value:888,source:'forged'}],entries),log);
 assert.deepEqual(engine.validReceipts(log,setup([row({source:'changed'})]).entries),[]);
});
test('log is bounded to 16 records and drops entries that are no longer authorized',()=>{
 const records=Array.from({length:20},(_,i)=>row({id:'r'+i})),p=engine.project(records,[]);
 let log=[];
 for(const entry of p.entries){
  const state=engine.read(engine.power(engine.select(engine.fresh(),entry.key,p.entries)),entry);
  log=engine.collect(log,state,entry,input(),p.entries);
 }
 assert.equal(log.length,16);
 assert.deepEqual(log.map(item=>item.key),p.entries.slice(-16).map(item=>item.key));
 assert.deepEqual(engine.validReceipts(log,[]),[]);
});
test('reference is unique exact ID/project/unit, not guessed by name or coordinates',()=>{
 const {entry}=setup();
 assert.deepEqual(engine.reference(entry,[reference()]),{id:'p1',name:'参考样点',method:'测试方法',frequencyMinutes:15,lon:116,lat:24,position:'same'});
 assert.equal(engine.reference(entry,[reference({id:'different'})]),null);
 assert.equal(engine.reference(entry,[reference(),reference()]),null);
 assert.equal(engine.reference(entry,[reference({parameter:'other'})]),null);
 assert.equal(engine.reference(entry,[reference({unit:'ug/L'})]),null);
 assert.equal(engine.reference({...entry,pointId:null},[reference()]),null);
 assert.equal(engine.reference(entry,[reference({lon:117})]).position,'different');
 assert.equal(engine.reference(entry,[reference({lon:null})]).position,'unknown');
 assert.equal(engine.reference(entry,[reference({method:'',frequencyMinutes:0})]).method,null);
 assert.equal(engine.reference(entry,[reference({method:'',frequencyMinutes:0})]).frequencyMinutes,null);
});
test('only verified still-authorized unique current records may be selected for the original experiment',()=>{
 const {entry,state,entries,records}=setup(),log=engine.collect([],state,entry,input(),entries);
 assert.equal(engine.canUse(entry,state,log,records,entries),true);
 assert.equal(engine.canUse(entry,state,[],records,entries),false);
 assert.equal(engine.canUse(entry,state,log,[],entries),false);
 assert.equal(engine.canUse(entry,state,log,[row(),row()],entries),false);
 assert.equal(engine.canUse(entry,state,log,[row({value:1.24})],entries),false);
 assert.equal(engine.canUse(entry,state,log,records,[]),false);
 assert.equal(engine.canUse(entry,engine.power(state),log,records,entries),false);
 const baseline=entries.find(r=>r.kind==='baseline'),bs=engine.read(engine.select(state,baseline.key,entries),baseline);
 assert.equal(engine.canUse(baseline,bs,engine.collect(log,bs,baseline,input(),entries),records,entries),false);
});
