/* Renders the actual WebGL teaching scene. Run from the project root. */
const {chromium}=require('playwright-core');
const {createServer}=require('node:http');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),assets=path.join(root,'next/public/jiao-xue/harbor');
const output=path.resolve(process.env.QG_WORK||path.join(root,'.local/harbor-film'));
const timeline=require('../../local/harbor-timeline.json'),fps=25;
const argv=process.argv.slice(2),mode=argv[0]||'proof';
const production=mode==='render'||mode==='frames';
const W=Number(process.env.QG_WIDTH)||(production?1920:960),H=Math.round(W*9/16);
const ffmpeg=process.env.FFMPEG || 'ffmpeg';
const ext={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.jpg':'image/jpeg'};
const index='<!doctype html><meta charset="UTF-8"><body style="margin:0"><canvas></canvas><script type="module" src="./capture.mjs"></script>';
const server=createServer((req,res)=>{
  const f=new URL(req.url,'http://localhost').pathname.slice(1);
  if(!f)return res.end(index);
  if(f==='timeline.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(timeline));}
  if(f==='favicon.ico'){res.statusCode=204;return res.end();}
  if(!/^[a-zA-Z0-9_.-]+$/.test(f)||!ext[path.extname(f)]){res.statusCode=404;return res.end();}
  const file=path.join(['capture.mjs','graphics.mjs','script.mjs'].includes(f)?__dirname:assets,f);
  if(!fs.existsSync(file)){res.statusCode=404;return res.end('missing');}
  res.setHeader('Content-Type',ext[path.extname(f)]+'; charset=utf-8');
  fs.createReadStream(file).pipe(res);
});
const clock=()=>Math.round(performance.now());
let browser;
async function main(){
  fs.mkdirSync(output,{recursive:true});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  browser=await chromium.launch({channel:process.env.QG_BROWSER||'msedge',headless:true,timeout:150000,
    args:['--enable-gpu','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--force-color-profile=srgb']});
  const p=await browser.newPage({viewport:{width:W,height:H}});
  p.setDefaultTimeout(125000);
  p.on('pageerror',e=>console.error('Browser',e.message,e.stack));
  p.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,1200));});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?width='+W+'&low='+(process.env.QG_LOW||'0'));
  await p.waitForFunction(()=>window.capture||window.failure);
  const fail=await p.evaluate(()=>window.failure); if(fail)throw Error(fail);
  console.log('Ready',W,H,clock());
  const frame=async(t,view=null,raw=false,comparison='both')=>{
    let timer;
    const result=await Promise.race([
      p.evaluate(opts=>window.capture(opts),{t,view,raw,comparison,lesson:mode==='comparison'}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Frame stalled at '+t+' seconds')),60000);})
    ]).finally(()=>clearTimeout(timer));
    if(result.error)throw Error(result.error);
    return {...result,data:Buffer.from(result.data,'base64')};
  };
  if(!production){
    for(const a of argv.slice(1)){
      const [time,view,comparison]=a.split(':');
      const out=await frame(+time,view,mode==='raw',comparison);
      const file=mode+'-'+a.replaceAll(':','-')+'.jpg';
      fs.writeFileSync(path.join(output,file),out.data);
      console.log(file,out.ms+'ms',out.info);
    }
    return;
  }
  const from=+argv[1]||0,to=+argv[2]||timeline.duration,name=argv[3]||('shot-'+from);
  if(!/^[\w.-]+$/.test(name)||from<0||to>timeline.duration||from>=to)throw Error('Invalid render window');
  if(mode==='frames'){
    // An interrupted long render can be resumed without touching the installed
    // film. Only a complete JPEG can become a reusable frame in the work folder.
    const folder=path.join(output,'frames');
    fs.mkdirSync(folder,{recursive:true});
    let count=0;
    const start=clock();
    for(let i=Math.round(from*fps);i<Math.round(to*fps);i++){
      const dest=path.join(folder,String(i).padStart(5,'0')+'.jpg');
      if(fs.existsSync(dest))continue;
      const {data}=await frame(i/fps);
      if(data.length<1000||data.readUInt16BE(0)!==0xffd8||data.readUInt16BE(data.length-2)!==0xffd9)throw Error('Invalid image '+i);
      const temporary=dest+'.'+process.pid+'.tmp';
      fs.writeFileSync(temporary,data);
      fs.renameSync(temporary,dest);
      count++;
      if(i%25===0)console.log(i/fps+'s',Math.round(count*10000/(clock()-start))/10+'fps',data.length);
    }
    console.log('Complete',from,to,'new frames',count);
    return;
  }
  const out=path.join(output,name+'.mp4');
  const proc=spawn(ffmpeg,['-y','-v','error','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','-',
    '-an','-c:v','libx264','-threads',process.env.QG_THREADS||'4','-preset','veryfast','-crf',process.env.QG_CRF||'17',
    '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-maxrate','14M','-bufsize','24M','-g','50','-sc_threshold','0','-movflags','+faststart',out],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const finished=once(proc,'exit');
  let pipeError;
  proc.stdin.on('error',e=>{pipeError=e;});
  const start=clock();
  try{
    for(let i=Math.round(from*fps);i<Math.round(to*fps);i++){
      if(pipeError)throw pipeError;
      const {data}=await frame(i/fps);
      if(!proc.stdin.write(data))await once(proc.stdin,'drain');
      if(i%100===0)console.log(i/fps+'s',Math.round(10000*(i-from*fps+1)/(clock()-start))/10+'fps',data.length);
    }
  } finally {proc.stdin.end();}
  const [code]=await finished;if(code)throw Error('Encoder exit '+code);
  console.log('Complete',from,to,fs.statSync(out).size,Math.round((clock()-start)/1000)+'s');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.close();});
