const fs=require('fs/promises'),path=require('path'),os=require('os');
const {execFile}=require('child_process'),{promisify}=require('util'),{createHash}=require('crypto');
const exec=promisify(execFile),hash=b=>createHash('sha256').update(b).digest('hex');
const archiveUrl='https://gaftp.epa.gov/Air/aqmg/SCRAM/models/nonepa/aftox/aftox.zip';
const archiveSha256='65da2c30f44904a1e1b489d47cc9df4a94c03e3a2348f4db230577eb8860afad';
const runtime=path.resolve(__dirname,'../.local/runtime/aftox-source-compat');
const python=path.resolve(__dirname,'../.local/runtime/pcbasic-env/Scripts/python.exe');
const version='aftox-4.1-pcbasic-source-probe-1.0';
const sourceFiles=['AFTOX.BAS','DSP1.BAS','DSP2.BAS','DSP3.BAS','DSPHP.BAS'];
const dataFiles=['CH.DAT','SD.DAT','EVAP.DAT','DEVICE.DAT'];
const need=(v,m,status=400)=>{if(!v)throw Object.assign(new Error(m),{status});};
function compatibleSource(name,original){
 let text=original.toString('ascii');
 if(name!=='AFTOX.BAS'){
  // CHAIN preserves COMMON arrays in GW-BASIC. Compiled BASIC permits these
  // declarations again; the interpreter rejects them as duplicate definitions.
  const pattern=/^(\d+) DIM TW\(4\),CONCI\(3\),CONCP\(3\)([^\r\n]*)/m;
  need(pattern.test(text),'AFTOX 源文件结构与已核对版本不符');
  text=text.replace(pattern,(_,n,extra)=>n+(extra?' DIM '+extra.slice(1):' REM'));
  // Preserve labels and executable expressions while reducing the 64 KiB footprint.
  text=text.replace(/^(\d+)\s+(?:REM\b|').*$/gm,(_,n)=>n+' REM');
 }
 return Buffer.from(text,'ascii');
}
async function installArchive(buffer){
 need(hash(buffer)===archiveSha256,'EPA AFTOX 归档哈希不符');
 const zip=await require('jszip').loadAsync(buffer),files={};
 await fs.mkdir(runtime,{recursive:true});
 for(const name of [...sourceFiles,...dataFiles,'README.TXT']){
  need(zip.file(name),'EPA AFTOX 归档缺少 '+name);
  const original=await zip.file(name).async('nodebuffer'),adapted=sourceFiles.includes(name)?compatibleSource(name,original):original;
  await fs.writeFile(path.join(runtime,name),adapted);
  files[name]={originalSha256:hash(original),runtimeSha256:hash(adapted),modified:!original.equals(adapted)};
 }
 const manifest={version,archiveUrl,archiveSha256,interpreter:'PC-BASIC 2.0.7',files,
  changes:['非入口模块去除已由 COMMON 保留的 TW/CONCI/CONCP 数组重复 DIM；其余 DIM 保留','非入口模块完整行注释缩短为 REM，保留行号、跳转目标和所有可执行表达式','解释器数据段65534字节、保留内存0，避免 DSP3 大数组耗尽默认内存'],
  status:'源码兼容执行验证工具；尚未完成原 DOS 二进制数值对照，不作为已接入的网页专业求解器'};
 await fs.writeFile(path.join(runtime,'provenance.json'),JSON.stringify(manifest,null,2));return manifest;
}
async function provenance(){
 const manifest=JSON.parse(await fs.readFile(path.join(runtime,'provenance.json'),'utf8'));
 need(manifest.version===version&&manifest.archiveSha256===archiveSha256,'AFTOX 运行时来源清单不符',503);
 for(const name of [...sourceFiles,...dataFiles,'README.TXT'])need(hash(await fs.readFile(path.join(runtime,name)))===manifest.files[name]?.runtimeSha256,'AFTOX 运行文件校验失败：'+name,503);
 const interpreter=await exec(python,['-m','pcbasic','--version'],{windowsHide:true,timeout:10000});
 need(interpreter.stdout.startsWith('PC-BASIC 2.0.7'),'需要 PC-BASIC 2.0.7',503);return manifest;
}
let active=0;
async function runProtocol(answers,{timeout=20000}={}){
 need(Array.isArray(answers)&&answers.length>0&&answers.length<=200&&answers.every(s=>typeof s==='string'&&s.length<=100&&!/[\r\n\x00-\x1f\x7f-\uffff]/.test(s)),'协议输入须为不超过200条的单行ASCII回答');
 const manifest=await provenance();need(active<2,'AFTOX 验证程序正在运行',429);active++;
 let dir;
 try{
  dir=await fs.mkdtemp(path.join(os.tmpdir(),'fjcj-aftox-source-'));
  for(const name of [...sourceFiles,...dataFiles])await fs.copyFile(path.join(runtime,name),path.join(dir,name));
  const input=answers.join('\r')+'\r';await fs.writeFile(path.join(dir,'KEYS.TXT'),input,'ascii');
  const {stdout,stderr}=await exec(python,['-u','-m','pcbasic','--shell=','--lpt1=FILE:NUL','--max-memory=65534','--reserved-memory=0','--interface=none','--input=KEYS.TXT','--output=STDIO:','--quit=True','--run=AFTOX.BAS','--mount=Z:'+dir,'--current-device=Z'],{cwd:dir,windowsHide:true,timeout,maxBuffer:2*1024*1024});
  need(!stderr.trim()&&!/\b(?:error|out of memory|overflow|duplicate definition|division by zero|redo from start)\b/i.test(stdout),'AFTOX 源码兼容运行报错或交互协议未匹配',422);
  const report=(await fs.readFile(path.join(dir,'AFT.DAT'))).toString('ascii').replace(/\x1a/g,'');
  need(/THE CONCENTRATION IS|MAXIMUM CONCENTRATION|HAZARD DISTANCE|THE MAXIMUM DISTANCE FOR|(?:PPM|MG\/M3) IS TOO HIGH|CONCENTRATIONS AT THIS HEIGHT ARE NEGLIGIBLE/i.test(report),'AFTOX 协议没有完成求解，不得保存为有效结果',422);
  const contours=/THE MAXIMUM DISTANCE FOR|(?:PPM|MG\/M3) IS TOO HIGH/.test(report)?(await fs.readFile(path.join(dir,'CONCXY.DAT'),'ascii')).replace(/\x1a/g,''):undefined;
  return {version,report,transcript:stdout,input,inputSha256:hash(input),reportSha256:hash(report),provenance:manifest,...(contours!==undefined?{contours,contoursSha256:hash(contours)}:{})};
 }finally{
  if(dir&&path.dirname(dir)===os.tmpdir()&&path.basename(dir).startsWith('fjcj-aftox-source-'))await fs.rm(dir,{recursive:true,force:true});
  active--;
 }
}
module.exports={compatibleSource,installArchive,provenance,runProtocol,archiveUrl,archiveSha256,runtime,python,version,hash};
