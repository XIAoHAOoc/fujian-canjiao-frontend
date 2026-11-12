const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ts = require('typescript');
const source = fs.readFileSync(path.resolve('next/components/local-operations/request.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
let handler;
const context = { exports: {}, AbortController, setTimeout, clearTimeout, TypeError, Error, fetch: (...args) => handler(...args) };
vm.runInNewContext(compiled, context);
const request = context.exports.requestLocalApi;
const checks = [];
const pass = name => { checks.push(name); console.log('PASS ' + name); };
const ok = data => ({ ok: true, status: 200, json: async () => data });
const hanging = (_url, init) => new Promise((_resolve, reject) => {
  const abort = () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
  if (init.signal.aborted) abort(); else init.signal.addEventListener('abort', abort, { once: true });
});
async function main() {
  let captured;
  handler = async (url, init) => { captured = { url, init }; return ok({ value: 1 }); };
  assert.equal((await request('/app', '/ops/events', 'test-token')).value, 1);
  assert.equal(captured.url, '/app/local-api/ops/events'); assert.equal(captured.init.headers.Authorization, 'Bearer test-token');
  await request('/app', '/ops/events', null, { method: 'POST', body: { title: '中文内容' } });
  assert.equal(captured.init.method, 'POST'); assert.equal(JSON.parse(captured.init.body).title, '中文内容');
  assert.equal(captured.init.headers['Content-Type'], 'application/json'); assert.equal(captured.init.headers.Authorization, undefined);
  const form = new FormData(); form.append('text', '上传');
  await request('/app', '/ops/attachments', null, { method: 'POST', form });
  assert.equal(captured.init.body, form); assert.equal(captured.init.headers['Content-Type'], undefined);
  const blob = new Blob(['binary']); handler = async () => ({ ok: true, blob: async () => blob });
  assert.equal(await request('/app', '/download', null, { binary: true }), blob);
  pass('JSON、中文、登录令牌、真实FormData及二进制下载保持兼容');

  let revoked = 0;
  handler = async () => ({ ok: false, status: 401, json: async () => ({ message: '登录已过期' }) });
  await assert.rejects(() => request('/app', '/me', 'test', {}, () => revoked++), e => e.status === 401 && e.message === '登录已过期');
  assert.equal(revoked, 1);
  handler = async () => ({ ok: false, status: 502, json: async () => { throw new SyntaxError('HTML response'); } });
  await assert.rejects(() => request('/app', '/ops/events', null), /502/);
  handler = async () => { throw new TypeError('fetch failed'); };
  await assert.rejects(() => request('/app', '/ops/events', null), /无法连接本地服务/);
  pass('登录过期撤销、非JSON网关错误及断连提示');

  let calls = 0; handler = (...args) => { calls++; return hanging(...args); };
  await assert.rejects(() => request('/app', '/ops/events', null, { method: 'POST', body: { title: 'test' }, timeoutMs: 15 }), /请求超时.*核对结果/);
  assert.equal(calls, 1, '写操作超时不能自动重放');
  const parent = new AbortController(), cancelled = request('/app', '/ops/events', null, { signal: parent.signal }); parent.abort();
  await assert.rejects(() => cancelled, e => e.name === 'AbortError');
  const alreadyCancelled = new AbortController(); alreadyCancelled.abort();
  await assert.rejects(() => request('/app', '/ops/events', null, { signal: alreadyCancelled.signal }), e => e.name === 'AbortError');
  pass('请求超时终止、离开页面取消、预先取消；写操作不自动重试');

  handler = async (_url, init) => ({ ok: true, json: () => hanging('', init) });
  await assert.rejects(() => request('/app', '/ops/events', null, { timeoutMs: 15 }), /请求超时/);
  const signal = new AbortController(); let adds = 0, removes = 0;
  const add = signal.signal.addEventListener.bind(signal.signal), remove = signal.signal.removeEventListener.bind(signal.signal);
  signal.signal.addEventListener = (...args) => { adds++; return add(...args); };
  signal.signal.removeEventListener = (...args) => { removes++; return remove(...args); };
  handler = async () => ok({ done: true });
  await request('/app', '/ops/events', null, { signal: signal.signal });
  assert.equal(adds, 1); assert.equal(removes, 1);
  pass('响应正文读取也受超时保护；完成后清理取消监听');
  fs.writeFileSync(path.resolve('.local/client-test-results.json'), JSON.stringify({ at: new Date().toISOString(), passed: checks.length, checks }, null, 2));
}
main().catch(e => { console.error(e.stack); process.exitCode = 1; });
