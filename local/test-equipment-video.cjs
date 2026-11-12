const assert=require('assert/strict');
const fs=require('fs/promises');
const path=require('path');
const mysql=require('mysql2/promise');
const {createApp,initializeSchema}=require('./server.cjs');
const config=require('../.local/config.json');
const database=`fjcj_video_test_${Date.now()}_${process.pid}`;
const attachmentDir=path.resolve('.local/ops-test-files',database);
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,timezone:'Z'};
const password='Video-Test-2026!';
let root,pool,server,base;
async function request(url,token,body,status=200,method=body?'POST':'GET'){
 const form=body instanceof FormData;
 const response=await fetch(base+url,{method,headers:{authorization:`Bearer ${token}`,...(body&&!form?{'content-type':'application/json'}:{})},...(body?{body:form?body:JSON.stringify(body)}:{})});
 assert.equal(response.status,status,`${url} ${await response.clone().text()}`);
 return response;
}
async function main(){
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);
 pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});
 server=await new Promise(resolve=>{const result=createApp(pool,{...config,database,attachmentDir}).listen(0,'127.0.0.1',()=>resolve(result));});
 base=`http://127.0.0.1:${server.address().port}/local-api`;
 const login=async username=>(await(await request('/login','',{username,password})).json()).token;
 const admin=await login('admin');
 const users={};
 for(const username of ['operator','observer','stranger']){
  const saved=await(await request('/users',admin,{username,password,displayName:username,role:'student'},201)).json();
  users[username]={id:saved.id,token:await login(username)};
 }
 const e=await(await request('/ops/events',admin,{name:'录像测试事件',category:'教学',description:'隔离验收',location:'教学地点',occurredAt:new Date().toISOString()},201)).json();
 for(const name of ['operator','observer'])await pool.execute('INSERT INTO operation_member VALUES(?,?,?)',[e.id,users[name].id,name]);
 const endpoint=`/ops/events/${e.id}/equipment-videos`;
 const file=await fs.readFile('next/public/k5b5d-r70kp.flv');
 const upload=(version=0,name='无人机录像.flv',buffer=file)=>{const form=new FormData();form.append('version',String(version));form.append('file',new Blob([buffer]),name);return form;};
 const operator=users.operator.token;
 await request(endpoint,users.stranger.token,null,403);
 await request(endpoint+'/drone',users.observer.token,upload(),403);
 assert.equal((await(await request(endpoint,users.observer.token)).json()).canUpload,false);
 const first=await(await request(endpoint+'/drone',operator,upload(),201)).json();
 const list=await(await request(endpoint,users.observer.token)).json();
 assert.equal(list.videos[0].filename,'无人机录像.flv');assert.equal(list.videos[0].version,1);
 assert.deepEqual(Buffer.from(await(await request(`${endpoint}/${first.id}/content`,users.observer.token)).arrayBuffer()),file);
 await request(`${endpoint}/${first.id}/content`,users.stranger.token,null,403);
 console.log('PASS 真录像上传、中文名、事件成员回放与观察成员/未分配账号隔离');
 await request(endpoint+'/drone',operator,upload(),409);
 await request(endpoint+'/drone',operator,upload(1,'伪装.mp4'),400);
 await request(endpoint+'/drone',operator,upload(1,'错误.flv',Buffer.from('not a video')),400);
 const concurrent=await Promise.all([request(endpoint+'/drone',operator,upload(1),201).catch(e=>e),request(endpoint+'/drone',operator,upload(1),201).catch(e=>e)]);
 assert.equal(concurrent.filter(result=>result instanceof Response).length,1);
 assert.equal((await(await request(endpoint,operator)).json()).videos[0].version,2);
 assert.equal((await fs.readdir(path.join(attachmentDir,'equipment-video'))).length,2);
 console.log('PASS 伪格式拒绝、旧版本冲突和并发更新仅成功一次，文件与数据库一致');
 await initializeSchema(pool,config);
 assert.equal((await(await request(endpoint,operator)).json()).videos[0].version,2);
 await pool.execute("UPDATE operation_event SET stage='closed' WHERE id=?",[e.id]);
 await request(endpoint+'/boat',operator,upload(),409);
 assert.equal((await(await request(endpoint,operator)).json()).canUpload,false);
 const [[audit]]=await pool.query("SELECT COUNT(*) AS n FROM teaching_audit WHERE action='equipment-video.upload'");assert.equal(audit.n,2);
 console.log('PASS 初始化保留录像、结案只读及上传审计');
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
 if(server)await new Promise(resolve=>server.close(resolve));
 if(pool)await pool.end();
 if(root){await root.query(`DROP DATABASE ${database}`);await root.end();}
 assert.equal(path.dirname(attachmentDir),path.resolve('.local/ops-test-files'));
 await fs.rm(attachmentDir,{recursive:true,force:true});
});
