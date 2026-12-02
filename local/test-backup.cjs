const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const mysql = require('mysql2/promise');
const {createBackup,restoreBackup} = require('./backup.cjs');
const {lockProject} = require('./runtime-lock.cjs');
const {initializeSchema} = require('./server.cjs');

const runtime = path.resolve(__dirname,'../.local/runtime/mariadb-10.11.19-winx64');
const executable = name=>path.join(runtime,'bin',name+'.exe');
const database = 'teaching_backup_probe';
const password = 'Temporary-Backup-Fixture!2026';

async function availablePort() {
  const server = net.createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {port} = server.address();
  await new Promise(resolve=>server.close(resolve));
  return port;
}

async function main() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'fjcj-backup-test-'));
  const source = path.join(root,'source');
  const target = path.join(root,'restored');
  const rejected = path.join(root,'rejected');
  const backup = path.join(root,'archive');
  const assets = path.join(source,'separate-attachments');
  const config = {database,dbPort:await availablePort(),dbPassword:password,adminPassword:password,attachmentDir:assets};
  let db,server;
  async function start(dir) {
    const data = path.join(dir,'.local','database');
    const log = await fs.open(path.join(dir,'mariadb.log'),'a');
    try {
      server = spawn(executable('mariadbd'),[
        `--defaults-file=${path.join(data,'my.ini')}`,`--datadir=${data}`,'--bind-address=127.0.0.1',
        `--port=${config.dbPort}`,'--console'
      ],{windowsHide:true,stdio:['ignore',log.fd,log.fd]});
    } finally { await log.close(); }
    for (let attempt=0;attempt<60;attempt++) {
      if (server.exitCode!==null) break;
      try {
        db = await mysql.createConnection({host:'127.0.0.1',port:config.dbPort,user:'root',password,connectTimeout:1000});
        return;
      } catch { await new Promise(resolve=>setTimeout(resolve,500)); }
    }
    throw new Error(await fs.readFile(path.join(dir,'mariadb.log'),'utf8'));
  }
  async function stop() {
    if (!server || server.exitCode!==null) return;
    const done = once(server,'exit');
    if (db) {
      await db.query('SHUTDOWN');
      await db.end();
      db = undefined;
    } else server.kill();
    await done;
    server = undefined;
  }
  try {
    await fs.mkdir(path.join(source,'.local','attachments','teaching-media'),{recursive:true});
    await fs.mkdir(assets);
    for (const directory of [target,rejected]) {
      await fs.mkdir(path.join(directory,'local'),{recursive:true});
      await fs.writeFile(path.join(directory,'local','start.cjs'),'');
    }
    await fs.writeFile(path.join(source,'.local','config.json'),JSON.stringify(config));
    await fs.writeFile(path.join(assets,'report.bin'),Buffer.from([1,2,3]));
    await fs.writeFile(path.join(source,'.local','attachments','teaching-media','example.bin'),Buffer.from([4,5,6]));
    execFileSync(executable('mariadb-install-db'),[
      `--datadir=${path.join(source,'.local','database')}`,`--password=${password}`,`--port=${config.dbPort}`,'--silent'
    ],{windowsHide:true,timeout:90000});
    await start(source);
    await assert.rejects(createBackup(source,backup),/数据库仍运行/);
    await db.query(`CREATE DATABASE ${database} CHARACTER SET utf8mb4`);
    await db.query(`USE ${database}`);
    const pool = mysql.createPool({host:'127.0.0.1',port:config.dbPort,user:'root',password,database});
    try { await initializeSchema(pool,config); }
    finally { await pool.end(); }
    await db.query("INSERT INTO teaching_diffusion_config (id,event_id,owner_id,scenario_id,phase,config_json) VALUES ('probe','event','teacher','ach-hcn','initial',?)",[JSON.stringify({title:'恢复测试实验'})]);
    const [[student]] = await db.query('SELECT id FROM teaching_user WHERE role=? LIMIT 1',['admin']);
    const [[caseRevision]] = await db.query('SELECT case_id,version FROM operation_case_revision WHERE published=1 ORDER BY case_id,version LIMIT 1');
    await db.execute(`INSERT INTO teaching_diffusion_demo_progress
      (config_id,student_id,case_id,case_version,stage_index,completed_json,resume_action_id) VALUES (?,?,?,?,?,?,?)`,
    ['probe',student.id,caseRevision.case_id,caseRevision.version,1,'["probe-action"]','probe-action']);
    await stop();
    const unlock = await lockProject(source);
    try { await assert.rejects(createBackup(source,backup),/正在运行、启动或备份/); }
    finally { unlock(); }
    await createBackup(source,backup);
    await restoreBackup(backup,target);
    await assert.rejects(restoreBackup(backup,target),/已有 .local/);
    await assert.rejects(createBackup(source,backup),/目录已存在/);
    assert.deepEqual(await fs.readFile(path.join(target,'.local','uploads',database,'report.bin')),Buffer.from([1,2,3]));
    assert.deepEqual(await fs.readFile(path.join(target,'.local','attachments','teaching-media','example.bin')),Buffer.from([4,5,6]));
    await start(target);
    const [[row]] = await db.query(`SELECT config_json FROM ${database}.teaching_diffusion_config WHERE id='probe'`);
    assert.equal(JSON.parse(row.config_json).title,'恢复测试实验');
    const [[playback]] = await db.query(`SELECT case_id,case_version,stage_index,completed_json,resume_action_id
      FROM ${database}.teaching_diffusion_demo_progress WHERE config_id='probe'`);
    assert.deepEqual(playback,{case_id:caseRevision.case_id,case_version:caseRevision.version,stage_index:1,
      completed_json:'["probe-action"]',resume_action_id:'probe-action'});
    await stop();
    await fs.appendFile(path.join(backup,'data','uploads',database,'report.bin'),'altered');
    await assert.rejects(restoreBackup(backup,rejected),/校验失败/);
    await assert.rejects(fs.access(path.join(rejected,'.local')),{code:'ENOENT'});
    console.log('PASS MariaDB 冷备、活动服务拒绝、跨目录恢复、附件和图片校验、损坏恢复中止');
  } finally {
    await stop();
    await fs.rm(root,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
