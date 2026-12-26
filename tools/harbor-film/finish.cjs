const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const timeline=require('../../local/harbor-timeline.json');
const work=path.resolve(process.env.QG_WORK||path.join(__dirname,'../../.local/harbor-film'));
const ffmpeg=process.env.FFMPEG||'ffmpeg';
const chapters=timeline.chapters.flatMap(({time,label},i)=>[
  '[CHAPTER]','TIMEBASE=1/1000','START='+time*1000,
  'END='+(timeline.chapters[i+1]?.time??timeline.duration)*1000,'title='+label
]);
const names=process.argv.slice(2);
if(!names.length)names.push('part-01','part-02','part-03');
assert.ok(names.every(name=>/^[\w-]+$/.test(name)));
fs.writeFileSync(path.join(work,'cuts.txt'),names.map(name=>"file '"+name+".mp4'").join('\n')+'\n');
fs.writeFileSync(path.join(work,'chapters.txt'),[';FFMETADATA1','title=XC 码头“11·4”裂解碳九泄漏事件 · 三维教学复原',
  'comment=依据公开调查通报与监测记录制作，几何和油污路径为教学示意。',...chapters].join('\n')+'\n');
function run(args) {
  const r=spawnSync(ffmpeg,['-nostdin','-hide_banner','-nostats','-y',...args],{cwd:work,encoding:'utf8',windowsHide:true});
  if(r.error||r.status)throw r.error||new Error(r.stderr.slice(-1300));
  return r.stderr;
}
const output='quangang-1104.mp4';
const mux=run(['-f','concat','-safe','1','-i','cuts.txt','-i','mix.wav','-f','ffmetadata','-i','chapters.txt',
  '-map','0:v:0','-map','1:a:0','-map_metadata','2','-map_chapters','2','-metadata:s:a:0','language=zho',
  '-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart',output]);
assert.doesNotMatch(mux,/non-monotonous|invalid data|corrupt/i);
const verified=run(['-xerror','-threads','3','-i',output,'-map','0:v:0','-map','0:a:0','-f','null','-']);
fs.writeFileSync(path.join(work,'verified-film.log'),verified);
assert.match(verified,/Duration: 00:02:50\.0[0-5]/);
assert.match(verified,/1920x1080.*25 fps/);
assert.match(verified,/Audio: aac.*48000 Hz, stereo/);
assert.match(verified,/frame=\s*4250\b/);
// The null output also lists its copied metadata. Inspect the input only.
const source=verified.split('Stream mapping:')[0];
const actual=Array.from(source.matchAll(/Chapter #0:\d+: start ([.\d]+), end ([.\d]+)/g),m=>[+m[1],+m[2]]);
assert.deepEqual(actual,timeline.chapters.map((c,i)=>[c.time,timeline.chapters[i+1]?.time??timeline.duration]));
for(const {label} of timeline.chapters)assert.ok(source.includes(label),'Missing chapter '+label);
console.log('Verified all 4250 frames, 1920x1080, 25 fps, 170 s, stereo AAC, 8 chapters.',fs.statSync(path.join(work,output)).size,'bytes');
