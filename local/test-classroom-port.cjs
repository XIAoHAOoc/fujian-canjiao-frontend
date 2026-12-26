const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classroomPort, browserOrigins } = require('./classroom-port.cjs');

test('在本地让出其他程序使用的端口，保留 API 和局域网端口', async () => {
  assert.equal(await classroomPort(false, async () => true),8080);
  const requested=[];
  assert.equal(await classroomPort(false,async p => {requested.push(p);return p===8084;}),8084);
  assert.deepEqual(requested,[8080,8081,8082,8084]);
  assert.equal(await classroomPort(true,async () => false),8080);
  await assert.rejects(classroomPort(false,async () => false), /No local classroom port/);
});
test('只允许当前本机课堂端口，切换后不沿用其他程序的来源', () => {
  assert.deepEqual(browserOrigins('http://127.0.0.1:8081'),['http://127.0.0.1:8081','http://localhost:8081']);
  assert.ok(browserOrigins('http://192.168.0.6:8080').includes('http://192.168.0.6:8080'));
  assert.throws(()=>browserOrigins('http://127.0.0.1:8083'),/Unsupported/);
});
