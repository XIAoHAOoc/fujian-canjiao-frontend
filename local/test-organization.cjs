const fs=require('fs'),assert=require('assert/strict'),mysql=require('mysql2/promise');
const {createApp,initializeSchema}=require('./server.cjs');
const config=JSON.parse(fs.readFileSync('.local/config.json','utf8')),database=`fjcj_org_test_${Date.now()}_${process.pid}`,options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,timezone:'Z',charset:'utf8mb4'},password='Org-Test-account-2026!';
let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET'){const r=await fetch(base+url,{method,headers:{authorization:`Bearer ${token}`,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();assert.ok((Array.isArray(status)?status:[status]).includes(r.status),`${method} ${url}: ${JSON.stringify(d)}`);return d;}
async function main(){
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});
 server=await new Promise(resolve=>{const s=createApp(pool,config).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const login=async username=>(await req('/login','',{username,password})).token,admin=await login('admin'),users={};for(const [username,role]of [['teacher','teacher'],['other','teacher'],['student','student'],['student2','student'],['outside','student']]){const u=await req('/users',admin,{username,role,displayName:username,password},201);users[username]={id:u.id,token:await login(username)};}
 const t=users.teacher,o=users.other,s=users.student,s2=users.student2;
 const question=(role,prompt)=>({prompt,type:'single',role,points:10,options:[{id:'a',label:'选项甲'},{id:'b',label:'选项乙'}],correct:['a']});
 const template=await req('/templates',t.token,{name:'仅用于组织体系软件验证',stages:[{title:'协作环节',questions:[question('现场监测','监测任务'),question('专家研判','研判任务'),question('','全员任务')]}]},201);
 const make=async name=>(await req('/courses',t.token,{name,className:'软件验收',templateId:template.id},201)).id,id=await make('组织协作测试');
 const get=()=>req(`/courses/${id}`,t.token),put=(input,token=t.token,status=200)=>req(`/courses/${id}/organization`,token,input,status,'PUT');
 await put({version:0,nodes:[]},o.token,403);await put({version:0,nodes:[]},s.token,403);
 const nodes=[{name:'监测组',kind:'rescue',duties:['现场监测'],members:[{userId:s.id}]},{name:'专家组',kind:'expert',duties:['专家研判'],members:[{userId:s2.id}]}];
 await put({version:0,nodes});let c=await get();assert.equal(c.organizationVersion,1);assert.equal(c.organizationMode,'collaborative');assert.equal(c.groups.find(g=>g.kind==='expert').members[0].roles[0],'专家研判');
 console.log('PASS 教师所有权与学生禁写、救援/专家层级持久化、组别职责真实写入作答角色');
 const serialized=[...c.groups].sort((a,b)=>a.kind==='rescue'?-1:1).map(g=>({id:g.id,name:g.name,kind:g.kind,duties:g.duties,members:g.members.map(m=>({userId:m.userId}))})),bad=JSON.parse(JSON.stringify(serialized));bad[1].members=[{userId:s.id}];
 await put({version:1,nodes:bad},t.token,400);bad[1].members=[{userId:o.id}];await put({version:1,nodes:bad},t.token,400);bad[1].members=[{userId:s2.id}];bad[1].duties=['不存在职责'];await put({version:1,nodes:bad},t.token,400);bad[1].duties=['专家研判'];bad[1].id='ffffffff-ffff-ffff-ffff-ffffffffffff';await put({version:1,nodes:bad},t.token,400);
 assert.deepEqual((await get()).groups,c.groups);await put({version:0,nodes:serialized},t.token,409);
 const concurrent=await Promise.all([put({version:1,nodes:serialized},t.token,[200,409]),put({version:1,nodes:serialized},t.token,[200,409])]);assert.equal(concurrent.filter(r=>r.version===2).length,1);assert.equal(concurrent.filter(r=>r.message).length,1);
 c=await get();assert.equal(c.organizationVersion,2);assert.deepEqual(c.groups.map(g=>g.id).sort(),serialized.map(g=>g.id).sort());
 console.log('PASS 重复成员、无效账号/职责/跨课节点整批回滚、稳定组别编号、并发与过期版本保护');
 const empty=[...serialized,{name:'待分配专家',kind:'expert',duties:[],members:[]}];await put({version:2,nodes:empty});await req(`/courses/${id}/start`,t.token,{},400);await put({version:3,nodes:serialized.map(g=>({...g,duties:['现场监测']}))});await req(`/courses/${id}/start`,t.token,{},400);await put({version:4,nodes:serialized});
 const draft=await req(`/courses/${id}`,s.token);assert.equal(draft.groups.length,1);assert.equal(draft.definition.stages[0].questions.length,0);await req(`/courses/${id}`,users.outside.token,undefined,403);
 await req(`/courses/${id}/start`,t.token,{});await put({version:5,nodes:[]},t.token,409);
 const a=await req(`/courses/${id}`,s.token),b=await req(`/courses/${id}`,s2.token);assert.deepEqual(a.definition.stages[0].questions.map(q=>q.prompt),['监测任务','全员任务']);assert.deepEqual(b.definition.stages[0].questions.map(q=>q.prompt),['研判任务','全员任务']);assert.equal('correct' in a.definition.stages[0].questions[0],false);assert.equal(a.groups.some(g=>g.kind==='expert'),false);
 console.log('PASS 空组/职责缺失开课门禁、开课后锁定、师生及跨课隔离、学生只收到本职责与全员任务');
 await req(`/courses/${id}/answers`,s.token,{questionId:b.definition.stages[0].questions[0].id,answer:['a']},403);
 for(const [token,view]of [[s.token,a],[s2.token,b]])for(const q of view.definition.stages[0].questions)await req(`/courses/${id}/answers`,token,{questionId:q.id,answer:['a']});
 c=await get();assert.equal(c.progress.expected,4);assert.equal(c.progress.ready,true);await req(`/courses/${id}/advance`,t.token,{stageIndex:0});const report=await req(`/courses/${id}/report`,t.token);assert.equal(report.length,2);assert.ok(report.every(r=>r.maximum===20&&r.percentage===100));
 console.log('PASS 跨职责提交被拒绝，协作答题、自动评分、任务计数和个人成绩分母与职责一致');
 const legacy=await make('兼容旧分组');await req(`/courses/${legacy}/groups`,t.token,{groups:[{name:'重复实训甲组',members:[{userId:s.id,roles:['现场监测']}]}, {name:'重复实训乙组',members:[{userId:s2.id,roles:['专家研判']}]}]},200,'PUT');await req(`/courses/${legacy}/start`,t.token,{},400);
 const legacyState=await req(`/courses/${legacy}`,t.token);assert.equal(legacyState.organizationMode,'parallel');await req(`/courses/${legacy}/organization`,t.token,{version:1,nodes},200,'PUT');await req(`/courses/${legacy}/groups`,t.token,{groups:[]},409,'PUT');await req(`/courses/${legacy}/groups`,t.token,{switchToParallel:true,version:1,groups:[]},409,'PUT');await req(`/courses/${legacy}/groups`,t.token,{switchToParallel:true,version:2,groups:[{name:'全职责组',members:[{userId:s.id,roles:['现场监测','专家研判']}]}]},200,'PUT');assert.equal((await req(`/courses/${legacy}`,t.token)).organizationMode,'parallel');
 await initializeSchema(pool,{...config,adminPassword:password});assert.equal((await get()).status,'completed');assert.equal((await get()).groups.find(g=>g.kind==='expert').name,'专家组');const [audit]=await pool.query("SELECT action FROM teaching_audit WHERE subject_id=?",[id]);assert.ok(audit.some(r=>r.action==='course.organization'));
 console.log('PASS 原重复实训覆盖规则保留、模式切换须明确、旧版本防覆盖、重启与组织审计保留');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});

