const assert=require('assert/strict'),fs=require('fs/promises'),mysql=require('mysql2/promise');
const {createApp,initializeSchema}=require('./server.cjs'),drafts=require('./template-drafts.cjs'),ref=require('./original-task-reference.json');
const config=require('../.local/config.json'),database=`fjcj_draft_test_${Date.now()}_${process.pid}`,password='Draft-Test-only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET'){const r=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),d=await r.json();assert.equal(r.status,status,`${url}: ${JSON.stringify(d).slice(0,500)}`);return d;}
async function main(){
 const catalog=drafts.catalog();assert.equal(catalog.length,8);assert.equal(catalog.reduce((n,c)=>n+c.groups.length,0),24);
 for(const c of catalog){const {definition:d,source}=drafts.generate(c.id),questions=d.stages.flatMap(s=>s.questions);assert.equal(questions.length,c.tasks);assert.ok(drafts.issues(d).length);assert.equal(source.referenceSha256.length,64);assert.equal(source.optionsSha256.length,64);
  for(const group of ref.packages.filter(p=>p.courseId===c.id))for(const s of group.stages)for(const text of s.texts){if(s.index<2)assert.ok(d.stages[0].description.includes(text));else assert.ok(d.stages.find(st=>st.title===`原站环节 ${s.index}`).questions.some(q=>q.prompt===text&&q.role===group.groupName));}
  for(const q of questions){assert.equal(q.points,null);assert.ok(!q.correctKeys?.length);assert.equal(q.rubric,'');assert.ok(q.source.includes('标准答案、分值和评分标准由教师配置'));}
 }
 assert.equal(drafts.generate(17).source.missing[0].groupId,253);assert.equal(drafts.generate(16).definition.stages[0].questions.length,0);assert.throws(()=>drafts.generate('28'));
 console.log('PASS 已采集8课程24职责组全部原文字/环节/职责保留、候选选项和来源哈希，空课程与缺失接口明确保留，无伪造答案或分值');
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login',null,{username:'admin',password}),users={};for(const [username,role]of [['teacher','teacher'],['other','teacher'],['student','student']]){const u=await req('/users',admin.token,{username,displayName:username,role,password},201);users[username]={id:u.id,...await req('/login',null,{username,password})};}const{teacher:t,other:o,student:s}=users,b='/templates/drafts';
 await req(b,undefined,undefined,401);for(const url of [b,b+'/original'])await req(url,s.token,undefined,403);await req(b+'/original',s.token,{courseId:28},403);await req(b+'/original',t.token,{courseId:999},400);
 const d=await req(b+'/original',t.token,{courseId:28},201),url=b+'/'+d.id;assert.equal(d.version,1);assert.equal((await req(b,t.token)).length,1);assert.equal((await req(b,o.token)).length,0);assert.equal((await req(b,admin.token)).length,1);
 for(const [method,path,body]of [['GET',url],['PUT',url,{version:1,definition:d.definition}],['POST',url+'/publish',{version:1}],['POST',url+'/archive',{version:1,archived:true}]]){await req(path,o.token,body,403,method);await req(path,s.token,body,403,method);}
 await req('/courses',t.token,{name:'草稿不能直接开课',className:'测试',templateId:d.id},404);await req(url+'/publish',t.token,{version:1},400);assert.equal((await req('/templates',t.token)).length,0);
 console.log('PASS 教师草稿独立持久化，学生/其他教师隔离、管理员读取、草稿不可直接建课及缺项发布事务拦截');
 let work=structuredClone(d.definition);work.name='测试用完整原站任务包';work.stages[0].questions[0].points=10;
 const saved=await req(url,t.token,{version:1,definition:work},200,'PUT');assert.equal(saved.version,2);assert.deepEqual(saved.source,d.source);assert.equal(saved.definition.stages[0].questions[1].points,null);await req(url,t.token,{version:1,definition:work},409,'PUT');await req(url+'/publish',t.token,{version:2},400);
 await req(url,t.token,{version:2,definition:{...work,stages:Array.from({length:21},()=>work.stages[0])}},400,'PUT');await req(url,t.token,{version:2,definition:{...work,stages:[{...work.stages[0],questions:[{...work.stages[0].questions[0],image:'https://invalid/image.png'}]}]}},400,'PUT');
 await req(url+'/archive',t.token,{version:2,archived:true});let archived=await req(url,t.token);assert.equal(archived.archived,true);await req(url,t.token,{version:3,definition:work},409,'PUT');await req(url+'/publish',t.token,{version:3},409);await req(url+'/archive',t.token,{version:3,archived:false});assert.equal((await req(url,t.token)).version,4);
 console.log('PASS 未完成评分可保存与刷新读取、原来源不可改写、版本冲突、字段/图片边界、可恢复回收站及归档写锁');
 work=(await req(url,t.token)).definition;for(const stage of work.stages)for(const q of stage.questions){q.points=10;if(q.type==='text')q.rubric='仅验证软件流程的测试评分标准，不作为专业参考答案。';else q.correctKeys=q.type==='single'?'1':q.type==='sort'?q.optionsText.split('\n').map((_,i)=>String(i+1)):['1'];}
 // Some original prompts have no options: teacher must supply and verify them before publication.
 for(const stage of work.stages)for(const q of stage.questions)if(q.type!=='text'&&!q.optionsText){q.optionsText='仅供程序测试的候选一\n仅供程序测试的候选二';q.correctKeys=q.type==='single'?'1':q.type==='sort'?['1','2']:['1'];}
 assert.deepEqual(drafts.issues(work),[]);const complete=await req(url,t.token,{version:4,definition:work},200,'PUT'),published=await req(url+'/publish',t.token,{version:complete.version},201);assert.equal((await req(url,t.token)).publishedTemplateId,published.id);await req(url+'/publish',t.token,{version:6},409);await req(url,t.token,{version:6,definition:work},409,'PUT');
 const template=(await req('/templates',t.token)).find(x=>x.id===published.id);assert.equal(template.definition.stages.length,work.stages.length);assert.equal(template.definition.stages.flatMap(s=>s.questions).length,d.source.taskCount);assert.ok(template.definition.stages[0].questions[0].source.includes('原站课程28'));
 const course=await req('/courses',t.token,{name:'任务包冻结测试',className:'测试班',templateId:published.id},201),snapshot=await req('/courses/'+course.id,t.token);assert.equal(snapshot.definition.name,work.name);
 await req('/templates/'+published.id,t.token,{...drafts.asDefinition(work),name:'发布后新修订',version:template.version},200,'PUT');assert.deepEqual((await req('/courses/'+course.id,t.token)).definition,snapshot.definition);
 const audit=await pool.execute('SELECT action,detail FROM teaching_audit WHERE subject_id=? ORDER BY id',[d.id]);assert.ok(audit[0].some(a=>a.action==='template-draft.publish'&&String(a.detail).includes(published.id)));
 console.log('PASS 教师补齐后原任务包发布、禁止重复发布/回写、真实建课及版本冻结、发布来源审计');
 await req(`/courses/${course.id}/groups`,t.token,{groups:[{name:'多职责流程验证组',members:[{userId:s.id,roles:snapshot.requiredRoles}]}]},200,'PUT');await req(`/courses/${course.id}/start`,t.token,{});
 let answered=0;
 for(const [index,stage]of snapshot.definition.stages.entries()){
  const visible=await req('/courses/'+course.id,s.token);assert.equal(visible.stageIndex,index);assert.equal(visible.definition.stages[index].questions.length,stage.questions.length);assert.ok(visible.definition.stages[index].questions.every(q=>!('correct'in q)));
  for(const q of stage.questions){const answer=q.type==='text'?'程序测试作答，按教师核定的评分标准完成。':q.correct,result=await req(`/courses/${course.id}/answers`,s.token,{questionId:q.id,answer});if(q.type==='text')await req(`/courses/${course.id}/grades`,t.token,{submissionId:result.id,score:q.maxScoreCents/100,feedback:'仅验证程序流程。'});answered++;}
  await req(`/courses/${course.id}/advance`,t.token,{stageIndex:index});
 }
 assert.equal(answered,d.source.taskCount);const ended=await req('/courses/'+course.id,t.token);assert.equal(ended.status,'completed');assert.equal((await req(`/courses/${course.id}/report`,s.token))[0].percentage,100);
 console.log('PASS 生成的22项原任务真实分组、学生逐环节作答、自动与教师评分、完整推进和结课成绩');
 const role=await req('/ops/admin/access/roles',admin.token,{name:'草稿只读',pages:['templates'],menus:['templates'],apis:['templates.read']},201);await req(`/ops/admin/access/users/${t.id}`,admin.token,{version:0,roleIds:[role.id]},200,'PUT');await req(b,t.token);await req(b+'/original',t.token);await req(b+'/original',t.token,{courseId:28},403);await req(url+'/archive',t.token,{version:6,archived:true},403);
 console.log('PASS 草稿及原站任务包目录映射templates读写权限，单独只读角色不能生成/修改/发布');
 await fs.writeFile('.local/template-drafts-proof.json',JSON.stringify({courses:catalog.length,groups:24,draftId:d.id,templateId:published.id,courseId:course.id,tasks:d.source.taskCount,sourceSha256:d.source.referenceSha256},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_draft_test_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
