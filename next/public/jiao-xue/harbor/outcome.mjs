import {Kit,PI,group,randomSource,ease,clamp,steel,cream,gold,black,orange,blue,rope,rubber,red} from './geometry.mjs';
import {worker,workBoat,handover} from './recovery.mjs';
import {X,Z} from './coast.mjs';

// Distant floating racks follow belts visible on the reference map. The
// foreground square pens and cleanup operation are illustrative geometry.
function belts(parent,low){
  const rnd=randomSource(91262),k=new Kit(parent,{low:true,shadow:false});
  function belt(u,w,n,m,yaw,W=64,D=58){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const at=(x,z)=>[X(u)+x*c+z*s,Z(w)-x*s+z*c];
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      if(rnd()<.12)continue;
      const dx=i*(W+11)+(rnd()-.5)*4,dz=j*(D+11)+(rnd()-.5)*4;
      const [x,z]=at(dx,dz);
      if(x>175&&x<294&&z< -474&&z> -620)continue;
      const shade=rnd()<.42?0xb9a47b:0x76684e;
      const put=(a,b,h,w,y,d,col)=>{
        const [x1,z1]=at(dx+a,dz+b);k.box(x1,h,z1,w,y,d,col,yaw,'matte');
      };
      for(let b=0;b<=8;b++){
        put((b/8-.5)*W,0,.207,b%8?.53:.942,.49,D,shade);
        put(0,(b/8-.5)*D,.236,W,.47,b%8?.47:.912,shade);
        if(b%2===0)put(W*.5,(b/8-.5)*D,.284,1.83,.92,1.36,b%4?orange:cream);
      }
      if(rnd()<.42){
        put(-W*.39,D*.4,1.55,7.1,2.75,5,0xaf926e);
        put(-W*.39,D*.4,3.02,8.2,.32,5.59,rnd()<.6?0x397c8b:0xae5632);
      }
    }
  }
  for(const row of [[507,101,1,6,-.28,47,52],[593,117,3,4,-.125,61,55],[576,183,1,3,-.11,63,47],
    [664,181,2,3,-.31,67,52],[832,65,4,6,-.29,78,69],[811,185,3,5,-.18,62,54],
    [744,334,2,4,-.422,38,41],[711,401,2,11,-.08,48,52],[804,530,5,13,-.26,78,84],
    [753,653,4,8,-.09,61,72],[504,303,1,1,.02,99,54],[671,57,3,1,-.57,63,64]]){
    belt(...row);
  }
  k.flush();
}

function fishFarm(parent,low){
  const raft=group(parent,'网箱养殖渔排',230,0,-515);
  const k=new Kit(raft,{low}),rnd=randomSource(116);
  const pitch=5.4,a=-7,b=7,far=-10,front=1;
  const x0=a*pitch,z0=far*pitch,width=pitch*(b-a),depth=pitch*(front-far);
  const timber=[0x9e7751,0x94724e,0xbda076,0xb28b5e,0x77614a];
  function plank(x,z,along,len,wide=false){
    const n=wide?5:2;
    for(let p=0;p<n;p++){
      const d=(p-(n-1)/2)*.211;
      k.box(x+(along?0:d),along?.419:.359,z+(along?d:0),along?len:.197,.081,along?.197:len,timber[~~(rnd()*5)]);
    }
  }
  for(let i=a;i<=b;i++){
    const x=pitch*i;
    for(let j=far;j<=front;j++){
      const z=j*pitch,hero=Math.abs(i)<=3&&j>=-3;
      if(i<b)plank(x+pitch/2,z,true,pitch-.027,j===0||j===far||j===front);
      if(j<front)plank(x,z+pitch/2,false,pitch-.028,i===0||i===a||i===b);
      if(hero||!low){
        k.disc(x,.09,z,.253,1.06,(i+j)%3?0x184e5c:0xd9802b,[PI*.5,0,0],'base','post');
        if(hero)for(const d of [-1,1])k.disc(x,.092,z+d*.259,.27,.07,black,[PI*.5,0,0]);
      }
      if(j<front&&i<b){
        // A mesh rim sits inside each timber square and dips through the surface.
        const d=j===0?.63:.32,dx=i===0?.59:.31;
        const rear=z+pitch-(j===0?.63:.31);
        for(const p of [x+dx,x+pitch-.35]){
          k.box(p,.142,(z+d+rear)/2,.039,.319,rear-z-d,0x243832);
          if(hero)k.rod([p,.328,z+d],[p,.328,rear],.021,rope);
        }
        for(const q of [z+d,rear]){
          k.box(x+pitch/2,.144,q,pitch-2*dx,.315,.044,0x253a32);
          if(hero)k.rod([x+dx,.328,q],[x+pitch-.35,.328,q],.021,rope);
        }
        if(hero){
          for(let p=1;p<=7;p++){
            k.box(x+dx,.104,z+d+p*(rear-z-d)/8,.063,.48,.063,0x15262a);
            k.box(x+dx+(pitch-dx-.35)*p/8,.104,z+d,.063,.48,.063,0x15262a);
          }
        }
      }
      if((i+j)%3===1||j===front&&i%2===0||i===a){
        k.ball(x+.41,.23,z-.61,.234,.253,.243,(i+j)%2===0?orange:cream);
        k.rod([x,.386,z],[x+.415,.354,z-.591],.022,rope);
      }
      if(i===a||i===b||j===far||j===front){
        k.cyl(x,.73,z,.066,1.1,0x625443);
        k.cyl(x,1.26,z,.071,.19,cream);
        if(i<b&&(j===far||j===front))k.rod([x,1.19,z],[x+pitch,1.19,z],.021,rope);
        if(j<front&&(i===a||i===b))k.rod([x,1.19,z],[x,1.19,z+pitch],.021,rope);
      }
    }
  }
  for(const [x,z] of [[-29,-13],[14,-45]]){
    k.box(x,.54,z,8,.31,10.61,0x785236);
    k.box(x,2.35,z,6.41,3.43,6.34,0xd5c4a0);
    for(const s of [-1,1]){
      k.box(x+s*1.83,4.47,z,3.97,.21,7.21,blue,[0,0,-s*.277]);
      k.box(x+3.25*s,2.77,z, .097,1.15,3.01,0x263f44);
      k.box(x+s*1.84,2.66,z+3.201,1.61,1.18,.104,0x233742);
    }
    k.box(x,1.965,z+3.211,1.42,2.61,.126,0x5c523b);
    k.cyl(x+2.138,1.26,z+4.18,.551,1.236,orange);
  }
  k.flush();
  const job=group(raft,'逐格清理');
  const sweep=worker(job,.773,.468,.061,.098,true,low);
  worker(job,5.38,.463,.05,-1.45,false,low);
  const tools=new Kit(job,{low});
  for(const x of [-1.87,-2.76]){
    tools.cyl(x,.906,0,.316,.924,blue);
    tools.cyl(x,1.36,0,.365,.097,orange);
    tools.cyl(x,.921,0,.324,.223,gold);
  }
  for(let i=0;i<5;i++)tools.box(-.951,.511+.069*i,.021,.69,.067,.74,cream);
  tools.flush();
  return s=>{
    job.visible=s.t>=123&&s.t<155;
    if(job.visible)sweep(s.t);
    raft.rotation.x=Math.sin(s.t*1.65)*.00095;
  };
}
function boom(parent){
  const line=group(parent,'围油栏示意'),k=new Kit(line,{low:true});
  const points=[[-2.51,-61],[8,-68],[20,-67],[32,-57],[37,-32],[38,34],[32,56],[21,65],[7,65],[-3.4,60]];
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i];
    const len=Math.hypot(bx-ax,bz-az),n=Math.ceil(len/3.1),angle=Math.atan2(bx-ax,bz-az);
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=ax+t*(bx-ax),z=az+t*(bz-az),d=len/n;
      k.box(x,.027,z,.167,.83,d+.034,0xc64b14,angle);
      k.box(x,.244,z,.412,.425,d-.161,j%2?gold:orange,angle);
      k.box(x,.423,z,.121,.147,d,0xeed29c,angle);
      k.box(x,.257,z,.45,.413,.077,black,angle);
    }
  }
  k.flush();return line;
}
export function outcome(scene,low){
  const floating=group(scene,'养殖水域与围油栏');
  belts(floating,low);
  const updateFarm=fishFarm(floating,low),line=boom(floating);
  const boat=workBoat(scene,low),depot=handover(scene,low);
  return {boat,update(s){
    const t=s.t;
    floating.position.y=s.water;
    line.visible=t>16.99&&t<156;
    updateFarm(s);
    boat.visible=t>=94&&t<156;depot.visible=t>=122&&t<156;
    const travel=ease(96,151,t);
    boat.position.set(425-227*travel,s.water+.063*Math.sin(2*t),-455-42*travel);
    boat.rotation.y=PI*.5-.184;boat.rotation.x=.012*Math.sin(t*1.21);
    boat.rotation.z=.019*Math.cos(t*1.73);
  }};
}
