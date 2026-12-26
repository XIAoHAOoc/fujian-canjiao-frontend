import * as T from './three.module.mjs';
import {Kit,PI,TAU,v,group,ramp,createMesh,sign,flange,steel,silver,cream,black,navy,red,gold,orange} from './geometry.mjs';
import {feed,wharfLine,pumpX,pumpZ,shaftY,X,Z} from './layout.mjs';

const body=0x0c777b,motor=0x236585,dark=0x163f55;
const grey=0x9dafa9;
function pipeRack(scene,low){
  const rack=group(scene,'罐区输送管廊');
  const k=new Kit(rack,{low});
  for(let i=0;i<5;i++){
    const u=i*1.35, col=[0xe4cf9a,red,orange,steel,silver][i];
    const z=wharfLine(i)[2],x=pumpX-u;
    const lane=feed[3][0]-u;
    // The auxiliary lines bypass the machinery. Keep the front of the
    // working platform clear and cross above the outlet on the rear rack.
    const bypass=pumpZ-8.6+u;
    const run=i===0?feed.slice(2,11):[
      [lane,7.72,feed[2][2]+i*1.18],[lane,7.72,pumpZ+11],[lane,9.35,pumpZ+11],
      [lane,9.35,bypass],[x-4.3,9.35,bypass],[x-4.3,9.35,pumpZ-14],
      [x-4.3,7.72,pumpZ-14],[x-4.3,7.72,pumpZ-19-i],[x,7.72,pumpZ-19-i],
      [x,7.72,z],[X(450),7.72,z],[X(456),6.66,z]
    ];
    // The suction line ends at the casing. A separate discharge riser
    // leaves the top of the pump. The last segment meets the jetty rack.
    if(i===0){
      k.path(run.slice(0,5),.227,col,'metal','post');
      k.path(run.slice(6),.219,col,'metal','post');
    }else k.path(run,.227,col,'metal','post');
    run.slice(1,-1).forEach((p,j)=>{
      if(i||j!==4)k.ball(...p,.245,.245,.245,col,'metal');
    });
  }
  // Supports on both sides of each road crossing.
  function support(x,z,turn=false){
    const dx=turn?0:3.57,dz=turn?3.57:0;
    for(const q of [-1,1]){
      k.box(x+q*dx,5.79,z+q*dz,.4,3.24,.4,0x718087);
      k.box(x+q*dx,4.62,z+q*dz,.96,.49,.96,grey);
      k.rod([x+q*dx,6.3,z+q*dz],[x+q*dx*.72,7.38,z+q*dz*.72],.078,steel);
    }
    k.box(x,7.35,z,turn?.42:7.74,.26,turn?7.74:.42,grey);
  }
  for(let z=feed[2][2]-2;z>pumpZ+11;z-=13.8)support(feed[2][0]-2.7,z);
  for(let z=pumpZ-8;z>Z(338)+6;z-=13.8)support(pumpX-2.7,z);
  for(let x=pumpX+4;x<X(447);x+=13.8)support(x,Z(338),true);
  for(let x=pumpX+9;x<feed[2][0];x+=12){
    support(x,pumpZ,true);
    for(const dz of [-8.5,-2.4])k.box(x,6.62,pumpZ+dz,.38,4.9,.38,0x718087);
    k.box(x,8.993,pumpZ-5.43,.41,.24,6.8,steel);
  }
  k.flush();
}

function machinery(scene,low){
  const g=group(scene,'装船泵组 · 结构示意',pumpX,shaftY,pumpZ),k=new Kit(g,{low});
  const axis=v(1,0,0),face=v(0,0,1);
  const disc=(x,r,l,col,style='metal')=>k.disc(x,0,0,r,l,col,axis,style,'drum');
  k.box(-.5,-1.86,1,25,.68,14,0x79817e);
  k.box(-.86,-1.211,0,6.67,.73,2.88,0x93958b);
  k.box(-.86,-.82,0,6.7,.068,2.91,0xb4b5a3);
  for(const side of [-1,1]){
    k.box(-1.04,-.738,.54*side,5.71,.14,.28,steel);
    k.box(-.85,-1.11,1.45*side,6.51,.18,.014,black);
    for(let j=0;j<20;j++)k.box(-3.99+j*.333,-1.11,1.47*side,.174,.186,.019,gold,[0,0,.38]);
    for(const x of [-3.21,-1.85,-.195,.226]){
      k.box(x,-.582,.38*side,.32,.22,.317,motor);
      k.box(x,-.658,.47*side,.47,.065,.43,body);
      k.cyl(x,-.59,.6*side,.048,.091,silver,'metal','nut');
    }
  }
  disc(-2.5,.496,1.86,motor);
  disc(-3.53,.545,.418,dark);
  disc(-3.761,.407,.086,motor);
  for(let i=0;i<32;i++){
    const a=TAU*i/32;
    k.box(-2.55,.54*Math.cos(a),.54*Math.sin(a),1.45,.134,.025,motor,[a,0,0],'metal');
  }
  for(const x of [-3.36,-1.68])disc(x,.588,.087,motor);
  k.box(-2.44,.582,.05,.54,.277,.445,dark);
  k.box(-2.44,.75,.05,.591,.061,.492,steel);
  k.path([[-2.71,.602,.05],[-3.99,.602,.05],[-3.99,-1.251,.05]],.063,black);
  // Coupling and a protective grille, driven by the same state as the indicator.
  disc(-1.02,.127,1.139,grey);
  const shaft=group(g,'联轴器',-1.03),rotor=new Kit(shaft,{low});
  rotor.disc(0,0,0,.208,.445,black,axis,'metal','drum');
  for(let i=0;i<5;i++){
    const a=i*TAU/5;
    rotor.box(0,.209*Math.cos(a),.209*Math.sin(a),.411,.03,.092,silver,[a,0,0]);
  }
  rotor.flush();
  for(let i=0;i<=9;i++)k.part('ring',-1.443+i*.092,0,0,.276,.276,.276,gold,PI*.5);
  for(const q of [-1,1])k.box(-1.037,-.193,.278*q,.93,.202,.041,orange);
  disc(-.508,.285,.368,body);disc(-.361,.43,.17,body);
  disc(.015,.605,.645,body);
  for(const x of [-.285,.335]){
    disc(x,.656,.068,body);
    for(let i=0;i<16;i++){
      const a=i*TAU/16;k.disc(x+.044,.58*Math.cos(a),.58*Math.sin(a),.031,.061,cream,axis,'metal','nut');
    }
  }
  k.ball(.056,.06,.335,.37,.476,.366,body);
  disc(.632,.309,.64,body);flange(k,.97,0,0,.24,'x',body);
  k.rod([.95,0,0],[2.5,0,0],.228,0xe4cf9a,'metal','drum');
  k.cyl(0,.669,0,.229,.789,body,'metal','drum');flange(k,0,1.04,0,.215,'y',body);
  k.cyl(0,1.361,0,.217,.64,0xe4cf9a,'metal','drum');
  sign(g,'装船泵',-2.52,-.017,.615,.98,.248,0,'#123b49','#ffe6ad');
  // Relative needle motion only. No instrument readings are inferred.
  k.rod([.14,.418,.432],[.14,1.08,.432],.028,silver);
  k.disc(.14,1.181,.432,.186,.112,black,face,'metal','drum');
  k.disc(.14,1.181,.495,.163,.024,cream,face,'base','drum');
  for(let i=0;i<=15;i++){
    const a=PI*(.77-i*1.54/15);
    k.box(.14+.132*Math.sin(a),1.181+.132*Math.cos(a),.515,.009,i%3===0?.042:.025,.012,black,[0,0,-a]);
  }
  const gauge=group(g,'状态指针',.14,1.181,.53),hand=new Kit(gauge);
  hand.box(0,.041,0,.013,.146,.01,red);hand.disc(0,0,0,.023,.018,navy,face);hand.flush();
  // Enclosure, an indicator and a newly lit floor at the base of the pump.
  k.box(-3.51,-.67,.863,.106,1.97,.117,steel);
  k.box(-3.51,.348,.86,.56,.851,.346,0xb8b5a6);
  k.box(-3.51,.414,1.038,.452,.566,.022,dark);
  for(const q of [-1,1])k.disc(-3.51+q*.106,.265,1.07,.063,.077,black,face);
  k.disc(-3.51,.528,1.082,.131,.064,black,face,'metal','drum');
  const lamp=createMesh(g,new T.SphereGeometry(.101,16,12),new T.MeshBasicMaterial({color:gold,toneMapped:false}),-3.51,.528,1.12,false);
  lamp.scale.z=.48;
  for(let j=0;j<2;j++){
    const x=1.63+j*1.93;
    k.box(x,-.516,0,.192,.572,.291,steel);
    k.box(x,-.264,0,.287,.085,.7,silver);
  }
  for(const z of [-3.24,5.4]){
    k.rail([-7.43,-1.491,z],[5.88,-1.491,z],1.1,gold);
    k.box(-.83,-1.51,z,13.31,.057,.124,gold);
  }
  k.flush();
  return {g,lamp,shaft,gauge};
}
export function makePump(scene,low){
  pipeRack(scene,low);
  const {g,lamp,shaft,gauge}=machinery(scene,low);
  function rotation(t,a,b){
    const u=ramp(a,b,t);
    return (b-a)*u**3*(1-u*.5)+Math.max(0,t-b);
  }
  return (s,mode)=>{
    g.visible=mode==='pump'||mode==='yard'||mode==='bridge'||mode==='bay';
    lamp.material.color.set(s.flow>.04?0x4effab:0xffb03c);
    gauge.rotation.z=2.23-3.65*s.flow;
    shaft.rotation.x=(rotation(s.t,26,27)-rotation(s.t,64.65,65.92))*7;
  };
}
