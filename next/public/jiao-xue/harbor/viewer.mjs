import {buildWorld} from './world.mjs';
import {shapeFor,tearU} from './incident.mjs';
import {references,site,feed,pumpAt} from './layout.mjs';
import {views} from './director.mjs';

const canvas=document.querySelector('canvas'),pins=document.querySelector('#pins');
const hint=document.querySelector('#comparison'),initial=document.querySelector('#initial'),change=document.querySelector('#change');
const route=document.querySelector('#route'),routeShadow=document.querySelector('#routeShadow'),credit=document.querySelector('#credit');
const residential={village:'XC 村',south:'SX 村',west:'FQ 村'};
const base=shapeFor(.28);
const channel='qg-harbor-v2';
function send(type,detail={}){
  if(parent!==window)parent.postMessage({channel,type,...detail},location.origin);
}
const zero=()=>({yaw:0,pitch:0,zoom:1});
let world,state={t:6,camera:'auto',mode:'explore',labels:true,comparison:'both'},pose=zero();
let frame=0,lastCamera='',done=false,first=true;
const markers=new Map();
const limit=(a,b,v)=>Math.max(a,Math.min(b,v));
const automatic=t=>t<8?'bay':t<17?'ship':t<21?'crane':t<23.8?'haul':t<26?'tie':t<28.8?'pump':t<48?'side':t<54?'connection':
  t<59.72?'leak':t<61.64?'flow':t<64.48?'watch':t<66.36?'pump':t<68.64?'valve':t<76?'flow':t<86?'ship':
  t<99?'spill':t<105?'farm':t<136?'villages':t<140?'farm':t<145?'recovery':t<150?'farm':t<156?'truck':'bay';

function hotspots(view,f){
  const {shape,s}=f;
  const hose=shape.at(tearU),valve=[-7.83,9,0],dock=[-3.65,7.8,.24],ship=[4.48,7.53+s.vessel,.24];
  const carrier=[11.65+s.approach*45,s.vessel+6,32*s.approach];
  const normal=s.t>=16.99;
  if(state.mode==='locate'){
    return [
      ['xiaocuoVillage','XC 村',references.village],
      ['shangxi','SX 村',references.south],
      ['fengqian','FQ 村',references.west],
      ['donggangWharf','码头水域',references.wharf],
      ['xiaocuoAquaculture','养殖水域',references.raft],
    ];
  }
  if(state.mode==='survey'){
    return [['shore','A',dock,'岸侧法兰'],['hose','B',hose,'软管管壁'],
      ['ship','C',ship,'船侧法兰'],['valve','D',valve,'岸侧阀组']];
  }
  // Timeline exercises have no answer-bearing annotations.
  if(state.mode==='order')return [];
  if(view==='bay')return [['pier','XC 码头',[0,7,0],'ship'],['yard','岸上罐区',site(408,425,26),'yard'],
    ['fish','养殖水域',[230,1,-514],'farm'],['village','XC 村',references.village,'village']];
  if(view==='yard')return [['tanks','储罐',site(408,425,26),'yard'],['pump','装船泵',pumpAt(-1,.7,0),'pump'],
    ['bridge','输送管廊',site(422.5,402,7.72),'bridge']];
  if(view==='pump')return [['pump',s.t<26?'待启动':s.t<64.65?'泵已启动':s.flow>.04?'正在停泵':'已停泵',pumpAt(-2.48,.61,0),'yard'],
    ['gauge','状态示意',pumpAt(.14,1.2,.53),'pump']];
  if(view==='bridge')return [['yard','罐区方向',site(456,338,7),'yard'],
    ['bridge','引桥管线',[-225,7,86.48],'bridge'],['pier','装船泊位',[-11.75,7,0],'ship']];
  if(view==='ship')return [['vessel','油轮',carrier,normal?'side':'ship'],['pier','装船泊位',[-6.2,11,-23],'crane'],
    ...(normal?[['hose','船岸软管',hose,'side']]:[])];
  if(view==='crane')return [['crane','码头吊机',[-6.2,10.4,-23],'crane']];
  if(view==='haul')return [['ropes','人工系固',[-3.93,8.8,.24],'tie']];
  if(view==='tie')return [['ropes','绳索',shape.at(.073),'side'],['shore','法兰',dock,'tie']];
  if(view==='side'||view==='connection')return normal?[
    ['shore','岸端',dock,'tie'],['hose','软管',hose,'leak'],['ship','船端',ship,'connection'],
    ['valve','阀组',valve,'valve']]:[];
  if(view==='watch')return [['report','作业人员',[-2.85,6.9,2],'watch'],['hose','裂口',hose,'leak']];
  if(view==='leak'||view==='flow')return normal?[
    ['hose',s.t<56.84?'软管管壁':s.t<72.32?'管壁破裂':'已停止外泄',hose,'side']]:[];
  if(view==='valve')return [['valve','岸侧阀组',valve,'side']];
  if(view==='villages')return [['village','XC 村',references.village,'village'],['south','SX 村',references.south,'south'],
    ['west','FQ 村',references.west,'west'],['pier','码头',[0,6,0],'ship']];
  if(Object.hasOwn(residential,view))return [[view,residential[view],references[view],'villages']];
  if(view==='spill')return [['pier','XC 码头',[0,6,0],'ship'],['fish','养殖渔排',[230,1,-514],'farm']];
  if(view==='farm')return [['fish','养殖渔排',[230,.8,-514],s.t>122&&s.t<155?'recovery':'spill']];
  if(view==='recovery')return [['pad','吸油毡',[230.8,s.water+.1,-513.1],'farm']];
  if(view==='truck')return [['waste','废物转运',[-465,5.82,317],'bay']];
  return [];
}

function overlay(f,view,width,height){
  const project=worldPoint=>{
    const p=f.project(worldPoint);
    return {x:p.x*width/f.width,y:p.y*height/f.height,inFront:p.inFront,visible:p.visible};
  };
  const survey=state.mode==='survey';
  const drawGuide=state.labels&&['side','connection'].includes(view)&&state.t>=29&&state.t<=52;
  const drawRoute=state.labels&&['bay','yard','bridge'].includes(view);
  credit.hidden=!['bay','yard','bridge','villages','village','south','west','spill'].includes(view);
  document.body.classList.toggle('aerial',!credit.hidden);
  if(drawRoute){
    // Clip the polyline at the near plane if the user orbits behind an end
    // point. SVG clips against the viewport, including partly visible edges.
    const line=feed.map(project);
    const path=line.map((p,i)=>!p.inFront?'':((i&&line[i-1].inFront?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2))).join(' ');
    route.setAttribute('d',path);routeShadow.setAttribute('d',path);
    route.classList.toggle('flow',f.s.flow>0);
    route.style.strokeDashoffset=String(-state.t*58);
    hint.textContent=f.s.flow>0?'装船输送方向 · 示意':'装船管线 · 走向示意';
  }else{
    route.removeAttribute('d');routeShadow.removeAttribute('d');
  }
  if(drawGuide){
    const path=Array.from({length:41},(_,i)=>project(base.at(i/40)));
    const start=path[40],end=project(f.shape.at(1)),dx=35;
    const pen=p=>p.x.toFixed(2)+' '+p.y.toFixed(2);
    initial.setAttribute('d','M'+path.map(pen).join(' L'));
    const x=start.x+dx,y=end.y;
    change.setAttribute('d',y-start.y<9?'':'M'+pen(start)+' H'+x+' V'+y+' L'+(x-6)+' '+(y-7)+' M'+x+' '+y+' l6 -7');
    hint.textContent='虚线为初始管形  ·  '+(f.shape.sag<.04?'软管绷紧':'管身仍有弯曲');
  }else{
    initial.removeAttribute('d');change.removeAttribute('d');
  }
  if(state.labels&&Object.hasOwn(residential,view))hint.textContent='村落位置参照 · 未标定采样坐标';
  hint.hidden=!drawGuide&&!drawRoute&&!(state.labels&&Object.hasOwn(residential,view));
  const seen=new Set(),boxes=[];
  if(state.labels)for(const [key,title,at,target] of hotspots(view,f)){
    const q=project(at);
    if(!q.visible||q.x<17||q.x>width-17||q.y<8||q.y>height-12)continue;
    const W=survey?35:title.length*14+20,H=survey?36:29;
    const left=q.x-W*.5;
    if(left<0||left+W>width)continue;
    let down=q.y<64;
    const overlap=y=>boxes.some(r=>left<r.x+r.w+3&&left+W+3>r.x&&y<r.y+r.h+3&&y+H+3>r.y);
    if(!down&&overlap(q.y-20-H))down=true;
    if(down&&(q.y+20+H>=height||overlap(q.y+20)))continue;
    boxes.push({x:left,y:down?q.y+20:q.y-20-H,w:W,h:H});
    seen.add(key);
    let pin=markers.get(key);
    if(!pin){
      pin=document.createElement('button');pin.type='button';
      pin.addEventListener('click',()=>send('marker',{key,target:pin.dataset.target}));
      markers.set(key,pin);pins.append(pin);
    }
    pin.textContent=title;pin.dataset.target=target||'';
    pin.className=(down?'down ':'')+(survey?'part':'');
    if(survey){
      pin.setAttribute('aria-label',title+' '+target);
      pin.setAttribute('aria-pressed',String(key===state.selected));
    }else if(state.mode==='locate'){
      pin.setAttribute('aria-label',title+'地理参照');
      pin.setAttribute('aria-pressed',String(state.selected?.split(',').includes(key)||false));
    }else{pin.setAttribute('aria-label',title);pin.removeAttribute('aria-pressed');}
    pin.style.left=q.x+'px';pin.style.top=q.y+'px';
  }
  for(const [key,pin] of markers)if(!seen.has(key)){pin.remove();markers.delete(key);}
}

function fail(){
  if(!done){send('fallback');done=true;}
}
function invalidate(){
  if(frame||!world||done)return;
  frame=requestAnimationFrame(()=>{
    frame=0;
    try{
      if(done||!innerWidth||!innerHeight)return;
      const scale=Math.min(devicePixelRatio||1,1.6,1550/innerWidth,930/innerHeight);
      const width=Math.max(1,Math.round(innerWidth*scale)),height=Math.max(1,Math.round(innerHeight*scale));
      world.resize(width,height);
      const view=Object.hasOwn(views,state.camera)?state.camera:automatic(state.t);
      if(view!==lastCamera){pose=zero();lastCamera=view;}
      const f=world.render(state.t,view,pose,state.comparison);
      overlay(f,view,innerWidth,innerHeight);
      if(first){first=false;send('ready');}
    }catch(err){console.error('港区模型绘制失败',err);fail();}
  });
}
function zoom(factor){
  pose.zoom=limit(.39,2.72,pose.zoom*factor);invalidate();
}
function orbit(dx,dy){
  pose.yaw+=dx;
  // Preserve a recoverable view of the connection between ship and pier.
  if(['side','connection','watch','flow'].includes(lastCamera))pose.yaw=limit(-1.24,1.24,pose.yaw);
  pose.pitch=limit(-1.12,1.46,pose.pitch+dy);invalidate();
}
const touches=new Map();
const gap=()=>{
  const [a,b]=[...touches.values()];return b?Math.hypot(a[0]-b[0],a[1]-b[1]):0;
};
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY]);
});
canvas.addEventListener('pointermove',e=>{
  if(!touches.has(e.pointerId))return;
  const last=touches.get(e.pointerId),old=gap();touches.set(e.pointerId,[e.clientX,e.clientY]);
  if(old>0&&gap()>1)zoom(old/gap());
  else orbit((last[0]-e.clientX)*.005,(e.clientY-last[1])*.0043);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>touches.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return;
  e.preventDefault();zoom(Math.exp(limit(-.24,.24,e.deltaY*.0013)));
},{passive:false});
canvas.addEventListener('keydown',e=>{
  if(e.key==='Home')pose=zero();
  else if(e.key==='+'||e.key==='=')zoom(.84);
  else if(e.key==='-')zoom(1.18);
  else if(e.key.startsWith('Arrow'))orbit(({ArrowLeft:-.12,ArrowRight:.12})[e.key]||0,({ArrowUp:.09,ArrowDown:-.09})[e.key]||0);
  else return;
  e.preventDefault();invalidate();
});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail();});
window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.channel!==channel)return;
  const msg=e.data;
  if(msg.type==='state'&&Number.isFinite(msg.t)){
    state={...msg,t:limit(0,169.96,msg.t)};
    if(msg.reset)pose=zero();
  }else if(msg.type==='reset')pose=zero();
  else if(msg.type==='zoom')zoom(msg.in?.82:1.22);
  else return;
  invalidate();
});
window.addEventListener('resize',invalidate);
window.addEventListener('pagehide',()=>{
  done=true;cancelAnimationFrame(frame);world?.dispose();
},{once:true});
send('init');
try{
  world=await buildWorld(canvas,true);
  if(done)world.dispose();else invalidate();
}catch(err){console.error('港区三维模型不可用',err);fail();}
