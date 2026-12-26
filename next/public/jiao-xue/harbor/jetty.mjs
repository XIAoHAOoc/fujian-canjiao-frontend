import {Kit,group,sign,deckLight,v,PI,TAU,flange,cable,wheel,steel,silver,cream,black,navy,rubber,red,orange,gold,blue,concrete,randomSource} from './geometry.mjs';
import {X,Z,wharfLine} from './layout.mjs';
const top=5.6;
function bridge(k,x,z,xx,zz,w,y,detail){
  const len=Math.hypot(xx-x,zz-z),yaw=Math.atan2(xx-x,zz-z);
  const point=(off,t,h)=>[x+Math.cos(yaw)*off+(xx-x)*t,h,z-Math.sin(yaw)*off+(zz-z)*t];
  k.box((x+xx)/2,y-.5,(z+zz)/2,w,1,len,concrete,yaw);
  const n=Math.ceil(len/17);
  for(let j=0;j<=n;j++){
    const t=j/n;
    for(let q of [-1,1]){
      const [a,,b]=point(q*w*.35,t,0);
      k.cyl(a,.2,b,.67,9,0x4a5452);k.cyl(a,1.4,b,.705,.98,0x645645);
    }
    k.box(...point(0,t,y-1),w+.2,.84,1.65,0x72746e,yaw);
    k.box(...point(0,t,y+.39),w*.83,.72,.52,steel,yaw);
  }
  for(let j=0;j<5;j++){
    const a=(j-2)*w*.135;
    k.rod(point(a,0,y+1.06),detail?wharfLine(j):point(a,1,y+1.06),detail?.235:w*.052,[0xe4cf9a,red,orange,steel,silver][j],'metal','post');
    if(detail)for(let i=1;i<n;i++)k.rod(point(a,(i-.009)/n,y+1.06),point(a,(i+.009)/n,y+1.06),w*.068,steel);
  }
  if(detail)for(const q of [-1,1])k.rail(point(w*.48*q,0,y),point(w*.48*q,1,y),1.21,gold,Math.ceil(len/4),.052);
}
function crane(parent,x,z){
  const g=group(parent,'停用的码头吊机',x,top,z),k=new Kit(g);
  k.cyl(0,.23,0,1.54,.46,0x595952,'base','drum');
  k.cyl(0,2.7,0,1.11,4.9,0xe0ad43,'base','drum');
  for(const h of [.49,.72,3.99,4.6,5.16])k.cyl(0,h,0,1.18,.16,0x3b4040,'metal','drum');
  k.box(0,6.1,-.3,2.8,2,4.45,0xdda22d);
  k.box(0,6.66,-2.48,2.9,2.55,1.22,0x586567);
  k.box(1.58,6.63,.12,1.15,2.15,1.75,0xe1a538);
  k.box(1.63,6.97,.16,1.13,1.05,1.8,0x243c45,0,'glass');
  k.box(1.64,7.82,.12,1.35,.23,2.13,0xe8b047);
  for(const n of [-1,1]){
    k.rod([n*.91,7,1],[n*.41,12.9,14],.28,0xf7b731,'base','post');
    k.rod([n*.8,6.4,-1.8],[n*.45,11.1,-1],.11,steel);
    k.rod([n*.45,11.1,-1],[n*.39,13.25,14.04],.039,black);
    k.rod([n*.87,6.2,1.3],[n*.72,9.8,7.7],.139,steel,'metal');
  }
  for(let n=0;n<11;n++){
    const z=1+1.18*n,y=7+.532*n,w=.9-.042*n;
    k.rod([-w,y,z],[w,y,z],.086,gold);k.rod([(-1)**n*w,y,z],[(-1)**(n+1)*(w-.04),y+.532,z+1.18],.074,gold);
  }
  k.box(0,13.06,14,.95,.7,1.11,gold);
  for(let q of [-1,1])k.cyl(q*.122,10.55,14,.027,4.96,black);
  k.box(0,8,14,.44,.73,.45,0xffbf23);k.part('ring',0,7.49,14,.23,.23,.23,steel,PI*.5);
  k.ladder(0,0,1.2,5);k.flush();
  sign(g,'停用',1.143,2.36,0,1.1,.58,PI*.5,'#a43d29','#fff9ea');
}
function facility(parent){
  const g=group(parent,'岸侧阀组'),k=new Kit(g);
  const y=7.8;
  // Main rigid land connection, with a handwheel spindle above the gate.
  for(const [a,b] of [[-11.6,-7.83],[-7.83,-3.45]]){
    k.rod([a,y,0],[b,y,0],.24,0xd4c9a7,'metal','drum');
    for(const q of [a+.44,b-.2])flange(k,q,y,0,.241);
  }
  for(let i=0;i<4;i++)k.rod([-5.65+i*.23,y,0],[-5.47+i*.23,y,0],.245,i%2===0?orange:0x171c20,'base','drum');
  for(const x of [-9.95,-6.79,-4.24]){
    k.box(x,top+.09,0,.87,.18,1.03,0x595e62);
    k.box(x,6.59,0,.37,1.78,.68,0x51626b);
    k.box(x,7.51,0,.8,.2,.83,steel);
    for(const z of [-.31,.31])k.cyl(x,7.75,z,.03,.82,steel,'metal');
    k.box(x,8.1,0,.147,.08,.68,steel);
  }
  k.ball(-7.83,y,0,.46,.46,.43,0x047765);
  k.cyl(-7.83,8.19,0,.39,.21,0x087360);
  flange(k,-7.83,8.34,0,.224,'y',0x117b6d);
  for(const q of [-1,1])k.rod([-7.83+q*.28,8.42,0],[-7.83+q*.108,8.88,0],.058,0x116151);
  k.cyl(-7.83,8.81,0,.065,1,silver,'metal');
  const valve=group(g,'岸阀手轮',-7.83,9.14,0),vk=new Kit(valve);
  wheel(vk,0,0,0,.43,0xcb3923);vk.flush();
  for(let j=0;j<3;j++){
    const z=-7-j*2.7;
    k.rod([-13,6.85,z],[-5,6.85,z],.216,silver,'metal','post');
    k.rod([-4.64,7.4,z],[-4.64,6.82,z],.22,silver,'metal','post');
    k.ball(-4.66,6.82,z,.254,.24,.251,silver);
    k.cyl(-4.64,8.23,z,.217,1.54,silver,'metal','post');
    flange(k,-4.64,8.97,z,.22,'y');
    k.cyl(-4.64,9.15,z,.4,.12,0x694b33);
    k.cyl(-8.2,6.04,z,.23,.85,steel);k.box(-8.2,6.57,z,.72,.19,1,steel);
  }
  for(let row=0;row<5;row++){
    const x=-11.75-row*1.35;
    const col=[0xcec4a8,red,0xd89222,steel,silver][row];
    k.rod([x,6.69,-64],wharfLine(row),.24,col,'metal','post');
    k.ball(...wharfLine(row),.246,.246,.246,col,'metal');
    for(let z=-59;z<=80;z+=14)k.rod([x,6.69,z],[x,6.69,z+.18],.413,0x6a6457,'metal','post');
  }
  k.rod([-11.75,6.69,0],[-11.75,y,0],.242,0xcec4a8,'metal','drum');
  k.ball(-11.75,y,0,.25,.246,.25,0xcec4a8);
  for(let i=-62;i<87;i+=5.5){
    k.box(-14.3,5.93,i,7.2,.55,.43,steel);
    k.box(-14.3,6.28,i,7.25,.16,.46,black);
  }
  for(const z of [-.54,.54]){
    k.box(-3.93,7.22,z,.19,3.23,.21,0x3d505b);
    k.box(-3.93,8.79,z,.3,.14,.29,steel);
  }
  k.rod([-3.93,8.8,-.59],[-3.93,8.8,.59],.085,steel);
  {
    k.box(-6.85,6.39,2.31,.08,1.54,.09,steel);k.box(-6.85,7.35,2.31,1.08,.97,.54,0xc8cabd);
    k.box(-6.85,7.52,2.594,.82,.36,.04,navy);
    k.rod([-6.98,7.08,2.60],[-6.98,7.08,2.72],.119,red);
  }
  k.flush();
  sign(g,'C9',-6.85,7.51,2.63,.7,.33,0,null,'#b7f7ec');
  sign(g,'C9   →',-5.97,y,.251,.76,.26,0,'#18675d','#f4ffea');
  return valve;
}
export function jetty(scene,low){
  const g=group(scene,'XC 码头 · 栈桥与船岸阀组'),k=new Kit(g,{low});
  bridge(k,X(456),Z(338),-12.3,Z(338),10,top,true);
  bridge(k,X(485),Z(338),X(487),Z(421),6,5.5,false);
  const remote=new Kit(g,{low:true,shadow:false});
  for(const [u,w,a,b] of [[454,436,536,460],[536,460,565,457],[565,457,561,409],[470,493,566,474],[566,474,577,541],[374,265,414,262]]){
    bridge(remote,X(u),Z(w),X(a),Z(b),8.6,5.48,false);
  }
  remote.flush();
  k.box(-11.9,4.8,0,20,1.6,184,concrete);
  for(let z=-90;z<92;z+=9){
    k.box(-11.9,3.61,z,20.2,1.12,1.65,0x787973);
    k.box(-11.9,top+.006,z,19.9,.018,.06,0x56554a);
    for(let x=-20.5;x<=-2.6;x+=5.75){
      k.cyl(x,-.35,z,.78,8,0x5d6060);k.cyl(x,.6,z,.81,1.8,0x4d4a40);
      k.cyl(x,-.48,z,.834,.37,0x574939);
    }
    k.box(-1.83,4.82,z,1.06,1.67,2.5,0x454b50);
    k.box(-1.11,2.18,z,.86,5.45,2.09,rubber);
    k.box(-.64,2.21,z,.2,5.5,2.16,0x283135);
    for(const s of [-1,1])k.rod([-1.97,5,z+s*1.86],[-.8,2.5,z+s*.76],.049,0x96927e);
    k.box(-1.11,4.94,z,.92,.19,2.11,gold);
    if(z%18===0 && z!==0){
      k.box(-3.48,top+.16,z,1.37,.32,1.44,rubber);
      k.cyl(-3.48,6.24,z,.35,.83,black);k.cyl(-3.48,6.7,z,.52,.2,gold);
    }
  }
  for(const z of [-69,-39,-19,17,49,76]){
    k.cyl(-19.8,12.67,z,.13,14.6,steel);k.box(-18.35,20.03,z,3.2,.12,.12,steel);
    k.box(-16.79,19.92,z,.74,.25,.88,0xffe3a1,0,'lit');deckLight(g,-16.79,19.81,z,0xffe6a0,4);
  }
  for(let z=-91;z<92;z+=1.1)k.box(-2.2,top+.045,z,.49,.106,1.09,Math.round((z+91)/1.1)%2?0x373534:gold);
  for(const [a,b] of [[-92,-55],[-53,-19],[-16,-3],[3,14],[20,50],[57,90]])k.rail([-2.22,top,a],[-2.22,top,b]);
  k.rail([-21.65,top,-91],[-21.65,top,78],1.1,steel,64);
  for(const x of [-19.96,-10.15])k.box(x,top+.014,0,.14,.023,182,cream);
  for(const z of [-51,-4.4,36,63]){
    k.cyl(-8.9,6.5,z,.143,1.73,red);k.rod([-9.16,7.31,z],[-8.64,7.31,z],.155,red);
    wheel(k,-8.89,7.52,z,.24,0xd34e31);
    k.box(-9,6.6,z+1,.61,1.43,.78,red);
    k.box(-9,6.61,z+1.401,.41,1.11,.054,0x7f271c);
  }
  k.box(-6.53,7.94,72.13,6.68,4.72,10.04,0xd0c6ac);
  k.box(-6.53,10.53,72.13,7.25,.5,10.82,blue);
  k.box(-6.53,8.69,67.07,5.86,1.48,.18,0x243c45,0,'glass');
  for(let i=-2;i<=2;i++)k.box(-6.53+i*1.2,8.69,66.96,.115,1.59,.19,cream);
  k.box(-3.14,8.58,72.13,.15,1.49,9.24,0x284151,0,'glass');
  k.box(-6.53,6.35,66.35,7.14,.21,1.75,concrete);
  const lamp=deckLight(g,-2.85,13.21,7.1,0xffedbc,2.05);
  k.cyl(-3.36,9.4,7.1,.081,7.6,steel);
  k.box(-3.06,13.22,7.1,1.13,.105,.17,steel);
  k.box(-2.7,13.12,7.1,.52,.18,.35,cream,0,'lit');
  crane(g,-6.2,-23);crane(g,-6.2,36);
  const valve=facility(g);
  k.flush();
  return {g,valve,lamp};
}
