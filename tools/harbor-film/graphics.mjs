import {captions} from './script.mjs';
import {clamp,lerp,ease,PI} from './geometry.mjs';
import {shapeFor,tearU} from './incident.mjs';
import {references,feed,pumpAt} from './layout.mjs';

const white='#fcfbf4',gold='#ffd070',teal='#69ede4',red='#ff8965',quiet='#cfdfdf',ink='#061b29';
const w=1920,h=1080,initial=shapeFor(.28);
const day=(date,time)=>date+'     '+time;
// Project baseline and live shape from the same camera for the four
// teaching plates on computers that cannot initialise WebGL.
export function drawComparison(c,f) {
  const sw=f.width/1152;
  const lens=p=>{const q=f.project(p);return [q.x,q.y];};
  const base=Array.from({length:81},(_,i)=>lens(initial.at(i/80)));
  function trace(points,stroke,weight,dash=[]){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.setLineDash(dash.map(v=>v*sw));
    c.strokeStyle=stroke;c.lineWidth=weight*sw;c.stroke();
  }
  c.save();c.lineCap='round';c.lineJoin='round';
  trace(base,ink,5,[8,7]);trace(base,'#fff0be',2.4,[8,7]);
  const [a,b]=base[80],[x,y]=lens(f.shape.at(1));
  const w=x+53*sw;
  if(y-b>=10*sw){
    const arrow=[[a,b],[w,b],[w,y],[w-9*sw,y-13*sw],[w,y],[w+9*sw,y-13*sw]];
    trace(arrow,ink,6);trace(arrow,teal,3);
  }
  c.restore();
}
function clock(t){
  if(t<8)return '2018 年 11 月';
  if(t<17)return day('11 月 3 日','16:00 许');
  if(t<26)return day('11 月 3 日','18:30 左右');
  if(t<32)return day('11 月 3 日','19:12');
  if(t<48)return day('11 月 4 日','凌晨');
  if(t>=61.64&&t<63)return '约 15 分钟后';
  if(t<63)return day('11 月 4 日','00:58 许');
  if(t<72.32)return day('11 月 4 日','01:13');
  if(t<86)return day('11 月 4 日','01:21');
  if(t<114)return '11 月 4 日';
  if(t<128)return day('11 月 4 日',t<122.37?'12:00':'16:00');
  if(t<136)return '11 月 5 日起';
  if(t<156)return '清污期间';
  if(t<160)return '11 月 14 日';
  return '11 月 27 日';
}
export function draw(c,f,timeline){
  const {s,shape,hit,shot}=f,{t}=s;
  c.save();c.scale(f.width/w,f.height/h);c.lineCap='round';c.lineJoin='round';
  const chapter=timeline.chapters.findLastIndex(x=>x.time<=t);
  function project(p){
    const q=f.project(p);return [q.x*w/f.width,q.y*h/f.height,q.visible];
  }
  function fade(alpha,fn){
    if(alpha<=0)return;
    c.save();c.globalAlpha*=clamp(alpha);fn();c.restore();
  }
  const show=(start,end,fn,r=.34)=>fade(ease(start,start+r,t)*(1-ease(end-r,end,t)),fn);
  function rect(x,y,W,H,col,r=0){
    c.fillStyle=col;c.beginPath();c.roundRect(x,y,W,H,r);c.fill();
  }
  function gradient(x,y,X,Y,colors){
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach(([i,col])=>g.addColorStop(i,col));
    rect(0,0,w,h,g);
  }
  const shade=(width=1000,alpha='dc')=>gradient(0,0,width,0,[[0,ink+alpha],[.55,ink+'ad'],[1,ink+'00']]);
  function font(size,bold){
    c.font=(bold?'bold ':'')+size+'px "Microsoft YaHei","PingFang SC",sans-serif';
    c.textBaseline='middle';
  }
  function label(text,x,y,size=36,color=white,strong=true,align='left',shadow=true){
    font(size,strong);c.textAlign=align;c.fillStyle=color;
    if(shadow){
      c.save();c.shadowColor='#00111bd9';c.shadowOffsetY=size*f.width/40000;c.shadowBlur=size*f.width/9000;
      c.fillText(text,x,y);c.restore();
    }else c.fillText(text,x,y);
  }
  function line(points,color,width=3,dash=[]){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([]);
  }
  function ring(x,y,r,color,filled=false,width=3){
    c.beginPath();c.arc(x,y,r,0,2*PI);
    if(filled){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  function pinpoint(x,y,color=gold,pulse=true){
    if(pulse){
      const phase=(t*.71)%1;
      fade(1-phase,()=>ring(x,y,20+phase*44,color,false,3.8));
    }
    ring(x,y,17,ink+'cd',true);ring(x,y,16,color,false,3.2);ring(x,y,7,color,true);
  }
  function tag(text,cx,cy,color=gold,size=35){
    font(size,true);const W=Math.ceil(c.measureText(text).width)+54;
    const X=Math.max(48+W/2,Math.min(w-48-W/2,cx));
    const Y=Math.max(151,Math.min(865,cy));
    rect(X-W/2,Y-35,W,70,'#061c2dee',6);
    rect(X-W/2,Y-32,5,64,color,2);
    label(text,X+3,Y,size,color,true,'center',false);
  }
  function point(world,x,y,text,color=gold,size=35,pulse=true){
    const [u,v,visible]=project(world);
    if(!visible)return;
    const pts=[[u,v],[x+(u-x)*.22,y],[x,y]];
    line(pts,'#0024389e',6.6);line(pts,color,2.9);
    pinpoint(u,v,color,pulse);
    tag(text,x,y,color,size);
  }
  function arrow(a,b,color=gold,width=5){
    const len=Math.hypot(a[0]-b[0],a[1]-b[1]);if(len<11)return;
    const d=Math.atan2(b[1]-a[1],b[0]-a[0]),tip=Math.min(23,len*.46);
    const pt=r=>[b[0]-Math.cos(d+r)*tip,b[1]-Math.sin(d+r)*tip];
    const head=[pt(.54),b,pt(-.54)];
    for(const pts of [[a,b],head]){
      line(pts,'#041820ad',width+4);line(pts,color,width);
    }
  }
  function metric(x,y,brow,value,unit,detail,color=gold){
    rect(x,y,6,195,color);
    label(brow,x+33,y+18,31,color);
    label(value,x+30,y+99,84,white);
    font(84,true);const after=c.measureText(value).width;
    label(unit,x+50+after,y+118,34,white);
    label(detail,x+34,y+177,30,quiet,false);
  }
  function credit(str){label(str,89,887,25,quiet,false);}
  function top(){
    gradient(0,0,0,228,[[0,'#031629d9'],[.55,'#03172676'],[1,'#06172500']]);
    const prefix=String(chapter+1).padStart(2,'0');
    rect(84,63,7,57,gold,3);label(prefix,111,90,43,gold);
    label(timeline.chapters[chapter].label,195,90,44);
    label(clock(t),1833,79,42,white,true,'right');
    const desc=t>=21&&t<26?'作业动作示意':shot.mode==='pump'?'泵组与仪表状态示意':t>=32&&t<48?'相对高度示意  ·  非实测潮差':t>=86&&t<105?'油膜路径示意  ·  非实测边界':
      t>=105&&t<114?'村落参照位置  ·  非采样坐标':t>=136&&t<156?'作业场景示意':'三维教学复原  ·  时间压缩';
    label(desc,1832,138,27,quiet,false,'right');
  }
  function lower(){
    const row=captions.find(([a,b])=>t>=a&&t<b);
    if(!row)return;
    const [a,b,line]=row;
    fade(Math.min(ease(a,a+.09,t),1-ease(b-.09,b,t)),()=>{
      gradient(0,852,0,h,[[0,ink+'00'],[.53,'#03132197'],[1,'#021521e5']]);
      font(48,true);const size=Math.min(48,48*1714/c.measureText(line).width);
      c.save();font(size,true);c.strokeStyle='#031728ba';c.lineWidth=5;c.textAlign='center';
      c.strokeText(line,960,970);c.restore();
      label(line,960,970,size,white,true,'center');
    });
  }
  if(t<4.8){
    shade(1140,'ee');
    const u=ease(0,.95,t);
    fade(.38+u*.62,()=>{
      const x=97-22*(1-u);
      rect(x,301,86,7,gold);
      label('化工安全环保与HSE     /     事故复原',x,366,33,gold);
      label('“11·4” 裂解碳九',x-36,498,96,white);
      label('泄漏事件',x,617,96,white);
      label('福建省  ·  QG 区     /     2018 年 11 月',x+3,750,39,quiet,false);
    });
    show(.42,4.8,()=>point([0,7,0],1390,428,'XC 码头',gold,42));
    label('三维教学复原',1833,88,30,white,true,'right');
    credit('港区影像参照   Esri  ·  Maxar  ·  Earthstar Geographics  ·  GIS User Community');
  }
  if(t>=4.8&&t<8){
    show(4.8,8,()=>{
      const route=feed.map(project),progress=ease(4.93,7.1,t);
      const lengths=route.map(([x,y],i)=>i?Math.hypot(x-route[i-1][0],y-route[i-1][1]):0);
      let remaining=lengths.reduce((a,b)=>a+b,0)*progress;
      const revealed=[route[0]];
      for(let j=1;j<route.length&&remaining>0;j++){
        const fraction=Math.min(1,remaining/Math.max(.001,lengths[j]));
        revealed.push([lerp(route[j-1][0],route[j][0],fraction),lerp(route[j-1][1],route[j][1],fraction)]);
        remaining-=lengths[j];
      }
      line(revealed,'#032637bc',8);line(revealed,gold,4.6);
      point(feed[0],270,366,'岸上罐区');
    });
    show(5.13,8,()=>point([-232,7,87],817,729,'输送管廊',teal));
    show(5.49,8,()=>point([0,8,2],1407,337,'装船泊位',gold,38));
  }
  if(t>=8&&t<17){
    show(8,16.84,()=>point([11.65+45*s.approach,8,32*s.approach+4],370,692,'进泊油轮',gold,38));
    show(9.22,16.84,()=>point([-6.2,10,-23],1490,351,'XC 码头',teal,38));
  }
  if(t>=17&&t<21){
    show(17.02,20.99,()=>point([-6.2,10.4,-23],1501,370,'吊机故障停用',red,38));
  }
  if(t>=21&&t<26){
    show(21,23.8,()=>point([-3.93,8.8,.24],1329,272,'人工系固',gold,39),.19);
    show(23.8,26,()=>point(shape.at(.073),1338,267,'绳索系固',gold,39),.23);
    show(23.85,26,()=>point([-3.65,7.8,.23],452,733,'岸侧法兰',teal,35,false),.2);
  }
  if(t>=26&&t<28.8){
    show(26,28.78,()=>point(pumpAt(-2.49,.56,.38),482,277,'装船泵启动',teal,38),.21);
  }
  if(t>=28.8&&t<32){
    show(28.8,32,()=>point(shape.at(.42),1248,276,'输送方向',gold,37));
    show(29.15,32,()=>point(shape.at(.927),1523,759,'船侧接头',teal,36,false));
  }
  if(t>=32&&t<48){
    // The original curve is reprojected at the current frame's camera pose,
    // so the comparison never drifts as the camera moves.
    const p=project(shape.at(1)),q=project(initial.at(1));
    const a=project([.62,.28,-6.5]),b=project([.62,s.water,-6.5]);
    show(32,47.96,()=>{
      const guide=Array.from({length:65},(_,j)=>project(initial.at(j/64)));
      line(guide,'#17233188',7,[13,13]);line(guide,'#f7fcfaba',3.8,[13,13]);
      const [ax,ay]=project(shape.at(0));
      line([[ax-176,ay],[ax-24,ay]],'#ffce72bc',3.5,[15,9]);
      point(shape.at(0),363,536,'岸端固定',gold,36,false);
      line([[a[0]-80,a[1]],[a[0]+104,a[1]]],white,2.8,[11,9]);
      line([[b[0]-80,b[1]],[b[0]+104,b[1]]],teal,4);
      arrow([a[0],a[1]],[b[0],b[1]],teal);
      tag('退潮',a[0]-178,(a[1]+b[1])*.5,teal,34);
    });
    show(35.97,47.96,()=>{
      line([[q[0],q[1]],[q[0]+188,q[1]]],white,3.5,[14,10]);
      line([[p[0],p[1]],[p[0]+188,p[1]]],gold,3);
      arrow([q[0]+111,q[1]],[p[0]+111,p[1]],gold);
      pinpoint(p[0],p[1],gold,false);
      tag('船端下移',p[0]+283,(p[1]+q[1])*.5,gold,35);
    });
    show(39,44.22,()=>point(initial.at(.46),961,222,'虚线为装船初期管形',white,32,false));
    show(44.35,47.92,()=>{
      const middle=project(shape.at(.49));
      for(const d of [-1,1])arrow([middle[0]+d*57,middle[1]+d*18-71],[middle[0]+d*179,middle[1]+d*61-71],red,6);
      tag('弯曲余量耗尽',967,199,red,38);
    });
  }
  if(t>=48&&t<54){
    show(48.1,53.93,()=>point(shape.at(.073),383,628,'岸侧绳索',gold));
    show(48.77,53.93,()=>point(shape.at(.927),1491,325,'船侧绳索',gold));
    show(49.2,53.93,()=>point(shape.at(.49),925,739,'软管受拉绷紧',red,40));
  }
  if(t>=54&&t<59.72){
    show(54.04,56.77,()=>point(shape.at(tearU),1412,300,'软管管壁',gold,39));
    const torn=shape.at(tearU);torn.z=.205;torn.y-=.075;
    show(56.85,59.71,()=>point(torn,1453,320,'管壁破裂',red,43),.13);
  }
  if(t>=59.72&&t<61.64){
    show(59.72,61.64,()=>point(hit,1367,574,'泄漏入海',red,37),.16);
  }
  if(t>=61.64&&t<64.48){
    show(62.18,64.48,()=>{
      tag('距开始泄漏约 15 分钟',721,751,gold,36);
      if(t>=63)point(shape.at(tearU),1525,714,'发现泄漏',red,37);
    },.22);
  }
  if(t>=64.48&&t<66.36){
    show(64.48,66.36,()=>point(pumpAt(-2.49,.56,.38),467,280,'停止装船泵',gold,39),.14);
  }
  if(t>=66.36&&t<68.64){
    show(66.36,68.64,()=>{
      point([-7.83,9.08,.331],1456,448,'关闭阀门',gold,39);
      const p=project([-7.83,9.13,0]);
      const phase=-s.valve*5.6;
      const track=Array.from({length:38},(_,j)=>[p[0]+193*Math.cos(phase+j*.114),p[1]+86*Math.sin(phase+j*.114)]);
      line(track,teal,4);arrow(track[3],track[0],teal,4);
    },.26);
  }
  if(t>=68.64&&t<76){
    show(68.64,72.29,()=>point([.54,2.74,2.31],418,494,'外泄逐渐减弱',gold,38));
    show(72.31,75.96,()=>point(shape.at(tearU),1443,404,'停止外泄',teal,40));
  }

  if(t>=76&&t<86){
    show(76,86,()=>{
      rect(94,621,1732,232,'#041b2af0',10);
      const x0=215,x1=1183,y=744,m=x0+(x1-x0)*15/23,end=x0+(x1-x0)*ease(76.27,79.38,t);
      line([[x0,y],[x1,y]],'#869f9f',5);
      line([[x0,y],[Math.min(end,m),y]],red,8);
      if(end>m)line([[m,y],[end,y]],gold,8);
      for(const [x,k,at,color] of [[x0,'开始泄漏','00:58',red],[m,'发现、停泵关阀','01:13',gold],[x1,'停止外泄','01:21',teal]]){
        ring(x,y,13,ink,true);ring(x,y,11,color,true);
        label(at,x,y-55,40,white,true,'center');
        label(k,x,y+57,31,color,true,'center');
      }
      label('15 分钟',(x0+m)/2,y-30,31,quiet,false,'center');
      label('8 分钟',(m+x1)/2,y-30,31,quiet,false,'center');
      rect(1345,663,2,152,'#99b9be66');
      if(t<79.35){
        label('开始至止漏',1596,690,30,quiet,true,'center');
        label('约 23 分钟',1596,769,64,gold,true,'center');
      }else{
        label('调查核定泄漏量',1591,690,30,quiet,true,'center');
        label('69.1 吨',1591,770,69,gold,true,'center');
      }
    });
    show(82.05,85.97,()=>tag('初报 6.97 吨有误',1491,475,red,35));
  }
  if(t>=86&&t<93){
    show(86.02,89.98,()=>point([37,s.water,9],1430,399,'围油栏示意',gold,37));
    show(89.25,93,()=>point([39,s.water,-163],643,426,'海面油膜',red,39));
  }
  if(t>=93&&t<99){
    show(93,99,()=>point([230,s.water+.62,-515],1441,324,'养殖渔排',gold,41));
    show(94,99,()=>point([171,s.water,-408],426,700,'油污漂移方向',red,35));
  }
  if(t>=99&&t<105){
    show(99.22,104.88,()=>point([230,.04,-508],1413,332,'养殖水域',gold,40));
  }
  if(t>=105&&t<114){
    show(105,114,()=>point([0,6,0],1602,747,'泄漏源',red,36));
    show(105.45,114,()=>point(references.village,1046,304,'XC 村',gold,39));
    show(106.4,114,()=>point(references.south,879,699,'SX 村',gold,39));
    show(107.27,114,()=>point(references.west,268,312,'FQ 村',gold,39));
    show(110.28,114,()=>{
      rect(1266,282,550,154,'#051b2de8',5);rect(1266,282,6,154,teal);
      label('另设 1 个对照点',1300,330,41,teal);
      label('通报未给出精确坐标',1300,393,30,quiet,false);
    });
  }
  if(t>=114&&t<128){
    show(114,128,()=>{
      const x=1063,y=270;
      rect(x,y,752,532,'#031d2df0',10);rect(x,y,7,532,teal);
      label('下风向空气中的挥发性有机物',x+48,y+70,40,white);
      label('11 月 4 日   /   报告记录值   mg/m³',x+49,y+136,30,quiet,false);
      line([[x+49,y+185],[x+697,y+185]],'#4a6573',2);
      const bar=(time,str,start,amount,offset,col)=>{
        const A=x+52,B=y+offset;
        label(time,A,B,37,quiet);
        const fraction=ease(start,start+.95,t);
        rect(A,B+50,642,24,'#ffffff20',3);
        rect(A,B+50,642*fraction*amount/14.9,24,col,3);
        if(t>=start-.2)fade(ease(start-.2,start+.2,t),()=>label(str,x+697,B-4,52,col,true,'right'));
      };
      bar('12:00   最高值','14.9',117.18,14.9,253,gold);
      if(t>122.12)bar('16:00','0.429',122.45,.429,406,teal);
    },.5);
  }
  if(t>=128&&t<136){
    show(128,136,()=>{
      shade(1162,'ec');
      label('11 月 5 日起',104,385,38,teal);
      label('空气监测值维持低位',102,491,64);
      label('三个村落与对照点无明显差异',106,588,40,quiet,false);
      show(131.72,136,()=>{
        rect(109,691,79,6,gold);
        label('海水状况仍需水样证据',106,755,45,gold);
      });
    });
  }
  if(t>=136&&t<140){
    const travel=ease(96,151,t);
    show(136,140,()=>point([425-227*travel,s.water+2,-455-42*travel],486,396,'清污作业船',gold));
  }
  if(t>=140&&t<145){
    show(140,145,()=>point([231.15-.828*ease(140,144.7,t),s.water+.04,-513.03],621,658,'吸油毡',gold));
  }
  if(t>=145&&t<150){
    show(145,150,()=>{
      shade(866);
      metric(106,309,'累计清理渔排','6,615','格','逐格清理网箱及附着物');
      metric(106,594,'累计清理岸滩','4','公里','沿岸清除残留油污',teal);
    });
  }
  if(t>=150&&t<156){
    show(150,156,()=>{
      rect(1247,258,555,309,'#051d2eed',8);
      metric(1282,307,'清污产生的危险废物','102.36','吨','含废吸油毡、废围油栏等');
    });
  }
  if(t>=156&&t<163){
    show(156,163,()=>{
      shade(1078);
      const row=(y,title,date,color)=>{
        ring(121,y+36,10,color,true);
        label(date,172,y,34,color);
        label(title,169,y+82,51);
      };
      line([[121,378],[121,668]],'#95cace91',3);
      row(343,'残留油污清理完毕','11 月 14 日',gold);
      show(159.94,163,()=>row(627,'终止应急响应','11 月 27 日',teal));
    });
  }
  if(t>=163){
    rect(0,0,w,h,'#041b29af');shade(1461);
    label('“11·4” 裂解碳九泄漏事件    /    复盘',94,149,37,gold);
    const rows=[['01','两端系固','退潮与吃水加深，船岸高差增大。'],
      ['02','管壁受拉破裂','从开始泄漏到停止外泄，约 23 分钟。'],
      ['03','分介质取证','空气监测结果与海上清污进度须分别判断。']];
    rows.forEach(([id,title,body],i)=>{
      const y=306+i*156;
      const a=ease(163.05+i*.31,163.56+i*.31,t);
      fade(a,()=>{
        label(id,102,y,47,teal);
        label(title,211,y,57,white);
        label(body,716,y,40,quiet,false);
        line([[102,y+76],[1794,y+76]],'#bad8dc48',2);
      });
    });
    label('依据公开调查通报、事故经过及环境监测记录制作    /    地名已缩写，机位、设备尺寸与油膜形态为教学示意',105,772,29,quiet,false);
    label('影像参照    Esri  ·  Maxar  ·  Earthstar Geographics  ·  GIS User Community',105,831,27,quiet,false);
  }
  if(t>=4.8&&t<163)top();
  lower();
  if(t>169.6)fade(ease(169.6,170,t),()=>rect(0,0,w,h,'#041827'));
  c.restore();
}
