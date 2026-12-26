const assert=require('assert/strict'),fs=require('fs');
const defaults=require('./dispersion-teaching-defaults.cjs'),work=require('./event-diffusion.cjs');
const aftox=require('./aftox-native.cjs'),slab=require('./slab.cjs'),{runModel}=require('./models.cjs');
const {phasePlanFor}=require('./diffusion-phase-defaults.cjs');
async function main(){
 const hcn=work.preset('ach-hcn'),tce=work.preset('trichloroethylene');
 const staged=Object.values(phasePlanFor(hcn.id));
 assert.deepEqual(staged.map(({solverDefaults})=>solverDefaults.poolArea),[8.83,4.415,.883]);
 const hcnStageResults=[];
 for(const {solverDefaults,fields,parameters} of staged){
  assert.ok(fields.some(field=>field.key==='poolArea'&&field.value.includes(String(solverDefaults.poolArea))));
  assert.ok(parameters.release.includes(`${solverDefaults.elapsedMinutes} min`));
  const r=await aftox.runModel({...defaults.aftoxTeachingDefaults(hcn).input,...solverDefaults});
  const summary=aftox.verify(r);
  hcnStageResults.push({rate:summary.evaporationRateKgMinute,distances:summary.thresholds.map(t=>t.maximumDistance)});
 }
 assert.deepEqual(hcnStageResults.map(result=>result.rate),[.78,.46,.13]);
 assert.deepEqual(hcnStageResults.map(result=>result.distances),[[838,503,321],[786,377,245],[388,191,128]]);
 console.log('PASS 氰化氢三工况的参数说明、蒸发率与原生范围');
 for(const scenario of [undefined,hcn,tce]){
  const a=defaults.aftoxTeachingDefaults(scenario),s=defaults.slabTeachingDefaults(scenario),g=defaults.gasTeachingDefaults(scenario);
  const n=await aftox.normalize(a.input);assert.equal(n.output,'contours');assert.ok(n.levels.length>0);assert.ok(n.basis.length>10);
  const sn=slab.normalize(s.input);assert.ok(sn.meteorology.length);assert.ok(sn.basis.length>10);
  runModel('gas',g.input);assert.ok(g.description.includes('教学假设'));
 }
 const a=defaults.aftoxTeachingDefaults(hcn).input;
 assert.equal(a.chemicalId,75);assert.equal(a.mass,300);assert.equal(a.poolArea,8.83);assert.equal(a.sourceType,'liquid');assert.equal(a.height,0);assert.equal(a.wind,1.47);assert.equal(a.lon,hcn.lon);assert.equal(a.localTime,'2022-10-20T18:00');assert.equal(a.utcOffset,8);assert.ok(a.basis.includes('教学')&&a.basis.includes('释放高度5m'));
 const chemicals=await aftox.chemicals();assert.equal(chemicals.find(c=>c.id===a.chemicalId).name,'HYDROGEN CYANIDE');
 assert.equal(chemicals.find(c=>c.id===defaults.aftoxTeachingDefaults(tce).input.chemicalId).name,'TRICHLOROETHYLENE');
 const changed=defaults.aftoxTeachingDefaults(hcn);changed.input.levels[0]=99;assert.equal(defaults.aftoxTeachingDefaults(hcn).input.levels[0],2.2);
 console.log('PASS 三类AFTOX/SLAB/高斯默认值完整可验证，物质匹配、原资料与教学补充值分开，默认对象独立');
 const t=defaults.slabTeachingDefaults(tce).input;assert.ok(Math.abs(t.qs*t.tsd-500)<.001);assert.equal(t.wms,.13134);assert.equal(t.meteorology[0].z0,.03);assert.equal(t.meteorology[0].ta,291.15);assert.ok(t.basis.includes('不是液池蒸发求解值'));assert.equal(defaults.teachingMapping('SLAB').level,1);assert.ok(defaults.teachingMapping('SLAB').basis.includes('ppmv'));assert.equal(defaults.teachingMapping('本地高斯烟羽').level,1);
 console.log('PASS 三氯乙烯等效源质量守恒、温度/粗糙度单位、默认阈值及适用说明');
 const runs=[];
 for(const scenario of [undefined,hcn,tce]){
  const p=defaults.aftoxTeachingDefaults(scenario),r=await aftox.runModel(p.input);aftox.verify(r);assert.equal(r.summary.kind,'contours');runs.push({name:p.name,version:r.version,chemical:r.input.chemicalName,reportSha256:r.artifact.reportSha256});
 }
 console.log('PASS 三套AFTOX默认参数直接运行原DOS程序并复核输出，包括氰化氢及三氯乙烯液池');
 const sr=await slab.runSlab(t);assert.equal(sr.runs.length,1);assert.equal(sr.runs[0].profile.length,61);assert.ok(sr.runs[0].planes.length>0);
 fs.writeFileSync('.local/dispersion-teaching-defaults-proof.json',JSON.stringify({date:'2026-11-09',groups:4,aftox:runs,slab:{version:sr.version,input:sr.input,points:sr.runs[0].profile.length,predictSha256:sr.artifact.predictSha256}},null,2)+'\n');
 console.log('PASS 三氯乙烯SLAB教学默认值实际求解，完整61点和固定高度输出');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
