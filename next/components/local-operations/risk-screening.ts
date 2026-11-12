import catalog from '../../../local/risk-catalog.json';

// Prepare a new classroom draft; the saved source calculation is never mutated.
export function screeningDraft(source:any){
 if(!source?.id||source.category!=='risk-source')throw new Error('请先保存源项计算');
 const versions={'gas-leak':'risk-teaching-1.0','pool-evaporation':'pool-evaporation-1.0','flash-evaporation':'flash-evaporation-1.0'};
 if(!versions[source.modelType])throw new Error('液体泄漏须先论证蒸发或闪蒸，不能直接作为进入空气的源强');
 if(source.version!==versions[source.modelType])throw new Error('该源项版本尚未核对，请手工复核后填写筛选参数');
 const read=(key,unit)=>{
  const matches=source.metrics?.filter(m=>m.key===key)||[];
  if(matches.length!==1||matches[0].unit!==unit||typeof matches[0].value!=='number'||!Number.isFinite(matches[0].value))throw new Error('源项指标或单位不完整，请核对原计算书');
  return matches[0].value;
 };
 const rate=read('rate','kg/s'),duration=read('effectiveDuration','s');
 for(const [key,value] of [['rate',rate],['duration',duration]] as const){
  const field=catalog.find(d=>d.id==='richardson').fields.find(f=>f[0]===key);
  if(value<Number(field[2])||value>Number(field[3]))throw new Error('源项速率或有效时长超出筛选范围；零释放无需开展本项筛选');
 }
 const sourceStage=source.modelType==='flash-evaporation'?'本次源项仅为闪蒸蒸气。液滴夹带、后续液池热量蒸发和质量蒸发须单独核算。':'本次源项取原计算覆盖的释放阶段，其他释放阶段须另行核算。';
 return {
  name:`${String(source.name).slice(0,165)}（模型筛选）`,rate,duration,
  parameterSource:`来源计算：${source.name}\n记录编号：${source.id}\n模型版本：${source.version}\n带入恒定速率 Q=${rate} kg/s、受库存约束的有效时长 Td=${duration} s。课堂假设：该速率对应的气体/蒸气全部进入大气，采用恒定速率与有效时长的简化排放。${sourceStage}\n原参数依据摘录：${String(source.input?.parameterSource||'未提供').slice(0,650)}\n待补充：进入大气后的初始密度、空气密度、10 m 风速、受体距离及初始源直径的来源与工况。`
 };
}
