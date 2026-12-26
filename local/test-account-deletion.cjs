const assert = require('node:assert/strict');
const fs = require('node:fs');
const mysql = require('mysql2/promise');
const {createApp, initializeSchema} = require('./server.cjs');

const config = JSON.parse(fs.readFileSync('.local/config.json', 'utf8'));
const database = `fjcj_delete_user_test_${process.pid}`;
const connection = {host: '127.0.0.1', port: config.dbPort, user: 'root', password: config.dbPassword, timezone: 'Z'};
const password = 'Account-delete-test-only-2026!';

async function main() {
  const root = await mysql.createConnection(connection);
  let pool, server, created;
  try {
    await root.query(`CREATE DATABASE ${database}`);
    created = true;
    pool = mysql.createPool({...connection, database});
    const testConfig = {...config, database, adminPassword: password};
    await initializeSchema(pool, testConfig);
    server = await new Promise(resolve => {
      const app = createApp(pool, testConfig).listen(0, '127.0.0.1', () => resolve(app));
    });
    const request = async (path, {token, body, method = body ? 'POST' : 'GET', status = 200} = {}) => {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/local-api${path}`, {
        method,
        headers: {...(token && {Authorization: `Bearer ${token}`}), ...(body && {'Content-Type': 'application/json'})},
        body: body && JSON.stringify(body),
      });
      const data = await response.json();
      assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(data)}`);
      return data;
    };
    const login = (username, status) => request('/login', {body: {username, password}, status});
    const admin = await login('admin');
    const asAdmin = (path, options) => request(path, {token: admin.token, ...options});
    const addUser = (username, role, status = 201) => asAdmin('/users', {
      body: {username, role, displayName: username, password}, status,
    });
    const teacher = await addUser('test-teacher', 'teacher');
    const teacherSession = await login('test-teacher');
    const student = await addUser('test-student', 'student');
    const studentSession = await login('test-student');
    const studentPath = `/ops/admin/users/${student.id}`;
    const teacherPath = `/ops/admin/users/${teacher.id}`;
    await request(studentPath, {token: teacherSession.token, method: 'DELETE', status: 403});
    await request(teacherPath, {token: studentSession.token, method: 'DELETE', status: 403});
    await asAdmin(`/ops/admin/users/${admin.user.id}`, {method: 'DELETE', status: 403});

    const access = '/ops/admin/access';
    const department = await asAdmin(`${access}/departments`, {body: {name: '测试部门'}, status: 201});
    const role = await asAdmin(`${access}/roles`, {body: {name: '测试角色', pages: [], menus: [], apis: []}, status: 201});
    await asAdmin(`${access}/users/${student.id}`, {
      method: 'PUT', body: {version: 0, departmentId: department.id, roleIds: [role.id]},
    });
    await pool.execute('INSERT INTO operation_case_progress(user_id,case_id,completed_json) VALUES(?,?,?)',
      [student.id, 1, '["read"]']);
    const event = await asAdmin('/ops/events', {body: {name: '账号删除测试', category: '软件测试', description: '测试待办与历史记录',
      location: '教室', occurredAt: '2026-01-15T09:00:00Z'}, status: 201});
    await pool.execute('INSERT INTO operation_member(event_id,user_id,role) VALUES(?,?,?)', [event.id, student.id, 'operator']);
    const taskPath = `/ops/events/${event.id}/tasks`;
    const task = {title: '演练任务', description: '软件测试', assigneeId: student.id};
    const {id: taskId} = await asAdmin(taskPath, {body: task, status: 201});
    await asAdmin(studentPath, {method: 'DELETE', status: 409});
    await request('/me', {token: studentSession.token});
    await pool.execute("UPDATE operation_task SET status='done' WHERE id=?", [taskId]);

    await asAdmin(studentPath, {method: 'DELETE'});
    await asAdmin(studentPath, {method: 'DELETE'});
    await request('/me', {token: studentSession.token, status: 401});
    await login('test-student', 401);
    await addUser('test-student', 'student', 409);
    await asAdmin(`${studentPath}/active`, {body: {active: true}, status: 404});
    await asAdmin(`${access}/users/${student.id}`, {method: 'PUT', body: {version: 1, roleIds: []}, status: 404});
    await asAdmin(taskPath, {body: task, status: 409});
    const accessAfterDelete = await asAdmin(access);
    assert.ok(!accessAfterDelete.users.some(user => user.id === student.id));
    assert.ok(!accessAfterDelete.assignments.some(assignment => assignment.user_id === student.id));
    assert.ok(!(await asAdmin('/users')).some(user => user.id === student.id));
    const [[retained]] = await pool.execute(`SELECT u.deleted_at,u.active,p.completed_json,
      (SELECT COUNT(*) FROM teaching_session WHERE user_id=u.id) AS sessions,
      (SELECT COUNT(*) FROM system_department_member WHERE user_id=u.id) AS departments,
      (SELECT COUNT(*) FROM teaching_audit WHERE subject_id=u.id AND action='user.delete') AS deletions
      FROM teaching_user u JOIN operation_case_progress p ON p.user_id=u.id WHERE u.id=?`, [student.id]);
    assert.ok(retained.deleted_at);
    assert.deepEqual([retained.active, retained.completed_json, retained.sessions, retained.departments, retained.deletions],
      [0, '["read"]', 0, 0, 1]);

    await asAdmin(`${teacherPath}/active`, {body: {active: false}});
    await asAdmin(teacherPath, {method: 'DELETE'});
    assert.ok(!(await asAdmin('/users')).some(user => user.id === teacher.id));
    console.log('PASS 管理员删除启用和停用账号、权限和待办保护、撤销会话、保留教学记录与审计');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await pool?.end();
    if (created) await root.query(`DROP DATABASE ${database}`);
    await root.end();
  }
}

main().catch(error => {console.error(error); process.exitCode = 1;});
