const fs=require('fs/promises'),os=require('os'),path=require('path'),{execFile}=require('child_process'),{promisify}=require('util');
const {runtime,archives,hash}=require('./install-aftox.cjs'),exec=promisify(execFile);
const version='epa-aftox-4.1-dos-adapter-1.4';
const labels=require('./aftox-native-labels.json');
const need=(v,m,status=400)=>{if(!v)throw Object.assign(new Error(m),{status});};
const scope='调用EPA随包发布的AFTOX 4.1原DOS程序。支持气体释放、液体泄漏及其Clewell/Shell/Vossler液池蒸发、烟囱浮力烟羽，计算指定点、指定高度最大浓度及核定阈值范围。液池按原程序固定面积、落地源及蒸发时长处理，不是动态储罐/液池模拟。原程序处理平坦地形下的高斯扩散；不代表重气、复杂地形、化学反应或建筑物下洗。原包物性及职业限值是历史资料，须另行核定。';
const sourceFiles=['AFTOX.EXE','DSP1.EXE','DSP2.EXE','DSP3.EXE','DSPHP.EXE','BRUN20G.EXE','CH.DAT','EVAP.DAT','SD.DAT','DEVICE.DAT'];
async function provenance(){
 const manifest=JSON.parse(await fs.readFile(path.join(runtime,'provenance.json'),'utf8'));
 for(const key of ['aftox','dosbox'])need(manifest.archives[key].sha256===archives[key].sha256,'AFTOX运行来源不符',503);
 for(const relative of [...sourceFiles.map(n=>'aftox/'+n),...Object.keys(manifest.files).filter(n=>n.startsWith('dosbox/'))])need(hash(await fs.readFile(path.join(runtime,relative)))===manifest.files[relative],'运行文件完整性校验失败：'+relative,503);
 return manifest;
}
async function chemicals(){
 const lines=(await fs.readFile(path.join(runtime,'aftox/CH.DAT'),'ascii')).replace(/\x1a/g,'').trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean),result=[];
 need(lines.length%18===0,'AFTOX物性文件格式不符',503);
 for(let i=0;i<lines.length;i+=18){const values=lines.slice(i+2,i+18).map(Number);need(values.every(Number.isFinite),'AFTOX物性值无效',503);const name=lines[i+1],evaporationModel=['NITROGEN TETROXIDE','HYDRAZINE','MONOMETHYLHYDRAZINE(MMH)','DIMETHYLHYDRAZINE(UDMH)','AEROZINE-50'].includes(name)?'Vossler':values[14]===0||values[15]===0?'Clewell':'Shell';result.push({id:Number(lines[i]),name,molecularWeight:values[4],boilingK:values[5],evaporationModel,liquidDensityFallback:name!=='DIMETHYLHYDRAZINE(UDMH)'&&(values[12]===0||values[6]===0),vaporDensityFallback:values[6]===0||values[7]===0});}
 return result;
}
async function catalog(){try{await provenance();return {ready:true,version,scope,chemicals:await chemicals()};}catch{return {ready:false,version,scope,chemicals:[]};}}
function solar(p){
 const rad=Math.PI/180,month=Number(p.localTime.slice(5,7)),day=Number(p.localTime.slice(8,10));
 const julian=Math.floor(30.4*(month-1))+day,a=(julian-1)*360/365.242*rad;
 const l=279.9348+(julian-1)*360/365.242+1.914827*Math.sin(a)-.079525*Math.cos(a)+.019938*Math.sin(2*a)-.00162*Math.cos(2*a);
 const s=Math.sin(23.4438*rad)*Math.sin(l*rad),d=Math.sqrt(1-s*s+1e-9),noon=12+.12357*Math.sin(a)-.004289*Math.cos(a)+.153809*Math.sin(2*a)+.060783*Math.cos(2*a);
 let hour=Number(p.localTime.slice(11,13))+Number(p.localTime.slice(14,16))/60-p.utcOffset;if(hour>23)hour-=24;
 const altitude=Math.sin(p.lat*rad)*s+Math.cos(p.lat*rad)*d*Math.cos((15*(hour-noon)+p.lon)*rad);
 return Math.asin(altitude)/rad;
}
async function normalize(input){
 need(input&&typeof input==='object'&&!Array.isArray(input),'请填写AFTOX参数');const p={sourceType:input.sourceType??'gas'};need(['gas','liquid','buoyant'].includes(p.sourceType),'请选择气体、液池或烟囱浮力烟羽');
 for(const [key,min,max]of [['lat',-80,80],['lon',-180,180],['utcOffset',-12,14],['elevation',-500,5000],['windHeight',.5,200],['roughness',.5,100],['temperature',-30,49],['wind',.5,100],['windFrom',0,360],['cloud',0,8],['cloudCategory',1,3],['inversion',0,500],['averageMinutes',1,60],['elapsedMinutes',.01,1440],['receptorZ',0,2000]]){
  const value=input[key];need(typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max,`${labels[key]}须为${min}～${max}的数值`);p[key]=value;
 }
 for(const key of ['cloud','cloudCategory'])need(Number.isInteger(p[key]),key+'须为整数');
 for(const key of ['snow','wet']){need(typeof input[key]==='boolean','请核定'+key);p[key]=input[key];}
 need(['instantaneous','finite','ongoing'].includes(input.release),'请选择释放类型');p.release=input.release;
 need(['point','maximum','contours'].includes(input.output),'请选择指定点、最大值或阈值范围');p.output=input.output;
 const number=(key,min,max)=>{const v=input[key];need(typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,`${labels[key]}须为${min}～${max}数值`);return v;};
 if(p.sourceType==='buoyant'){
  need(p.release!=='instantaneous','原烟囱浮力烟羽分支仅支持有限持续或持续排放');
  p.stackHeight=number('stackHeight',0,2000);p.stackTemperature=number('stackTemperature',-30,1500);p.volumeFlowMinute=number('volumeFlowMinute',.001,1e8);
  need(Math.fround(p.stackTemperature+273.15)>=Math.fround(p.temperature+273.16),'烟囱出口温度须不低于原程序环境绝对温度（转换常数有0.01℃差异），请核对温度');
  need(p.inversion<50||p.stackHeight<=p.inversion,'烟囱位于逆温层上方，原程序拒绝使用当前地面气象计算');
  need(typeof input.knownMolecularWeight==='boolean','请明确分子量是否已知');p.knownMolecularWeight=input.knownMolecularWeight;
  if(p.knownMolecularWeight)p.molecularWeight=number('molecularWeight',.1,1000);
  p.sourceRoughnessCm=3;
 }else{
  p.chemicalId=number('chemicalId',1,1000);need(Number.isInteger(p.chemicalId),'物质编号须为整数');
  const list=await chemicals(),c=list.find(c=>c.id===p.chemicalId);need(c,'请选择原包中存在的物质');
  if(p.sourceType==='liquid'){
   need(p.temperature+273.16<c.boilingK,'原液体分支要求环境温度低于常压沸点，请核对相态');
   p.height=0;p.poolArea=number('poolArea',.01,1e6);p.evaporationModel=c.evaporationModel;p.liquidDensityFallback=c.liquidDensityFallback;p.vaporDensityFallback=c.vaporDensityFallback;
   if(p.evaporationModel==='Clewell'){need(typeof input.knownPoolTemperature==='boolean','请明确液池温度是否已知');p.knownPoolTemperature=input.knownPoolTemperature;if(p.knownPoolTemperature)p.poolTemperature=number('poolTemperature',-100,200);}
  }else{p.height=number('height',0,2000);need(p.temperature+273.16>c.boilingK,'当前物质在所填环境温度下未核定为气相，请使用液体分支；不得按气体源运行');}
  p.chemicalName=c.name;p.chemicalPage=Math.floor(list.findIndex(c=>c.id===p.chemicalId)/38);
  if(p.output==='contours'){
   const lines=(await fs.readFile(path.join(runtime,'aftox/CH.DAT'),'ascii')).replace(/\x1a/g,'').trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean),index=list.findIndex(c=>c.id===p.chemicalId)*18;
   p.hasHistoricalExposureLimits=lines.slice(index+2,index+6).some(v=>Number(v)!==0);
  }
 }
 if(p.release==='instantaneous'){p.mass=number('mass',.001,1e8);if(p.sourceType!=='liquid')need(p.averageMinutes===1,'原瞬时气体源的平均时间须为1分钟');}
 else {p.rateKgMinute=number('rateKgMinute',.001,1e7);if(p.release==='finite'){p.durationMinutes=number('durationMinutes',1,1440);if(p.sourceType!=='liquid')need(p.averageMinutes<=p.durationMinutes,'平均时间不能超过释放时长');}}
 if(p.output==='point'){p.receptorX=number('receptorX',30,100000);p.receptorY=number('receptorY',-100000,100000);}
 if(p.output==='contours'){
  need(['ppm','mgM3'].includes(input.contourUnit),'请选择ppm或mg/m³阈值单位');p.contourUnit=input.contourUnit;
  need(!(p.sourceType==='buoyant'&&!p.knownMolecularWeight&&p.contourUnit==='ppm'),'分子量未知时只能使用mg/m³阈值');
  need(Array.isArray(input.levels)&&input.levels.length>=1&&input.levels.length<=3&&input.levels.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=.000001&&v<=1e6&&v!==999),'请填写1～3个0.000001～1000000的阈值，999为原程序返回码');
  need(new Set(input.levels).size===input.levels.length,'浓度阈值不能重复');p.levels=[...input.levels].sort((a,b)=>a-b);
  need(typeof input.thresholdBasis==='string'&&input.thresholdBasis.trim().length>=10&&input.thresholdBasis.length<=2000,'请填写10～2000字的阈值来源、单位及平均时间适用依据');p.thresholdBasis=input.thresholdBasis.trim();
 }
 need(typeof input.localTime==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.localTime)&&!isNaN(Date.parse(input.localTime+'Z')),'请填写有效事故当地标准时间');
 const dt=new Date(input.localTime+'Z');need(dt.toISOString().slice(0,16)===input.localTime,'事故日期无效');p.localTime=input.localTime;
 need(typeof input.basis==='string'&&input.basis.trim().length>=10&&input.basis.length<=3000,'请填写10～3000字的来源和气相判定依据');p.basis=input.basis.trim();
 need(![p.mass,p.rateKgMinute,p.durationMinutes,p.height,p.poolArea,p.poolTemperature,p.stackHeight,p.stackTemperature,p.volumeFlowMinute,p.molecularWeight,p.receptorX,p.receptorY,p.receptorZ,p.averageMinutes,p.elapsedMinutes,p.temperature,p.windFrom,p.wind].includes(999),'999是原程序的返回菜单代码，请调整此精确数值');
 return p;
}
function protocol(p,{sourceOnly=false,averageClamped=false,infiniteEvaporation=false}={}){
 const day=solar(p)>0,buoyant=p.sourceType==='buoyant',liquid=p.sourceType==='liquid';
 const answers=['','','N','1','Y',p.localTime.slice(5,7)+'-'+p.localTime.slice(8,10)+'-'+p.localTime.slice(0,4),p.localTime.slice(11,13)+p.localTime.slice(14,16),'',buoyant?'3':p.release==='instantaneous'?'2':'1',...(buoyant?[]:[...Array(p.chemicalPage).fill('0'),String(p.chemicalId)]),
  String(p.temperature),String(p.windFrom),String(p.wind),'',String(p.cloud),...(p.cloud>0&&day?[String(p.cloudCategory)]:[]),...(p.temperature<20?[p.snow?'Y':'N']:[]),
  ...(p.temperature<20&&p.snow?[]:[p.wet?'Y':'N']),p.inversion>0?'Y':'N',...(p.inversion>0?[String(p.inversion)]:[]),'',
  ...(buoyant?[p.knownMolecularWeight?'Y':'N',...(p.knownMolecularWeight?[String(p.molecularWeight)]:[]),String(p.rateKgMinute),p.release==='ongoing'?'Y':'N',...(p.release==='finite'?[String(p.durationMinutes)]:[]),String(p.stackHeight),String(p.stackTemperature),String(p.volumeFlowMinute)]:[
   String(p.roughness),'',...(liquid?['3']:[String(p.height),'2']),String(p.release==='instantaneous'?p.mass:p.rateKgMinute),...(p.release==='instantaneous'?[]:[p.release==='ongoing'?'Y':'N',...(p.release==='finite'?[String(p.durationMinutes)]:[])]),
   ...(liquid?[String(p.poolArea),...(p.evaporationModel==='Clewell'?[p.knownPoolTemperature?'Y':'N',...(p.knownPoolTemperature?[String(p.poolTemperature)]:[])]:[])]:[])]),String(p.averageMinutes)];
 if(sourceOnly)return [...answers,''];
 if(p.output==='contours')return [...answers,...(averageClamped?['']:[]),'1',...(p.release==='ongoing'||infiniteEvaporation?[]:[String(p.elapsedMinutes)]),...(p.hasHistoricalExposureLimits?['N']:[]),...(p.sourceType==='buoyant'&&!p.knownMolecularWeight?[]:[p.contourUnit==='ppm'?'2':'1']),String(p.levels.length),...p.levels.map(String),String(p.receptorZ),'N','N','N'];
 return [...answers,...(averageClamped?['']:[]),p.output==='point'?'2':'3',...(p.release==='ongoing'||infiniteEvaporation?[]:[String(p.elapsedMinutes)]),String(p.receptorZ),...(p.output==='point'?[String(p.receptorX),String(p.receptorY)]:[]),'Q'];
}
let active=0;
async function runProtocol(answers,station,{timeout=20000,sourceOnly=false}={}){
 need(Array.isArray(answers)&&answers.length<=200&&answers.every(s=>typeof s==='string'&&s.length<=100&&!/[\r\n\x00-\x1f\x7f-\uffff]/.test(s)),'AFTOX 协议回答无效');
 const manifest=await provenance();need(active<2,'AFTOX 正在运行，请稍后重试',429);active++;let dir;
 try{
  dir=await fs.mkdtemp(path.join(os.tmpdir(),'fjcj-aftox-dos-'));
  for(const name of sourceFiles)await fs.copyFile(path.join(runtime,'aftox',name),path.join(dir,name));
  if(station)await fs.writeFile(path.join(dir,'SD.DAT'),[1,2].map(id=>`${id}\r\nCLASSROOM\r\n1,1,0,${station.lat},${-station.lon},${station.roughness},${station.windHeight},${-station.utcOffset},${station.elevation}\r\n`).join(''),'ascii');
  const input=answers.join('\r\n')+'\r\n';await fs.writeFile(path.join(dir,'KEYS.TXT'),input,'ascii');
  await fs.writeFile(path.join(dir,'RUN.BAT'),'@echo off\r\naftox.exe <KEYS.TXT >SCREEN.TXT\r\necho DONE >DONE.TXT\r\nexit\r\n','ascii');
  const sd=await fs.readFile(path.join(dir,'SD.DAT'));
  const config='[sdl]\nfullscreen=false\n[render]\noutput=surface\n[cpu]\ncycles=fixed 50000\n[mixer]\nnosound=true\n[autoexec]\nmount c "'+dir+'"\nc:\nconfig -securemode\nRUN.BAT\n';
  await fs.writeFile(path.join(dir,'RUN.CONF'),config,'ascii');
  try {
   await exec(path.join(runtime,'dosbox/dosbox.exe'),['-conf',path.join(dir,'RUN.CONF'),'-noautoexec','-c','mount c "'+dir+'"','-c','c:','-c','config -securemode','-c','RUN.BAT'],{cwd:dir,windowsHide:true,timeout,maxBuffer:2*1024*1024,env:{...process.env,SDL_VIDEODRIVER:'dummy',SDL_AUDIODRIVER:'dummy'}});
  } catch (error) {
   const timedOut=error.killed&&error.signal==='SIGTERM';
   console.warn('AFTOX DOS 运行失败', {timedOut,code:error.code,signal:error.signal,sourceOnly});
   const message=timedOut?'AFTOX 原程序运行超时。可先恢复教学默认值复测，再逐项核对自填参数。':'AFTOX 原程序异常退出。请核对本地运行环境和当前参数后重试。';
   throw Object.assign(new Error(message,{cause:error}),{status:timedOut?504:502});
  }
  need((await fs.readFile(path.join(dir,'DONE.TXT'),'ascii')).includes('DONE'),'原DOS程序未完成',422);
  const report=(await fs.readFile(path.join(dir,'AFT.DAT'),'ascii')).replace(/\x1a/g,''),transcript=await fs.readFile(path.join(dir,'SCREEN.TXT'),'ascii');
  need(!/\b(?:error|out of memory|overflow|division by zero|redo from start|illegal function call)\b/i.test(transcript)&& (sourceOnly||!/Input past end/.test(transcript)),'原DOS程序报错或输入协议不匹配',422);
  if(sourceOnly)need(/EVAPORATION RATE IS/.test(report),'原程序未完成液体源项计算',422);
  else need(/THE (?:MAXIMUM )?CONCENTRATION IS|AT 30\s*M THE CONCENTRATION IS|CONCENTRATIONS AT THIS HEIGHT ARE NEGLIGIBLE|THE MAXIMUM DISTANCE FOR|(?:PPM|MG\/M3) IS TOO HIGH/.test(report),'原程序未给出有效浓度输出',422);
  const contours=station?.output==='contours'&&!sourceOnly?(await fs.readFile(path.join(dir,'CONCXY.DAT'),'ascii')).replace(/\x1a/g,''):undefined;
  return {report,transcript,input,station:sd.toString('ascii'),inputSha256:hash(input),reportSha256:hash(report),stationSha256:hash(sd),provenance:manifest,...(contours!==undefined?{contours,contoursSha256:hash(contours)}:{})};
 }finally{if(dir&&path.dirname(dir)===os.tmpdir()&&path.basename(dir).startsWith('fjcj-aftox-dos-'))await fs.rm(dir,{recursive:true,force:true});active--;}
}
function parseReport(report){
 if(/THE MAXIMUM DISTANCE FOR|(?:PPM|MG\/M3) IS TOO HIGH/.test(report))return require('./aftox-contours.cjs').parseSummary(report);
 const numeric='([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:E[+-]?\\d+)?)';
 const match=report.match(new RegExp('(?:THE (?:MAXIMUM )?CONCENTRATION IS|AT 30\\s*M THE CONCENTRATION IS)\\s*'+numeric+'\\s*PPM\\s*\\(\\s*'+numeric+'\\s*MG M-3\\)'));
 const negligible=report.includes('CONCENTRATIONS AT THIS HEIGHT ARE NEGLIGIBLE');
 const massOnly=!match&&report.match(new RegExp('(?:THE (?:MAXIMUM )?CONCENTRATION IS|AT 30\\s*M THE CONCENTRATION IS)\\s*'+numeric+'\\s*MG M-3'));
 need(match||massOnly||negligible,'无法解析AFTOX原报告浓度',422);
 const distance=report.match(/IT OCCURS AT X =\s*(\d+)\s*M/);
 const plume=report.match(/EFFECTIVE PLUME HEIGHT\(M\) =\s*(\d+)\s*AT DISTANCE\(M\) =\s*(\d+)/);
 const read=pattern=>{const m=report.match(new RegExp(pattern+'\\s*'+numeric));return m?Number(m[1]):null;};
 const evaporationRate=read('EVAPORATION RATE IS'),evaporationMinutes=read('THE CHEMICAL WILL EVAPORATE IN'),actualAverageMinutes=read('CONCENTRATION AVERAGING TIME IS');
 return {ppm:match?Number(match[1]):null,mgM3:match?Number(match[2]):massOnly?Number(massOnly[1]):null,negligible,maximumDistance:distance?Number(distance[1]):null,within30m:report.includes('MAXIMUM CONCENTRATION IS WITHIN 30 M'),...(plume?{effectiveHeight:Number(plume[1]),equilibriumDistance:Number(plume[2])}:{}),...(evaporationRate!==null?{evaporationRateKgMinute:evaporationRate,evaporationMinutes,actualAverageMinutes}:{} )};
}
async function runModel(input){
 if(input?.output==='timeseries')return require('./aftox-timeseries.cjs').runSeries(input);
 const p=await normalize(input);let sourceProbe,averageClamped=false,infiniteEvaporation=false;
 if(p.sourceType==='liquid'){
  sourceProbe=await runProtocol(protocol(p,{sourceOnly:true}),p,{sourceOnly:true});
  const time=sourceProbe.report.match(/THE CHEMICAL WILL EVAPORATE IN\s*([\d.E+-]+)\s*MIN/);
  need(p.release==='ongoing'||time,'液体预计算未给出蒸发时长，请核对物性',422);
  infiniteEvaporation=p.release==='ongoing'||time&&Number(time[1])>=10000;
  averageClamped=sourceProbe.transcript.includes('PRESS <ENTER> TO CONTINUE OR <999 ENTER> TO ENTER NEW TIME');
 }
 const artifact=await runProtocol(protocol(p,{averageClamped,infiniteEvaporation}),p),summary=p.output==='contours'?require('./aftox-contours.cjs').parseResult(artifact,p):parseReport(artifact.report),notes=[];
 if(p.output==='contours')notes.push(require('./aftox-contours.cjs').scope);
 if(sourceProbe){artifact.sourceProbe=sourceProbe;need(sourceProbe.report.match(/EVAPORATION RATE IS[^\r\n]+/)?.[0]===artifact.report.match(/EVAPORATION RATE IS[^\r\n]+/)?.[0],'液体源项预计算与最终计算不一致',422);notes.push('蒸发模型按原包物性自动选择：'+p.evaporationModel+'；质量/速率是液体泄漏量，进入空气的源项由原程序蒸发计算给出。液体瞬时泄漏不等于气体瞬时释放。原程序先计算源项，再核对平均时间与时刻分支。');if(p.release==='ongoing')notes.push('原程序为持续液体泄漏按10分钟泄漏量估计液池存量，再结合指定面积计算；并非动态液池扩张或库存模拟。');if(averageClamped)notes.push('请求平均时间超过原程序采用的蒸发时长，原程序已调整；请以结果中实际采用的平均时间为准。');if(infiniteEvaporation&&p.release!=='ongoing')notes.push('原程序将超过10000分钟的蒸发时长按持续释放处理，指定事故后时刻不用于该稳态分支。');}
 if(p.sourceType==='buoyant')notes.push('原浮力烟羽分支将源区粗糙度固定为3cm；所填粗糙度用于风速测量站点。有效高度与平衡距离沿用原程序输出的整数精度，不补小数。');
 if(p.sourceType==='liquid'){
  notes.push('蒸发速率、蒸发时长及平均时间沿用原报告的截断显示精度；显示0不表示内部精确为0，勿用显示速率反算精确蒸发时长。');
  if(p.evaporationModel==='Clewell')notes.push('Clewell分支的液池温度用于原式温度因子；物性和蒸气压仍沿用原程序环境温度计算口径。');
  if(p.liquidDensityFallback)notes.push('所选原包物质缺少液相密度所需参数，原程序采用1g/cm³默认液体密度，需核定适用性。');
  if(p.vaporDensityFallback)notes.push('所选原包物质缺少临界物性，原程序蒸气密度回退到空气密度，需核定适用性。');
 }
 if(p.sourceType==='buoyant'&&!p.knownMolecularWeight)notes.push('分子量未知，原程序只给质量浓度；ppm保留为空，不自行换算。');
 if(p.inversion>0&&p.inversion<50)notes.push('原程序对低于50m的逆温把垂直稳定度设为6，并将内部逆温高度重置为10000m；所填低层高度不作为烟羽封顶值。请核对适用性。');
 return {engine:'aftox-native',category:'professional-dispersion',version,name:p.sourceType==='buoyant'?'AFTOX 4.1 原DOS浮力烟羽计算':p.sourceType==='liquid'?'AFTOX 4.1 原DOS液池蒸发扩散':'AFTOX 4.1 原DOS气体计算',input:p,summary,artifact,scope,notes,sources:[{name:'EPA SCRAM AFTOX原程序',url:archives.aftox.url}]};
}
function verify(result){const a=result?.artifact,valid=a=>a&&['input','report','station'].every(k=>typeof a[k]==='string'&&hash(a[k])===a[k+'Sha256']);need(result?.engine==='aftox-native'&&valid(a)&&(!a.sourceProbe||valid(a.sourceProbe))&&(!a.contours||hash(a.contours)===a.contoursSha256),'AFTOX保存的原文件与哈希不符',422);if(result.input.output==='timeseries')return require('./aftox-timeseries.cjs').verifySeries(result);return result.input.output==='contours'?require('./aftox-contours.cjs').parseResult(a,result.input):parseReport(a.report);}
module.exports={version,scope,provenance,chemicals,catalog,normalize,protocol,runProtocol,runModel,parseReport,solar,verify};
