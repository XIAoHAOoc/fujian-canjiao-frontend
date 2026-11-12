const {standard,VERSION}=require('./risk-models.cjs');
const definition=require('./risk-catalog.json').find(entry=>entry.id==='evaporation-balance');
const versions={
 'liquid-leak':VERSION,
 'flash-evaporation':'flash-evaporation-1.0',
 'pool-heat-evaporation':'pool-heat-evaporation-1.0',
 'pool-evaporation':'pool-evaporation-1.0',
};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function runEvaporationBalance(input,load,check){
 check(input&&typeof input==='object'&&!Array.isArray(input),'请填写阶段计算和衔接依据');
 const allowed=['parameterSource',...definition.stages.map(({key})=>key)];
 check(Object.keys(input).every(key=>allowed.includes(key)),'物料衡算只接受计算记录编号和衔接依据');
 const parameterSource=typeof input.parameterSource==='string'?input.parameterSource.trim():'';
 check(parameterSource.length>=10&&input.parameterSource.length<=2000,'请填写 10–2000 字的同一物料、阶段衔接和未纳入阶段依据');
 const references={};
 const snapshot={parameterSource};
 const inputRows=[];

 for(const {key,label,models,required} of definition.stages){
  const id=input[key];
  if(id==null){
   check(!required,'请选择已保存的起始阶段计算');
   inputRows.push([label,'未纳入本次核算']);
   continue;
  }
  check(typeof id==='string'&&uuid.test(id),'阶段记录编号无效');
  const record=await load(id);
  check(models.includes(record.model),'所选记录与阶段模型类型不匹配');
  check(record.version===versions[record.model]&&record.output?.version===record.version&&record.output.modelType===record.model,
   '阶段计算的版本或结果结构需要复核');
  references[key]=record;
  snapshot[key]=record.id;
  inputRows.push([label,`${record.name}（记录编号 ${record.id}；版本 ${record.version}）`]);
 }
 check(references.heatId||references.massId,'请至少选择一项已保存的液池蒸发计算；仅有起始阶段时请使用原计算书');

 const metrics=[];
 const metric=(key,label,value)=>metrics.push({key,label,value,unit:'kg'});
 const readMass=(record,key)=>{
  const match=record.output.metrics?.find(item=>item.key===key);
  check(match?.unit==='kg'&&typeof match.value==='number'&&Number.isFinite(match.value)&&match.value>=0,'阶段记录的质量指标或单位无效');
  return match.value;
 };
 const close=(a,b)=>Math.abs(a-b)<=8*Number.EPSILON*Math.max(a,b);
 const origin=references.originId;
 const flash=origin.model==='flash-evaporation';
 const leaked=readMass(origin,flash?'liquidMass':'mass');
 const flashMass=flash?readMass(origin,'mass'):0;
 check(leaked>0&&flashMass<=leaked,'起始阶段须有正的液体泄出量，闪蒸量不得超过泄出量');
 metric('leakedMass','本次泄出的液体总量',leaked);
 if(flash)metric('flashMass','闪蒸阶段累计蒸气量',flashMass);
 let remaining=leaked-flashMass, totalVapor=flashMass, untracked=0;

 for(const [key,stage] of [['heatId','热量蒸发'],['massId','质量蒸发']]){
  const record=references[key];
  if(!record)continue;
  const start=record.output.input?.availableMass;
  const vapor=readMass(record,'mass');
  check(typeof start==='number'&&Number.isFinite(start)&&start>0&&vapor<=start,`${stage}记录的液池初始质量或蒸发量无效`);
  check(start<=remaining||close(start,remaining),`${stage}的液池初始质量 ${start} kg 超过上阶段可用的 ${remaining} kg；请按剩余质量重新计算该阶段`);
  const transferred=Math.min(start,remaining), evaporated=Math.min(vapor,transferred);
  const outside=remaining-transferred;
  remaining=transferred-evaporated;
  totalVapor+=evaporated;
  untracked+=outside;
  metric(key+'Start',stage+'阶段纳入液池的液体',transferred);
  metric(key+'Untracked',stage+'开始前未转入的液体',outside);
  metric(key+'Vapor',stage+'阶段累计蒸气量',evaporated);
  metric(key+'End',stage+'结束后的液池剩余量',remaining);
 }
 metric('vaporMass','所纳入阶段的累计蒸气总量',totalVapor);
 metric('untrackedMass','未转入后续计算的液体合计',untracked);
 metric('remainingMass','末阶段剩余液体',remaining);
 inputRows.push(['同一物料、阶段衔接与去向依据',parameterSource]);
 return {
  category:'risk-source',modelType:definition.id,name:definition.title,version:'evaporation-balance-1.0',
  input:snapshot,inputRows,metrics,
  formula:'累计蒸气总量为所选阶段各自累计蒸发质量之和。热量蒸发沿用原记录的时变速率积分。泄出量 = 累计蒸气总量 + 未转入后续计算的液体 + 末阶段剩余液体。',
  scope:'课堂物料衡算。只汇总同一物质、同一事故情景且时段不重叠的已保存阶段。阶段的适用性、时间边界和未转入液体的实际去向由学生根据资料说明、由教师核对。结果仅覆盖所选阶段，累计量不直接作为恒定扩散源强。',
  sources:[standard],
 };
}

module.exports={runEvaporationBalance};
