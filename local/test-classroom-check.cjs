const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { copyFile, mkdtemp, rm, rmdir } = require('node:fs/promises');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const path = require('node:path');

function check(directory, input) {
  return new Promise((resolve, reject) => {
    const system = process.env.SystemRoot;
    const child = spawn(path.join(system, 'System32', 'cmd.exe'), ['/d', '/c', '.\\check-classroom.cmd'], {
      cwd: directory,
      windowsHide: true,
      env: { ...process.env, PATH: path.join(system, 'System32') }
    });
    let output = '';
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { output += data; });
    child.stdin.on('error', error => { if (error.code !== 'EPIPE') reject(error); });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Classroom checker timed out\n${output}`));
    }, 45_000);
    child.on('error', reject);
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ code, output });
    });
    child.stdin.end(`${input}\r\n`);
  });
}

async function exercise(directory) {
  const health = '/app/local-api/health';
  const entry = '/app/_next/static/chunks/entry.js';
  const teacher = '/app/_next/static/chunks/teacher.js?v=1&mode=test';
  const state = { health: 200, teacher: 200, redirect: false };
  const requests = [];
  const server = createServer((request, response) => {
    requests.push(request.url);
    if (request.url === health) {
      response.writeHead(state.health, { 'Content-Type': 'application/json' });
      return response.end(JSON.stringify({ status: 'ok', service: 'fjcj-teaching' }));
    }
    if (request.url === '/app/student/login' || request.url === '/app/teacher/login') {
      if (state.redirect) return response.writeHead(302, { Location: '/app' }).end();
      const additionalScript = request.url === '/app/teacher/login'
        ? `<script src="${teacher.replace('&', '&amp;')}"></script>` : '';
      response.writeHead(200, { 'Content-Type': 'text/html' });
      return response.end(`<script defer src="${entry}"></script>${additionalScript}`);
    }
    if (request.url === entry || request.url === teacher) {
      response.writeHead(request.url === teacher ? state.teacher : 200, { 'Content-Type': 'application/javascript' });
      return response.end('void 0');
    }
    return response.writeHead(404).end();
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const authority = `127.0.0.1:${server.address().port}`;
  try {
    const success = await check(directory, `http://${authority}/app/student/systems/spatial/student-diffusion?event=fake&experiment=fake`);
    assert.equal(success.code, 0, success.output);
    for (const message of ['PASS TCP', 'PASS Teaching API', 'PASS Student login', 'PASS Teacher login']) {
      assert.ok(success.output.includes(message), success.output);
    }
    assert.doesNotMatch(success.output, /event=fake/);
    assert.deepEqual(requests, [health, '/app/student/login', entry, '/app/teacher/login', teacher]);

    state.health = 502;
    const apiError = await check(directory, authority);
    assert.equal(apiError.code, 1, apiError.output);
    assert.match(apiError.output, /FAIL Teaching API.+502/);
    assert.match(apiError.output, /PASS Student login/);
    state.health = 200;

    state.teacher = 404;
    const missingScript = await check(directory, authority);
    assert.equal(missingScript.code, 1, missingScript.output);
    assert.match(missingScript.output, /PASS Student login/);
    assert.match(missingScript.output, /FAIL Teacher login.+404/);

    state.redirect = true;
    const redirect = await check(directory, authority);
    assert.equal(redirect.code, 1, redirect.output);
    assert.match(redirect.output, /FAIL Student login.+302/);

    const invalid = await check(directory, 'http://192.168.999.1:8080/app/student');
    assert.equal(invalid.code, 2, invalid.output);
    assert.match(invalid.output, /FAIL Address/);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }

  const stopped = await check(directory, authority);
  assert.equal(stopped.code, 1, stopped.output);
  assert.match(stopped.output, /FAIL TCP/);
  assert.doesNotMatch(stopped.output, /Teaching API/);
}

async function main() {
  if (process.platform !== 'win32') {
    console.log('Windows required for the portable classroom check test.');
    return;
  }
  const directory = await mkdtemp(path.join(tmpdir(), '机房连接 !-'));
  const checker = path.join(directory, 'check-classroom.cmd');
  try {
    await copyFile(path.resolve(process.argv[2] || path.join(__dirname, '..', 'check-classroom.cmd')), checker);
    await exercise(directory);
    console.log('Portable Windows classroom check passed.');
  } finally {
    await rm(checker, { force: true });
    await rmdir(directory);
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
