// Teaching preparation of already quality-controlled hourly observations.
// Stability is supplied by the teacher/data source, never inferred from temperature alone.
const crypto=require('crypto');
const VERSION='meteorology-summary-1.0';
const HEADERS='时间,稳定度,10m风速(m/s),气温(℃),相对湿度(%)';
const sources=[
 {name:'HJ 169-2018 第9.1.1.4节：气象参数',url:'https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/other/pjjsdz/201810/W020181026519881869834.pdf'},
 {name:'环安帮助：常见气象统计和输入准备',url:'https://help.ihamodel.com/docs/4、如何计算及筛选最常见气象数据/'}
];
const scope='本工具统计使用者提供且已判定稳定度的单个公历年逐时资料。静风按所填阈值（风速小于阈值）识别；平均风速排除静风，温度和湿度保留静风时段。按各稳定度分组，先求每天已有小时的平均气温，再取其中最大值；湿度取本组所有已有小时的算术平均。缺测不插值、不补零；不完整日的平均值仅供课堂核对。短样本、缺测、并列稳定度及全静风组不能直接认定为正式最常见气象条件。全年时数完整也不代表站点代表性、近三年要求或质量控制已核定。未实现稳定度自动判定、OQA解析、逆温和云量推算，不自动向AFTOX/SLAB代填。';
const hash=text=>crypto.createHash('sha256').update(text,'utf8').digest('hex');
function invalid(message){const e=new Error(message);e.status=400;throw e;}
function readHourly(csv,year){
 if(typeof csv!=='string'||Buffer.byteLength(csv,'utf8')>800000)invalid('逐时CSV须为UTF-8文本，最多800KB');
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(lines[0]!==HEADERS)invalid('CSV表头须与模板一致：'+HEADERS);
 if(lines.length<3||lines.length>8785)invalid('请提供2～8784条逐时记录');
 const rows=[],seen=new Set();
 for(let i=1;i<lines.length;i++){
  const fields=lines[i].split(',').map(x=>x.trim());
  const fail=message=>invalid(`CSV第${i+1}行：${message}`);
  if(fields.length!==5)fail('须有5列，不支持嵌套逗号或空行');
  const [time,stability,...values]=fields,m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):00$/.exec(time);
  if(!m)fail('时间格式为YYYY-MM-DD HH:00，使用同一站点当地标准时');
  const [y,month,day,hour]=m.slice(1).map(Number),ms=Date.UTC(y,month-1,day,hour),d=new Date(ms);
  if(y!==year||d.getUTCFullYear()!==y||d.getUTCMonth()!==month-1||d.getUTCDate()!==day||hour>23)fail('日期不存在或不在所选公历年内');
  if(seen.has(time))fail('同一小时重复，须先核对来源，不能重复计数');seen.add(time);
  if(!/^[A-F]$/.test(stability))fail('稳定度须为已核定的A、B、C、D、E或F');
  if(values.some(v=>!v||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(v)))fail('风速、气温和湿度须为完整数值；缺测应删除该行并注明，不得留空或填9999');
  const [wind,temperature,humidity]=values.map(Number);
  if(!Number.isFinite(wind)||wind<0||wind>100)fail('风速须为0～100m/s');
  if(!Number.isFinite(temperature)||temperature< -100||temperature>70)fail('气温须为-100～70℃，不要填K');
  if(!Number.isFinite(humidity)||humidity<0||humidity>100)fail('相对湿度须为0～100%');
  rows.push({time,stability,wind,temperature,humidity,ms});
 }
 return rows.sort((a,b)=>a.ms-b.ms);
}
function runMeteorology(input){
 if(!input||typeof input!=='object'||Array.isArray(input))invalid('请填写气象资料');
 if(Object.keys(input).some(k=>!['year','station','timeBasis','calmThreshold','parameterSource','csv'].includes(k)))invalid('包含未知气象参数');
 for(const [key,label,max]of [['station','站点与位置',200],['timeBasis','当地标准时及观测高度依据',300],['parameterSource','资料来源、稳定度判定与质控依据',2000]])if(typeof input[key]!=='string'||!input[key].trim()||input[key].length>max)invalid(`请填写${label}，最多${max}字`);
 if(!Number.isInteger(input.year)||input.year<2000||input.year>2100)invalid('统计公历年须为2000～2100之间的整数');
 if(typeof input.calmThreshold!=='number'||!Number.isFinite(input.calmThreshold)||input.calmThreshold<.01||input.calmThreshold>2)invalid('请核定静风阈值（0.01～2m/s），风速小于阈值时计为静风');
 const p={year:input.year,station:input.station.trim(),timeBasis:input.timeBasis.trim(),calmThreshold:input.calmThreshold,parameterSource:input.parameterSource.trim(),csv:input.csv};
 const rows=readHourly(p.csv,p.year),start=Date.UTC(p.year,0,1),end=Date.UTC(p.year+1,0,1),expectedHours=(end-start)/3600000;
 const counts='ABCDEF'.split('').map(stability=>({stability,hours:rows.filter(r=>r.stability===stability).length}));
 const maxCount=Math.max(...counts.map(r=>r.hours)),dominant=counts.filter(r=>r.hours===maxCount).map(r=>r.stability),daily=[],groups=[];
 const mean=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
 for(const entry of counts){
  const a=rows.filter(r=>r.stability===entry.stability),nonCalm=a.filter(r=>r.wind>=p.calmThreshold),days=new Map();
  for(const row of a){const day=row.time.slice(0,10);if(!days.has(day))days.set(day,[]);days.get(day).push(row);}
  const localDaily=[...days].map(([date,hours])=>({date,stability:entry.stability,hours:hours.length,meanTemperature:mean(hours.map(r=>r.temperature))}));
  daily.push(...localDaily);
  const maxDailyMean=localDaily.length?Math.max(...localDaily.map(r=>r.meanTemperature)):null;
  groups.push({...entry,frequency:entry.hours/rows.length*100,nonCalmHours:nonCalm.length,calmHours:a.length-nonCalm.length,meanNonCalmWind:mean(nonCalm.map(r=>r.wind)),maxDailyMeanTemperature:maxDailyMean,hottestDates:localDaily.filter(r=>r.meanTemperature===maxDailyMean).map(r=>r.date),meanHumidity:mean(a.map(r=>r.humidity))});
 }
 const dayHours=new Map();for(const row of rows){const date=row.time.slice(0,10);dayHours.set(date,(dayHours.get(date)||0)+1);}
 const coverage={year:p.year,actualHours:rows.length,expectedHours,missingHours:expectedHours-rows.length,percent:rows.length/expectedHours*100,first:rows[0].time,last:rows.at(-1).time,observedDays:dayHours.size,completeDays:[...dayHours.values()].filter(n=>n===24).length,partialDays:[...dayHours.values()].filter(n=>n<24).length,completeCalendarYear:rows.length===expectedHours};
 const warnings=[];
 if(!coverage.completeCalendarYear)warnings.push(`仅有${rows.length}/${expectedHours}小时，缺少${coverage.missingHours}小时；结果为已有样本统计，不是完整全年最常见气象结论。`);
 if(dominant.length>1)warnings.push(`最高频率稳定度并列为${dominant.join('、')}，须分别核对，系统不自动挑选。`);
 for(const g of groups.filter(g=>dominant.includes(g.stability)&&!g.nonCalmHours))warnings.push(`${g.stability}类全部为静风，非静风平均风速缺失，不能以0代替。`);
 warnings.push('各稳定度的“日”仅包含该类已有小时；请核对逐日时数、季节覆盖、站点代表性及资料年份。');
 return {category:'meteorology',modelType:'meteorology-summary',version:VERSION,name:'逐时气象统计与条件准备',input:p,coverage,groups,dominant,daily:daily.sort((a,b)=>a.date.localeCompare(b.date)||a.stability.localeCompare(b.stability)),warnings,sourceSha256:hash(p.csv),formula:'频率=本类小时数/全部有效小时数；非静风平均风速=本类风速≥静风阈值各小时风速的算术平均；本类日平均气温=该日该类已有小时气温算术平均；日最高平均气温=本类各日日平均气温的最大值；平均湿度=本类全部已有小时相对湿度算术平均。',scope,sources,worstCase:{stability:'F',wind:1.5,temperatureC:25,humidity:50,note:'HJ 169-2018第9.1.1.4节给定的最不利条件，与样本统计分开；不包括风向、云量或逆温。'}};
}
function report(record,r){
 verify(r);
 const value=n=>n===null?'缺失':String(n);
 return [{text:`模型：${r.name}\n版本：${r.version}\n记录编号：${record.id}\n站点：${r.input.station}\n时间依据：${r.input.timeBasis}\n静风：风速 < ${r.input.calmThreshold} m/s\nCSV SHA-256：${r.sourceSha256}`},
  {heading:true,text:'资料完整性与结果边界'},{text:`${r.input.year}年；已有${r.coverage.actualHours}/${r.coverage.expectedHours}小时；缺测${r.coverage.missingHours}小时。首末：${r.coverage.first}～${r.coverage.last}。完整24小时日${r.coverage.completeDays}天，不完整日${r.coverage.partialDays}天。`},...r.warnings.map(text=>({text})),
  {heading:true,text:'稳定度统计（频率分母为全部已有小时）'},
  {table:true,headers:['稳定度','小时/非静风','频率(%)','非静风均风(m/s)','最高日均温(℃)','平均湿度(%)'],rows:r.groups.map(g=>[g.stability,`${g.hours}/${g.nonCalmHours}`,value(g.frequency),value(g.meanNonCalmWind),value(g.maxDailyMeanTemperature),value(g.meanHumidity)])},
  {text:'最高频率稳定度：'+r.dominant.join('、')+'；并列时须分别核对。'},
  {heading:true,text:'最不利条件（独立参考）'},{text:'F类、1.5m/s、25℃、50%相对湿度。AFTOX需要的云量、云型、逆温等不能由此自动推算。'},
  {heading:true,text:'资料来源与统计方法'},{text:r.input.parameterSource},{text:r.formula},{text:r.scope},...r.sources.map(s=>({text:s.name+'\n'+s.url})),
  {text:'完整逐时输入及逐日分组统计见同一记录的Excel文件；CSV原文哈希供核对。'}];
}
async function workbook(record,r,ExcelJS){
 verify(r);
 const w=new ExcelJS.Workbook(),meta=w.addWorksheet('完整性与依据');meta.columns=[{header:'项目',width:38},{header:'内容',width:110}];meta.addRows([['名称',record.name],['记录编号',record.id],['版本',r.version],['站点',r.input.station],['当地标准时依据',r.input.timeBasis],['静风阈值(m/s)',r.input.calmThreshold],['CSV SHA-256',r.sourceSha256],...Object.entries(r.coverage),['最高频率稳定度',r.dominant.join('、')],['资料依据',r.input.parameterSource],['方法',r.formula],['适用范围',r.scope],...r.warnings.map(x=>['提示',x]),...r.sources.map(s=>[s.name,s.url])]);
 const stats=w.addWorksheet('稳定度统计');stats.addRow(['稳定度','小时数','频率(%)','非静风小时','静风小时','非静风平均风速(m/s)','最高日均温(℃)','平均湿度(%)','最高日均温日期']);for(const g of r.groups)stats.addRow([g.stability,g.hours,g.frequency,g.nonCalmHours,g.calmHours,g.meanNonCalmWind,g.maxDailyMeanTemperature,g.meanHumidity,g.hottestDates.join('、')]);
 const days=w.addWorksheet('逐日分组');days.addRow(['日期','稳定度','已有小时数','日平均气温(℃)']);for(const d of r.daily)days.addRow([d.date,d.stability,d.hours,d.meanTemperature]);
 const hours=w.addWorksheet('逐时输入');hours.addRow(['时间（当地标准时）','稳定度','10m风速(m/s)','气温(℃)','相对湿度(%)']);for(const h of readHourly(r.input.csv,r.input.year))hours.addRow([h.time,h.stability,h.wind,h.temperature,h.humidity]);
 const worst=w.addWorksheet('最不利参考');worst.addRows([['稳定度','风速(m/s)','气温(℃)','相对湿度(%)'],['F',1.5,25,50],[r.worstCase.note]]);
 for(const sheet of [stats,days,hours,worst])sheet.columns.forEach(c=>c.width=26);
 return w;
}
function verify(result){
 const fail=()=>{const e=new Error('气象统计记录完整性校验失败，请核对原输入并重新统计');e.status=422;throw e;};
 if(result?.version!==VERSION||result.category!=='meteorology'||result.modelType!=='meteorology-summary')fail();
 let expected;try{expected=runMeteorology(result.input);}catch{fail();}
 for(const key of ['sourceSha256','coverage','groups','dominant','daily','warnings','formula','scope','worstCase'])if(JSON.stringify(result[key])!==JSON.stringify(expected[key]))fail();
 return result;
}
module.exports={runMeteorology,readHourly,report,workbook,verify,HEADERS,VERSION};
