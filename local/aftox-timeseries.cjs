const {hash}=require('./install-aftox.cjs');
const version='aftox-native-timeseries-1.0';
const scope='固定关心点的离散时间序列：每个时刻均独立运行AFTOX原DOS指定点计算，源项、事故起始标准时间、站点及气象保持不变。曲线仅连接已计算数值；采样峰值不是连续时间真峰值。原程序定性“可忽略”保持为空，不补零、不跨缺失点连线。持续源及被原程序改为稳态的液池不生成时间变化曲线。';
const need=(value,message,status=400)=>{if(!value)throw Object.assign(new Error(message),{status});};
function times(input){
 need(input&&typeof input==='object'&&!Array.isArray(input),'请填写关心点时间序列参数');
 need(Array.isArray(input.times)&&input.times.length>=2&&input.times.length<=12&&input.times.every(t=>typeof t==='number'&&Number.isFinite(t)&&t>=.01&&t<=1440&&t!==999),'请填写2～12个0.01～1440分钟时刻；999是原程序返回码');
 need(new Set(input.times).size===input.times.length,'采样时刻不能重复');
 need(new Set(input.times.map(Math.fround)).size===input.times.length,'采样时刻在原程序单精度下重复，请增大间隔');
 need(input.release!=='ongoing','持续源在原程序中按稳态计算，请使用指定点浓度，不生成时间变化曲线');
 return [...input.times].sort((a,b)=>a-b);
}
function common(input){const copy={...input};for(const key of ['times','elapsedMinutes','output'])delete copy[key];return JSON.stringify(Object.fromEntries(Object.keys(copy).sort().map(key=>[key,copy[key]])));}
function summarize(runs){
 const native=require('./aftox-native.cjs');
 const points=runs.map(r=>{const s=native.verify(r);return {minutes:r.input.elapsedMinutes,ppm:s.ppm,mgM3:s.mgM3,negligible:s.negligible,actualAverageMinutes:readAverage(r.artifact.report),reportSha256:r.artifact.reportSha256};});
 const numeric=points.filter(p=>p.mgM3!==null),peak=numeric.length?numeric.reduce((a,b)=>b.mgM3>a.mgM3?b:a):null;
 return {kind:'timeseries',processorVersion:version,points,sampledPeak:peak?{minutes:peak.minutes,mgM3:peak.mgM3,ppm:peak.ppm}:null};
}
function readAverage(report){const m=report.match(/CONCENTRATION AVERAGING TIME IS\s*([\d.E+-]+)\s*MIN/);need(m,'原报告缺少实际平均时间',422);return Number(m[1]);}
let active=0;
async function runSeries(input){
 const minutes=times(input),native=require('./aftox-native.cjs'),prepared=await Promise.all(minutes.map(elapsedMinutes=>native.normalize({...input,output:'point',elapsedMinutes})));
 need(active<1,'已有一组AFTOX时间序列正在运行，请完成后再试',429);active++;
 try{
  const runs=[];
  for(const p of prepared){const run=await native.runModel(p);need(/ELAPSED TIME SINCE START OF SPILL IS/.test(run.artifact.report),'原程序将当前释放情景按稳态处理，不能作为时间变化结果；请使用指定点浓度',422);runs.push(run);}
  const first=runs[0],normalized={...first.input,output:'timeseries',times:minutes};delete normalized.elapsedMinutes;
  const result={engine:'aftox-native',category:'professional-dispersion',version:native.version,name:'AFTOX原DOS关心点时间序列',input:normalized,summary:summarize(runs),artifact:first.artifact,runs,scope:first.scope+' '+scope,notes:[scope,...new Set(runs.flatMap(r=>r.notes||[]))],sources:first.sources};
  result.seriesSha256=hash(JSON.stringify(runs.map(r=>({input:r.input,inputSha256:r.artifact.inputSha256,stationSha256:r.artifact.stationSha256,reportSha256:r.artifact.reportSha256,sourceProbeSha256:r.artifact.sourceProbe?.reportSha256}))));
  verifySeries(result);return result;
 }finally{active--;}
}
function verifySeries(result){
 const minutes=times(result.input);need(Array.isArray(result.runs)&&result.runs.length===minutes.length,'时间序列原生结果数量不符',422);
 need(result.input.times.every((t,i)=>t===minutes[i]),'保存的时间序列顺序不符',422);
 const expected=common(result.input);
 for(const [i,r]of result.runs.entries()){
  need(r?.engine==='aftox-native'&&r.input?.output==='point'&&r.input.elapsedMinutes===minutes[i]&&common(r.input)===expected&&r.version===result.version,'时间序列必须采用同一关心点、源项和气象，且原文件逐时对应',422);
  const elapsed=r.artifact?.report?.match(/ELAPSED TIME SINCE START OF SPILL IS\s*([\d.E+-]+)\s*MIN/);
  need(elapsed&&Math.abs(Number(elapsed[1])-minutes[i])<=Math.max(1e-6,minutes[i]*1e-5),'原报告时刻与时间序列不符或为稳态',422);
 }
 need(result.artifact?.reportSha256===result.runs[0].artifact.reportSha256&&result.artifact?.inputSha256===result.runs[0].artifact.inputSha256&&result.artifact?.stationSha256===result.runs[0].artifact.stationSha256,'汇总原文件须对应第一个采样时刻',422);
 const signature=hash(JSON.stringify(result.runs.map(r=>({input:r.input,inputSha256:r.artifact.inputSha256,stationSha256:r.artifact.stationSha256,reportSha256:r.artifact.reportSha256,sourceProbeSha256:r.artifact.sourceProbe?.reportSha256}))));
 need(signature===result.seriesSha256,'时间序列来源清单哈希不符',422);
 return summarize(result.runs);
}
module.exports={runSeries,verifySeries,times,summarize,scope,version};
