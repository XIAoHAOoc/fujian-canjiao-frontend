// The original licensed program is fetched separately, never bundled with project source.
const fs = require('fs/promises');
const path = require('path');
const { createHash } = require('crypto');
const JSZip = require('jszip');
const catalog = require('./slab-catalog.json');
const runtime = path.resolve(__dirname, '../.local/runtime/slab');
async function install(archiveFile) {
  if (process.platform !== 'win32') throw new Error('当前适配器使用 EPA Windows 程序，仅支持 Windows');
  let bytes;
  if (archiveFile) bytes = await fs.readFile(archiveFile);
  else {
    const response = await fetch(catalog.archiveUrl, {signal:AbortSignal.timeout(60000)});
    if (!response.ok) throw new Error(`EPA 下载失败（${response.status}）`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (createHash('sha256').update(bytes).digest('hex') !== catalog.archiveSha256) throw new Error('官方归档 SHA-256 与已验证版本不符，安装已停止');
  const zip = await JSZip.loadAsync(bytes);
  const names = ['Slab.exe','SLAB.FOR','SLAB.RME', ...[1,2,3,4].flatMap(n=>['INPR'+n,'OUTPR'+n])];
  const files = await Promise.all(names.map(async name => {
    const entry = Object.values(zip.files).find(f=>!f.dir && f.name.split('/').pop().toLowerCase()===name.toLowerCase());
    if (!entry) throw new Error(`官方归档缺少 ${name}`);
    return [name,await entry.async('nodebuffer')];
  }));
  await fs.mkdir(runtime,{recursive:true});
  for (const [name,buffer] of files) await fs.writeFile(path.join(runtime,name),buffer);
  await fs.writeFile(path.join(runtime,'provenance.json'),JSON.stringify({url:catalog.archiveUrl,sha256:catalog.archiveSha256,installedAt:new Date().toISOString(),license:catalog.license},null,2));
  console.log('SLAB 官方运行时已安装，版权及四组参考算例保留在 .local/runtime/slab');
}
if (require.main === module) install(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={install,runtime};
