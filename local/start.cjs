const fs = require('fs');
const path = require('path');
const net = require('net');
const os = require('os');
const { spawn, spawnSync } = require('child_process');
const { randomBytes, randomUUID, createHash, timingSafeEqual } = require('crypto');
const { pipeline } = require('node:stream/promises');
const JSZip = require('jszip');
const mysql = require('mysql2/promise');
const {lockProject} = require('./runtime-lock.cjs');
const {classroomPort,localPorts} = require('./classroom-port.cjs');
const root = path.resolve(__dirname, '..');
process.chdir(root);
const local = path.join(root, '.local');
const version = '10.11.19';
const archiveName = `mariadb-${version}-winx64.zip`;
const expectedHash = '398ea30e5036010bbebe01d2b1804280424dcc2626e36d8e95155c04d25a0490';
const databaseHome = path.join(local, 'runtime', `mariadb-${version}-winx64`);
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const nextBuildOptions = Number(require('next/package.json').version.split('.')[0]) >= 16 ? ['--webpack'] : [];
const { output: classroomBuild, sourceSignature, writeBuildStamp, currentBuild } = require('./classroom-build.cjs');
const children = [];
let stopping = false;
let activeConfig, controlServer;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  if (controlServer) controlServer.close();
  const ownedDatabase = children.find(child => child.localName === 'database');
  for (const child of [...children].reverse()) if (child !== ownedDatabase && child.exitCode === null) child.kill();
  if (ownedDatabase && ownedDatabase.exitCode === null) {
    try {
      const db = await mysql.createConnection({ host: '127.0.0.1', port: activeConfig.dbPort, user: 'root', password: activeConfig.dbPassword, connectTimeout: 2000 });
      await db.query('SHUTDOWN'); await db.end();
    } catch {}
    if (ownedDatabase.exitCode === null) await new Promise(resolve => {
      const timer = setTimeout(() => { if (ownedDatabase.exitCode === null) ownedDatabase.kill(); resolve(); }, 4000);
      ownedDatabase.once('exit', () => { clearTimeout(timer); resolve(); });
    });
  }
  process.exit(code);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
function runSync(executable, args, options = {}) {
  const result = spawnSync(executable, args, { cwd: root, windowsHide: true, stdio: 'pipe', encoding: 'utf8', ...options });
  if (result.error || result.status !== 0) throw new Error(result.error?.message || result.stderr || result.stdout || `${executable} failed`);
  return result.stdout;
}
function launch(name, executable, args, env = process.env) {
  const log = fs.openSync(path.join(local, 'logs', `${name}.log`), 'a');
  const child = spawn(executable, args, { cwd: root, windowsHide: true, env, stdio: ['ignore', log, log] });
  child.localName = name;
  fs.closeSync(log);
  children.push(child);
  child.on('error', err => { console.error(`${name}: ${err.message}`); stop(1); });
  child.on('exit', code => { if (!stopping) { console.error(`${name} stopped (${code}). See .local/logs/${name}.log`); stop(1); } });
  return child;
}
function openPort(port, host = '127.0.0.1') {
  return new Promise(resolve => {
    const socket = net.connect(port, host);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
    socket.setTimeout(1000, () => { socket.destroy(); resolve(false); });
  });
}
function privateInterface(address) {
  if (!net.isIPv4(address)) return false;
  const [first, second] = address.split('.').map(Number);
  const privateAddress = first===10 || first===172 && second>=16 && second<=31 || first===192 && second===168;
  return privateAddress && Object.values(os.networkInterfaces()).flat().some(entry=>!entry.internal && entry.address===address);
}
function webEnvironment(classroom) {
  return {
    ...process.env, NODE_ENV:classroom?'production':'development', LOCAL_MODE:'true', LOCAL_API_URL:'http://127.0.0.1:8083',
    basePath:'/app', assetPrefix:'/app', distDir:classroom?classroomBuild:'.next', NEXT_TELEMETRY_DISABLED:'1'
  };
}
async function installDatabase(archive) {
  const bytes = await fs.promises.readFile(archive);
  if (createHash('sha256').update(bytes).digest('hex') !== expectedHash) {
    throw new Error('MariaDB checksum mismatch. Remove the archive and try again.');
  }
  const runtime = path.dirname(databaseHome);
  await fs.promises.mkdir(runtime, {recursive:true});
  const stage = await fs.promises.mkdtemp(path.join(runtime, '.mariadb-install-'));
  try {
    const zip = await JSZip.loadAsync(bytes);
    for (const entry of Object.values(zip.files)) {
      const destination = path.resolve(stage, entry.name);
      if (!destination.startsWith(stage + path.sep) && destination !== stage) throw new Error('Invalid MariaDB archive path');
      if (entry.dir) await fs.promises.mkdir(destination, {recursive:true});
      else {
        await fs.promises.mkdir(path.dirname(destination), {recursive:true});
        await pipeline(entry.nodeStream(), fs.createWriteStream(destination, {flags:'wx'}));
      }
    }
    const extracted = path.join(stage, path.basename(databaseHome));
    await fs.promises.access(path.join(extracted, 'bin', 'mariadbd.exe'));
    if (fs.existsSync(databaseHome)) {
      await fs.promises.rename(databaseHome, `${databaseHome}.incomplete-${randomUUID()}`);
    }
    await fs.promises.rename(extracted, databaseHome);
  } finally {
    await fs.promises.rm(stage, {recursive:true, force:true});
  }
}
async function waitFor(fn, label, timeout = 60000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (stopping) throw new Error('Startup interrupted');
    try { if (await fn()) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`${label} did not become ready. See .local/logs.`);
}
async function main() {
  console.log('Checking local services and configuration...');
  if (process.platform !== 'win32') throw new Error('This launcher prepares a portable Windows MariaDB instance.');
  const classroomRelease = require('../package.json').name==='fjcj-classroom';
  const minimumNode = classroomRelease ? 22 : 18;
  if (Number(process.versions.node.split('.')[0]) < minimumNode) throw new Error(`This launcher requires Node.js ${minimumNode} or newer.`);
  const args = process.argv.slice(2);
  if (args.length===1 && args[0]==='--build-classroom') {
    const signature = sourceSignature(root);
    runSync(process.execPath,[nextBin,'build','next',...nextBuildOptions],{env:webEnvironment(true),stdio:'inherit'});
    if (!writeBuildStamp(root,signature)) console.warn('Sources changed while compiling. Automatic startup will use development until the next clean build.');
    return;
  }
  const lan = args[0]==='--lan' && args.length===2 && privateInterface(args[1]);
  const production = args.length===1 && args[0]==='--production';
  const dev = !classroomRelease && args.length===1 && args[0]==='--dev';
  if (args.length && !lan && !production && !dev) {
    throw new Error('Usage: start-local.cmd [--build-classroom | --production | --dev | --lan LOCAL_PRIVATE_IPV4]. Choose a private IPv4 assigned to this computer.');
  }
  const classroom = lan || production || classroomRelease || (!dev && currentBuild(root));
  const webHost = lan ? args[1] : '127.0.0.1';
  if (classroom && !fs.existsSync(path.join(root,'next',classroomBuild,'BUILD_ID'))) {
    throw new Error('Run start-local.cmd --build-classroom before starting the production web server.');
  }
  fs.mkdirSync(path.join(local, 'logs'), { recursive: true });
  fs.mkdirSync(path.join(local, 'downloads'), { recursive: true });
  const configFile = path.join(local, 'config.json');
  let config;
  if (fs.existsSync(configFile)) config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  else {
    config = { dbPort: 3307, database: 'fjcj_local', dbPassword: randomBytes(24).toString('hex'), jwtSecret: randomBytes(48).toString('hex'), adminPassword: randomBytes(18).toString('base64url') };
    fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
    fs.writeFileSync(path.join(local, 'initial-account.txt'), `本地教学系统初始账号\r\n网址：http://127.0.0.1:8080/app/local-teaching\r\n账号：admin\r\n初始密码：${config.adminPassword}\r\n\r\n登录后可在“修改密码”中更改。此文件记录初始密码。\r\n`, 'utf8');
  }
  if (!config.instanceId || !config.controlToken) {
    config.instanceId = config.instanceId || randomUUID();
    config.controlToken = config.controlToken || randomBytes(32).toString('hex');
    fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
  }
  activeConfig = config;
  if (!/^[a-zA-Z0-9_]+$/.test(config.database)) throw new Error('Invalid local database name');
  if (await openPort(8083)) {
    try {
      const health = await (await fetch('http://127.0.0.1:8083/local-api/health', { signal: AbortSignal.timeout(2000) })).json();
      const port = health.webPort || 8080;
      if (health.service === 'fjcj-teaching' && health.instance === config.instanceId &&
          localPorts.includes(port) && (!health.webHost || health.webHost === webHost) && await openPort(port,webHost)) {
        console.log(`This local project is already running: http://${webHost}:${port}/app/local-teaching`);
        return;
      }
    } catch {}
    throw new Error('Port 8083 is in use. If this project is running in another mode, run stop-local.cmd first.');
  }
  if (lan && await openPort(8080,webHost)) throw new Error('Classroom network port 8080 is in use.');
  const webPort = await classroomPort(lan);
  const webOrigin = `http://${webHost}:${webPort}`;
  const webUrl = `${webOrigin}/app/local-teaching`;
  if (webPort !== 8080) console.log(`Local port 8080 is busy. Using ${webOrigin} for this session.`);
  await lockProject(root);
  if (!fs.existsSync(path.join(databaseHome, 'bin', 'mariadbd.exe'))) {
    const archive = path.join(local, 'downloads', archiveName);
    if (!fs.existsSync(archive)) {
      console.log('Downloading portable MariaDB from the official archive...');
      const partial = archive + '.partial';
      try {
        runSync('powershell.exe', ['-NoProfile', '-Command', `$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri 'https://archive.mariadb.org/mariadb-${version}/winx64-packages/${archiveName}' -OutFile '.local/downloads/${archiveName}.partial' -TimeoutSec 180`], { timeout: 200000 });
        await fs.promises.rename(partial, archive);
      } finally {
        await fs.promises.rm(partial, {force:true});
      }
    }
    console.log('Extracting verified MariaDB package...');
    await installDatabase(archive);
  }
  const data = path.join(local, 'database');
  const initialized = path.join(data, 'mysql');
  if (!fs.existsSync(initialized)) {
    console.log('Initializing the local database...');
    runSync(path.join(databaseHome, 'bin', 'mariadb-install-db.exe'), [`--datadir=${data}`, `--password=${config.dbPassword}`, `--port=${config.dbPort}`, '--silent'], { timeout: 90000 });
  }
  const connectionOptions = { host: '127.0.0.1', port: config.dbPort, user: 'root', password: config.dbPassword, timezone: 'Z' };
  console.log('Starting or connecting to the local database...');
  if (!(await openPort(config.dbPort))) {
    launch('database',path.join(databaseHome,'bin','mariadbd.exe'),[
      `--defaults-file=${path.join(data,'my.ini')}`,`--datadir=${data}`,`--plugin-dir=${path.join(databaseHome,'lib','plugin')}`,
      '--bind-address=127.0.0.1',`--port=${config.dbPort}`,'--skip-name-resolve','--console'
    ]);
  }
  await waitFor(async () => { const db = await mysql.createConnection(connectionOptions); await db.end(); return true; }, 'MariaDB');
  const db = await mysql.createConnection(connectionOptions);
  await db.query(`CREATE DATABASE IF NOT EXISTS \`${config.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await db.end();
  console.log('Starting the teaching API...');
  launch('api', process.execPath, [path.join(root, 'local', 'server.cjs')],{
    ...process.env, FJCJ_CLASSROOM_ORIGIN:webOrigin
  });
  await waitFor(async () => (await fetch('http://127.0.0.1:8083/local-api/health')).ok, 'Teaching API');
  console.log(classroom ? 'Starting the classroom web server...' : 'Starting the web server. The first page load may take a minute to compile.');
  launch('web',process.execPath,[nextBin,classroom?'start':'dev','next','-p',String(webPort),'-H',webHost,...(classroom?[]:nextBuildOptions)],webEnvironment(classroom));
  await waitFor(() => openPort(webPort,webHost), 'Frontend');
  controlServer = net.createServer(socket => {
    let input = '';
    socket.setTimeout(2000, () => socket.destroy());
    socket.on('error', () => {});
    socket.on('data', chunk => {
      input += chunk.toString();
      if (input.length > 4096) return socket.destroy();
      if (!input.includes('\n')) return;
      try {
        const command = JSON.parse(input.trim());
        const supplied = Buffer.from(String(command.token || ''));
        const expected = Buffer.from(config.controlToken);
        if (command.action !== 'stop' || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return socket.destroy();
        socket.end('stopping\n'); stop();
      } catch { socket.destroy(); }
    });
  });
  controlServer.on('error', err => { console.error(err.message); stop(1); });
  controlServer.listen(`\\\\.\\pipe\\fjcj-local-${config.instanceId}`);
  console.log(`\nLocal teaching system is running: ${webUrl}`);
  console.log(`Teacher entrance: ${webOrigin}/app/teacher`);
  if (classroom) console.log(`Student entrance: ${webOrigin}/app/student`);
  console.log(`Initial account: ${path.join(local, 'initial-account.txt')}`);
  console.log('Keep this window open. Ctrl+C stops services started by this launcher.');
  console.log('You can also run stop-local.cmd to shut down this local project.');
}
main().catch(err => { console.error(err.message); stop(1); });
