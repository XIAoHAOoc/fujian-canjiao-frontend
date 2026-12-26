import * as T from './three.module.mjs';
import {v,clamp,ease,lerp} from './geometry.mjs';
import {coast} from './coast.mjs';
import {environment,makeWater,stateAt} from './water.mjs';
import {jetty} from './jetty.mjs';
import {makePump} from './pump.mjs';
import {makeTanker} from './vessel.mjs';
import {incident} from './incident.mjs';
import {outcome} from './outcome.mjs';
import {shotAt,atView} from './director.mjs';

export async function buildWorld(canvas,low=false){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:!low,alpha:false});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.info.autoReset=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,16/9,.05,12000);
  const tex=await new T.TextureLoader().loadAsync(new URL('./terrain.jpg',import.meta.url).href).catch(err=>{
    renderer.dispose();renderer.forceContextLoss();throw err;
  });
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6;
  const shore=coast(scene,tex,low),environmentRig=environment(scene,renderer,low);
  const dock=jetty(scene,low),tanker=makeTanker(scene,low),rig=incident(scene,low),pump=makePump(scene,low);
  const cleanup=outcome(scene,low),sea=makeWater(scene,renderer,environmentRig,low);
  let width=0,height=0;
  function resize(w,h){
    if(w===width&&h===height)return;
    width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  function render(t,view,offset,comparison){
    const s=stateAt(t,comparison);
    const shot=view?atView(view,offset,camera.aspect):shotAt(t);
    const {eye,look,fov,mode}=shot;
    shore.updateElevation(eye.y);
    camera.near=Math.min(1.8,Math.max(.031,eye.distanceTo(look)*.004));
    camera.position.copy(eye);camera.lookAt(look);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    environmentRig.update(s,camera,look,mode);
    tanker.set(s);
    pump(s,mode);
    dock.valve.rotation.y=-Math.PI*4.3*s.valve;
    dock.valve.position.y=9.14-.18*s.valve;
    dock.lamp.material.opacity=s.night;
    const {shape,hit}=rig.update(s);
    cleanup.update(s);
    renderer.info.reset();
    sea.update(s,camera,hit,cleanup.boat);
    renderer.render(scene,camera);
    const project=point=>{
      const p=(Array.isArray(point)?v(...point):point.clone()).project(camera);
      return {x:(p.x+1)*width*.5,y:(1-p.y)*height*.5,inFront:p.z>-1&&p.z<1,visible:p.z>-1&&p.z<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1};
    };
    return {s,shot,project,shape,hit,width,height,triangles:renderer.info.render.triangles,draws:renderer.info.render.calls};
  }
  function dispose(){
    const used=new Set();
    const release=res=>{if(res && !used.has(res)){used.add(res);res.dispose?.();}};
    scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();release(o.geometry);release(o.material?.map);release(o.material?.alphaMap);release(o.material);});
    environmentRig.light.shadow.dispose();sea.dispose();renderer.dispose();
    if(low)renderer.forceContextLoss();
  }
  return {render,resize,dispose,renderer,camera,scene};
}
