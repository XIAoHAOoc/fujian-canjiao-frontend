const assert=require('assert/strict'),fs=require('fs'),vm=require('vm'),ts=require('typescript');
const catalog=require('./risk-catalog.json'),{runRiskModel}=require('./risk-models.cjs');
const compiled=ts.transpileModule(fs.readFileSync('next/components/local-operations/risk-screening.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
const context={exports:{},require:name=>{assert.equal(name,'../../../local/risk-catalog.json');return catalog;}};vm.runInNewContext(compiled,context);
const {screeningDraft}=context.exports;
const source=(model,overrides={})=>({...runRiskModel(model,{...catalog.find(c=>c.id===model).example,parameterSource:'虚构参数：独立验证',...overrides}),id:'saved-'+model,name:'课堂源项'});
for(const model of ['gas-leak','pool-evaporation','flash-evaporation']){
 const original=source(model,model==='pool-evaporation'?{availableMass:.5}:{inventory:.5}),before=JSON.stringify(original),draft=screeningDraft(original);
 assert.equal(draft.rate,original.metrics.find(m=>m.key==='rate').value);
 assert.equal(draft.duration,original.metrics.find(m=>m.key==='effectiveDuration').value);
 assert.ok(draft.duration<original.input.duration);
 assert.equal(JSON.stringify(original),before);
 for(const key of ['releaseDensity','airDensity','wind10','distance','sourceDiameter','inventory','wind','temperature'])assert.equal(draft[key],undefined);
 assert.ok(draft.parameterSource.includes(original.id));assert.ok(draft.parameterSource.includes(original.version));assert.ok(draft.parameterSource.includes('全部进入大气'));
 assert.ok(draft.parameterSource.length<=2000);
 // The two accepted values really run in the target model after explicit missing data is provided.
 const {name,...input}=draft;
 const result=runRiskModel('richardson',{...catalog.find(c=>c.id==='richardson').example,...input});
 assert.equal(result.input.duration,draft.duration);assert.equal(result.input.rate,draft.rate);
 assert.ok(result.input.parameterSource.includes(original.id));
 if(model==='flash-evaporation')assert.ok(result.input.parameterSource.includes('本次源项仅为闪蒸蒸气'));
}
console.log('PASS 气体、液池和闪蒸源项接续、库存耗尽时长、目标模型计算与来源留存，原记录不变');
assert.throws(()=>screeningDraft(source('liquid-leak')),/不能直接/);
assert.throws(()=>screeningDraft(source('pool-heat-evaporation')),/不能直接/);
assert.throws(()=>screeningDraft(source('risk-grade')),/不能直接/);
assert.throws(()=>screeningDraft({...source('gas-leak'),id:null}),/先保存/);
assert.throws(()=>screeningDraft({...source('gas-leak'),version:'future'}),/版本/);
assert.throws(()=>screeningDraft(source('gas-leak',{pressure:101325})),/零释放/);
assert.throws(()=>screeningDraft(source('gas-leak',{inventory:1e-9})),/超出/);
for(const value of [NaN,Infinity,'1']){
 const bad=source('gas-leak');bad.metrics.find(m=>m.key==='rate').value=value;assert.throws(()=>screeningDraft(bad),/指标/);
}
const badUnit=source('gas-leak');badUnit.metrics.find(m=>m.key==='rate').unit='g/s';assert.throws(()=>screeningDraft(badUnit),/单位/);
const duplicated=source('gas-leak');duplicated.metrics.push({...duplicated.metrics.find(m=>m.key==='rate')});assert.throws(()=>screeningDraft(duplicated),/指标/);
console.log('PASS 液体、时变热量蒸发、未保存、未知版本、零释放及指标异常拦截；不代填密度或气象');
