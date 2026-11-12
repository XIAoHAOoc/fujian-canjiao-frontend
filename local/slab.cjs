const fs = require('fs/promises');
const path = require('path');
const os = require('os');
const {execFile} = require('child_process');
const {promisify} = require('util');
const {createHash} = require('crypto');
const catalog = require('./slab-catalog.json');
const {runtime} = require('./install-slab.cjs');
const run = promisify(execFile), hash = data=>createHash('sha256').update(data).digest('hex');
const commonFields = catalog.groups.flatMap(g=>g.fields);
const postprocessorVersion='slab-native-tables-1.0';
const lateralRatios=[0,0.5,1,1.5,2,2.5];
const fail = (message,status=400)=>{throw Object.assign(new Error(message),{status});};
const need = (condition,message,status)=>{if(!condition)fail(message,status);};
let active = 0;
function real(value) {
  let encoded = String(value);
  if(!encoded.includes('.')&&/[eE]/.test(encoded))encoded=encoded.replace(/[eE]/,'.E');
  if (!encoded.includes('.') && !/[eE]/.test(encoded)) encoded += '.';
  if(encoded.length>10) {
    for(let precision=7;precision>=4;precision--) {
      const trial=value.toExponential(precision).replace(/e\+/,'E').replace(/e/,'E').replace(/E(-?)0+(\d+)/,'E$1$2');
      if(trial.length<=10){encoded=trial;break;}
    }
  }
  need(encoded.length<=10,'参数无法表示为 SLAB 的 10 字符实数，请减少有效位数');
  return encoded.padStart(10);
}
function normalize(input) {
  need(input && typeof input==='object'&&!Array.isArray(input),'请填写 SLAB 参数');
  need(Number.isInteger(input.idspl)&&input.idspl>=1&&input.idspl<=4,'请选择四种 SLAB 释放类型之一');
  need(Number.isInteger(input.ncalc)&&input.ncalc>=1&&input.ncalc<=4,'本地教学计算的 ncalc 须为 1–4 整数');
  need(typeof input.basis==='string'&&input.basis.trim().length>=10&&input.basis.length<=4000,'请填写至少 10 字的参数来源、相态和模型适用依据（最多 4000 字）');
  const field=(object,[key,label,min,max])=>{
    const value=object[key];need(typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max,`${label}须为 ${min}～${max} 的有限数值`);
    const normalized=Number(real(value));
    need(normalized>=min&&normalized<=max,`${label}按输入格式舍入后超出范围`);
    return [key,normalized];
  };
  const p={idspl:input.idspl,ncalc:input.ncalc,...Object.fromEntries(commonFields.map(f=>field(input,f))),basis:input.basis.trim()};
  let ended=false;
  for(const key of ['zp2','zp3','zp4']){
    need(!ended||p[key]===0,'受体高度从第2项起遇到 0 后不再读取，请将后续非零高度向前连续填写');
    if(p[key]===0)ended=true;
  }
  need(p.spb===-1||p.spb>0,'spb 须为 -1（模型默认）或正数');
  need(p.ts+p.spc>0&&p.tbp+p.spc>0,'饱和蒸气压的温度与 spc 之和必须为正');
  if(p.idspl===4)need(p.qtis>0,'瞬时源须填写大于 0 的瞬时释放质量');
  else need(p.qs>0&&p.tsd>0,'持续源须填写大于 0 的质量源强与释放时长');
  need(Array.isArray(input.meteorology)&&input.meteorology.length>=1&&input.meteorology.length<=4,'每次计算须填写 1–4 组气象条件');
  p.meteorology=input.meteorology.map(w=>{
    need(w&&typeof w==='object'&&!Array.isArray(w),'气象条件格式不正确');
    const met=Object.fromEntries(catalog.weatherFields.filter(f=>f[0]!=='ala'||w.stab===0).map(f=>field(w,f)));
    need(Number.isInteger(met.stab),'稳定度须为 0–6 整数');
    need(met.za>met.z0,'风速测量高度必须高于地表粗糙度');return met;
  });
  return p;
}
function encode(input) {
  const p=normalize(input);
  return {input:p,raw:[String(p.idspl).padStart(5),String(p.ncalc).padStart(5),...commonFields.map(f=>real(p[f[0]])),
    ...p.meteorology.flatMap(w=>catalog.weatherFields.filter(f=>f[0]!=='ala'||w.stab===0).map(f=>real(w[f[0]]))),real(-1),''].join('\r\n')};
}
function decode(raw,basis='EPA 官方随程序发布的参考算例，课堂复核输入与输出，不代表本地真实事故。',validate=true) {
  const lines=raw.replace(/\x1a/g,'').trim().split(/\r?\n/).map(s=>s.trim());let at=0;
  const next=()=>{need(at<lines.length,'SLAB 算例输入不完整');const value=Number(lines[at++]);need(Number.isFinite(value),'SLAB 算例含非法数值');return value;};
  const p={idspl:next(),ncalc:next(),basis};for(const [key] of commonFields)p[key]=next();p.meteorology=[];
  while(at<lines.length){const z0=next();if(z0<0)break;const w={z0};for(const [key] of catalog.weatherFields.slice(1,6))w[key]=next();if(w.stab===0)w.ala=next();p.meteorology.push(w);}
  return validate?normalize(p):p;
}
function receptorHeights(input){
  const result=[input.zp1];
  for(const key of ['zp2','zp3','zp4']){if(input[key]===0)break;result.push(input[key]);}
  return result;
}
function parsePrediction(raw,weatherCount,heights) {
  need(!/\*{3,}|\bNaN\b|\bInfinity\b|run-time error/i.test(raw),'SLAB 返回溢出或无效结果，请核对参数和模型范围',422);
  const runs=[];let current,section;
  const numeric=line=>{
    const values=line.trim().split(/\s+/);
    return values.every(x=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?$/i.test(x))?values.map(Number):null;
  };
  for(const line of raw.split(/\r?\n/)) {
    if(/^problem input\s*$/.test(line)) {current={profile:[],planes:[]};section=null;runs.push(current);}
    if(!current)continue;
    const header=line.match(/^time averaged \(tav =\s*([\d.]+) s\) volume concentration:\s*(.*)$/);
    if(header){
      section=null;
      if(header[2]==='maximum concentration (volume fraction) along centerline.'){
        section='maximum';current.averageTime=Number(header[1]);
      }else{
        const plane=header[2].match(/^concentration in the z =\s*([\d.]+) plane\.$/);
        if(plane){section={height:Number(plane[1]),averageTime:Number(header[1]),profile:[]};current.planes.push(section);}
      }
    }
    if(!section)continue;
    const values=numeric(line);if(!values)continue;
    if(section==='maximum'&&values.length===5){
      const [distance,height,concentration,time,duration]=values;
      need(values.every(Number.isFinite)&&concentration>=0&&concentration<=1,'SLAB 中轴线输出无效',422);
      current.profile.push({distance,height,concentration,time,duration});
    }else if(typeof section==='object'&&values.length===10){
      const [distance,time,duration,halfWidth,...concentrations]=values;
      need(values.every(Number.isFinite)&&duration>=0&&halfWidth>=0&&concentrations.every(c=>c>=0&&c<=1),'SLAB 固定高度浓度输出无效',422);
      section.profile.push({distance,time,duration,halfWidth,concentrations});
    }
  }
  need(runs.length===weatherCount&&runs.every(r=>r.profile.length===61),'SLAB 输出不完整，未获得每组气象的 61 点中轴线结果',422);
  return runs.map(({profile,planes,averageTime},i)=>{
    need(planes.length>0&&planes.length<=4&&(!heights||planes.length===heights.length),'SLAB 固定高度输出数量与输入不一致',422);
    planes.forEach((plane,index)=>{
      need(plane.profile.length===61&&plane.averageTime===averageTime&&plane.profile.every((p,j)=>p.distance===profile[j].distance&&p.time===profile[j].time&&p.duration===profile[j].duration),
        'SLAB 固定高度输出不完整或与中轴线采样不一致',422);
      if(heights)need(Math.abs(plane.height-heights[index])<=0.00501,'SLAB 固定高度输出与输入高度不符',422);
      plane.requestedHeight=heights?heights[index]:plane.height;
      plane.maximum=Math.max(...plane.profile.flatMap(p=>p.concentrations));
    });
    return {weatherIndex:i,averageTime,profile,planes,lateralRatios,maximum:Math.max(...profile.map(p=>p.concentration))};
  });
}
function nativeResults(result){
  need(result?.engine==='slab'&&result.artifact&&typeof result.artifact.predict==='string'&&typeof result.artifact.input==='string','此记录没有 SLAB 原生结果',422);
  need(hash(result.artifact.predict)===result.artifact.predictSha256&&hash(result.artifact.input)===result.artifact.inputSha256,'SLAB 原生文件与保存哈希不符，不能解析或导出派生结果',422);
  const nativeInput=decode(result.artifact.input,result.input.basis,false);
  return {postprocessorVersion,inputSha256:result.artifact.inputSha256,predictSha256:result.artifact.predictSha256,
    runs:parsePrediction(result.artifact.predict,nativeInput.meteorology.length,receptorHeights(nativeInput)),
    note:'固定高度表取自已保存 predict，各高度 61 行、每行六档 y/bbc。bbc 为该距离的有效半宽，实际横距 y=(y/bbc)×bbc，随下风距离变化；不是固定横距剖面。达峰时间和云团时长沿用原表，不构造时间序列。旧记录可只读解析，原输入、输出、求解版本与哈希保持原样。'};
}
async function available() {
  if(process.platform!=='win32')return false;
  try{return hash(await fs.readFile(path.join(runtime,'Slab.exe')))===catalog.executableSha256;}catch{return false;}
}
async function getCatalog() {
  const ready=await available(),examples=[];
  if(ready)for(let n=1;n<=4;n++){
    const input=decode(await fs.readFile(path.join(runtime,'INPR'+n),'ascii'));
    for(let m=0;m<input.meteorology.length;m++)examples.push({id:`INPR${n}-${m+1}`,label:`EPA INPR${n}${input.meteorology.length>1?` · 气象 ${m+1}`:''} · ${catalog.sourceTypes.find(t=>t.value===input.idspl).label}`,input:{...input,meteorology:[input.meteorology[m]]}});
  }
  return {...catalog,ready,examples};
}
async function execute(raw) {
  need(await available(),'尚未安装已验证的 SLAB 官方运行时，请先运行 node local/install-slab.cjs',503);
  need(active<2,'SLAB 正在计算，请稍后重试',429);active++;
  let dir;
  try{
    dir=await fs.mkdtemp(path.join(os.tmpdir(),'fjcj-slab-'));
    await fs.writeFile(path.join(dir,'input'),raw,'ascii');
    try{await run(path.join(runtime,'Slab.exe'),[],{cwd:dir,windowsHide:true,timeout:20000,maxBuffer:1024*1024});}
    catch{fail('SLAB 程序未正常完成或超时，请检查源项、物性及气象条件',422);}
    const file=path.join(dir,'predict'),stat=await fs.stat(file).catch(()=>null);
    need(stat&&stat.size>0,'SLAB 未生成有效输出，请复核输入条件',422);
    need(stat.size<=8*1024*1024,'SLAB 输出超过教学计算容量',422);
    return await fs.readFile(file,'ascii');
  }finally{
    // Only the unique directory created above, never any user-supplied path.
    if(dir&&path.dirname(dir)===os.tmpdir()&&path.basename(dir).startsWith('fjcj-slab-'))await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});
    active--;
  }
}
async function runSlab(input) {
  const encoded=encode(input),prediction=await execute(encoded.raw),runs=parsePrediction(prediction,encoded.input.meteorology.length,receptorHeights(encoded.input));
  return {category:'professional-dispersion',engine:'slab',version:catalog.version,postprocessorVersion,name:catalog.name,input:encoded.input,runs,unit:'体积分数（m³/m³）',scope:catalog.scope,sources:catalog.sources,license:catalog.license,
    artifact:{input:encoded.raw,predict:prediction,inputSha256:hash(encoded.raw),predictSha256:hash(prediction),executableSha256:catalog.executableSha256,archiveSha256:catalog.archiveSha256,archiveUrl:catalog.archiveUrl},
    note:'曲线来自 predict 最后一节各气象工况的中轴线最大时间平均体积分数；每点高度可能不同，不代表固定高度剖面。原生离散输出的末点可能越过所填 xffm，图表不截断或外推。tav=0 时官方程序采用 1 s。输出保留原程序格式精度。输入按 F10.3 字段宽度编码，参数表保留实际送入程序的数值。'};
}
module.exports={normalize,encode,decode,parsePrediction,execute,available,getCatalog,runSlab,hash,nativeResults,receptorHeights,postprocessorVersion,lateralRatios};
