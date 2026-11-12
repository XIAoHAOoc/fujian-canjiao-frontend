const clouds=require('./slab-cloud-parameters.cjs');
const VERSION='slab-receptor-formula-1.0';
const formula='SLAB手册式56a/56b：cc × [erf((x−xc+bx)/(√2βx))−erf((x−xc−bx)/(√2βx))] × [erf((y+b)/(√2βc))−erf((y−b)/(√2βc))] × [exp(−(z−zc)²/(2σ²))+exp(−(z+zc)²/(2σ²))]。前三类源的cc、b、βc、zc、σ按所选x在原表相邻行线性插值；xc、bx、βx取每个原始时刻。瞬时源全部取对应原时刻行。';
const scope='本结果是已保存SLAB原参数的公开公式后处理，不是再次运行官方求解器直接输出的关心点表。只计算原表61个时刻，不在时间上插值，不外推空间。原表保留三位有效数字；时间回跳按原索引分段，禁止跨段连线或排序拼接。零扩散宽度的点保留缺失并断线，不补零。原瞬时源bx列有索引差异时，必须明确采用同次EDITs云团状态的bx，两个原值均保留。结果为体积分数，ppmv仅乘10⁶，不换算mg/m³。采样峰值不是连续时间真峰值，不自动计算超标时长、剂量或伤害概率。';
function need(ok,msg,status=400){if(!ok)throw Object.assign(new Error(msg),{status});}
// Cody-style erf via small-argument series and large-argument continued fraction.
// Independent verification against Python math.erf is required by test-slab-receptor.cjs.
function erfc(x){
 if(x<0)return 2-erfc(-x);if(x>27)return 0;
 if(x<=1){let sum=0,term=1,den=1;const p=2*x*x;for(let i=0;i<100;i++){den+=2;term=p*term/den;sum+=term;if(term<3e-16)break;}return 1-(sum+1)*2/Math.sqrt(Math.PI)*x*Math.exp(-x*x);}
 let fm2=0,gm2=1,fm1=2*x,gm1=2*x*x+1,prev=fm1/gm1,wn=1,bn=gm1+4;
 for(let i=0;i<300;i++){const an=-wn*(wn+1),fn=bn*fm1+an*fm2,gn=bn*gm1+an*gm2,f=fn/gn;if(Math.abs(f-prev)<=2e-15*Math.abs(f))return f*Math.exp(-x*x)/Math.sqrt(Math.PI);let scale=Math.max(Math.abs(fn),Math.abs(gn),1);fm2=fm1/scale;gm2=gm1/scale;fm1=fn/scale;gm1=gn/scale;wn+=2;bn+=4;prev=f;}
 throw new Error('误差函数计算未收敛');
}
function erfDifference(a,b){if(a===b)return 0;if(a>=0&&b>=0)return erfc(b)-erfc(a);if(a<=0&&b<=0)return erfc(-a)-erfc(-b);return 2-erfc(a)-erfc(-b);}
function evaluate(p,x,y,z){
 if(p.betax<=0||p.betac<=0||p.sig<=0)return {concentration:null,reason:'原参数含零扩散宽度，公式在此点未定义'};
 y=Math.abs(y);
 const root=Math.SQRT2,fx=erfDifference((x-p.xc+p.bx)/(root*p.betax),(x-p.xc-p.bx)/(root*p.betax)),fy=erfDifference((y+p.b)/(root*p.betac),(y-p.b)/(root*p.betac)),fz=Math.exp(-.5*((z-p.zc)/p.sig)**2)+Math.exp(-.5*((z+p.zc)/p.sig)**2);
 const raw=p.cc*fx*fy*fz;need(Number.isFinite(raw)&&raw>=0,'浓度公式返回无效数值，请核对原参数',422);
 return {concentration:Math.min(raw,1),uncapped:raw,capped:raw>1};
}
function spatialAt(rows,x){
 need(x>=rows[0].x&&x<=rows.at(-1).x,`受体下风距离须在原表${rows[0].x}～${rows.at(-1).x}m内，不外推`);
 let index=rows.findIndex(p=>p.x>=x);if(index===0||rows[index].x===x)return {parameters:rows[index],indices:[index],weight:0};
 const a=rows[index-1],b=rows[index],weight=(x-a.x)/(b.x-a.x);
 return {parameters:Object.fromEntries(['cc','b','betac','zc','sig'].map(k=>[k,a[k]+weight*(b[k]-a[k])])),indices:[index-1,index],weight};
}
function run(input,source){
 need(input&&typeof input==='object'&&!Array.isArray(input),'请填写固定关心点');
 need(Object.keys(input).every(k=>['sourceId','weatherIndex','x','y','z','basis','useCloudBx'].includes(k)),'包含未知后处理参数');
 need(source&&source.model==='slab'&&input.sourceId===source.id,'请选择同一权限范围内的SLAB记录',403);
 const parsed=clouds.native(source.output),data=parsed.runs[input.weatherIndex];
 need(Number.isInteger(input.weatherIndex)&&data,'请选择已保存气象组');
 for(const [k,min,max]of [['x',0,100000],['y',-50000,50000],['z',0,10000]])need(typeof input[k]==='number'&&Number.isFinite(input[k])&&input[k]>=min&&input[k]<=max,`${k}须为${min}～${max}之间数值`);
 need(typeof input.basis==='string'&&input.basis.trim().length>=10&&input.basis.length<=4000,'请填写10～4000字的关心点、时段及适用依据');
 need(input.useCloudBx===undefined||typeof input.useCloudBx==='boolean','请确认瞬时源bx参数来源');
 const p={sourceId:source.id,weatherIndex:input.weatherIndex,x:input.x,y:input.y,z:input.z,basis:input.basis.trim(),useCloudBx:!!input.useCloudBx};
 if(data.bxMismatch.length)need(p.useCloudBx,'瞬时源bx原列存在索引差异，请核对并明确采用同次云团状态表bx');
 else need(!p.useCloudBx,'该源不需要切换bx来源，请取消瞬时源修复选项');
 const spatial=data.mode==='distance'?spatialAt(data.contour,p.x):null;
 let segment=0;const breaks=new Set(data.timeBreaks.map(b=>b.index));
 const points=data.contour.map((row,index)=>{
  if(breaks.has(index))segment++;
  const parameters={...(spatial?spatial.parameters:row),xc:row.xc,bx:p.useCloudBx?data.cloud[index].bx:row.bx,betax:row.betax};
  return {index,segment,time:row.time,...evaluate(parameters,p.x,p.y,p.z),parameters,reportedBx:row.bx,cloudBx:data.cloud[index].bx};
 });
 const valid=points.filter(p=>p.concentration!==null),peak=valid.reduce((a,b)=>!a||b.concentration>a.concentration?b:a,null);
 need(valid.length>0,'当前原参数没有可计算的时刻',422);
 return {category:'professional-postprocessing',engine:'slab-receptor',modelType:'slab-receptor',version:VERSION,name:'SLAB固定关心点 · 原参数公式复算',input:p,unit:'体积分数',points,
  peak:{index:peak.index,time:peak.time,concentration:peak.concentration,segment:peak.segment},spatial:spatial?{indices:spatial.indices,weight:spatial.weight}:null,
  warnings:[...data.warnings,'只核对原表时段内61个离散样本；模型域前后及采样间隙没有得到求解，不能从图上判定完整影响时长。',...(points.some(p=>p.capped)?['部分公式值超过1，按原程序浓度上限截为1；未截原值随记录保留。']:[])],
  formula,scope,source:{id:source.id,name:source.name,version:source.version},sourceResult:source.output,
  sourceInputSha256:parsed.inputSha256,sourcePredictSha256:parsed.predictSha256,parameterVersion:parsed.version,
  sources:[{name:'EPA SLAB用户手册：第3.3.3节式56a/56b，印刷63–64页（PDF69–70页）',url:'https://gaftp.epa.gov/Air/aqmg/SCRAM/models/nonepa/slab/SLAB.PDF'}]};
}
function verify(result){
 need(result?.engine==='slab-receptor'&&result.version===VERSION,'此后处理记录版本不可复核',422);
 const expected=run(result.input,{...result.source,model:'slab',output:result.sourceResult});
 for(const key of ['points','peak','spatial','warnings','sourceInputSha256','sourcePredictSha256','parameterVersion','formula','scope'])need(JSON.stringify(expected[key])===JSON.stringify(result[key]),'SLAB关心点结果与原参数或哈希不一致',422);
 return result;
}
function report(record,r){verify(r);const sampled=new Set(Array.from({length:11},(_,i)=>i*6));sampled.add(r.peak.index);
 return [{text:`原参数公式后处理，非原生指定点输出。\n记录：${record.id}\n版本：${r.version}\n原SLAB记录：${r.source.name}（${r.source.id}）\n原求解版本：${r.source.version}\n气象组：${r.input.weatherIndex+1}\n固定受体x/y/z(m)：${r.input.x} / ${r.input.y} / ${r.input.z}\n原输入SHA-256：${r.sourceInputSha256}\n原predict SHA-256：${r.sourcePredictSha256}`},
  {heading:true,text:'关心点与适用依据'},{text:r.input.basis},{text:r.scope},...r.warnings.map(text=>({text})),
  {text:`原表样本中最高浓度：${r.peak.concentration}体积分数，原索引${r.peak.index+1}，事故后${r.peak.time}s；不是连续时间真峰值。`},
  {text:r.spatial?`空间参数插值原索引：${r.spatial.indices.map(i=>i+1).join('、')}；权重${r.spatial.weight}。`:'瞬时源全部参数按原时间行读取。'},
  {text:r.input.useCloudBx?'已明确采用同次EDITs云团状态bx，原浓度表bx另列保留。':'采用原浓度分布参数表bx。'},
  {heading:true,text:'离散时间样本（每6点及采样峰值）'},{table:true,headers:['原索引','连续段','事故后(s)','体积分数','原列bx(m)','采用bx(m)'],rows:[...sampled].sort((a,b)=>a-b).map(i=>{const p=r.points[i];return [p.index+1,p.segment+1,p.time,p.concentration===null?'未定义':p.concentration,p.reportedBx,p.parameters.bx].map(String);})},
  {heading:true,text:'公式与来源'},{text:r.formula},...r.sources.map(s=>({text:s.name+'\n'+s.url})),{text:'完整61点、逐点实际参数和两个原表见同记录Excel，原input/predict见ZIP。'}];
}
async function workbook(record,r,ExcelJS){verify(r);const book=new ExcelJS.Workbook(),meta=book.addWorksheet('依据与边界');meta.columns=[{header:'项目',width:35},{header:'内容',width:115}];meta.addRows([['记录',record.id],['版本',r.version],['原SLAB记录',r.source.id],['原输入SHA-256',r.sourceInputSha256],['原predict SHA-256',r.sourcePredictSha256],...Object.entries(r.input),['公式',r.formula],['适用范围',r.scope],...r.warnings.map(w=>['提示',w])]);
 const sheet=book.addWorksheet('固定关心点61样本');sheet.addRow(['原索引','连续段','事故后(s)','体积分数','ppmv','未截浓度','状态','cc','b','betac','zc','sig','xc','采用bx','betax','原列bx','云团bx']);
 for(const p of r.points)sheet.addRow([p.index+1,p.segment+1,p.time,p.concentration,p.concentration===null?null:p.concentration*1e6,p.uncapped??null,p.reason||(p.capped?'上限1':'公式计算'),...['cc','b','betac','zc','sig','xc','bx','betax'].map(k=>p.parameters[k]),p.reportedBx,p.cloudBx]);
 const native=clouds.native(r.sourceResult).runs[r.input.weatherIndex],cloud=book.addWorksheet('原云团状态'),params=book.addWorksheet('原浓度参数');cloud.addRow(['原索引',...clouds.cloudKeys]);native.cloud.forEach((p,i)=>cloud.addRow([i+1,...clouds.cloudKeys.map(k=>p[k])]));const keys=Object.keys(native.contour[0]);params.addRow(['原索引',...keys]);native.contour.forEach((p,i)=>params.addRow([i+1,...keys.map(k=>p[k])]));
 for(const s of [sheet,cloud,params]){s.columns.forEach(c=>c.width=20);s.views=[{state:'frozen',ySplit:1}];}return book;
}
module.exports={run,verify,evaluate,erfc,erfDifference,spatialAt,report,workbook,VERSION};
