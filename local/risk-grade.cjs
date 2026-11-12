// HJ 169-2018 §4.3, §6 and appendices B–D. M and E evidence is supplied by the learner.
const {title,media}=require('./risk-catalog.json').find(entry=>entry.id==='risk-grade');
const hazardTable=[[1,1,2,3],[1,2,3,4],[2,3,4,4]];
const potentialTable=[[4,3,2,2],[3,2,2,1],[2,2,1,0]];
const potentials=['I','II','III','IV','IV+'];
const grades=['简单分析','三级','二级','一级','一级'];
const bands=['Q ≥ 100','10 ≤ Q < 100','1 ≤ Q < 10','Q < 1'];

function gcd(a,b){
 while(b)[a,b]=[b,a%b];
 return a;
}

function tonnes(value,minimum,label,invalid){
 if(typeof value!=='number'||!Number.isFinite(value)||value<minimum||value>1e8||Number(value.toFixed(6))!==value){
  invalid(`${label}须在 ${minimum} 至 100000000 吨之间，最多保留六位小数`);
 }
 return BigInt(value.toFixed(6).replace('.',''));
}

function runRiskGrade(input,parameterSource,standard,invalid){
 const {substances,processScore}=input;
 const allowed=new Set(['substances','processScore','parameterSource',...media.map(([key])=>key)]);
 if(Object.keys(input).some(key=>!allowed.has(key)))invalid('包含不适用于评价等级初判的参数');
 if(!Array.isArray(substances)||substances.length<1||substances.length>30)invalid('请填写 1 至 30 种危险物质');
 const names=new Set(),metrics=[],inputRows=[];
 const metric=(key,label,value)=>({key,label,value,unit:''});
 let numerator=0n,denominator=1n;
 const materials=substances.map((row,index)=>{
  const label=`第 ${index+1} 项`;
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['name','quantity','threshold','basis'].includes(k)))invalid(`${label}物质格式无效`);
  const {name,quantity,threshold,basis}=row;
  if(typeof name!=='string'||!name.trim()||name.length>100)invalid(`${label}请填写物质名称或 CAS（最多 100 字）`);
  if(typeof basis!=='string'||!basis.trim()||basis.length>200)invalid(`${label}请注明临界量条目或选取依据（最多 200 字）`);
  const identity=name.trim().normalize('NFKC').toLowerCase();
  if(names.has(identity))invalid(`${label}物质重复，请先合并同一物质在评价边界内的最大存在量`);
  names.add(identity);
  const q=tonnes(quantity,0,`${label}最大存在量`,invalid);
  const limit=tonnes(threshold,.000001,`${label}临界量`,invalid);
  // Use rational arithmetic for the branch, including decimal sums that land exactly on a threshold.
  numerator=numerator*limit+q*denominator;
  denominator*=limit;
  const divisor=gcd(numerator,denominator);
  numerator/=divisor;
  denominator/=divisor;
  const material={name:name.trim(),quantity,threshold,basis:basis.trim()};
  inputRows.push([`物质 ${index+1} · ${material.name}`,`最大存在量 ${quantity} t；临界量 ${threshold} t；临界量依据：${material.basis}`]);
  metrics.push(metric(`substance-${index}`,`${material.name} · qᵢ/Qᵢ`,quantity/threshold));
  return material;
 });
 const inputSnapshot={substances:materials,parameterSource};
 const qBand=numerator>=100n*denominator?0:numerator>=10n*denominator?1:numerator>=denominator?2:3;
 const precision=10n**24n;
 const scaled=numerator*precision/denominator;
 const q=Number(`${scaled/precision}.${(scaled%precision).toString().padStart(24,'0')}`);
 metrics.unshift(metric('q','数量与临界量比值合计 Q',q),metric('qBand','Q 判定区间',bands[qBand]));
 const requiresMatrix=qBand<3;
 if(requiresMatrix||processScore!=null){
  if(!Number.isInteger(processScore)||processScore<5||processScore>100000||processScore%5!==0)invalid('请按表 C.1 填写各工艺单元合计分值 M（5 至 100000，5 的整数倍）');
  inputSnapshot.processScore=processScore;
  inputRows.push(['行业及生产工艺合计分值 M',processScore]);
 }
 const mIndex=processScore>20?0:processScore>10?1:processScore>5?2:3;
 const hazard=requiresMatrix?hazardTable[qBand][mIndex]:null;
 metrics.push(metric('m','工艺分组 M',requiresMatrix?`M${mIndex+1}`:'Q < 1，无需查表'),metric('hazard','危险物质及工艺系统危险性 P',hazard?`P${hazard}`:'Q < 1，无需查表'));
 let highest=0,assessed=0;
 for(const [key,label] of media){
  const e=input[key];
  if(e==null&&!requiresMatrix)continue;
  if(!['E1','E2','E3','excluded'].includes(e))invalid(`请为${label}选择 E1–E3，或明确标记不纳入`);
  inputSnapshot[key]=e;
  inputRows.push([`${label}敏感程度 E`,e==='excluded'?'不纳入（见参数依据）':e]);
  if(!requiresMatrix)continue;
  if(e==='excluded'){
   metrics.push(metric(`${key}Grade`,`${label}评价工作等级`,'未纳入本次初判'));
   continue;
  }
  const potential=potentialTable[Number(e[1])-1][hazard-1];
  metrics.push(metric(`${key}Potential`,`${label}风险潜势`,potentials[potential]),metric(`${key}Grade`,`${label}评价工作等级`,grades[potential]));
  highest=Math.max(highest,potential);
  assessed++;
 }
 if(requiresMatrix&&!assessed)invalid('Q ≥ 1 时至少需要评估一个存在影响途径的环境要素');
 metrics.push(metric('potential','综合环境风险潜势',potentials[highest]),metric('grade','综合评价工作等级',grades[highest]));
 inputRows.push(['库存、工艺及环境敏感程度判定依据',parameterSource]);
 return {category:'risk-source',modelType:'risk-grade',version:'risk-grade-1.0',name:title,input:inputSnapshot,inputRows,metrics,
  formula:'Q=Σ(qᵢ/Qᵢ)（C.1）。Q<1 时项目潜势为 I；Q≥1 时按表 C.2 查 P，按表 2 分要素查潜势，按 6.4 取最高值，按表 1 判定评价工作等级。',
  scope:'本实验用于初判与手算复核。库存和临界量需按评价边界及附录 B 核对；M 由学生根据表 C.1 汇总；各环境要素 E 由学生依据附录 D 与现场调查判定。仅纳入有影响途径的要素，并在参数依据中说明排除理由。结果用于课堂论证，不代替正式环境风险评价、事故响应分级或疏散决策。',
  sources:[{name:'生态环境部：HJ 169-2018 第 4.3 节、第 6 章、附录 B–D',url:standard.url}]};
}

module.exports={runRiskGrade};
