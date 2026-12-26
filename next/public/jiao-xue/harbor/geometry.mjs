import * as T from './three.module.mjs';

export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const PI=Math.PI, TAU=PI*2;
export const clamp=t=>Math.max(0,Math.min(1,t));
export const ramp=(start,end,t)=>clamp((t-start)/(end-start));
export function ease(a,b,t){const s=ramp(a,b,t); return s*s*(3-2*s);}
export const lerp=(a,b,t)=>a+(b-a)*t;
export function randomSource(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
export const steel=0x83949a, silver=0xc8cecb, cream=0xf5ecd5, black=0x162029, rubber=0x242933,
  navy=0x152f3c, red=0xb83123, orange=0xfa5b19, gold=0xf5ad1f, blue=0x156482, green=0x26715e,
  concrete=0x96938b, rope=0xd6b37c;
export const group=(parent,name,x=0,y=0,z=0)=>{
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
};
export const createMesh=(parent,g,m,x=0,y=0,z=0,shadow=true)=>{
  const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;
  parent.add(o);return o;
};
export const paint=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.72,metalness:.09,...opts});
export function canvasTexture(w,h,draw) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');draw(ctx,w,h);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
export function panel(parent,x,y,z,w,h,draw,yaw=0,pitch=0,ratio=1){
  const tex=canvasTexture(Math.round(512*ratio),Math.max(64,Math.round(512*ratio*h/w)),draw);
  const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  const plane=createMesh(parent,new T.PlaneGeometry(w,h),m,x,y,z,false);
  plane.rotation.order='YXZ';plane.rotation.set(pitch,yaw,0);plane.renderOrder=3;
  return plane;
}
export function sign(parent,words,x,y,z,width,height,yaw=0,bg='#0c3546',fg='#fff2ca',pitch=0){
  return panel(parent,x,y,z,width,height,(c,w,h)=>{
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);}
    c.textAlign='center';c.textBaseline='middle';
    c.font='bold '+Math.min(h*.66,w*.92/words.length)+'px "Microsoft YaHei",Arial,sans-serif';
    c.fillStyle=fg;c.fillText(words,w/2,h*.53,w*.92);
  },yaw,pitch);
}
// One draw call per material and primitive, including thousands of tiny deck details.
export class Kit {
  constructor(parent,{low=false,shadow=true}={}){
    this.parent=parent;this.packs=new Map();this.low=low;this.shadow=shadow;this.cursor=new T.Object3D();
    this.types={
      box:()=>new T.BoxGeometry(1,1,1),
      post:()=>new T.CylinderGeometry(1,1,1,low?8:16),
      rod:()=>new T.CylinderGeometry(1,1,1,low?5:8),
      drum:()=>new T.CylinderGeometry(1,1,1,low?20:48),
      cone:()=>new T.CylinderGeometry(.22,1,1,7),
      nut:()=>new T.CylinderGeometry(1,1,1,6),
      ring:()=>new T.TorusGeometry(1,.15,8,low?20:40),
      ball:()=>new T.SphereGeometry(1,low?6:12,low?4:8),
      tree:()=>new T.DodecahedronGeometry(1,0)
    };
  }
  part(kind,x,y,z,w,h,d,color,rot=0,style='base'){
    const o=this.cursor;
    o.position.set(x,y,z);o.scale.set(w,h,d);
    if(typeof rot==='number')o.rotation.set(0,rot,0);
    else if(rot?.isVector3)o.quaternion.setFromUnitVectors(v(0,1,0),rot);
    else o.rotation.set(...rot);
    o.updateMatrix();
    const key=kind+':'+style;
    if(!this.packs.has(key))this.packs.set(key,{kind,style,list:[]});
    this.packs.get(key).list.push({matrix:o.matrix.clone(),color:new T.Color(color)});
  }
  box(...args){this.part('box',...args);}
  cyl(x,y,z,r,h,col,style='base',type='post'){this.part(type,x,y,z,r,h,r,col,0,style);}
  disc(x,y,z,r,depth,col,dir,style='metal',type='post'){this.part(type,x,y,z,r,depth,r,col,dir,style);}
  ball(x,y,z,rx,ry,rz,col,style='base'){this.part('ball',x,y,z,rx,ry,rz,col,0,style);}
  rod(a,b,r,col,style='base',kind='rod'){
    const va=v(...a),vb=v(...b),d=vb.clone().sub(va),h=d.length();if(h<.00001)return;
    const p=va.lerp(vb,.5);this.part(kind,p.x,p.y,p.z,r,h,r,col,d.multiplyScalar(1/h),style);
  }
  path(points,r,col,style='base',kind='rod'){
    for(let i=1;i<points.length;i++)this.rod(points[i-1],points[i],r,col,style,kind);
  }
  rail(a,b,height=1.06,color=gold,count=0,r=.032){
    const u=v(...a),w=v(...b),n=count||Math.max(1,Math.ceil(u.distanceTo(w)/1.8));
    for(let i=0;i<=n;i++){const p=u.clone().lerp(w,i/n);this.cyl(p.x,p.y+height*.5,p.z,r,height,color,'base','rod');}
    for(const h of [.5,1])this.rod([a[0],a[1]+height*h,a[2]],[b[0],b[1]+height*h,b[2]],r*(h===1?1:.77),color);
  }
  ladder(x,y,z,h,color=gold,width=.54){
    for(const k of [-1,1])this.cyl(x+k*width/2,y+h/2,z,.036,h,color);
    for(let i=.15;i<h;i+=.3)this.rod([x-width/2,y+i,z],[x+width/2,y+i,z],.025,color);
  }
  flush(){
    for(const {kind,style,list} of this.packs.values()){
      const geometry=this.types[kind]();
      const mat=style==='lit'?new T.MeshBasicMaterial({color:0xffffff,toneMapped:false})
        :style==='metal'?paint(0xffffff,{roughness:.44,metalness:.45})
        :style==='glass'?paint(0xffffff,{roughness:.17,metalness:.62})
        :style==='matte'?new T.MeshLambertMaterial({color:0xffffff})
        :paint(0xffffff);
      const mesh=new T.InstancedMesh(geometry,mat,list.length);
      list.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
      mesh.castShadow=this.shadow && style!=='lit';mesh.receiveShadow=style!=='lit';
      mesh.name=this.parent.name+' '+kind+' '+style;this.parent.add(mesh);
    }
    this.packs.clear();
  }
}
export function cable(parent,pts,r,color,segments=22,opts={}){
  const p=new T.CatmullRomCurve3(pts.map(p=>v(...p)));
  return createMesh(parent,new T.TubeGeometry(p,segments,r,8,false),paint(color,opts));
}
export function deckLight(parent,x,y,z,col=0xffcf7b,r=.6){
  const tex=canvasTexture(64,64,(c,w,h)=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ffffffff');g.addColorStop(.08,'#ffffffbd');
    g.addColorStop(.28,'#ffffff40');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const mat=new T.SpriteMaterial({map:tex,color:col,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false});
  const sprite=new T.Sprite(mat);sprite.scale.setScalar(r);sprite.position.set(x,y,z);
  parent.add(sprite);return sprite;
}
export function flatShape(parent,pts,y,depth,color){
  const shape=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)));
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
  const o=createMesh(parent,geo,paint(color),0,y,0);
  o.rotation.x=-PI/2;return o;
}
export function wheel(k,x,y,z,r,col=red,vertical=false) {
  const dir=vertical?v(0,0,1):v(0,1,0);
  k.part('ring',x,y,z,r,r,r,col,vertical?0:[PI/2,0,0]);
  for(let j=0;j<5;j++){
    const a=j*TAU/5;
    k.rod([x,y,z],[x+r*Math.cos(a),y+(vertical?r*Math.sin(a):0),z+(vertical?0:r*Math.sin(a))],r*.072,col);
  }
  k.disc(x,y,z,.22*r,.38*r,steel,dir,'metal','nut');
}
export function flange(k,x,y,z,r,axis='x',color=silver){
  const dir=axis==='x'?v(1,0,0):axis==='y'?v(0,1,0):v(0,0,1);
  const at=d=>[x+d*dir.x,y+d*dir.y,z+d*dir.z];
  k.disc(x,y,z,r*1.65,.72*r,black,dir,'base','drum');
  for(const side of [-1,1])k.disc(...at(side*.22*r),r*1.76,.35*r,color,dir,'metal','drum');
  for(let i=0;i<10;i++){
    const a=i*PI/5,u=r*1.43*Math.cos(a),q=r*1.43*Math.sin(a);
    const bx=x+(axis==='x'?0:u),by=y+(axis==='y'?0:axis==='x'?u:q),bz=z+(axis==='z'?0:q);
    k.disc(bx,by,bz,.126*r,r*1.17,steel,dir,'metal','nut');
    k.disc(bx+.45*r*dir.x,by+.45*r*dir.y,bz+.45*r*dir.z,r*.18,r*.18,cream,dir,'metal','nut');
  }
}
