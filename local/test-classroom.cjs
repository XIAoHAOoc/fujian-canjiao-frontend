const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const net = require('node:net');
const path = require('node:path');

async function main() {
  const root = path.join(__dirname,'..');
  const reservation = net.createServer();
  await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));
  const {port} = reservation.address();
  await new Promise(resolve=>reservation.close(resolve));
  const child = spawn(process.execPath,[
    path.join(root,'node_modules','next','dist','bin','next'),'start','next','-p',String(port),'-H','127.0.0.1'
  ],{
    cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],
    env:{...process.env,NODE_ENV:'production',LOCAL_MODE:'true',LOCAL_API_URL:'http://127.0.0.1:8083',
      basePath:'/app',assetPrefix:'/app',distDir:'.next-classroom',NEXT_TELEMETRY_DISABLED:'1'}
  });
  let log = '';
  child.stdout.on('data',chunk=>{log+=chunk;});
  child.stderr.on('data',chunk=>{log+=chunk;});
  const done = once(child,'exit');
  const origin = `http://127.0.0.1:${port}`;
  try {
    let response;
    for (let attempt=0;attempt<40;attempt++) {
      if (child.exitCode!==null) break;
      try { response=await fetch(origin+'/app/local-api/health',{signal:AbortSignal.timeout(5000)}); break; }
      catch { await new Promise(resolve=>setTimeout(resolve,250)); }
    }
    assert.equal(response?.status,200,`生产网页无法代理本地教学 API。请先构建并启动单机服务。\n${log}`);
    assert.equal((await response.json()).service,'fjcj-teaching');
    const entry = await fetch(origin+'/app',{redirect:'manual'});
    assert.equal(entry.status,307);
    assert.equal(entry.headers.get('location'),'/app/local-teaching');
    for (const role of ['teacher','student']) {
      const page = await fetch(`${origin}/app/${role}/login`);
      assert.equal(page.status,200);
      const html = await page.text();
      const asset = html.match(/src="(\/app\/_next\/static\/[^"]+\.js)"/)?.[1];
      assert.ok(asset,`${role} 登录页缺少生产构建脚本`);
      assert.equal((await fetch(origin+asset)).status,200);
    }
    for (const [dir,name] of [['header','背景@2x.png'],['header','标题背景@2x.png'],['menu','菜单栏-背景@2x.png']]) {
      const asset = await fetch(origin+'/app/'+dir+'/'+encodeURIComponent(name));
      assert.equal(asset.status,200,name+' 在课堂版未加载');
      assert.match(asset.headers.get('content-type'),/^image\/png/);
      assert.ok((await asset.arrayBuffer()).byteLength>100);
    }
    const worksheetPath = '/app/classroom/worksheets/';
    for (const [file,title] of [
      ['qingwan-river','青湾河示踪物入河与下游监测'],
      ['gaussian-plume','烟羽估算与监测布点'],
      ['model-applicability','重气案例的模型适用性判读']
    ]) {
      const worksheet = await fetch(origin+worksheetPath+file+'.html');
      assert.equal(worksheet.status,200,`${file} 任务单无法打开`);
      assert.match(worksheet.headers.get('content-type'),/text\/html/);
      const html = await worksheet.text();
      assert.ok(html.includes(`<h1>${title}</h1>`));
      assert.ok(html.includes('href="worksheet.css"'));
      for (const phase of ['初期','中期','后期']) assert.ok(html.includes(`事故${phase}`));
    }
    const css = await fetch(origin+worksheetPath+'worksheet.css');
    assert.equal(css.status,200);
    assert.match(await css.text(),/@media print/);
    const teacherGuide = await fetch(origin+'/app/'+encodeURIComponent('课堂实训教师指南.md'));
    assert.equal(teacherGuide.status,404,'教师指南仅随部署文件分发');
    console.log('PASS 生产网页启动、师生入口、静态资源、同源 API 代理及可打印任务单');
  } finally {
    if (child.exitCode===null) child.kill();
    await done;
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
