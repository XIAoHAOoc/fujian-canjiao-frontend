const { createHash } = require('node:crypto');
const { createReadStream } = require('node:fs');
const fs = require('node:fs/promises');
const net = require('node:net');
const path = require('node:path');
const { lockProject } = require('./runtime-lock.cjs');

async function exists(file) {
  try { await fs.lstat(file); return true; }
  catch (error) { if (error.code==='ENOENT') return false; throw error; }
}

function inside(parent, child) {
  const relative = path.relative(parent,child);
  return !relative || relative!=='..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

async function tree(directory, relative='') {
  const output = [];
  for (const entry of await fs.readdir(path.join(directory,relative),{withFileTypes:true})) {
    const name = path.posix.join(relative,entry.name);
    if (entry.isDirectory()) output.push(...await tree(directory,name));
    else if (entry.isFile()) {
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(path.join(directory,name))) hash.update(chunk);
      output.push([name,hash.digest('hex')]);
    } else throw new Error(`备份目录包含无法迁移的文件类型：${name}`);
  }
  return output.sort(([a],[b])=>a<b?-1:Number(a>b));
}

async function portInUse(port) {
  return new Promise(resolve=>{
    const socket = net.connect(port,'127.0.0.1');
    socket.once('connect',()=>{socket.destroy();resolve(true);});
    socket.once('error',error=>resolve(error.code!=='ECONNREFUSED'));
    socket.setTimeout(1500,()=>{socket.destroy();resolve(true);});
  });
}

async function verifiedCopy(source, destination) {
  const type = await fs.lstat(source);
  if (type.isDirectory()) {
    await fs.mkdir(destination,{recursive:true});
    for (const name of await fs.readdir(source)) await verifiedCopy(path.join(source,name),path.join(destination,name));
  } else if (type.isFile()) {
    await fs.mkdir(path.dirname(destination),{recursive:true});
    await fs.copyFile(source,destination);
  } else throw new Error(`不支持复制链接或设备：${source}`);
}

async function backupConfig(data) {
  const config = JSON.parse(await fs.readFile(path.join(data,'config.json'),'utf8'));
  if (!/^[a-zA-Z0-9_]+$/.test(config.database) || !Number.isInteger(config.dbPort) || config.dbPort<1 || config.dbPort>65535) {
    throw new Error('本地数据库配置无效。');
  }
  return config;
}

async function createBackup(projectRoot, destination) {
  const root = await fs.realpath(projectRoot);
  const target = path.join(await fs.realpath(path.dirname(path.resolve(destination))),path.basename(destination));
  const data = path.join(root,'.local');
  if (inside(data,target)) throw new Error('请在 .local 之外创建备份。');
  if (await exists(target)) throw new Error('备份目录已存在，请选择新目录。');
  const release = await lockProject(root);
  let temp;
  try {
    const config = await backupConfig(data);
    if (await portInUse(config.dbPort)) throw new Error('数据库仍运行中，请先停止服务再备份。');
    const attachments = path.resolve(root,config.attachmentDir||path.join('.local','uploads',config.database));
    const media = path.resolve(root,config.teachingMediaRoot||'.local/attachments/teaching-media');
    if (inside(attachments,target)||inside(media,target)) throw new Error('请在附件和图片素材目录之外创建备份。');
    temp = await fs.mkdtemp(path.join(path.dirname(target),'.fjcj-backup-'));
    const content = path.join(temp,'data');
    await verifiedCopy(path.join(data,'database'),path.join(content,'database'));
    if (!(await exists(path.join(content,'database',config.database)))) throw new Error('备份中缺少应用数据库。');
    if (await exists(attachments)) await verifiedCopy(attachments,path.join(content,'uploads',config.database));
    if (await exists(media)) await verifiedCopy(media,path.join(content,'attachments','teaching-media'));
    const credentials = 'initial-account.txt';
    if (await exists(path.join(data,credentials))) await verifiedCopy(path.join(data,credentials),path.join(content,credentials));
    delete config.attachmentDir;
    delete config.teachingMediaRoot;
    await fs.writeFile(path.join(content,'config.json'),JSON.stringify(config,null,2));
    await fs.writeFile(path.join(temp,'manifest.json'),JSON.stringify({
      version:1, createdAt:new Date().toISOString(), files:await tree(content)
    },null,2));
    await fs.rename(temp,target);
    temp = undefined;
    return target;
  } finally {
    release();
    if (temp) await fs.rm(temp,{recursive:true,force:true});
  }
}

async function restoreBackup(source, projectRoot) {
  const root = await fs.realpath(projectRoot);
  if (!(await exists(path.join(root,'local','start.cjs')))) throw new Error('请指定一份已准备好的项目目录。');
  const target = path.join(root,'.local');
  const input = await fs.realpath(source);
  const content = path.join(input,'data');
  const manifest = JSON.parse(await fs.readFile(path.join(input,'manifest.json'),'utf8'));
  const release = await lockProject(root);
  let temp;
  try {
    if (await exists(target)) throw new Error('目标项目已有 .local，请使用另一份未启动的项目。');
    temp = await fs.mkdtemp(path.join(root,'.fjcj-restore-'));
    await verifiedCopy(content,temp);
    if (manifest.version!==1 || JSON.stringify(await tree(temp))!==JSON.stringify(manifest.files)) {
      throw new Error('备份文件校验失败，恢复已取消。');
    }
    const config = await backupConfig(temp);
    if (!(await exists(path.join(temp,'database','my.ini'))) || !(await exists(path.join(temp,'database',config.database)))) {
      throw new Error('备份中缺少数据库或数据库配置。');
    }
    await fs.rename(temp,target);
    temp = undefined;
    return target;
  } finally {
    release();
    if (temp) await fs.rm(temp,{recursive:true,force:true});
  }
}

if (require.main===module) {
  const [action,source,target,...extra] = process.argv.slice(2);
  const run = () => {
    if (action==='create' && source && !target) return createBackup(path.join(__dirname,'..'),source);
    if (action==='restore' && source && target && !extra.length) return restoreBackup(source,target);
    throw new Error('用法：node local/backup.cjs create <新备份目录> 或 restore <备份目录> <未启动的项目目录>');
  };
  Promise.resolve().then(run).then(directory=>console.log(`完成 ${directory}`)).catch(error=>{
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {createBackup,restoreBackup};
