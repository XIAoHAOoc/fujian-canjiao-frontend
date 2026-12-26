const assert = require('node:assert/strict');
const fs = require('node:fs');
const {randomBytes} = require('node:crypto');
const { test } = require('node:test');
const mysql = require('mysql2/promise');
const { Workbook } = require('exceljs');
const { createApp, initializeSchema } = require('./server.cjs');
const { learningSummary, filterStudents, progressSheet } = require('./case-learning.cjs');
const { quangangMonitoringQuestion } = require('./case-textbook-questions.cjs');
const { correct: incident, blank, assess, normalizeReconstruction } = require('./harbor-reconstruction.cjs');

test('第一案三维还原区分破口、受力、三个时刻和调查核定量', () => {
  const check=(ok,message)=>assert.ok(ok,message);
  assert.deepEqual(normalizeReconstruction(undefined,check), blank());
  assert.equal(assess(incident).complete,true);
  assert.equal(assess({...incident,source:'shore'}).survey,false);
  assert.equal(assess({...incident,cause:'joint'}).survey,false);
  assert.equal(assess({...incident,amount:'waste'}).timeline,false);
  assert.equal(assess({...incident,amount:'initial'}).timeline,false);
  assert.deepEqual(assess({...incident,events:['break','stop','respond']}).order,[true,false,false]);
  assert.throws(()=>normalizeReconstruction({...incident,events:['break']},check),/三个事故节点/);
  assert.throws(()=>normalizeReconstruction({...incident,amount:69.1},check),/核定泄漏量/);
  assert.throws(()=>normalizeReconstruction({...incident,source:'bad'},check),/泄漏部位/);
});

test('进度按该版本的有效动作去重，最后一幕不能代替全部幕次', () => {
  const def = {stages: [
    {name:'第一节', actions:[{id:'a'},{id:'b'}]},
    {name:'第二节', actions:[{id:'c'}]},
  ]};
  const saved = {updatedAt:'2026-10-14T22:00:00Z', stage:1, completedActions:['c','c','invalid'], resumeActionId:'c'};
  const row = learningSummary(def,saved);
  assert.equal(row.status, 'learning');
  assert.deepEqual([row.total,row.read,row.stage,row.step], [3,1,1,0]);
  assert.equal(row.position,'第2幕 · 第二节 · 第1步');
  assert.equal(learningSummary(def,null).status,'unstarted');
  assert.equal(learningSummary(def,{...saved,completedActions:['a','b','c']}).status,'complete');
  assert.equal(learningSummary(def,{...saved,completedActions:[]}).status,'learning');
  assert.equal(learningSummary(def,{...saved,resumeActionId:'b'}).step,null);
  const students=[{...row,username:'User1',displayName:'张同学'}];
  assert.equal(filterStudents(students,' USER1 ','learning').length,1);
  assert.equal(filterStudents(students,'张','complete').length,0);
  const sheet=progressSheet('试题', students, def.stages);
  assert.equal(sheet.data[0].stage1,'1 / 1');
  assert.equal(sheet.data[0].updated,'2026-10-15 06:00:00');
});

test('学生自学、教师导出与实训查阅互相独立，兼容旧版案例',async () => {
  // A dedicated local test MariaDB can be used without bootstrapping a classroom installation.
  // Never connect to a remote host; every run creates and removes its own named database.
  const externalPort=process.env.FJCJ_CASE_TEST_DB_PORT;
  if(externalPort!==undefined){
    assert.match(externalPort,/^\d+$/);
    assert.ok(Number(externalPort)>0&&Number(externalPort)<=65535,'测试数据库端口无效');
    assert.ok(process.env.FJCJ_CASE_TEST_DB_USER&&process.env.FJCJ_CASE_TEST_DB_PASSWORD!==undefined,'请提供测试数据库账号和密码环境变量');
  }
  const config=externalPort===undefined?JSON.parse(fs.readFileSync('.local/config.json','utf8')):{
    dbPort:Number(externalPort),dbPassword:process.env.FJCJ_CASE_TEST_DB_PASSWORD,
    jwtSecret:randomBytes(32).toString('hex'),instanceId:randomBytes(16).toString('hex'),origins:[]
  };
  const database='fjcj_learning_test_'+Date.now()+'_'+process.pid;
  const options={host:'127.0.0.1',port:config.dbPort,user:externalPort===undefined?'root':process.env.FJCJ_CASE_TEST_DB_USER,password:config.dbPassword,timezone:'Z',charset:'utf8mb4'};
  const password=randomBytes(24).toString('base64url');
  const root=await mysql.createConnection(options);
  let created=false, pool, server;
  try {
    assert.match(database,/^fjcj_learning_test_\d+_\d+$/);
    await root.query('CREATE DATABASE '+database);
    created=true;
    pool=mysql.createPool({...options,database});
    const fixture={...config,database,adminPassword:password};
    await initializeSchema(pool,fixture);
    server=await new Promise(resolve=>{
      const http=createApp(pool,fixture).listen(0,'127.0.0.1',()=>resolve(http));
    });
    const host='http://127.0.0.1:'+server.address().port+'/local-api';
    async function request(url,token,method='GET',body,expected=200) {
      const res=await fetch(host+url,{method,headers:{
        ...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})
      },body:body?JSON.stringify(body):undefined});
      assert.equal(res.status,expected,method+' '+url+' returned '+res.status);
      return res.headers.get('content-type')?.includes('spreadsheetml') ? Buffer.from(await res.arrayBuffer()) : res.json();
    }
    const login=async username=>(await request('/login',null,'POST',{username,password})).token;
    const admin=await login('admin');
    for(const [username,role,displayName] of [['mentor','teacher','授课教师'],['student1','student','学习中同学'],['student2','student','新同学']]) {
      await request('/users',admin,'POST',{username,displayName,role,password},201);
    }
    const teacher=await login('mentor'), student=await login('student1'), other=await login('student2');
    const cases='/ops/cases', progress=cases+'/1/progress', practice=cases+'/1/practice';
    const report=cases+'/learning-progress?caseId=1';
    const before=await request(progress,student);
    const ids=before.definition.stages.flatMap(stage=>stage.actions.map(action=>action.id));
    const input={caseVersion:before.caseVersion,version:0,stage:0,resumeActionId:ids[1],completedActions:[ids[0]]};
    const saved=await request(progress,student,'PUT',input);
    await request(progress,student,'PUT',input,409);
    assert.equal(saved.resumeActionId,ids[1]);
    const summary=await request(cases+'?view=summary',student);
    assert.equal(summary.length,10);
    assert.equal(summary[0].stages,undefined);
    assert.doesNotMatch(summary[0].eventName,/泉港|肖厝/);
    assert.equal(summary[0].learning.read,1);
    assert.equal(summary[0].learning.step,1);
    const current=await request(cases,student);
    assert.equal(current[0].learningComplete,false);
    assert.equal(current[0].hasPractice,true);
    assert.equal(current.filter(c=>c.hasPractice).length,2);
    assert.deepEqual(current[0].learning,summary[0].learning);
    assert.equal((await request(cases+'?view=summary',other))[0].learning.status,'unstarted');
    for(const suffix of ['','&format=xlsx'])await request(report+suffix,student,'GET',null,403);
    await request(report+'&format=xlsx&status=other',teacher,'GET',null,400);
    await request(cases+'/learning-progress?caseId=999999',teacher,'GET',null,404);
    const data=await request(report,teacher);
    assert.equal(data.hasPractice,true);
    assert.equal(data.students.length,2);
    assert.deepEqual(data.overview.reading,{complete:0,learning:1,unstarted:1});
    assert.equal(data.overview.readingCompletion,0);
    assert.deepEqual(data.overview.practice.counts,{unsubmitted:2,submitted:0,returned:0,reviewed:0});
    assert.equal(data.overview.practice.averageScore,null);
    await request(report+'&format=xlsx&practiceStatus=invalid',teacher,'GET',null,400);
    assert.equal(data.students.find(s=>s.username==='student1').stages[0].read,1);
    const workbook=new Workbook();
    await workbook.xlsx.load(await request(report+'&format=xlsx&q=STUDENT&status=learning',teacher));
    const sheet=workbook.worksheets[0];
    assert.equal(sheet.rowCount,2);
    assert.equal(sheet.views[0].ySplit,1);
    const cells=sheet.getRow(2).values;
    assert.doesNotMatch(cells[1],/泉港|肖厝/);
    assert.equal(cells[2],'student1');
    assert.equal(cells[5],'学习中');
    assert.equal(cells[6],1);
    assert.equal(cells[7],ids.length);
    assert.equal(cells[10],'1 / '+before.definition.stages[0].actions.length);
    const draft=await request(practice,student);
    draft.response.uncertainty='仅自己可见的草稿';
    delete draft.response.reconstruction;
    const oldDraft=await request(practice,student,'PUT',{...draft,submit:false});
    assert.deepEqual(oldDraft.response.reconstruction,blank());
    assert.equal(oldDraft.response.uncertainty,draft.response.uncertainty);
    oldDraft.response.reconstruction.source='hose';
    await request(practice,student,'PUT',{...oldDraft,submit:false});
    assert.equal((await request(practice,student)).response.reconstruction.source,'hose');
    await request(practice+'/submissions',other,'GET',null,403);
    assert.deepEqual(await request(practice+'/submissions',teacher),[]);
    const draftReport=await request(report,teacher);
    assert.deepEqual(draftReport.students.find(row=>row.username==='student1').practice,
      draftReport.students.find(row=>row.username==='student2').practice);
    assert.doesNotMatch(JSON.stringify(draftReport),/仅自己可见的草稿|response_json/);
    const delivery=await request(practice,other);
    delivery.response.answer=quangangMonitoringQuestion.correct;
    delivery.response.uncertainty='课堂提交';
    delivery.response.air={time:'上午',method:'记录一',reason:'理由一',point:[118.97,25.18]};
    delivery.response.water={time:'下午',method:'记录二',reason:'理由二',point:[118.98,25.17]};
    await request(practice,other,'PUT',{...delivery,submit:true},400);
    delivery.response.reconstruction={...incident,events:['break','stop','respond']};
    await request(practice,other,'PUT',{...delivery,submit:true},400);
    delivery.response.reconstruction={...incident,amount:'initial'};
    await request(practice,other,'PUT',{...delivery,submit:true},400);
    delivery.response.reconstruction=incident;
    const submitted=await request(practice,other,'PUT',{...delivery,submit:true});
    await request(practice,other,'PUT',{...submitted,submit:false},409);
    assert.equal(submitted.status,'submitted');
    const pendingReport=await request(report,teacher);
    assert.deepEqual(pendingReport.overview.practice.counts,{unsubmitted:1,submitted:1,returned:0,reviewed:0});
    assert.equal(pendingReport.overview.practice.submissionRate,50);
    assert.equal(pendingReport.overview.practice.averageScore,null);
    const submissions=await request(practice+'/submissions',teacher);
    assert.equal(submissions.length,1);
    assert.equal(submissions[0].username,'student2');
    assert.deepEqual(submissions[0].response,delivery.response);
    assert.equal((await request(progress,other)).completedActions.length,0);
    // Additive review schema must coexist with the earlier submitted harbor result.
    await initializeSchema(pool,fixture);
    const harborReview=practice+'/submissions/'+submissions[0].userId+'/'+submitted.caseVersion+'/review';
    await request(harborReview,other,'PUT',{version:submitted.version,action:'grade',score:100,feedback:'无权评分'},403);
    const harborReturned=await request(harborReview,teacher,'PUT',{version:submitted.version,action:'return',score:null,feedback:'补充证据'});
    assert.equal(harborReturned.status,'returned');
    const harborEdited=await request(practice,other,'PUT',{...harborReturned,response:{...harborReturned.response,uncertainty:'仅本人可见的修改'},submit:false});
    assert.equal(harborEdited.submittedAt,null);
    const returnedReport=await request(report,teacher);
    assert.deepEqual(returnedReport.overview.practice.counts,{unsubmitted:1,submitted:0,returned:1,reviewed:0});
    assert.equal(returnedReport.overview.practice.submissionRate,50);
    assert.doesNotMatch(JSON.stringify(returnedReport),/仅本人可见的修改/);
    assert.equal((await request(practice+'/submissions',teacher))[0].response.uncertainty,'课堂提交');
    const harborResubmitted=await request(practice,other,'PUT',{...harborEdited,submit:true});
    const harborGraded=await request(harborReview,teacher,'PUT',{version:harborResubmitted.version,action:'grade',score:92,feedback:'已补充'});
    assert.equal(harborGraded.status,'reviewed');
    assert.equal((await request(practice,other)).review.score,92);
    const gradeReport=await request(report,teacher);
    assert.equal(gradeReport.overview.practice.averageScore,92);
    assert.equal(gradeReport.overview.practice.graded,1);
    assert.deepEqual(gradeReport.overview.practice.bands.map(b=>b.count),[0,0,0,1]);
    const combined=new Workbook();
    await combined.xlsx.load(await request(report+'&format=xlsx&practiceStatus=reviewed',teacher));
    const combinedSheet=combined.worksheets[0];
    assert.equal(combinedSheet.rowCount,2);
    assert.equal(combinedSheet.getRow(2).getCell(2).value,'student2');
    assert.equal(combinedSheet.getRow(2).getCell(combinedSheet.columnCount-2).value,'已评分');
    assert.equal(combinedSheet.getRow(2).getCell(combinedSheet.columnCount).value,92);

    // A teacher granted only the reading-report endpoint must not gain access to practice metadata.
    const observer=await request('/users',admin,'POST',{username:'observer',role:'teacher',displayName:'阅读观察教师',password},201);
    const accessRole=await request('/ops/admin/access/roles',admin,'POST',{name:'仅案例进度',pages:['case-learning-progress'],menus:[],
      apis:['endpoint:GET /ops/cases/learning-progress']},201);
    await request('/ops/admin/access/users/'+observer.id,admin,'PUT',{version:0,roleIds:[accessRole.id]});
    const restricted=await login('observer');
    const readOnly=await request(report,restricted);
    assert.equal(readOnly.overview.practice,undefined);
    assert.ok(readOnly.students.every(row=>row.practice===undefined));
    await request(practice+'/submissions',restricted,'GET',null,403);
    await request(report+'&format=xlsx&practiceStatus=reviewed',restricted,'GET',null,400);
    const readingOnly=new Workbook();
    await readingOnly.xlsx.load(await request(report+'&format=xlsx',restricted));
    assert.equal(readingOnly.worksheets[0].columnCount,sheet.columnCount-3);
    await request(practice,other,'PUT',{...harborGraded,submit:false},409);

    // Second built-in case uses a guided schema rather than the harbor-specific form.
    const guidedCase=current.find(c=>c.hasPractice&&c.eventId!==1);
    const guidedPath=cases+'/'+guidedCase.eventId+'/practice';
    const guided=await request(guidedPath,student);
    assert.equal(guided.template.kind,'guided');
    assert.equal(guided.template.version,2);
    assert.ok(guided.template.questions.every(q=>q.correct===undefined));
    await request(guidedPath,student,'PUT',{...guided,submit:true},400);
    const guidedAnswer={...guided.response,answers:{medium:['water'],evidence:['time','unit','location'],basis:'案例资料中的监测记录与现场调查',limits:'采样覆盖范围仍待核实',mapReference:['lanxi'],mapReason:'城区用于位置对照，采样点需要现场记录确认'}};
    const guidedSubmit=await request(guidedPath,student,'PUT',{...guided,response:guidedAnswer,submit:true});
    const guidedRows=await request(guidedPath+'/submissions',teacher);
    assert.equal(guidedRows.length,1);
    assert.equal(guidedRows[0].status,'submitted');
    assert.ok(guidedRows[0].objectiveResults.every(item=>item.correct));
    const guidedReview=guidedPath+'/submissions/'+guidedRows[0].userId+'/'+guidedSubmit.caseVersion+'/review';
    const guidedGraded=await request(guidedReview,teacher,'PUT',{version:guidedSubmit.version,action:'grade',score:85,feedback:'证据完整'});
    assert.equal(guidedGraded.status,'reviewed');
    assert.equal((await request(guidedPath,student)).review.score,85);
    const grades=new Workbook();await grades.xlsx.load(await request(guidedPath+'/submissions?format=xlsx',teacher));
    assert.equal(grades.worksheets[0].getRow(2).getCell(5).value,85);
    assert.equal(grades.worksheets[0].getRow(2).getCell(7).value,2);
    assert.equal(grades.worksheets[0].getRow(2).getCell(8).value,'兰西城区');
    await request(guidedPath+'/submissions?format=xlsx',other,'GET',null,403);

    // Simulate publication of a longer revision while the first student is studying the old one.
    const revised=structuredClone(before.definition);
    revised.stages[0].actions.push({...revised.stages[0].actions[0],id:'new-step'});
    const next=before.caseVersion+1, json=JSON.stringify(revised);
    await pool.query('INSERT INTO operation_case_revision(case_id,version,definition_json,published) VALUES(1,?,?,1)',[next,json]);
    await pool.query('UPDATE operation_case SET version=?,definition_json=? WHERE id=1',[next,json]);
    await request(progress,student,'PUT',{...input,version:saved.version,completedActions:ids,resumeActionId:null,stage:5});
    const historical=(await request(cases,student))[0];
    assert.equal(historical.learningComplete,true);
    assert.equal(historical.learning.total,ids.length);
    assert.equal((await request(cases,other))[0].learning.total,ids.length+1);
    const latest=await request(report,admin);
    assert.equal(latest.students.find(s=>s.username==='student1').total,ids.length);
    assert.equal(latest.students.find(s=>s.username==='student2').total,ids.length+1);
    assert.equal(latest.overview.readingCompletion,50);
    assert.equal(latest.students.find(s=>s.username==='student2').practice.caseVersion,before.caseVersion);
    // Disabling a student removes them from both dashboard denominators, not from historical submissions.
    await pool.query('UPDATE teaching_user SET active=0 WHERE username=?',['student2']);
    const afterDisabled=await request(report,admin);
    assert.equal(afterDisabled.overview.total,1);
    assert.equal(afterDisabled.overview.practice.graded,0);
    assert.equal(afterDisabled.overview.practice.averageScore,null);
    assert.equal(afterDisabled.overview.readingCompletion,100);
  } finally {
    if(server)await new Promise(resolve=>server.close(resolve));
    if(pool)await pool.end();
    if(created)await root.query('DROP DATABASE '+database);
    await root.end();
  }
});

