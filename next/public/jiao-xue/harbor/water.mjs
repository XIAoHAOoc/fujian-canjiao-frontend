import * as T from './three.module.mjs';
import {v,createMesh,randomSource,ease,lerp,PI} from './geometry.mjs';

// The heights, light, water motion and flow rates are visual parameters.
// No historical tide gauge curve, mass transport field or plume is inferred.
export function releaseAt(t){
  return ease(56.84,57.24,t)*(1-.63*ease(66.5,69.35,t))*(1-ease(69.83,71.08,t));
}
export function stateAt(t,comparison='both'){
  // The two what-if controls are limited to the pre-rupture comparison.
  // They do not predict an alternative release or modify the film.
  const compare=t>=29&&t<=52;
  const board=compare&&comparison==='tide'?0:ease(29,49,t);
  const tide=compare&&comparison==='cargo'?0:ease(31,49,t);
  const night=ease(13,27,t)*(1-ease(85,93,t));
  const dusk=ease(5,15,t)*(1-ease(18,27,t))+ease(85,91,t)*(1-ease(92,100,t));
  const spill=releaseAt(t);
  const water=.28-1.72*tide+.93*ease(89,108,t);
  const vessel=water-1.13*board+.026*Math.sin(t*.83);
  return {t,water,vessel,board,tide,night,dusk,spill,approach:1-ease(5,16,t),
    flow:ease(26,27,t)*(1-ease(64.65,65.92,t)),valve:ease(65.86,68.33,t),
    sheen:ease(58.04,61,t)*(1-ease(143,156,t)),drift:ease(85.95,97,t)};
}
export function environment(scene,renderer,low){
  const light=new T.DirectionalLight(0xffedce,2.6);
  scene.add(light,light.target);
  light.castShadow=true;
  const mapSize=low?1024:3072;
  light.shadow.mapSize.set(mapSize,mapSize);
  Object.assign(light.shadow.camera,{near:4,far:2600,left:-105,right:105,top:105,bottom:-105});
  light.shadow.normalBias=.032;light.shadow.bias=-.000095;
  light.shadow.camera.updateProjectionMatrix();
  const hemi=new T.HemisphereLight(0xcce4fe,0x778180,1.8);scene.add(hemi);
  const lamp=new T.PointLight(0xffc686,0,28,1.7);lamp.position.set(-2,12,4);scene.add(lamp);
  const fill=new T.PointLight(0xb6e7ff,0,28,1.85);fill.position.set(7.5,11,-3);scene.add(fill);
  const fog=new T.FogExp2(0xb4d1d7,.00028);scene.fog=fog;
  const skyMat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{high:{value:new T.Color()},low:{value:new T.Color()},sun:{value:v()},heat:{value:1},stars:{value:0}},
    vertexShader:`varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`
      varying vec3 ray; uniform vec3 high,low,sun;uniform float heat,stars;
      float hash(vec2 p){return fract(sin(dot(p,vec2(43.21,72.37)))*39201.197);}
      float n(vec2 p){vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(a),hash(a+vec2(1,0)),u.x),mix(hash(a+vec2(0,1)),hash(a+1.),u.x),u.y);}
      void main(){
        vec3 d=normalize(ray);
        float k=1.-exp(-max(d.y,0.)*3.5);
        vec3 col=mix(low,high,k);
        vec2 uv=d.xz/max(d.y+.13,.08)*vec2(1.2,1.9);
        float a=n(uv)*.53+n(uv*2.2)*.28+n(uv*5.1)*.13+n(uv*14.)*.06;
        col+=smoothstep(.54,.83,a)*vec3(.36,.32,.26)*(.04+.96*heat)*smoothstep(.02,.18,d.y);
        float q=max(0.,dot(d,sun));
        col+=vec3(1.,.65,.35)*heat*(.34*pow(q,15.)+.8*pow(q,400.)+3.*pow(q,7800.));
        col+=vec3(.38,.56,.77)*stars*step(.9983,hash(floor(uv*200.)))*smoothstep(.12,.8,d.y);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky=createMesh(scene,new T.SphereGeometry(9600,42,18),skyMat,0,0,0,false);
  sky.renderOrder=-10;sky.frustumCulled=false;
  const c=new T.Color();
  function colors(out,a,b,d,night,dusk){out.set(a).lerp(c.set(d),dusk).lerp(c.set(b),night);}
  function update(s,camera,target,mode){
    const {night,dusk}=s;
    colors(fog.color,0xc0d9de,0x293f57,0xf4c38d,night,dusk);
    fog.density=lerp(.000227,.00064,night);
    sky.position.copy(camera.position);
    colors(skyMat.uniforms.high.value,0x45789b,0x03132b,0x4a5f86,night,dusk);
    skyMat.uniforms.low.value.copy(fog.color);
    skyMat.uniforms.heat.value=1-night;skyMat.uniforms.stars.value=night;
    const sunDir=skyMat.uniforms.sun.value.set(-.55,1.04-.8*dusk-.24*night,.68).normalize();
    const distance=camera.position.distanceTo(target);
    const detail=distance<30,far=distance>292;
    const extent=detail?26:far?920:152;
    const anchor=detail?v(1,5,1):far?v(-259,10,40):v(1,4,0);
    if(mode==='raft')anchor.set(236,2,-508);
    if(mode==='truck')anchor.set(-467,7,315);
    if(mode==='pump')anchor.copy(target);
    if(mode==='yard'||mode==='bridge'||mode==='neighborhood')anchor.copy(target);
    light.position.copy(anchor).addScaledVector(sunDir,1250);
    light.target.position.copy(anchor);
    const cam=light.shadow.camera;
    if(cam.right!==extent){
      Object.assign(cam,{left:-extent,right:extent,bottom:-extent,top:extent});
      cam.updateProjectionMatrix();
    }
    light.shadow.normalBias=detail?.012:far?.18:.044;
    colors(light.color,0xfff0d9,0x9ecaff,0xffbf83,night,dusk);
    light.intensity=2.62-.85*dusk-1.8*night;
    colors(hemi.color,0xe1f2ff,0x7ca0cf,0xb4cce4,night,dusk);
    hemi.intensity=1.74-.12*dusk-.65*night;
    if(mode==='pump'){
      lamp.position.copy(target).add(v(-2,3,3));fill.position.copy(target).add(v(3,2.8,.5));
      lamp.intensity=night*44;fill.intensity=night*39;
    }else{
      lamp.position.set(-2,12,4);fill.position.set(7.5,11,-3);
      lamp.intensity=night*66;fill.intensity=night*44;
    }
    renderer.toneMappingExposure=1.06+night*.17;
  }
  return {update,light,fog,sky};
}

function noiseTexture(){
  const size=512,rnd=randomSource(982);
  const data=new Uint8Array(size*size*4);
  for(let k=0;k<3;k++){
    const n=[16,48,105][k],values=Array.from({length:n*n},rnd);
    const f=(i,j)=>values[(j%n)*n+i%n];
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const u=(i/size)*n,w=(j/size)*n,x=Math.floor(u),y=Math.floor(w);
      const a=ease(0,1,u-x),b=ease(0,1,w-y);
      const q=lerp(lerp(f(x,y),f(x+1,y),a),lerp(f(x,y+1),f(x+1,y+1),a),b);
      const at=4*(j*size+i);data[at+k]=Math.round(q*255);data[at+3]=255;
    }
  }
  const tex=new T.DataTexture(data,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
export function makeWater(scene,renderer,env,low){
  const target=new T.WebGLRenderTarget(low?480:1280,low?270:720,{depthBuffer:true});
  const mirror=new T.PerspectiveCamera(),projection=new T.Matrix4();
  const plane=new T.Plane(v(0,1,0),0);
  const U={mirror:{value:target.texture},proj:{value:projection},noiseTex:{value:noiseTexture()},
    time:{value:0},night:{value:0},foam:{value:0},drift:{value:0},sheen:{value:0},fogC:{value:env.fog.color},
    fogK:{value:0},sun:{value:v()},wake:{value:v()},wakeDir:{value:v()},impact:{value:v()}};
  const mat=new T.ShaderMaterial({
    uniforms:U,side:T.DoubleSide,
    vertexShader:`varying vec3 world; varying vec4 projected;
      uniform mat4 proj;
      void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;projected=proj*p;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`
      varying vec3 world;varying vec4 projected;
      uniform sampler2D mirror,noiseTex;uniform float time,night,foam,drift,sheen,fogK;
      uniform vec3 sun,wake,wakeDir,impact,fogC;
      vec3 waves(vec2 q){return texture2D(noiseTex,q).rgb;}
      float sq(float q){return q*q;}
      void main(){
        vec2 p=world.xz;float d=distance(cameraPosition,world);
        vec3 V=normalize(cameraPosition-world);
        vec2 uv=p*.009+time*vec2(.0017,-.001);
        vec3 a=waves(uv*vec2(1.,2.8)),b=waves(uv.yx*vec2(1.6,2.4)+time*vec2(-.003,.001));
        vec3 c=waves(p*vec2(.047,.108)-time*vec2(.0009,.009));
        vec3 e=waves(p*vec2(.0011,.0027)+time*vec2(.0007,-.0003));
        vec2 delta=(a.rg+b.gr-1.)*.73+(c.gr-.5)*.64+(a.bb-b.bb)*.26+(e.rg-.5)*.37;
        vec3 N=normalize(vec3(.135*delta.x,1.,.22*delta.y));
        vec2 coord=projected.xy/projected.w*.5+.5;
        coord+=delta*vec2(.018,.059)/(1.+d*.0017);
        vec3 ref=texture2D(mirror,clamp(coord,.002,.998)).rgb;
        float r=clamp(dot(V,N),0.,1.);
        float fres=.095+.84*pow(1.-r,3.8);
        vec3 sky=mix(vec3(.019,.19,.217),vec3(.002,.033,.065),night);
        vec3 sea=mix(vec3(.012,.123,.147),vec3(.0018,.021,.034),night);
        sea=mix(sea,sky,.42*e.r+.26*e.g+.15*a.r+.11*b.g+.06*b.b);
        sea*=.71+dot(N,sun)*.39+.13*e.r;
        float under=(1.-smoothstep(.7,12.,abs(p.x-11.)))*(1.-smoothstep(49.,68.,abs(p.y)));
        float dock=(1.-smoothstep(6.,13.,abs(p.x+12.)))*(1.-smoothstep(84.,113.,abs(p.y)));
        sea*=1.-max(under,dock)*.65;
        vec3 col=mix(sea,ref,clamp(fres+.13,0.,.96));
        float spec=max(0.,dot(reflect(-V,N),sun));
        col+=mix(vec3(1.,.78,.45),vec3(.24,.48,.82),night)*(.12*pow(spec,32.)+1.4*pow(spec,390.));
        float lamps=exp(-abs(p.x+2.+delta.x*2.)*.69-abs(p.y-4.+delta.y*6.)*.09);
        col+=night*vec3(.34,.18,.035)*lamps*(.35+a.b*1.6);

        // Thin, fragmented sheen curves past the bow towards the cage belts.
        // This is a narrative layer and deliberately carries no concentration scale.
        float distNorth=-p.y;
        float got=clamp(distNorth/544.,0.,1.);
        float axis=235.*smoothstep(.10,1.,got)+13.*sin(got*12.)*smoothstep(.14,.5,got);
        float width=1.45+15.*smoothstep(46.,110.,distNorth)+52.*smoothstep(90.,456.,distNorth);
        float along=distNorth/(18.+585.*drift);
        float moving=texture2D(noiseTex,(p+vec2(-.4,.9)*time)/(64.+got*460.)).r;
        float n=moving*.48+e.r*.26+a.r*.09+b.r*.07+c.g*.1;
        float lengthwise=smoothstep(-19.,2.,distNorth)*(1.-smoothstep(.76,1.08,along));
        float contour=abs((p.x-axis-2.*got)/(width*(.53+.86*sheen)));
        float pool=(1.-smoothstep(.33,1.1,contour+.54-n))*lengthwise;
        pool*=1.-.91*smoothstep(.16,.93,drift)*(1.-smoothstep(.13,.7,got));
        pool=max(pool,(1.-smoothstep(.32,1.3,length((p-impact.xz)/vec2(2.4,6.))+(.52-n)*.45))*(1.-drift*.9));
        float fragment=smoothstep(.28,.68,n*.83+pool*.34);
        float oil=pool*sheen*fragment;
        vec3 rainbow=.5+.5*cos(6.28*(n*2.07+oil*.62+vec3(.04,.25,.43)));
        vec3 film=mix(vec3(.086,.045,.025),vec3(.34,.184,.045),n)+rainbow*.096;
        film=mix(film,.14+.85*ref,fres*.69);
        film*=1.-.26*night;
        col=mix(col,film,clamp(oil*1.24,0.,.89));
        col+=vec3(.57,.36,.1)*(.6+.4*n)*smoothstep(.03,.16,oil)*(1.-smoothstep(.19,.31,oil))*.5;
        float hitDist=length(p-impact.xz);
        col+=vec3(.48,.62,.61)*foam*(.35+sin(hitDist*24.-time*14.)*.18+c.r*.32)*exp(-hitDist*1.6);
        vec2 rel=p-wake.xz;float back=-dot(rel,wakeDir.xz);
        float lateral=abs(dot(rel,vec2(-wakeDir.z,wakeDir.x)));
        float trace=(1.-smoothstep(.15,1.25,abs(lateral-1.62-max(back,0.)*.18)+a.g*.6));
        col+=vec3(.31,.41,.42)*trace*smoothstep(-3.,.4,back)*(1.-smoothstep(5.,25.,back))*(.44+c.g*.8);
        col=mix(col,fogC,1.-exp(-sq(d*fogK)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=createMesh(scene,new T.PlaneGeometry(17000,17000),mat,0,0,0,false);
  mesh.rotation.x=-PI/2;mesh.name='港湾水面与油膜示意';
  const tmp=v(),up=v(),look=v();
  function update(s,camera,hit,boat){
    const h=s.water;mesh.position.y=h;
    U.time.value=s.t;U.night.value=s.night;U.foam.value=releaseAt(s.t-1.25);U.drift.value=s.drift;U.sheen.value=s.sheen;
    U.impact.value.copy(hit);
    U.sun.value.copy(env.light.position).sub(env.light.target.position).normalize();
    U.wake.value.copy(boat.position);U.wakeDir.value.set(-Math.sin(boat.rotation.y),0,-Math.cos(boat.rotation.y));
    if(!boat.visible)U.wake.value.set(-8000,0,-8000);
    U.fogK.value=env.fog.density;
    camera.updateMatrixWorld();
    mirror.position.copy(camera.position);mirror.position.y=2*h-camera.position.y;
    camera.getWorldDirection(tmp);tmp.y*=-1;
    up.set(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;
    mirror.up.copy(up);look.copy(mirror.position).add(tmp);
    mirror.lookAt(look);mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.updateMatrixWorld();
    projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    plane.constant=-h-.01;mesh.visible=false;
    const shadows=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;
    renderer.clippingPlanes=[plane];
    renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);
    renderer.setRenderTarget(null);renderer.clippingPlanes=[];renderer.shadowMap.enabled=shadows;mesh.visible=true;
  }
  return {mesh,update,dispose:()=>{mat.dispose();target.dispose();U.noiseTex.value.dispose();}};
}
