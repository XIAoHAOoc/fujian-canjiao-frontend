const fs=require('fs'),assert=require('assert/strict'),mysql=require('mysql2/promise'),{createApp,initializeSchema}=require('./server.cjs');
const config=JSON.parse(fs.readFileSync('.local/config.json')),database=`fjcj_role_pages_test_${Date.now()}_${process.pid}`,options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,timezone:'Z',charset:'utf8mb4'},password='Role-page-test-only-2026!';let root,pool,server,base;
async function req(url,token,body,status=200){const r=await fetch(base+url,{method:body?'POST':'GET',headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();assert.equal(r.status,status,`${url}: ${JSON.stringify(d)}`);return d;}
(async()=>{try{
 root=await mysql.createConnection(options);assert.match(database,/^fjcj_role_pages_test_[0-9_]+$/);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});const app=createApp(pool,config);server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const login=(username,audience,status=200)=>req('/login',null,{username,password,...(audience!==undefined?{audience}:{})},status);
 const admin=await login('admin','teacher');for(const role of ['teacher','student'])await req('/users',admin.token,{username:role,role,displayName:role,password},201);
 const count=async()=>(await pool.query('SELECT COUNT(*) n FROM teaching_session'))[0][0].n;
 const before=await count();await login('student','teacher',403);await login('teacher','student',403);await login('admin','student',403);await login('student','admin',400);assert.equal(await count(),before);
 console.log('PASS 错端及未知端登录在创建会话前拒绝，不能借入口提升身份');
 const teacher=await login('teacher','teacher'),student=await login('student','student');assert.equal((await req('/me',teacher.token)).role,'teacher');assert.equal((await req('/me',student.token)).role,'student');await req('/templates',student.token,undefined,403);await req('/users',student.token,undefined,403);await req('/ops/admin/access',teacher.token,undefined,403);
 console.log('PASS 师生独立Bearer会话、真实身份与教师管理接口拦截');
 await req('/logout',teacher.token,{});await req('/me',teacher.token,undefined,401);assert.equal((await req('/me',student.token)).role,'student');assert.equal((await login('student')).user.role,'student');
 console.log('PASS 退出教师端不影响学生会话，旧登录接口兼容');
}finally{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_role_pages_test_[0-9_]+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}}})().catch(e=>{console.error(e.message);process.exitCode=1;});
