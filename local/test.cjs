const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const ExcelJS = require('exceljs');
const { createApp, initializeSchema } = require('./server.cjs');
const config = JSON.parse(fs.readFileSync(path.resolve('.local/config.json'), 'utf8'));
const database = `fjcj_teaching_test_${Date.now()}_${process.pid}`;
assert.match(database, /^fjcj_teaching_test_[0-9_]+$/);
const connectionOptions = { host: '127.0.0.1', port: config.dbPort, user: 'root', password: config.dbPassword, timezone: 'Z', charset: 'utf8mb4' };
const testPassword = 'Test-account-2026!';
let server, pool, root, base;
const checks = [];
const pass = label => { checks.push(label); console.log(`PASS ${label}`); };
async function listen() {
  const app = createApp(pool, { ...config, origins: ['http://127.0.0.1:8080'] });
  server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}/local-api`;
}
async function request(url, { token, method = 'GET', body, status = 200, binary = false } = {}) {
  const response = await fetch(base + url, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const data = binary ? Buffer.from(await response.arrayBuffer()) : await response.json();
  assert.equal(response.status, status, `${method} ${url}: ${JSON.stringify(data)}`);
  return data;
}
async function login(username, password = testPassword) { return request('/login', { method: 'POST', body: { username, password } }); }
async function main() {
  root = await mysql.createConnection(connectionOptions);
  await root.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  pool = mysql.createPool({ ...connectionOptions, database, connectionLimit: 10 });
  await initializeSchema(pool, { ...config, adminPassword: testPassword });
  await listen();
  await request('/courses', { status: 401 });
  await request('/login', { method: 'POST', body: { username: 'admin', password: 'wrong-password' }, status: 401 });
  const admin = await login('admin');
  const createUser = async (username, role) => request('/users', { method: 'POST', token: admin.token, status: 201, body: { username, role, displayName: username, password: testPassword } });
  await createUser('teacher1', 'teacher'); await createUser('teacher2', 'teacher');
  const s1 = await createUser('student1', 'student'), s2 = await createUser('student2', 'student'); await createUser('student3', 'student');
  const t1 = await login('teacher1'), t2 = await login('teacher2'), u1 = await login('student1'), u2 = await login('student2'), u3 = await login('student3');
  await request('/users', { token: u1.token, status: 403 });
  await request('/users', { method: 'POST', token: t1.token, body: { username: 'bad', password: testPassword, role: 'teacher', displayName: 'bad' }, status: 403 });
  pass('真实账号登录、密码校验与管理员/教师/学生权限隔离');
  const definition = { name: '自动验收案例（仅验证软件流程）', description: '此案例不属于专业应急教学资料。', stages: [
    { title: '环节一', questions: [
      { prompt: '单选验证', type: 'single', role: '监测', points: 30, options: [{ id: '1', label: '选项一' }, { id: '2', label: '选项二' }], correct: ['1'] },
      { prompt: '多选验证', type: 'multiple', role: '', points: 10, options: [{ id: '1', label: '选项一' }, { id: '2', label: '选项二' }, { id: '3', label: '选项三' }], correct: ['1', '2'] }
    ] },
    { title: '环节二', questions: [
      { prompt: '排序验证', type: 'sort', role: '监测', points: 20, options: [{ id: '1', label: '第一项' }, { id: '2', label: '第二项' }], correct: ['2', '1'] },
      { prompt: '开放题验证', type: 'text', role: '指挥', points: 40, rubric: '教师按配置的标准评阅并填写评语。' }
    ] }
  ] };
  await request('/templates', { method: 'POST', token: u1.token, body: definition, status: 403 });
  const template = await request('/templates', { method: 'POST', token: t1.token, body: definition, status: 201 });
  const course = await request('/courses', { method: 'POST', token: t1.token, body: { name: '验收课程', className: '验收班', templateId: template.id }, status: 201 });
  const id = course.id;
  await request(`/courses/${id}`, { token: t2.token, status: 403 });
  await request(`/courses/${id}`, { token: u3.token, status: 403 });
  let c = await request(`/courses/${id}`, { token: t1.token });
  const q1 = c.definition.stages[0].questions[0], q2 = c.definition.stages[0].questions[1], q3 = c.definition.stages[1].questions[0], q4 = c.definition.stages[1].questions[1];
  await request(`/templates/${template.id}`, { method: 'PUT', token: t1.token, body: { ...definition, name: '案例新版本', version: 1 } });
  await request(`/templates/${template.id}`, { method: 'PUT', token: t1.token, body: { ...definition, version: 1 }, status: 409 });
  c = await request(`/courses/${id}`, { token: t1.token }); assert.equal(c.definition.name, definition.name); assert.equal(c.definition.stages[0].questions[0].id, q1.id);
  pass('教师课程所有权、案例版本冻结及并发编辑保护');
  await request(`/courses/${id}/start`, { method: 'POST', token: t1.token, status: 400 });
  await request(`/courses/${id}/groups`, { method: 'PUT', token: t1.token, body: { groups: [{ name: '第一组', members: [{ userId: s1.id, roles: ['监测'] }] }] } });
  await request(`/courses/${id}/start`, { method: 'POST', token: t1.token, status: 400 });
  await request(`/courses/${id}/groups`, { method: 'PUT', token: t1.token, body: { groups: [{ name: '第一组', members: [{ userId: s1.id, roles: ['监测'] }, { userId: s1.id, roles: ['指挥'] }] }] }, status: 400 });
  c = await request(`/courses/${id}`, { token: t1.token }); assert.equal(c.groups[0].members.length, 1);
  await request(`/courses/${id}/groups`, { method: 'PUT', token: t1.token, body: { groups: [{ name: '第一组', members: [{ userId: s1.id, roles: ['监测'] }, { userId: s2.id, roles: ['指挥'] }] }] } });
  const draftStudent = await request(`/courses/${id}`, { token: u1.token }); assert.equal(draftStudent.definition.stages[0].questions.length, 0);
  await request(`/courses/${id}/start`, { method: 'POST', token: t1.token });
  await request(`/courses/${id}/groups`, { method: 'PUT', token: t1.token, body: { groups: [] }, status: 409 });
  const current = await request(`/courses/${id}`, { token: u1.token });
  assert.equal(current.definition.stages[0].questions.length, 2); assert.equal(current.definition.stages[1].questions.length, 0); assert.equal('correct' in current.definition.stages[0].questions[0], false);
  pass('分组事务回滚、学生唯一归组、角色覆盖检查、开课锁定与答案保密');
  const answer = (token, questionId, value, status = 200) => request(`/courses/${id}/answers`, { token, method: 'POST', body: { questionId, answer: value }, status });
  await request(`/courses/${id}/advance`, { method: 'POST', token: t1.token, body: { stageIndex: 0 }, status: 409 });
  await request(`/courses/${id}/advance`, { method: 'POST', token: u1.token, body: { stageIndex: 0 }, status: 403 });
  await answer(u1.token, q3.id, ['2', '1'], 403); await answer(u2.token, q1.id, ['1'], 403);
  const first = await answer(u1.token, q1.id, ['2']); const duplicate = await answer(u1.token, q1.id, ['2']); assert.equal(first.id, duplicate.id);
  await answer(u1.token, q1.id, ['1'], 409);
  await Promise.all([answer(u1.token, q2.id, ['2', '1']), answer(u2.token, q2.id, ['1', '2'])]);
  await request(`/courses/${id}/advance`, { method: 'POST', token: t1.token, body: { stageIndex: 0 } });
  await request(`/courses/${id}/advance`, { method: 'POST', token: t1.token, body: { stageIndex: 0 }, status: 409 });
  c = await request(`/courses/${id}`, { token: t1.token }); assert.equal(c.stageIndex, 1); assert.equal(c.submissions.find(s => s.questionId === q1.id).score, 0);
  const review=await request(`/courses/${id}`,{token:u1.token});
  assert.equal(review.definition.stages[0].questions.find(q=>q.id===q1.id).prompt,'单选验证');
  assert.deepEqual(review.submissions.find(s=>s.questionId===q1.id).answer,['2']);
  assert.ok(review.submissions.every(s=>s.userId===s1.id));
  assert.ok(review.definition.stages.flatMap(s=>s.questions).every(q=>!('correct' in q)));
  await answer(u1.token,q1.id,['2'],403);
  pass('环节门禁、按角色作答、不可改卷、重复提交幂等及多学生并发提交');
  await answer(u1.token, q3.id, ['2', '1']); const written = await answer(u2.token, q4.id, '开放题实操作答记录');
  const {tracking}=require('./course-task-tracking.cjs');
  const waiting=tracking(await request(`/courses/${id}`,{token:t1.token}));
  assert.deepEqual(waiting.groups[0].counts,{dispatch:0,submit:0,grade:1,done:1});
  assert.equal(waiting.groups[0].completed,1);assert.equal(waiting.groups[0].students,2);
  await request(`/courses/${id}/advance`, { method: 'POST', token: t1.token, body: { stageIndex: 1 }, status: 409 });
  const grade = (token, score, status = 200) => request(`/courses/${id}/grades`, { token, method: 'POST', body: { submissionId: written.id, score, feedback: '按该题评分标准评阅，部分要点尚未覆盖。' }, status });
  await grade(u1.token, 40, 403); await grade(t2.token, 40, 403); await grade(t1.token, 41, 400); await grade(t1.token, 18); await grade(t1.token, 20);
  const results = await request(`/courses/${id}/report`, { token: t1.token });
  assert.equal(results.find(r => r.userId === s1.id).percentage, 50); assert.equal(results.find(r => r.userId === s2.id).percentage, 60);
  const studentReport = await request(`/courses/${id}/report`, { token: u1.token }); assert.equal(studentReport.length, 1); assert.equal(studentReport[0].userId, s1.id);
  const query=values=>new URLSearchParams(values).toString();
  const filtered=await request(`/courses/${id}/report?${query({role:'指挥',search:'student2',state:'ready'})}`,{token:t1.token});
  assert.deepEqual(filtered.map(row=>row.userId),[s2.id]);
  const forbiddenStudentFilter=await request(`/courses/${id}/report?${query({userId:s2.id})}`,{token:u1.token});
  assert.equal(forbiddenStudentFilter.length,0);
  await request(`/courses/${id}/report?state=wrong`,{token:t1.token,status:400});
  await request(`/courses/${id}/report?role=a&role=b`,{token:t1.token,status:400});
  const filteredBytes=await request(`/courses/${id}/report.xlsx?${query({role:'指挥',search:'student2',state:'ready'})}`,{token:t1.token,binary:true});
  const filteredBook=new ExcelJS.Workbook();await filteredBook.xlsx.load(filteredBytes);
  assert.equal(filteredBook.worksheets[0].rowCount,2);
  assert.equal(filteredBook.worksheets[0].getCell('B2').value,'student2');
  assert.equal((await request(`/courses/${id}/report?state=pending`,{token:t1.token})).length,0);
  await request(`/courses/${id}/advance`, { method: 'POST', token: t1.token, body: { stageIndex: 1 } });
  await grade(t1.token, 40, 409); await answer(u1.token, q3.id, ['1', '2'], 409);
  await request(`/courses/${id}`, { method: 'DELETE', token: t1.token, status: 409 });
  pass('单选/多选/排序自动评分、开放题限额评阅、按个人任务归一成绩与结课锁定');
  const exported = await request(`/courses/${id}/report.xlsx`, { token: t1.token, binary: true });
  const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(exported); assert.equal(workbook.worksheets[0].rowCount, 3);
  const events = await request(`/courses/${id}/audit`, { token: t1.token }); assert.equal(events.filter(e => e.action === 'course.complete').length, 1); assert.equal(events.filter(e => e.action === 'answer.submit').length, 5);
  const {auditFields}=require('./course-audit.cjs');
  const auditCourse=await request(`/courses/${id}`,{token:t1.token});
  const finishedTracking=tracking(auditCourse);
  assert.equal(finishedTracking.rows.length,5);assert.equal(finishedTracking.groups[0].completed,2);
  assert.ok(finishedTracking.rows.every(r=>r.state==='done'));
  const submitEvent=events.find(e=>e.action==='answer.submit'&&e.detail.questionId===q1.id);
  assert.equal(submitEvent.actorId,s1.id);assert.equal(submitEvent.actorUsername,'student1');
  const fields=auditFields(submitEvent,auditCourse);
  assert.equal(fields.find(f=>f.label==='任务').value,'单选验证');
  assert.equal(fields.find(f=>f.label==='提交答案').value,'选项二');
  assert.equal(fields.find(f=>f.label==='作答学生').value,'student1（student1）');
  const gradeEvents=events.filter(e=>e.action==='answer.grade');
  assert.deepEqual(gradeEvents.map(e=>auditFields(e,auditCourse).find(f=>f.label==='当次得分').value),['18','20']);
  assert.equal(auditFields(gradeEvents[0],auditCourse).find(f=>f.label==='提交答案').value,'开放题实操作答记录');
  const advanceEvent=events.find(e=>e.action==='course.advance');
  assert.equal(auditFields(advanceEvent,auditCourse).find(f=>f.label==='开放环节').value,'环节二');
  await request(`/courses/${id}/audit`, { token: u1.token, status: 403 });
  await request(`/courses/${id}/audit`, { token: t2.token, status: 403 });
  pass('真实 Excel 导出、成绩可见范围与完整操作审计');
  await new Promise(resolve => server.close(resolve)); server = null; await pool.end();
  pool = mysql.createPool({ ...connectionOptions, database, connectionLimit: 10 }); await listen();
  c = await request(`/courses/${id}`, { token: t1.token }); assert.equal(c.status, 'completed'); assert.equal(c.submissions.length, 5);
  await request('/logout', { token: u1.token, method: 'POST' }); await request('/me', { token: u1.token, status: 401 });
  await request('/password', { token: u2.token, method: 'POST', body: { oldPassword: testPassword, newPassword: '  New-password-2026!  ' } });
  await request('/me', { token: u2.token, status: 401 }); await login('student2', '  New-password-2026!  ');
  pass('服务重启后课程/答题/评分持久化、退出撤销与修改密码使旧会话失效');
  fs.writeFileSync(path.resolve('.local/test-results.json'), JSON.stringify({ passed: true, at: new Date().toISOString(), checks }, null, 2));
  console.log(`\n${checks.length} integration test groups passed against real MariaDB.`);
}
main().catch(err => { console.error(err.stack); process.exitCode = 1; }).finally(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (pool) await pool.end();
  if (root) { if (/^fjcj_teaching_test_[0-9_]+$/.test(database)) await root.query(`DROP DATABASE IF EXISTS \`${database}\``); await root.end(); }
});
