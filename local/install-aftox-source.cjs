const fs=require('fs/promises'),path=require('path'),aftox=require('./aftox-source-runtime.cjs');
async function install(){
 const cached=path.resolve('.local/reference/aftox/epa-aftox.zip');let buffer;
 try{buffer=await fs.readFile(cached);}catch{const response=await fetch(aftox.archiveUrl);if(!response.ok)throw Error('EPA AFTOX 下载失败');buffer=Buffer.from(await response.arrayBuffer());}
 const manifest=await aftox.installArchive(buffer);
 console.log('AFTOX 4.1 source compatibility files installed; SHA-256 verified.');
 console.log('Interpreter required: PC-BASIC 2.0.7 at '+aftox.python);
 console.log(manifest.status);
}
if(require.main===module)install().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={install};
