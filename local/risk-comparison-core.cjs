const catalog=require('./risk-catalog.json');

const displayValue=(value)=>value===undefined?'未填写':typeof value==='number'?String(value):String(value??'未填写');

// Compare saved snapshots, never rounded values displayed in the result panel.
function compareRiskRuns(baseline,experiment){
 if(baseline.id===experiment.id)throw new Error('请选择两条不同的计算记录');
 if(baseline.modelType!==experiment.modelType||baseline.version!==experiment.version)throw new Error('只支持相同模型、相同版本的记录比较');
 const definition=catalog.find(c=>c.id===baseline.modelType);
 if(!definition)throw new Error('请选择风险教学计算记录');
 const parameters=[];
 const add=(key,label,a,b,basis=false)=>parameters.push({key,label,baseline:a,experiment:b,changed:a!==b,basis});
 if(baseline.modelType==='risk-grade'){
  const aa=baseline.input.substances||[],bb=experiment.input.substances||[];
  for(let i=0;i<Math.max(aa.length,bb.length);i++)for(const [key,label] of [['name','名称或 CAS'],['quantity','最大存在量（t）'],['threshold','临界量（t）'],['basis','临界量依据']]){
   add(`substances.${i}.${key}`,`物质 ${i+1} · ${label}`,aa[i]?.[key],bb[i]?.[key],key==='basis');
  }
  add('processScore','工艺合计分值 M',baseline.input.processScore,experiment.input.processScore);
  for(const [key,label] of definition.media||[])add(key,`${label}敏感程度 E`,baseline.input[key],experiment.input[key]);
 }else{
  for(const [key,label] of definition.fields)add(String(key),String(label),baseline.input[key],experiment.input[key]);
  for(const {key,label} of definition.choices||[])add(key,label,baseline.input[key],experiment.input[key]);
 }
 add('parameterSource','参数来源与假设',baseline.input.parameterSource,experiment.input.parameterSource,true);
 const changes=parameters.filter(p=>p.changed&&!p.basis),basisChanged=parameters.some(p=>p.changed&&p.basis);
 if(!baseline.metrics.length||!experiment.metrics.length)throw new Error('结果指标缺失，无法比较');
 const metricKeys=Array.from(new Set([...baseline.metrics,...experiment.metrics].map(m=>m.key)));
 const metrics=metricKeys.map(key=>{
  const a=baseline.metrics.find(m=>m.key===key),b=experiment.metrics.find(m=>m.key===key),present=a||b;
  if(a&&b&&a.unit!==b.unit)throw new Error('结果指标单位不一致，无法比较');
  const numeric=typeof a?.value==='number'&&Number.isFinite(a.value)&&typeof b?.value==='number'&&Number.isFinite(b.value);
  const delta=numeric?b.value-a.value:null;
  const relative=numeric&&a.value!==0?(b.value-a.value)/Math.abs(a.value)*100:null;
  return {key,label:present.label,unit:present.unit,baseline:a?.value??'当前分支无此指标',experiment:b?.value??'当前分支无此指标',delta:delta!==null&&Number.isFinite(delta)?delta:null,percent:relative!==null&&Number.isFinite(relative)?relative:null,numeric,zeroBaseline:numeric&&a.value===0};
 });
 return {parameters,changes,basisChanged,metrics,singleVariable:changes.length===1&&!basisChanged};
}

function comparisonReport(baseline,experiment,observation){
 const comparison=compareRiskRuns(baseline,experiment);
 const rows=(data)=>data.map(([label,a,b])=>`- ${label}\n  - 基准：${displayValue(a)}\n  - 对比：${displayValue(b)}`).join('\n');
 return `# 风险模型比较实验记录\n\n模型：${catalog.find(c=>c.id===baseline.modelType)?.title}\n版本：${baseline.version}\n\n基准：${baseline.name}\n记录编号：${baseline.id}\n保存时间：${baseline.createdAt||'见原计算书'}\n\n对比：${experiment.name}\n记录编号：${experiment.id}\n保存时间：${experiment.createdAt||'见原计算书'}\n\n## 控制变量自检\n\n${comparison.singleVariable?'仅一个输入参数变化，且所填来源与假设文本一致；仍须人工核对工况。':`有 ${comparison.changes.length} 个输入参数变化${comparison.basisChanged?'，且来源或假设文本变化':''}，请说明可比性，不宜直接归因为单一参数。`}\n\n## 输入快照\n\n${rows(comparison.parameters.map(p=>[p.label,p.baseline,p.experiment]))}\n\n## 结果比较\n\n${rows(comparison.metrics.map(m=>[`${m.label}${m.unit?'（'+m.unit+'）':''}`,m.baseline,m.experiment]))}\n\n相对变化按（对比−基准）/|基准|×100%计算；基准为零、文本分支和非有限结果不计算百分比。\n\n## 学生解释\n\n${observation.trim()||'待填写：预测变化方向；解释公式关系或分支改变；说明库存限制和适用条件；列出仍需核实的资料。'}\n\n## 公式\n\n${baseline.formula}\n\n## 适用范围\n\n${baseline.scope}\n\n${experiment.scope===baseline.scope?'':experiment.scope+'\n\n'}## 参考来源\n\n${baseline.sources.map(s=>`${s.name}\n${s.url}`).join('\n\n')}\n\n本记录用于课堂实验与讲评；两条原始计算记录保持独立，正式评阅请将记录编号及本文件关联到分步实训。\n`;
}

module.exports={displayValue,compareRiskRuns,comparisonReport};
