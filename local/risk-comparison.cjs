const {createHash}=require('crypto');
const {isDeepStrictEqual}=require('util');
const {runRiskModel}=require('./risk-models.cjs');
const {compareRiskRuns,displayValue}=require('./risk-comparison-core.cjs');
const VERSION='risk-comparison-1.0';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail=(condition,message,status=400)=>{if(!condition){const error=new Error(message);error.status=status;throw error;}};
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

function source(record){
 fail(record&&uuid.test(record.id)&&typeof record.name==='string','比较来源记录无效',409);
 fail(record.output?.category==='risk-source'&&record.model!=='evaporation-balance','请选择可复算的风险源项、评价初判或筛选记录');
 const output=record.output;
 const recomputed=runRiskModel(record.model,output.input);
 fail(record.version===recomputed.version&&isDeepStrictEqual(output,JSON.parse(JSON.stringify(recomputed))),'原计算快照或版本已损坏，请核对后重新计算',409);
 const createdAt=record.createdAt==null?null:new Date(record.createdAt).toISOString();
 return {id:record.id,name:record.name,model:record.model,version:record.version,createdAt,sha256:hash(output),output};
}
function build(input,baseline,experiment){
 fail(input&&typeof input==='object'&&!Array.isArray(input),'请填写比较实验');
 fail(Object.keys(input).every(k=>['baselineId','experimentId','prediction','observation'].includes(k)),'比较实验只接受来源编号、预测及解释');
 for(const key of ['baselineId','experimentId'])fail(typeof input[key]==='string'&&uuid.test(input[key]),'请选择两条已保存计算');
 fail(input.baselineId!==input.experimentId,'请选择两条不同的计算记录');
 const values={baselineId:input.baselineId,experimentId:input.experimentId};
 for(const [key,label,max] of [['prediction','原预测与依据',2000],['observation','结果解释与反思',5000]]){
  fail(typeof input[key]==='string'&&input[key].trim().length>=10&&input[key].length<=max,`${label}须填写10～${max}字`);
  values[key]=input[key].trim();
 }
 fail(baseline.id===values.baselineId&&experiment.id===values.experimentId,'比较实验来源编号与快照不一致',409);
 let comparison;
 try{comparison=compareRiskRuns({...baseline.output,id:baseline.id},{...experiment.output,id:experiment.id});}
 catch(error){fail(false,error.message);}
 const result=JSON.parse(JSON.stringify({category:'risk-comparison',modelType:'risk-comparison',name:'风险模型比较实验',version:VERSION,input:values,
  baseline,experiment,comparison,
  scope:'比较同一模型及版本的已保存课堂计算。单变量自检只核对所填参数与依据文本，不能代替真实工况核定；多参数变化不能直接归因为一个参数。预测为学生回填的课前记录，本系统不证明其填写早于结果。保存及引用不自动评分，正式成绩由教师评阅。'}));
 return {...result,recordSha256:hash(result)};
}
async function run(input,load){
 fail(input&&typeof input==='object'&&!Array.isArray(input),'请填写比较实验');
 for(const key of ['baselineId','experimentId'])fail(typeof input[key]==='string'&&uuid.test(input[key]),'请选择两条已保存计算');
 const baseline=source(await load(input.baselineId)),experiment=source(await load(input.experimentId));
 return build(input,baseline,experiment);
}
function verify(result){
 try{
  fail(result?.version===VERSION,'比较实验版本无效',409);
  for(const snapshot of [result.baseline,result.experiment]){
   fail(snapshot&&snapshot.sha256===hash(snapshot.output),'来源快照校验失败',409);
   fail(isDeepStrictEqual(source(snapshot),snapshot),'来源快照结构不一致',409);
  }
  fail(isDeepStrictEqual(build(result.input,result.baseline,result.experiment),result),'比较实验内容与来源不一致',409);
  return result;
 }catch(error){fail(false,`比较实验完整性复核失败：${error.message}`,409);}
}
function report(record,result){
 verify(result);
 const {baseline:a,experiment:b,comparison:c}=result;
 return [
  {text:`记录：${record.name}\n编号：${record.id}\n比较版本：${VERSION}\n来源模型版本：${a.version}\n实验内容快照SHA-256：${result.recordSha256}`},
  {heading:true,text:'原预测与依据（学生回填）'},{text:result.input.prediction},
  {heading:true,text:'结果解释与反思'},{text:result.input.observation},
  {heading:true,text:'控制变量自检'},
  {text:c.singleVariable?'一个输入参数改变，来源与假设文本一致。':`${c.changes.length}个输入参数改变；${c.basisChanged?'依据文本也改变。':'依据文本一致。'}请核对可比性。`},
  {heading:true,text:'来源计算快照'},
  ...[a,b].flatMap((x,i)=>[{label:true,text:i===0?'基准计算':'对比计算'},
   {text:`名称：${x.name}\n编号：${x.id}\n保存时间：${x.createdAt||'未记录'}\n输入与输出快照SHA-256：${x.sha256}`}]),
  {heading:true,text:'输入参数'},
  {table:true,headers:['参数','基准','对比'],rows:c.parameters.map(x=>[x.label,displayValue(x.baseline),displayValue(x.experiment)])},
  {heading:true,text:'结果比较（原始数值）'},
  {table:true,headers:['指标及单位','基准','对比'],rows:c.metrics.map(x=>[`${x.label} ${x.unit||''}`,displayValue(x.baseline),displayValue(x.experiment)])},
  {table:true,headers:['指标','变化量','相对变化（%）'],rows:c.metrics.map(x=>[x.label,x.delta===null?'不适用':String(x.delta),x.percent===null?x.zeroBaseline?'基准为零，不计算':'不适用':String(x.percent)])},
  {text:'相对变化=（对比−基准）/|基准|×100%。文本分支、零基准与非有限结果不计算百分比。'},
  {heading:true,text:'公式、适用范围与来源'},
  {text:a.output.formula},{text:a.output.scope},...(a.output.scope===b.output.scope?[]:[{text:b.output.scope}]),
  ...a.output.sources.map(x=>({text:`${x.name}\n${x.url}`})),{text:result.scope}
 ];
}
function workbook(record,result,ExcelJS){
 verify(result);
 const w=new ExcelJS.Workbook();
 const add=(name,headers,rows)=>{const s=w.addWorksheet(name);s.addRow(headers);s.addRows(rows);s.views=[{state:'frozen',ySplit:1}];s.columns.forEach((c,i)=>c.width=i===0?42:30);return s;};
 const summary=add('实验记录',['项目','内容'],[
  ['名称',record.name],['编号',record.id],['比较版本',VERSION],['实验内容快照SHA-256',result.recordSha256],['原预测与依据（学生回填）',result.input.prediction],['结果解释与反思',result.input.observation],
  ['变化参数数',result.comparison.changes.length],['依据文本是否改变',result.comparison.basisChanged?'是':'否'],['单变量自检',result.comparison.singleVariable?'通过，仍须核对实际工况':'请说明可比性'],['适用边界',result.scope],
  ...[result.baseline,result.experiment].flatMap((x,i)=>[[i?'对比编号':'基准编号',x.id],['来源名称',x.name],['来源版本',x.version],['来源保存时间',x.createdAt],['输入与输出快照SHA-256',x.sha256],['公式',x.output.formula],['来源适用范围',x.output.scope],...x.output.sources.map(s=>[s.name,s.url])])
 ]);summary.getColumn(2).width=105;
 add('输入对照',['参数','基准','对比','状态'],result.comparison.parameters.map(x=>[x.label,x.baseline??'未填写',x.experiment??'未填写',x.changed?x.basis?'依据变化':'已改变':'一致']));
 add('结果对照',['指标','单位','基准','对比','变化量','相对变化（%）'],result.comparison.metrics.map(x=>[x.label,x.unit||'',x.baseline,x.experiment,x.delta,x.percent]));
 for(const [i,x] of [result.baseline,result.experiment].entries()){
  add(i?'对比原始指标':'基准原始指标',['指标','值','单位'],x.output.metrics.map(m=>[m.label,m.value,m.unit||'']));
  if(x.output.series)add(i?'对比原始曲线':'基准原始曲线',['时间（s）','累计质量（kg）'],x.output.series.map(p=>[p.time,p.mass]));
 }
 return w;
}
module.exports={run,verify,report,workbook,VERSION};
