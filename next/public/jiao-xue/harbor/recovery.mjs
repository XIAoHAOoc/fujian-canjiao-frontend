import * as T from './three.module.mjs';
import {Kit,group,createMesh,paint,sign,v,PI,ease,lerp,blue,navy,red,black,steel,silver,orange,gold,cream,rubber,flatShape} from './geometry.mjs';
import {hull} from './vessel.mjs';

// Reusable working figure, local +Z faces the job. Arm reach is driven by the
// sweep of the absorbent in the foreground, keeping the pole in both hands.
export function worker(parent,x,y,z,yaw=0,active=false,low=false,observer=false){
  const person=group(parent,'防护作业人员',x,y,z);person.rotation.y=yaw;
  const k=new Kit(person,{low}),suit=0xe0ded3,boot=0x143b49;
  for(const s of [-1,1]){
    const dx=.16*s;
    k.ball(dx,.082,.06+s*.10,.092,.081,.162,boot);
    k.rod([dx,.12,s*.10],[dx,.4,s*.10+.043],.091,boot,'base','post');
    k.rod([dx,.35,.05+s*.1],[dx,.54,.084+s*.1],.108,suit);
    k.rod([dx,.5,.084+s*.1],[.102*s,.935,-.036],.119,suit);
    k.rod([dx,.412,.061+s*.1],[dx,.445,.068+s*.1],.111,blue);
    k.rod([dx,.521,.083+s*.10],[.102*s,.91,-.028],.072,suit);
  }
  k.ball(0,.93,-.02,.23,.21,.186,suit);k.cyl(0,1.11,0,.196,.35,suit);
  k.ball(0,1.25,.065,.257,.29,.213,orange);
  for(const s of [-1,1]){
    k.box(s*.115,1.22,.202,.194,.475,.122,orange,[.24,0,0]);
    k.box(s*.113,1.346,.302,.108,.126,.016,cream,[.24,0,0]);
  }
  k.box(0,1.146,.200,.421,.048,.122,navy,[.24,0,0]);
  k.box(0,1.046,.17,.421,.048,.122,navy,[.24,0,0]);
  k.box(0,1.151,.264,.064,.063,.025,silver);
  k.ball(0,1.504,.128,.159,.18,.15,suit);
  k.ball(0,1.611,.157,.137,.155,.141,0xe7b395);
  k.ball(0,1.619,.246,.147,.074,.086,navy,'glass');
  k.ball(0,1.537,.268,.118,.096,.082,0x424e53);
  for(const s of [-1,1])k.disc(s*.091,1.504,.319,.044,.055,silver,v(s*.42,-.24,.874));
  k.ball(0,1.731,.14,.164,.135,.177,gold);
  k.cyl(0,1.693,.172,.19,.022,gold);
  k.box(0,1.778,.15,.037,.142,.245,gold,[.222,0,0]);
  if(!active){
    for(const s of [-1,1]){
      k.rod([s*.203,1.363,.058],[s*.301,1.067,.162],.084,suit);
      k.rod([s*.301,1.08,.16],[s*.21,1.09,.42],.074,suit);
      k.ball(s*.20,1.1,.43,.063,.076,.085,boot);
    }
    if(observer){
      k.rod([-.196,1.12,.285],[-.196,1.02,.71],.074,rubber);
      k.rod([-.196,1.02,.614],[-.196,1.003,.72],.117,navy);
      k.rod([-.196,1.003,.721],[-.196,1.0,.74],.102,cream,'lit');
      k.box(.188,1.157,.413,.129,.249,.092,rubber);
      k.cyl(.231,1.389,.401,.017,.281,black);
    }else{
      k.box(0,1.076,.42,.393,.046,.212,navy,[.4,0,0]);
      k.box(0,1.104,.424,.358,.012,.181,silver,[.4,0,0]);
    }
  }
  k.flush();
  if(!active)return person;
  if(active==='hauling')return rigForLine(person,low);
  const pole=group(person,'清污杆与吸油毡');
  const h=new Kit(pole,{low});
  h.rod([0,-.33,0],[0,2.13,0],.022,silver,'metal');
  h.rod([0,-.36,0],[0,.52,0],.028,navy);
  h.rod([-.316,2.1,0],[.316,2.1,0],.028,cream);
  h.flush();
  const pad=group(person,'吸油毡'),p=new Kit(pad,{low});
  p.box(0,.019,.223,.69,.052,.802,cream);
  for(let j=-4;j<=4;j++)p.box(j*.074,.049,.24,.059,.012,.74,0xede8d7);
  p.flush();
  const stain=createMesh(pad,new T.SphereGeometry(1,12,5),paint(0x90652f,{roughness:.45}));
  stain.position.set(-.064,.056,.288);
  const cloth=paint(suit),glove=paint(boot),rod=new T.CylinderGeometry(1,1,1,low?6:14),ball=new T.SphereGeometry(1,10,6);
  const limbs=[-1,1].map(s=>{
    const arm=createMesh(person,rod,cloth),forearm=createMesh(person,rod,cloth);
    const hand=createMesh(person,ball,glove),elbow=createMesh(person,ball,cloth);
    hand.scale.set(.071,.074,.102);elbow.scale.setScalar(.087);
    return {s,arm,forearm,hand,elbow};
  });
  const axis=v(0,1,0);
  function align(obj,a,b,r){
    obj.position.copy(a).lerp(b,.5);obj.scale.set(r,a.distanceTo(b)+.023,r);
    obj.quaternion.setFromUnitVectors(axis,b.clone().sub(a).normalize());
  }
  return t=>{
    const sweep=ease(140,144.7,t);
    const origin=v(-.236,1.283,.366);
    const tip=v(.46-.83*sweep,-.335+.082*ease(143.9,145,t),0);
    const tangent=tip.clone().sub(origin);
    tip.z=origin.z+Math.sqrt(2.10**2-tangent.x**2-tangent.y**2);
    const dir=tip.clone().sub(origin).normalize();
    pole.position.copy(origin);pole.quaternion.setFromUnitVectors(axis,dir);
    pad.position.copy(tip);pad.rotation.y=Math.atan2(dir.x,dir.z)*.66;
    stain.scale.set(.058+.149*sweep,.007,.09+.19*sweep);
    for(const {s,arm,forearm,hand,elbow} of limbs){
      const a=v(.192*s,1.362,.092),c=origin.clone().addScaledVector(dir,s<0?0:.38);
      c.x+=s*.027;
      const b=a.clone().lerp(c,.5);b.x+=s*.109;b.y-=.141;
      align(arm,a,b,.084);align(forearm,b,c,.072);
      hand.position.copy(c);elbow.position.copy(b);
    }
  };
}

// Two-link arms. Track the gloves on the working end of the line while
// keeping shoulder-to-elbow and elbow-to-wrist lengths fixed.
function rigForLine(person,low){
  const armMat=paint(0xe0ded3),gloveMat=paint(0x152e39);
  const rod=new T.CylinderGeometry(1,1,1,low?8:16),ball=new T.SphereGeometry(1,12,8);
  const up=v(0,1,0),a=.321,b=.305;
  function bone(part,p,q,radius){
    part.position.copy(p).lerp(q,.5);
    part.scale.set(radius,p.distanceTo(q)+.038,radius);
    part.quaternion.setFromUnitVectors(up,q.clone().sub(p).normalize());
  }
  const arms=[-1,1].map(side=>{
    const shoulder=v(.207*side,1.365,.073);
    const upper=createMesh(person,rod,armMat),forearm=createMesh(person,rod,armMat);
    const elbow=createMesh(person,ball,armMat),palm=createMesh(person,ball,gloveMat);
    const cap=createMesh(person,ball,armMat),cuff=createMesh(person,rod,gloveMat);
    elbow.scale.setScalar(.081);palm.scale.set(.077,.085,.1);
    cap.position.copy(shoulder);cap.scale.setScalar(.102);
    return wrist=>{
      const d=wrist.clone().sub(shoulder),length=d.length();d.normalize();
      const across=(a*a-b*b+length*length)/(2*length);
      const bias=v(side*.62,-1,-.16);
      bias.addScaledVector(d,-bias.dot(d)).normalize();
      const mid=shoulder.clone().addScaledVector(d,across).addScaledVector(bias,Math.sqrt(Math.max(0,a*a-across*across)));
      bone(upper,shoulder,mid,.087);bone(forearm,mid,wrist,.073);
      bone(cuff,mid.clone().lerp(wrist,.69),wrist,.078);
      elbow.position.copy(mid);palm.position.copy(wrist);
    };
  });
  return {person,pull:(left,right)=>{arms[0](left);arms[1](right);}};
}

export function workBoat(parent,low){
  const boat=group(parent,'清污作业船');
  const k=new Kit(boat,{low});
  const outline=hull(boat,[[-7,.02],[-6.3,.91],[-5.2,1.55],[-3.5,1.99],[.3,2.15],[5.2,2.08],[6.1,1.76]],
    [[-.84,.68,.74],[.19,.91,.21],[.87,.992],[1.02,1],[1.12,1],[1.18,1]],[red,0x134d5e,cream,rubber,blue]);
  flatShape(boat,outline,1.16,.044,0x537f79);
  k.box(0,2.04,-1.2,2.91,1.81,3.43,cream);
  k.box(0,2.79,-1.2,2.97,.932,3.48,navy);
  k.box(0,3.35,-1.2,3.37,.22,3.81,cream);
  k.box(0,3.48,-1.2,3.38,.077,3.84,orange);
  k.cyl(0,4.24,-1,.072,1.55,steel);
  k.box(0,4.67,-1,1.8,.101,.144,silver);
  k.cyl(0,5.04,-1,.108,.181,red);
  for(const d of [-1,1]){
    for(const z of [-2.86,-1.91,-.9,.42])k.box(d*1.49,2.84,z,.069,.96,.095,cream);
    for(const x of [-1.43,-.52,.52,1.43])k.box(x,2.84,-1.19+d*1.74,.099,.96,.114,cream);
    k.rail([d*1.98,1.21,5.24],[d*1.98,1.21,-3.34],.82,cream,7,.026);
    k.rail([d*1.98,1.21,-3.34],[d*.10,1.21,-6.85],.82,cream,4,.026);
    k.part('ring',d*1.56,2.19,-1.15,.39,.39,.39,orange,PI*.5);
    k.cyl(d*1.22,1.74,4.83,.44,1.09,blue);
    k.cyl(d*1.22,2.29,4.83,.467,.065,black);
    for(let j=0;j<4;j++)k.part('ring',d*2.115,.82,-2+j*2,.333,.333,.333,rubber,PI*.5);
    sign(boat,'海 上 清 污',d*2.122,.602,1.17,3.64,.51,d*PI*.5,'#103d49');
  }
  k.box(-1.17,1.47,2.35,1.12,.56,1.53,gold);
  k.box(-1.17,1.79,2.35,1.14,.11,1.56,silver);
  k.flush();
  worker(boat,.71,1.215,2.49,PI*.48,false,low);
  return boat;
}

export function handover(scene,low){
  const depot=group(scene,'岸上清污废物转运区',-468,4.61,318);
  const k=new Kit(depot,{low});
  k.box(-4,-.234,1,36,.446,38,0x7a8080);
  for(const z of [-5,8])k.box(-3,.012,z,28,.031,.12,cream);
  for(const x of [4,6,8,10])k.box(x,.015,-8,.2,.027,22,gold);
  for(let i=0;i<12;i++)k.box(12,0,-15+i*3,.53,.58,3,i%2===0?gold:black);
  k.rail([12,.06,-18],[12,.06,18],1.29,gold,18,.045);
  const cab=0x106d82;
  k.box(-.66,.68,-1,2.35,.56,9.42,navy);
  k.box(-.66,1.39,2.65,2.59,1.22,2.53,cab);
  k.box(-.66,2.48,2.49,2.57,.99,2.29,navy);
  k.box(-.66,3.04,2.51,2.66,.19,2.37,cab);
  k.box(-.66,.774,3.94,2.63,.35,.22,silver);
  k.box(-.66,1.316,3.947,1.32,.58,.055,rubber);
  for(let i=0;i<4;i++)k.box(-.66,1.11+i*.11,3.98,1.23,.022,.045,silver);
  k.box(-.66,2.359,-2.359,2.71,2.62,6.84,cream);
  k.box(-.66,1.56,-2.359,2.742,.252,6.86,gold);
  k.box(-.66,3.712,-2.358,2.77,.116,6.868,silver);
  for(const d of [-1,1]){
    const x=-.66+1.21*d;
    for(const z of [-4.54,-3.11,2.49]){
      k.disc(x,.588,z,.59,.405,rubber,v(1,0,0),'base','drum');
      k.disc(x+.188*d,.588,z,.332,.09,steel,v(1,0,0),'metal','drum');
      k.disc(x+.234*d,.588,z,.125,.132,navy,v(1,0,0));
    }
    for(const z of [1.42,3.59])k.box(x,2.451,z,.164,1.09,.141,cab);
    k.box(x,2.465,3.734,.105,1.15,.641,cab,[.51,0,0]);
    k.box(x+d*.291,2.521,3.412,.144,.518,.238,rubber);
    k.rod([x,2.74,3.49],[x+d*.303,2.74,3.49],.036,black);
    k.box(x-d*.251,1.233,3.961,.492,.21,.136,cream,0,'lit');
    k.box(x,1.874,2.91,.248,.1,.399,silver);
    sign(depot,'清污废物转运',-.66+1.381*d,2.578,-2.35,4.857,.908,d*PI/2,'#f2c636','#152526');
  }
  for(const j of [0,1,2]){
    const x=2.68,z=-3.51+j*2.14;
    for(let b=0;b<4;b++)k.box(x-.67+b*.44,.089,z,.282,.143,1.61,0x6c4a2c);
    k.box(x,.182,z,1.68,.053,1.61,0xb8a585);
    for(const dx of [-.39,.39])for(const dz of [-.389,.389]){
      k.cyl(x+dx,.736,z+dz,.336,1.08,0x26505b,'base','drum');
      for(const y of [.281,.53,.991,1.277])k.cyl(x+dx,y,z+dz,.347,.043,steel,'metal','drum');
      k.cyl(x+dx,1.295,z+dz,.339,.054,orange);
      k.box(x+dx+.329,.763,z+dz,.011,.313,.298,gold);
      k.box(x+dx,.763,z+dz+.329,.298,.313,.011,gold);
    }
  }
  for(let j=0;j<6;j++){
    const x=5.74,z=-5.12+j*1.91;
    k.box(x,.037,z,.44,.071,.44,rubber);
    k.part('cone',x,.461,z,.24,.827,.24,orange);
    k.part('cone',x,.483,z,.146,.137,.146,cream);
  }
  k.flush();
  worker(depot,3.64,.024,2.62,-2.14,false,low);
  worker(depot,1.76,.024,2.85,1.74,false,low);
  return depot;
}
