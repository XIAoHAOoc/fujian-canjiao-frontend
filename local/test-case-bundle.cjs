const assert = require('assert/strict');
const fs = require('fs/promises');
const path = require('path');
const mysql = require('mysql2/promise');
const JSZip = require('jszip');
const {createApp, initializeSchema} = require('./server.cjs');
const {library} = require('./cases.cjs');
const config = require('../.local/config.json');
const prefix = `fjcj_bundle_test_${Date.now()}_${process.pid}`;
const options = {host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,timezone:'Z'};
const password = 'Bundle-Test-2026!';
const installs = [];
let root;
async function request(install, url, body, status=200, token=install.token, binary=false) {
  const form = body instanceof FormData;
  const response = await fetch(install.base+url, {method:body?'POST':'GET',headers:{authorization:`Bearer ${token}`,...(body&&!form?{'content-type':'application/json'}:{})},...(body?{body:form?body:JSON.stringify(body)}:{})});
  if(response.status!==status)throw Error(`${url}: ${response.status} ${await response.text()}`);
  return binary?Buffer.from(await response.arrayBuffer()):response.json();
}
async function createInstall(suffix) {
  const database=prefix+suffix;
  await root.query(`CREATE DATABASE ${database}`);
  const pool=mysql.createPool({...options,database});
  const mediaRoot=path.resolve('.local/manual-test-files',database);
  const serverConfig={...config,database,teachingMediaRoot:mediaRoot,adminPassword:password};
  await initializeSchema(pool,serverConfig);
  const server=await new Promise(resolve=>{const s=createApp(pool,serverConfig).listen(0,'127.0.0.1',()=>resolve(s));});
  const install={database,pool,server,mediaRoot,base:`http://127.0.0.1:${server.address().port}/local-api`};
  installs.push(install);
  install.token=(await request(install,'/login',{username:'admin',password})).token;
  return install;
}
const form=(buffer,preview)=>{
  const data=new FormData();data.append('file',new Blob([buffer]),'案例素材.zip');
  if(preview){data.append('requestId',preview.requestId);data.append('hash',preview.hash);}
  return data;
};
async function main(){
  root=await mysql.createConnection(options);
  const source=await createInstall('_source'),target=await createInstall('_target');
  const originalFive=await request(source,'/ops/cases/export.zip?ids=5',null,200,source.token,true);
  const restoredFive=await request(target,'/ops/cases/bundle-preview',form(originalFive));
  assert.equal(restoredFive.imageCount,35);
  assert.equal(restoredFive.definitions[0].stages[2].actions[2].resourceOptions.length,5);
  assert.match(restoredFive.definitions[0].stages[2].actions[3].responseText,/Ⅲ级响应/);
  console.log('PASS 第五案例35张原图通过ZIP导出与另一安装的格式及完整性校验');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  const uploaded=new FormData();uploaded.append('file',new Blob([png]),'迁移测试.png');
  const media=await request(source,'/ops/media',uploaded,201);
  const definition=structuredClone(library[0]);definition.eventName='跨安装素材迁移验收';definition.stages[0].actions[0].effectImage=media.path;
  const original=await request(source,'/ops/cases',{definition},201);
  const bundle=await request(source,`/ops/cases/export.zip?ids=${original.id}`,null,200,source.token,true);
  const preview=await request(target,'/ops/cases/bundle-preview',form(bundle));
  assert.equal(preview.definitions[0].eventName,definition.eventName);assert.ok(preview.imageCount>1);
  const imported=await request(target,'/ops/cases/bundle-import',form(bundle,preview),201);
  const replay=await request(target,'/ops/cases/bundle-import',form(bundle,preview),201);
  assert.deepEqual(replay.ids,imported.ids);assert.equal(replay.repeated,true);
  const copy=(await request(target,'/ops/cases')).find(item=>item.eventId===imported.ids[0]);
  assert.equal(copy.published,false);
  const reference=copy.stages[0].actions[0].effectImage;
  assert.notEqual(reference,media.path);
  assert.deepEqual(await request(target,reference.replace('/local-media/','/ops/media/'),null,200,target.token,true),png);
  await fs.rename(path.join(source.mediaRoot,media.id),path.join(source.mediaRoot,media.id+'.moved'));
  assert.deepEqual(await request(target,reference.replace('/local-media/','/ops/media/'),null,200,target.token,true),png);
  console.log('PASS 两个独立数据库迁移全部案例图片，原安装图片移走后新草稿仍可读取；重复提交保持同一结果');
  const zip=await JSZip.loadAsync(bundle),manifest=JSON.parse(await zip.file('cases.json').async('string'));
  zip.file(manifest.assets[0].file,Buffer.from('corrupted'));
  const broken=await zip.generateAsync({type:'nodebuffer'});
  await request(target,'/ops/cases/bundle-preview',form(broken),400);
  const extra=await JSZip.loadAsync(bundle);extra.file('../unexpected.txt','not permitted');
  await request(target,'/ops/cases/bundle-preview',form(await extra.generateAsync({type:'nodebuffer'})),400);
  await request(target,'/ops/cases/bundle-import',form(bundle,{...preview,hash:'0'.repeat(64)}),400);
  assert.equal((await fs.readdir(target.mediaRoot)).length,preview.imageCount);
  console.log('PASS 图片哈希损坏、清单以外文件及包体变化被拒绝，导入失败未新增素材');
  await request(target,'/users',{username:'student',displayName:'student',role:'student',password},201);
  const student=(await request(target,'/login',{username:'student',password})).token;
  await request(target,'/ops/cases/bundle-preview',form(bundle),403,student);
  await request(target,`/ops/cases/export.zip?ids=${copy.eventId}`,null,403,student);
  await request(target,reference.replace('/local-media/','/ops/media/'),null,403,student);
  const again=await request(target,`/ops/cases/export.zip?ids=${copy.eventId}`,null,200,target.token,true);
  assert.equal((await request(source,'/ops/cases/bundle-preview',form(again))).imageCount,preview.imageCount);
  console.log('PASS 学生禁导入导出素材包且无法读取导入草稿图片，新安装可再次完整导出');
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
  for(const install of installs){
    await new Promise(resolve=>install.server.close(resolve));await install.pool.end();
    await root.query(`DROP DATABASE ${install.database}`);
    assert.equal(path.dirname(install.mediaRoot),path.resolve('.local/manual-test-files'));
    await fs.rm(install.mediaRoot,{recursive:true,force:true});
  }
  if(root)await root.end();
});
