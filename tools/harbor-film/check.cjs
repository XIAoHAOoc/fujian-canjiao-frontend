// Read-only acceptance check against a running local classroom. No login or database fixtures.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const timeline = require('../../local/harbor-timeline.json');
const { localPorts } = require('../../local/classroom-port.cjs');
async function main() {
  const health = await (await fetch('http://127.0.0.1:8083/local-api/health')).json();
  assert.equal(health.service, 'fjcj-teaching');
  const port = Number(process.argv[2] || health.webPort || 8080);
  assert.ok(localPorts.includes(port));
  const origin = 'http://127.0.0.1:' + port;
  const root = origin + '/app/jiao-xue/';
  const film = root + 'films/quangang-1104.mp4?v=' + timeline.version;
  const assetDir=path.resolve(__dirname,'../../next/public');
  const localFilm=path.join(assetDir,'jiao-xue/films/quangang-1104.mp4');
  const size=fs.statSync(localFilm).size;
  const first = await fetch(film, { headers:{Range:'bytes=0-63'} });
  assert.equal(first.status,206);
  assert.equal(first.headers.get('content-range'),'bytes 0-63/'+size);
  assert.equal((await first.arrayBuffer()).byteLength,64);
  const tail=await fetch(film, {headers:{Range:'bytes=-64'}});
  assert.equal(tail.status,206);
  const expected=Buffer.alloc(64);
  const handle=fs.openSync(localFilm,'r');
  try {assert.equal(fs.readSync(handle,expected,0,64,size-64),64);}
  finally {fs.closeSync(handle);}
  assert.ok(Buffer.from(await tail.arrayBuffer()).equals(expected),'Browser received a different cut');
  const vtt = await (await fetch(root+'films/quangang-1104.zh.vtt')).text();
  const { captions } = await import('./script.mjs');
  for(const [a,b,text] of captions) {
    assert.ok(vtt.includes(text),'missing subtitle '+a+'–'+b);
  }
  const browser=await chromium.launch({channel:process.env.QG_BROWSER||'msedge',headless:true,
    timeout:150000,args:['--enable-gpu','--disable-renderer-backgrounding']});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:560}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(60000);
    await page.route(origin+'/harbor-qa',route=>route.fulfill({
      contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>body{margin:0}iframe,video{width:100vw;height:100vh;border:0;display:block}</style><video muted playsinline></video>'
    }));
    await page.goto(origin+'/harbor-qa');
    const checks=await page.evaluate(async ({film,chapters})=>{
      const video=document.querySelector('video');
      const waitFor=type=>new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(Error('timeout '+type)),30000);
        video.addEventListener(type,()=>{clearTimeout(timeout);resolve();},{once:true});
        video.onerror=()=>{clearTimeout(timeout);reject(Error('media '+video.error?.message));};
      });
      const ready=waitFor('loadeddata');video.src=film;await ready;
      const canvas=document.createElement('canvas');canvas.width=96;canvas.height=54;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const signatures=[];
      for (const {focus} of chapters) {
        const positioned=waitFor('seeked');video.currentTime=focus;await positioned;
        ctx.drawImage(video,0,0,96,54);
        const data=ctx.getImageData(0,0,96,54).data;
        let sum=0,dark=0,light=0;
        for(let i=0;i<data.length;i+=4){
          const y=data[i]+data[i+1]+data[i+2];
          if(y<240)dark++;if(y>350)light++;
          sum+=y*(1+i%127);
        }
        if(!dark||!light)throw Error('empty frame '+focus);
        signatures.push(sum);
      }
      return [video.videoWidth,video.videoHeight,video.duration,new Set(signatures).size];
    },{film,chapters:timeline.chapters});
    assert.deepEqual(checks.slice(0,2),[1920,1080]);
    assert.ok(Math.abs(checks[2]-timeline.duration)<.06);
    assert.equal(checks[3],timeline.chapters.length);
    console.log('PASS 影片分段读取、8 章实际解码、同步字幕',checks,captions.length);
    await page.evaluate(async root=>{
      for(const name of ['initial','tide','cargo','both']){
        const img=new Image();
        img.src=root+'harbor/comparison-'+name+'.jpg';
        await img.decode();
        if(img.naturalWidth<1152)throw Error(name);
      }
      const frame=document.createElement('iframe');
      window.addEventListener('message',e=>{
        if(e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.channel!=='qg-harbor-v2')return;
        if(['ready','fallback'].includes(e.data.type))document.title=e.data.type;
      });
      frame.src=root+'harbor/index.html';document.body.replaceChildren(frame);
    },root);
    await page.waitForFunction(()=>Boolean(document.title));
    assert.equal(await page.title(),'ready','WebGL did not start');
    const f=page.frameLocator('iframe');
    async function visit(t,camera,title,mode='explore',comparison='both'){
      await page.evaluate(state=>document.querySelector('iframe').contentWindow.postMessage({
        ...state,channel:'qg-harbor-v2',type:'state',labels:true,reset:true
      },location.origin),{t,camera,comparison,mode});
      if(title)await f.getByRole('button',{name:title,exact:true}).waitFor();
    }
    for (const args of [
      [6,'bay','岸上罐区'],[6,'yard','装船泵'],[6,'bridge','装船泊位'],
      [22.24,'auto','人工系固'],[27.2,'auto','泵已启动'],[59,'auto','管壁破裂'],
      [63.72,'auto','作业人员'],[66.24,'auto','已停泵'],[67.16,'auto','岸侧阀组'],
      [74.12,'auto','已停止外泄'],[110,'villages','XC 村地理参照','locate'],[143,'auto','吸油毡']
    ]) await visit(...args);
    for(const kind of ['tide','cargo','both']){
      await visit(50,'side','B 软管管壁','survey',kind);
      await f.getByText(kind==='both'?/软管绷紧/:/仍有弯曲/).waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS 同源三维场景、港区和设备标注、作业状态、对照实验及四张备用分镜');
    const sheet=origin+'/app/classroom/worksheets/xc-harbor.html';
    assert.equal((await page.goto(sheet)).status(),200);
    assert.equal(await page.locator('figure img').count(),4);
    await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
    const pdf=await page.locator('a[download]').evaluate(a=>a.href);
    assert.equal(pdf,sheet.replace('.html','.pdf'));
    const response=await fetch(pdf);
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-type'),/^application\/pdf/);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(fs.readFileSync(path.join(assetDir,'classroom/worksheets/xc-harbor.pdf'))));
    const clips=await page.locator('nav a[target="_blank"]').evaluateAll(items=>items.map(a=>a.href));
    assert.deepEqual(clips,['17,48','48,86','86,136'].map(range=>film.split('?')[0]+'#t='+range));
    assert.deepEqual(errors,[]);
    console.log('PASS 实训观察单、课堂 PDF 与三段影片入口');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
