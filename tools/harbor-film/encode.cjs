// Encode the optional resumable sequence created by capture.cjs frames.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {duration}=require('../../local/harbor-timeline.json');
const work=path.resolve(process.env.QG_WORK||path.join(__dirname,'../../.local/harbor-film'));
const folder=path.join(work,'frames');
const ffmpeg=process.env.FFMPEG||'ffmpeg';
const total=25*duration;
for(let i=0;i<total;i++){
  const file=path.join(folder,String(i).padStart(5,'0')+'.jpg');
  assert.ok(fs.statSync(file).size>1000,'Missing or incomplete frame '+i);
}
console.log('Encoding',total,'frames');
const command=spawnSync(ffmpeg,['-hide_banner','-nostdin','-nostats','-y','-v','error',
  '-progress','encoding.txt','-framerate','25','-start_number','0','-i','frames/%05d.jpg',
  '-frames:v',String(total),'-an','-c:v','libx264','-threads',process.env.QG_THREADS||'4',
  '-preset','veryfast','-crf',process.env.QG_CRF||'17',
  '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-maxrate','14M','-bufsize','24M','-g','50','-sc_threshold','0','-movflags','+faststart','continuous.mp4'
],{cwd:work,windowsHide:true,stdio:'inherit'});
if(command.error||command.status!==0)throw command.error||new Error('Encoder failed');
const finish=spawnSync(process.execPath,[path.join(__dirname,'finish.cjs'),'continuous'],{cwd:work,stdio:'inherit',windowsHide:true});
if(finish.error||finish.status!==0)throw finish.error||new Error('Verification failed');
