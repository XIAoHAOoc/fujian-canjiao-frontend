const fs=require('fs'),assert=require('assert/strict'),mysql=require('mysql2/promise'),{createApp,initializeSchema}=require('./server.cjs');
const config=JSON.parse(fs.readFileSync('.local/config.json')),database=`fjcj_feedback_test_${Date.now()}_${process.pid}`,options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,timezone:'Z',charset:'utf8mb4'},password='Feedback-test-2026!';let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET'){
 const r=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`}:{})},...(body?{headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const d=await r.json();assert.equal(r.status,status,`${method} ${url}: ${JSON.stringify(d)}`);return d;
}
async function main(){
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});
 server=await new Promise(resolve=>{const s=createApp(pool,config).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const login=async username=>(await req('/login','',{username,password})).token,admin=await login('admin'),users={};
 for(const [username,role]of [['teacher','teacher'],['other','teacher'],['student','student'],['student2','student']]){const u=await req('/users',admin,{username,role,displayName:username,password},201);users[username]={id:u.id,token:await login(username)};}
 const t=users.teacher,s=users.student,s2=users.student2,o=users.other;
 const q=type=>({prompt:`${type}软件验收`,type,points:10,role:'',options:[{id:'a',label:'甲'},{id:'b',label:'乙'}],correct:type==='single'?['a']:['b','a'],rubric:'评分标准',explanation:`${type}原始教学解析`,source:'软件验收来源：原始版本'});
 const definition={name:'解析软件验收',stages:[{title:'第一环节',questions:['single','multiple','sort','text'].map(q)},{title:'未来环节',questions:[q('single')]}]};
 const template=await req('/templates',t.token,definition,201),id=(await req('/courses',t.token,{name:'即时解析',className:'软件验收',templateId:template.id},201)).id,url=`/courses/${id}`;
 const get=token=>req(url,token||t.token),mode=(version,mode,token=t.token,status=200)=>req(url+'/feedback-mode',token,{version,mode},status,'PUT');
 assert.equal((await get()).feedbackMode,'after_course');await mode(0,'after_submit',s.token,403);await mode(0,'after_submit',o.token,403);await mode(0,'bad',t.token,400);await mode(0,'after_submit');await mode(0,'after_course',t.token,409);
 await req(url+'/groups',t.token,{groups:[{name:'甲组',members:[{userId:s.id,roles:[]},{userId:s2.id,roles:[]}]}]},200,'PUT');
 assert.equal((await get(s.token)).definition.stages[0].questions.length,0);await req(url+'/start',t.token,{});await mode(1,'after_course',t.token,409);
 const teacher=await get(),initial=await get(s.token);assert.ok(initial.definition.stages[0].questions.every(q=>!('correct'in q)&&!('explanation'in q)));assert.equal(initial.definition.stages[1].questions.length,0);
 await req(`/templates/${template.id}`,t.token,{...definition,version:1,stages:definition.stages.map(stage=>({...stage,questions:stage.questions.map(q=>({...q,explanation:'后续修改的解析'}))}))},200,'PUT');
 for(const question of teacher.definition.stages[0].questions){
  const answer=question.type==='text'?'开放题提交内容':question.correct;
  await req(url+'/answers',s.token,{questionId:question.id,answer});
  const self=(await get(s.token)).definition.stages[0].questions.find(q=>q.id===question.id),peer=(await get(s2.token)).definition.stages[0].questions.find(q=>q.id===question.id);
  assert.equal(self.explanation,question.explanation);assert.equal(self.source,'软件验收来源：原始版本');assert.deepEqual(self.correct,question.correct);assert.equal('correct'in peer,false);assert.equal('explanation'in peer,false);
 }
 assert.equal((await get(s.token)).definition.stages[1].questions.length,0);
 console.log('PASS 即时解析设置归属/版本/开课锁定，四种题型本人提交后开放，同学未交题及未来环节保护，课程冻结解析');
 const examTemplate=await req('/templates',t.token,{name:'考核解析验收',stages:[{title:'考核',questions:[q('single')]}]},201),examId=(await req('/courses',t.token,{name:'默认考核',className:'软件验收',templateId:examTemplate.id},201)).id,examUrl=`/courses/${examId}`;
 await req(examUrl+'/groups',t.token,{groups:[{name:'甲组',members:[{userId:s.id,roles:[]}]}]},200,'PUT');await req(examUrl+'/start',t.token,{});
 const eq=(await req(examUrl,t.token)).definition.stages[0].questions[0];await req(examUrl+'/answers',s.token,{questionId:eq.id,answer:['a']});
 let view=await req(examUrl,s.token);assert.equal('correct'in view.definition.stages[0].questions[0],false);assert.equal('explanation'in view.definition.stages[0].questions[0],false);
 await req(examUrl+'/advance',t.token,{stageIndex:0});view=await req(examUrl,s.token);assert.deepEqual(view.definition.stages[0].questions[0].correct,['a']);assert.equal(view.definition.stages[0].questions[0].explanation,'single原始教学解析');
 await initializeSchema(pool,{...config,adminPassword:password});assert.equal((await get()).feedbackMode,'after_submit');assert.equal((await get()).feedbackVersion,1);const events=await req(url+'/audit',t.token);assert.equal(events.filter(e=>e.action==='course.feedback-mode').length,1);
 console.log('PASS 默认考核提交后继续保密，真实结课后开放，重复迁移保留设置和解析，完整审计');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
