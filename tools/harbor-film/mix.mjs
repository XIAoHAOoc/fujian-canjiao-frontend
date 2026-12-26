import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {narration,captions} from './script.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(dir,'../..');
const work=path.resolve(process.env.QG_WORK||path.join(root,'.local/harbor-film'));
const takes=process.env.QG_NARRATION||path.join(root,'.local/movie1/anon');
const {duration}=JSON.parse(fs.readFileSync(path.join(root,'local/harbor-timeline.json')));
const ffmpeg=process.env.FFMPEG||'ffmpeg',hz=48000;
const n=t=>Math.round(hz*t),ramp=q=>Math.min(1,Math.max(0,q));
const db=g=>10**(g/20);
const run=(args,pcm)=> {
  const ret=spawnSync(ffmpeg,['-v','error','-y',...args],{input:pcm,windowsHide:true,maxBuffer:96*1024**2});
  if(ret.error || ret.status)throw ret.error||new Error(ret.stderr.toString('utf8'));
  return ret.stdout;
};
function decode(file,ch=1){
  const bytes=run(['-i',file,'-vn','-ac',String(ch),'-ar',String(hz),'-f','f32le','pipe:1']);
  return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
}
fs.mkdirSync(work,{recursive:true});
const bed=decode(process.env.QG_BAY||path.join(work,'bay.wav'),2);
const fx=decode(process.env.QG_LEAK||path.join(work,'leak.wav'),2);
const master=new Float32Array(n(duration)*2);
const talk=new Float32Array(n(duration)),duck=new Float32Array(talk.length);
for(const [id,at] of narration){
  const original=decode(path.join(takes,id+'.mp3'));
  // Keep the unmodified recorded voice. The two edits fall inside pauses
  // bracketing the spoken locality in the final take.
  let v=original;
  if(id===16){
    const end=n(1.44),start=n(2.666);
    v=new Float32Array(end+original.length-start);
    v.set(original.subarray(0,end));v.set(original.subarray(start),end);
    for(let i=0;i<n(.024);i++){
      v[end-i-1]*=i/n(.024);v[end+i]*=i/n(.024);
    }
  }
  let rms=0,peak=0;
  for(const x of v){rms+=x*x;peak=Math.max(peak,Math.abs(x));}
  const gain=Math.min(.796/peak,db(-18.05)/Math.sqrt(rms/v.length));
  const off=n(at),a=n(.30),b=n(.5);
  for(let i=-a;i<v.length+b;i++){
    if(i>=0&&i<v.length){
      if(talk[off+i]!==0)throw Error('Overlapping narration at '+at);
      talk[off+i]=v[i]*gain;
    }
    duck[off+i]=Math.max(duck[off+i],ramp(1+i/a)*ramp(1+(v.length-i)/b));
  }
}
const blend=n(2.8),loop=bed.length/2-blend;
let peak=0;
for(let i=0;i<talk.length;i++){
  const index=i%loop;
  const mix=i>=loop&&index<blend?(1-index/blend)*Math.PI/2:0;
  const t=i/hz;
  const fade=ramp(t/1.65)*ramp((duration-.13-t)/2.4);
  const seaGain=fade*db(15.5-5.6*duck[i]-.85*ramp((t-160)/4));
  const jetGain=db(1.3-5.8*duck[i])*ramp((t-56.24)/.21)*ramp((72.76-t)/.4);
  const j=i-n(56.24);
  for(let ch=0;ch<2;ch++){
    const idx=index*2+ch;
    const sea=Math.cos(mix)*bed[idx]+(mix?Math.sin(mix)*bed[idx+2*loop]:0);
    const jet=j>=0&&j<fx.length/2?fx[j*2+ch]:0;
    const out=talk[i]+sea*seaGain+jet*jetGain;
    master[i*2+ch]=out;peak=Math.max(peak,Math.abs(out));
  }
}
const safety=Math.min(1,db(-1.6)/peak);
if(safety<1)for(let i=0;i<master.length;i++)master[i]*=safety;
run(['-f','f32le','-ar',String(hz),'-ac','2','-i','pipe:0','-c:a','pcm_s24le',path.join(work,'mix.wav')],Buffer.from(master.buffer));
function timestamp(t){
  return new Date(Math.round(t*1000)).toISOString().slice(11,23);
}
const vtt=captions.map(([start,end,line])=>timestamp(start)+' --> '+timestamp(end)+'\n'+line+'\n').join('\n');
fs.writeFileSync(path.join(work,'transcript.vtt'),'WEBVTT\n\n'+vtt);
console.log(narration.length,'takes',duration,'seconds. Peak', (20*Math.log10(peak*safety)).toFixed(1),'dBFS');
