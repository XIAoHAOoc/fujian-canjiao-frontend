const assert=require('assert/strict'),mysql=require('mysql2/promise');
const lesson=require('./diffusion-classroom.cjs'),work=require('./event-diffusion.cjs'),{createApp,initializeSchema}=require('./server.cjs');
const config=require('../.local/config.json'),database=`fjcj_classroom_test_${Date.now()}_${process.pid}`,password='Classroom-Test-Only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};
let root,pool,server,base;
async function req(path,token,body,status=200,method=body?'POST':'GET'){
 const r=await fetch(base+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d).slice(0,300));return d;
}
async function main(){
 const parsed=lesson.normalize(lesson.builtins[0]);assert.equal(parsed.height,0);assert.equal(lesson.inputs(parsed,{windFrom:0}).sourceInput.bearing,180);
 for(const change of [{level:0},{height:null},{windFrom:360},{range:undefined},{magic:1}])assert.throws(()=>lesson.normalize({...parsed,...change}));
 assert.equal(lesson.inputs(parsed,{height:99,level:.2,horizontalDiffusion:12,background:.01,decayRate:.001}).sourceInput.height,99);assert.equal(lesson.inputs(parsed,{background:.01}).sourceInput.background,.01);assert.throws(()=>lesson.inputs(parsed,{unexpected:99}));assert.throws(()=>lesson.inputs(parsed,{background:null}));console.log('PASS 完整教学假设、风向来向转换、数值缺失和学生自主数值输入与未知参数拦截');
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const a=await req('/login',null,{username:'admin',password}),users={};
 for(const [username,role]of [['teacher','teacher'],['student1','student'],['student2','student'],['observer','student'],['other','teacher']]){const u=await req('/users',a.token,{username,password,role,displayName:username},201);users[username]={...u,...await req('/login',null,{username,password})};}
 const t=users.teacher,s=users.student1,s2=users.student2,o=users.observer;
 const e=await req('/ops/events',t.token,{name:'虚构探索课堂',category:'课堂',description:'功能核验',location:'课堂',occurredAt:'2026-11-08T12:00:00Z'},201);
 await req(`/ops/events/${e.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'},{userId:s2.id,role:'operator'},{userId:o.id,role:'observer'}]},200,'PUT');
 const p=await req('/ops/models/diffusion/classroom/preset',t.token,{eventId:e.id,lesson:lesson.builtins[0]},201);
 const catalog=await req('/ops/models/diffusion/classroom?eventId='+e.id,s.token);assert.equal(catalog.current.id,p.id);
 await req('/ops/models/diffusion/classroom/preset',s.token,{eventId:e.id,lesson:lesson.builtins[0]},403);
 await req('/ops/models/diffusion/classroom/preset',users.other.token,{eventId:e.id,lesson:lesson.builtins[0]},403);
 await req('/ops/models/diffusion/classroom?eventId='+e.id,users.other.token,undefined,403);
 await req('/ops/models/diffusion/classroom/preset',t.token,{eventId:e.id,lesson:lesson.builtins[1]},409);
 const updated=await req('/ops/models/diffusion/classroom/preset',t.token,{eventId:e.id,lesson:lesson.builtins[1],previousId:p.id},201);
 assert.equal((await req('/ops/models/diffusion/classroom?eventId='+e.id,s.token)).current.id,updated.id);
 console.log('PASS 教师一键共享、学生读取、事件隔离、教师权限及课包并发更新');
 const run=(token,presetId=p.id,changes={windFrom:270})=>req('/ops/models/diffusion/classroom/run',token,{eventId:e.id,presetId,changes},201);
 const r=await run(s.token);assert.equal(r.lessonSummary.bearing,90);const loaded=await req(`/ops/models/${r.id}/diffusion`,s.token);assert.equal(loaded.sha256,r.sha256);const {id,lessonSummary,...snapshot}=r;await work.verify(snapshot);
 assert.equal(r.source.output.input.height,0,'更新课包后旧课包仍可复核运行');assert.ok(r.features.length>0);
 const rotated=await run(s.token,p.id,{windFrom:0});assert.equal(rotated.lessonSummary.bearing,180);assert.notDeepEqual(r.features,rotated.features);
 const edited=await run(s.token,p.id,{height:25,level:.2,horizontalDiffusion:12,verticalDiffusion:8,range:3000,crossRange:800,lon:118,lat:24,background:.01,decayRate:.001});assert.equal(edited.source.output.input.height,25);assert.equal(edited.source.output.input.lon,118);assert.equal(edited.input.mapping.level,.2);assert.equal(edited.source.output.input.background,.01);assert.equal(edited.source.output.input.decayRate,.001);assert.ok(!edited.input.parameters.release.includes('预测'));
 const second=await run(s2.token);
 const own=await req('/ops/models/diffusion/classroom/history?eventId='+e.id,s.token);assert.ok(own.some(x=>x.id===r.id));assert.ok(!own.some(x=>x.id===second.id));
 const all=await req('/ops/models/diffusion/classroom/history?eventId='+e.id,t.token);assert.ok(all.some(x=>x.id===r.id)&&all.some(x=>x.id===second.id));
 console.log('PASS 一次点击原子保存求解与范围、快照复核、风向变化、按学生回收记录');
 const before=(await pool.query('SELECT COUNT(*) AS n FROM operation_model'))[0][0].n;
 await req('/ops/models/diffusion/classroom/run',o.token,{eventId:e.id,presetId:p.id,changes:{}},403);
 await req('/ops/models/diffusion/classroom/run',s.token,{eventId:e.id,presetId:p.id,changes:{wind:0}},400);
 await req('/ops/models/diffusion/classroom/run',s.token,{presetId:p.id,changes:{}},403);
 assert.equal((await pool.query('SELECT COUNT(*) AS n FROM operation_model'))[0][0].n,before);
 await pool.query("UPDATE operation_event SET stage='closed' WHERE id=?",[e.id]);
 await req('/ops/models/diffusion/classroom/run',s.token,{eventId:e.id,presetId:p.id,changes:{}},409);
 console.log('PASS 观察成员、个人/事件混用、坏参数无半条记录及结案保护');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_classroom_test_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
