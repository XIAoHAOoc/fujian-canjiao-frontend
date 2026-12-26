import * as T from './three.module.mjs';
import {Kit,v,group,paint,createMesh,PI,TAU,lerp,ease,clamp,gold,black,rope,steel,cream,red,silver,randomSource} from './geometry.mjs';
import {shipLink,shipX} from './vessel.mjs';
import {releaseAt} from './water.mjs';
import {worker} from './recovery.mjs';

// The classroom hose is a fixed-length flexible span. As the deck drops, a
// bisection solve removes sag before stretch. Heights are illustrative only.
export const shoreEnd=[-3.45,7.8,0],freeLength=8.14,tearU=.486;
const span=shipLink-shoreEnd[0];
export function shapeFor(vessel){
  const dy=7.53+vessel-shoreEnd[1];
  const chord=Math.hypot(span,dy);
  let low=0,high=chord>=freeLength?0:2.5;
  for(let j=0;j<15 && high>0;j++){
    const sag=(low+high)*.5;
    let length=0;
    for(let k=0;k<36;k++)length+=Math.hypot(span,dy-PI*sag*Math.cos((k+.5)/36*PI))/36;
    if(length>freeLength)high=sag;else low=sag;
  }
  const sag=(low+high)/2;
  return {sag,chord,stretch:Math.max(0,chord-freeLength),
    at:(u)=>v(shoreEnd[0]+span*u,shoreEnd[1]+dy*u-sag*Math.sin(u*PI),0),
    tangent:(u)=>v(span,dy-sag*PI*Math.cos(u*PI),0).normalize()};
}
function hoseSurface(parent,n,segments){
  const geo=new T.BufferGeometry(),coords=[],faces=[],colors=[],normals=[];
  for(let i=0;i<=n;i++){
    const u=i/n,edge=Math.min(u,1-u);
    const col=new T.Color(edge<.036?0x9eaaa8:edge<.055||edge>.084&&edge<.096?0xe9a120:0x222c32);
    if(edge>.098&&i%3===0)col.multiplyScalar(.42);
    for(let j=0;j<segments;j++){
      const a=j*TAU/segments;
      const c=(j===Math.floor(segments/4)||j===Math.floor(segments/4)+1)&&edge>.1&&i%32<19?new T.Color(0xcfa843):col;
      coords.push(0,0,0);colors.push(c.r,c.g,c.b);normals.push(0,0,0);
      if(i<n){
        const p=i*segments+j,q=i*segments+(j+1)%segments;
        faces.push(p,q,p+segments,q,q+segments,p+segments);
      }
    }
  }
  const pos=new T.Float32BufferAttribute(coords,3),normal=new T.Float32BufferAttribute(normals,3);
  geo.setAttribute('position',pos);geo.setAttribute('normal',normal);
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(faces);
  const hose=createMesh(parent,geo,paint(0xffffff,{roughness:.49,metalness:.19,vertexColors:true,side:T.DoubleSide}));
  hose.frustumCulled=false;
  const update=shape=>{
    for(let i=0;i<=n;i++){
      const u=i/n,d=shape.tangent(u),p=shape.at(u),edge=Math.min(u,1-u);
      const r=edge<.036?.24:edge<.098?.221:.201+(i%3===0?.01:0);
      for(let j=0;j<segments;j++){
        const a=j*TAU/segments,ny=Math.cos(a),nz=Math.sin(a),idx=i*segments+j;
        pos.setXYZ(idx,p.x-d.y*r*ny,p.y+d.x*r*ny,p.z+r*nz);
        const tangentShift=edge<.098?0:((i%3)-1)*.15;
        normal.setXYZ(idx,-d.y*ny+tangentShift*d.x,d.x*ny+tangentShift*d.y,nz);
      }
    }
    pos.needsUpdate=normal.needsUpdate=true;
  };
  return update;
}
function flex(parent,n,r,color,liquid=false) {
  const pts=Array.from({length:n+1},()=>v());
  const temp=new T.BufferGeometry();
  const position=new T.Float32BufferAttribute(new Float32Array((n+1)*8*3),3);
  const normal=new T.Float32BufferAttribute(new Float32Array((n+1)*8*3),3);
  const faces=[];
  for(let i=0;i<n;i++)for(let j=0;j<8;j++){
    const a=i*8+j,b=i*8+((j+1)%8);faces.push(a,b,a+8,b,b+8,a+8);
  }
  temp.setAttribute('position',position);temp.setAttribute('normal',normal);temp.setIndex(faces);
  const tube=createMesh(parent,temp,paint(color,liquid?
    {side:T.FrontSide,roughness:.16,metalness:.32,transparent:true,opacity:.80,depthWrite:false}:
    {side:T.DoubleSide}));
  tube.frustumCulled=false;
  return (at,size=()=>1)=>{
    for(let i=0;i<=n;i++)pts[i].copy(at(i/n));
    for(let i=0;i<=n;i++){
      const d=pts[Math.min(n,i+1)].clone().sub(pts[Math.max(i-1,0)]).normalize();
      const a=v(0,0,1).cross(d).normalize();if(a.lengthSq()<.1)a.set(1,0,0);
      const b=d.clone().cross(a).normalize(),m=pts[i],rad=r*size(i/n);
      for(let j=0;j<8;j++){
        const q=a.clone().multiplyScalar(Math.cos(j*PI*.25)).addScaledVector(b,Math.sin(j*PI*.25));
        const k=i*8+j;
        position.setXYZ(k,m.x+q.x*rad,m.y+q.y*rad,m.z+q.z*rad);normal.setXYZ(k,q.x,q.y,q.z);
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
  };
}
function bindings(parent){
  const ties=[];
  for(const end of [0,1]){
    const wrap=group(parent,end?'船侧绳索':'岸侧绳索');
    const k=new Kit(wrap);
    for(let j=0;j<5;j++)k.part('ring',-.086+j*.043,0,0,.237,.237,.237,j%2?0xa3773b:rope,PI/2);
    k.ball(0,.18,.17,.133,.085,.095,rope);
    k.flush();
    const a=flex(parent,9,.036,0xd8b47a),b=flex(parent,9,.03,0xa7804f);
    ties.push((shape,state)=>{
      const u=end?.927:.073,center=shape.at(u);
      wrap.position.copy(center);const dir=shape.tangent(u);wrap.rotation.z=Math.atan2(dir.y,dir.x);
      const fixture=end?v(4.58,8.26+state.vessel,0):v(-3.93,8.8,0);
      for(const [i,line] of [a,b].entries()){
        const p=fixture.clone();p.z+=i?.24:-.24;
        const q=center.clone();q.y+=.16;q.z=i?.15:-.15;
        const tension=ease(21.5+end,24.2+end,state.t);
        line(t=>{
          const pt=p.clone().lerp(q,t);
          pt.y-=.48*Math.sin(t*PI)*(1-tension);
          pt.z+=.16*Math.sin(t*PI)*(1-tension);
          return pt;
        });
      }
    });
  }
  return (shape,s)=>ties.forEach(update=>update(shape,s));
}
function hauling(parent,low){
  const {person,pull}=worker(parent,-4.59,5.61,1.83,2.769,'hauling',low);
  const line=flex(person,34,.03,0xe4bf82);
  const anchor=v(-3.93,8.8,.24);
  return t=>{
    person.visible=t>=21&&t<23.8;
    if(!person.visible)return;
    const down=ease(21.13,22.18,t),again=ease(22.78,23.82,t);
    const reachL=ease(22.15,22.48,t),reachR=ease(22.48,22.79,t);
    const h1=1.49-.39*(down-reachL+again),h2=1.303-.39*(down-reachR+again);
    person.rotation.x=.048-.077*(down-(reachR+reachL)*.5+again);
    const grip=(x,y)=>v(x,y,.445+.48*(y-1.24));
    const left=grip(-.036,h1),right=grip(.036,h2);
    pull(left,right);
    const top=person.worldToLocal(anchor.clone()),tail=v(.366,.035,.432+.09*again);
    const upper=left.clone().add(v(.026,0,0)),lower=right.clone().add(v(-.026,0,0));
    line(u=>{
      if(u<.53)return top.clone().lerp(upper,u/.53);
      if(u<.66)return upper.clone().lerp(lower,(u-.53)/.13);
      const f=(u-.66)/.34,p=lower.clone().lerp(tail,f);
      p.x-=.21*Math.sin(f*PI);p.z+=.094*Math.sin(f*PI);return p;
    });
  };
}
function makeLeak(parent,low){
  const spill=group(parent,'软管管壁裂口与泄漏液流'),jets=group(spill,'喷流');
  const tear=group(spill,'管壁裂口');
  const kit=new Kit(tear);
  kit.ball(0,0,0,.186,.065,.025,0x0c1316);
  for(const q of [-1,1])kit.box(0,q*.055,.022,.326,.018,.054,0x624737,[q*.91,0,.02*q]);
  kit.flush();
  const rnd=randomSource(422),count=low?280:1480;
  const meta=Array.from({length:count},()=>[rnd(),rnd(),rnd(),rnd(),rnd()]);
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,6,4),paint(0xf6dfb5,{roughness:.115,metalness:.33,transparent:true,opacity:.57,depthWrite:false}),count);
  drops.frustumCulled=false;jets.add(drops);
  const streams=[];
  for(let i=0;i<(low?5:9);i++)streams.push(flex(jets,44,i===0?.061:.023,[0xcba976,0xa4844e,0xf5e6ba,0xc89c52,0x917343,0xdfd9ce,0xa67739,0xfce9c5,0xd4bb87][i],true));
  const splash=group(parent,'落水飞溅');
  const splashDrops=new T.InstancedMesh(new T.SphereGeometry(1,4,3),new T.MeshBasicMaterial({color:0xf0f5e8,transparent:true,opacity:.67,depthWrite:false}),Math.min(count,163));
  splashDrops.frustumCulled=false;splash.add(splashDrops);
  const dummy=new T.Object3D(),impact=v();
  function set(s,shape){
    const where=shape.at(tearU);where.z=.19;where.y-=.072;
    const dir=shape.tangent(tearU);
    tear.position.copy(where);tear.rotation.z=Math.atan2(dir.y,dir.x);tear.scale.setScalar(.18+.82*ease(56.7,57.02,s.t));
    tear.visible=s.t>=56.7;
    // Each parcel follows its own launch pressure and flight time. Closing
    // the source does not erase the material already in the air.
    const dt=Math.sqrt(Math.max(.1,2*(where.y-s.water)/9.81));
    const rate=age=>releaseAt(s.t-age);
    const speed=age=>1.05+2.08*rate(age);
    const arriving=rate(dt);
    const motion=(age,lateral,speed)=>v(where.x+age*lateral,where.y-4.905*age*age,where.z+age*speed);
    impact.copy(motion(dt,.27,speed(dt)));
    jets.visible=s.t>56.84&&s.t<71.08+dt;
    splash.visible=arriving>.0001;
    if(!jets.visible)return impact;
    for(let j=0;j<streams.length;j++){
      const phase=j*2.401;
      const scale=1+.13*Math.cos(phase);
      const lateral=.27+.23*Math.sin(phase);
      streams[j](u=>{
        const age=u*dt; const p=motion(age,lateral,speed(age)*scale);
        p.x+=Math.sin(s.t*18-age*15+phase)*(.007+.08*u);
        p.z+=Math.sin(s.t*10-age*12+phase)*.067*u;
        return p;
      },u=>Math.sqrt(rate(u*dt))*(1-u*.80)*(.94+.21*Math.sin(u*30-22*s.t+j)));
    }
    for(let i=0;i<count;i++){
      const [a,b,c,d,e]=meta[i],age=(s.t+a*dt)%dt;
      const forward=speed(age),p=motion(age,.27+(b-.5)*1.08,forward*(.68+c*.64));
      p.x+=(d-.5)*.24;p.z+=.07*Math.sin(age*13+e*TAU)*age;
      dummy.position.copy(p);
      dummy.quaternion.setFromUnitVectors(v(0,1,0),v(0,-9.81*age,forward).normalize());
      const size=(.003+.012*e)*Math.sqrt(rate(age));
      dummy.scale.set(size,size*(1.6+age*5.42),size);
      dummy.updateMatrix();drops.setMatrixAt(i,dummy.matrix);
      if(i<splashDrops.count){
        const u=(s.t*1.94+a)%1;
        dummy.position.set(impact.x+Math.cos(TAU*c)*u*.93,s.water+u*(1-u)*b*1.9+.035,impact.z+Math.sin(TAU*c)*u*1.04);
        dummy.scale.setScalar((1-u)*.037*arriving);dummy.updateMatrix();splashDrops.setMatrixAt(i,dummy.matrix);
      }
    }
    splashDrops.instanceMatrix.needsUpdate=drops.instanceMatrix.needsUpdate=true;
    return impact;
  }
  return set;
}
export function incident(scene,low){
  const root=group(scene,'船岸连接组件');
  const updateHose=hoseSurface(root,low?99:216,low?12:28);
  const ties=bindings(root),haul=hauling(root,low),updateLeak=makeLeak(root,low);
  const observer=worker(root,-2.91,5.61,1.94,2,false,low,true);
  const torch=new T.SpotLight(0xfff1ce,0,9,.24,.68,1.7);
  const lens=v(-.196,1,.756);
  // Keep the number of lights constant during live scrubbing. Otherwise the
  // renderer recompiles every lit material when the observer enters the shot.
  if(low)scene.add(torch,torch.target);
  else {observer.add(torch);root.add(torch.target);}
  torch.position.copy(lens);
  const moorings=[];
  for(let i=0;i<4;i++){
    const z=[-36,-26,21,39][i],end=[-54,-18,18,54][i];
    const line=flex(root,12,.069,0xb99866);
    moorings.push(state=>line(f=>{
      const a=v(-3.48,6.51,end),b=v(shipX-(i===0?7.25:8),6.14+state.vessel,z);
      const p=a.lerp(b,f);p.y-=Math.sin(PI*f)*.82;return p;
    }));
  }
  const glints=group(root,'输送方向示意');
  const arrows=[];
  for(let j=0;j<12;j++){
    const arrow=createMesh(glints,new T.ConeGeometry(.094,.246,7),new T.MeshBasicMaterial({color:0xf7c451,toneMapped:false}),0,0,0,false);
    arrows.push(arrow);
  }
  const update=s=>{
    root.visible=s.t>=16.99;
    const shape=shapeFor(s.vessel);
    observer.visible=s.t>=61.64&&s.t<68;
    if(observer.visible){
      const turn=ease(61.68,63.13,s.t);
      observer.rotation.y=1.513+turn*.632;
      if(low)observer.localToWorld(torch.position.copy(lens));
      torch.target.position.copy(shape.at(tearU));
      torch.target.position.z=3.12*(1-turn)+.21;
      torch.intensity=25+42*turn;
    }else torch.intensity=0;
    if(root.visible){
      updateHose(shape);ties(shape,s);haul(s.t);moorings.forEach(fn=>fn(s));
      glints.visible=s.t>26&&s.t<32;
      if(glints.visible)arrows.forEach((m,i)=>{
        const u=((s.t-26)*.4+i/12)%1;
        m.position.copy(shape.at(u));m.position.y+=.49;
        m.quaternion.setFromUnitVectors(v(0,1,0),shape.tangent(u));
      });
    }
    return {shape,hit:updateLeak(s,shape)};
  };
  return {update};
}
