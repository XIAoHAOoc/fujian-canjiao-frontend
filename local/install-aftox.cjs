const fs=require('fs/promises'),path=require('path'),{createHash}=require('crypto'),JSZip=require('jszip');
const runtime=path.resolve(__dirname,'../.local/runtime/aftox-native');
const archives={aftox:{url:'https://gaftp.epa.gov/Air/aqmg/SCRAM/models/nonepa/aftox/aftox.zip',sha256:'65da2c30f44904a1e1b489d47cc9df4a94c03e3a2348f4db230577eb8860afad'},dosbox:{url:'https://github.com/dosbox-staging/dosbox-staging/releases/download/v0.83.0/dosbox-staging-windows-x64-v0.83.0.zip',sha256:'725b915e325a6d410ce30a10989fd492fdad07f6611fff40ff77f160478810f4'}};
const hash=b=>createHash('sha256').update(b).digest('hex');
async function install(buffers={}){
 const files={};await fs.mkdir(runtime,{recursive:true});
 for(const [kind,info]of Object.entries(archives)){
  let buffer=buffers[kind];if(!buffer){const r=await fetch(info.url);if(!r.ok)throw Error(kind+' 下载失败');buffer=Buffer.from(await r.arrayBuffer());}
  if(hash(buffer)!==info.sha256)throw Error(kind+' 官方归档哈希不符');
  const zip=await JSZip.loadAsync(buffer);
  for(const file of Object.values(zip.files)){
   if(file.dir)continue;const name=path.basename(file.name);
   if(kind==='aftox'&&!/\.(exe|dat|txt|bas)$/i.test(name))continue;
   if(!/^[\w.-]+$/.test(name))continue;
   const relative=kind+'/'+name,content=await file.async('nodebuffer');
   await fs.mkdir(path.join(runtime,kind),{recursive:true});await fs.writeFile(path.join(runtime,relative),content);files[relative]=hash(content);
  }
 }
 const manifest={archives,files,status:'EPA AFTOX 4.1 原可执行程序，DOSBox Staging 0.83.0 后台运行'};
 await fs.writeFile(path.join(runtime,'provenance.json'),JSON.stringify(manifest,null,2));return manifest;
}
if(require.main===module)install().then(()=>console.log('EPA AFTOX and DOSBox archives verified and installed.')).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={runtime,archives,hash,install};
