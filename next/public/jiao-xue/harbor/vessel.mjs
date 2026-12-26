import * as T from './three.module.mjs';
import {Kit,group,createMesh,paint,sign,deckLight,v,PI,TAU,flange,cable,wheel,steel,silver,cream,black,navy,rubber,red,orange,gold,blue,green,randomSource} from './geometry.mjs';
export const shipX=11.65,deck=5.45,shipLink=4.2;
export const portEdge=shipX-9.1;
const stations=[[-58,.05],[-57,1.61],[-55,3.45],[-51,5.47],[-45,7.79],[-37,8.79],[-28,9.1],[31,9.1],[40,8.88],[46,8.23],[50,7.35],[52,6.15],[53,3.3],[53.22,.05]];

// Longitudinal stations form a curved double-chine hull. The red waterline,
// deck and manifold are all local to the same translating vessel.
export function hull(parent,stations,levels,colors){
  const geo=new T.BufferGeometry(),positions=[],indices=[],rgb=[];
  const ring=stations.map(([z,x])=>[x,z]).concat([...stations].reverse().map(([z,x])=>[-x,z]));
  for(let k=1;k<levels.length;k++){
    const col=new T.Color(colors[k-1]);
    const start=positions.length/3;
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i];
      for(const [y,w,rake=0,flare=0] of [levels[k-1],levels[k]]){
        const bow=Math.max(0,1-(z-stations[0][0])/18);
        positions.push(w*x,y+flare*bow*bow,z+rake*bow);rgb.push(col.r,col.g,col.b);
      }
      const a=start+i*2,b=start+((i+1)%ring.length)*2;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  createMesh(parent,geo,paint(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.61,metalness:.24}));
  return ring;
}
function bridge(ship,low){
  const k=new Kit(ship,{low});
  const y=deck;
  k.box(0,y+1.53,37.5,14.3,3.04,18.7,0xeee9d7);
  for(let i=0;i<3;i++){
    const w=13.2-i*.83,d=13-i*.91,z=36.18-i*.2,h=y+3.02+i*2.74;
    k.box(0,h+1.31,z,w,2.66,d,cream);
    k.box(0,h,z,w+1.42,.19,d+1.46,0xd3cdb8);
    for(let n=-3;n<=3;n++){
      k.box(n*1.5,h+1.54,z-d/2-.025,.99,1.02,.12,navy,0,'glass');
      k.box(n*1.5,h+2.04,z-d/2-.097,1.19,.12,.28,steel);
    }
    for(const q of [-1,1]){
      for(let n=-2;n<=2;n++)k.box(q*(w/2+.042),h+1.5,z+n*1.85,.08,.96,.92,n===i?0xf2c87c:0x284555,0,n===i?'lit':'glass');
      k.rail([q*(w/2+.59),h+.1,z-d/2-.61],[q*(w/2+.59),h+.1,z+d/2+.61],1.03,cream);
      k.box(q*(w/2+.05),h+1,z+d/2-1.02,.16,1.99,1,0x768586);
    }
    k.rail([-w/2-.57,h+.1,z-d/2-.61],[w/2+.57,h+.1,z-d/2-.61],1,cream);
  }
  const h=y+11.33;
  k.box(0,h,35.1,18.7,.36,10.37,cream);
  k.box(0,h+1.35,34.65,14.8,2.71,8.61,0xe8e4d7);
  k.box(0,h+1.68,34.65,14.97,1.41,8.78,0x183649,0,'glass');
  for(let i=-6;i<7;i++)k.box(i*1.13,h+1.72,30.18,.099,1.58,.18,cream);
  for(const q of [-1,1]){
    for(let i=-3;i<=3;i++)k.box(q*7.54,h+1.69,34.65+i*1.2,.13,1.54,.09,cream);
    k.rail([q*9.13,h+.21,30.15],[q*9.13,h+.21,40.07],1.09,cream);
    k.rail([q*9.15,h+.21,30.18],[q*7.44,h+.21,30.18],1.09,cream);
    k.cyl(q*6.04,h+4.3,34,.066,3.1,cream);
    k.ball(q*6.04,h+5.84,34,.59,.66,.59,cream);
    k.ball(q*9.06,h+1.4,30.8,.14,.16,.14,q<0?red:0x2ef59c,'lit');
    deckLight(ship,q*9.06,h+1.4,30.8,q<0?0xff6353:0x63ffaf,1.08);
    k.box(q*7.8,10.6,44.3,.62,4.14,4.42,cream);
    for(const z of [41.8,46.3])k.rod([q*6.99,10,z],[q*8.43,14.25,z],.14,cream);
    k.ball(q*8.2,11.45,44.15,1.04,1.07,3.95,orange);
    k.box(q*8.2,11.84,44.15,2.0,.64,4.35,orange);
    k.box(q*9.186,11.9,44.15,.11,.4,2.69,navy);
  }
  k.box(0,h+2.86,34.65,15.53,.31,9.39,cream);
  k.cyl(0,h+6.92,35.4,.175,7.95,cream);
  for(let i=0;i<3;i++)k.box(0,h+4.48+i*2.54,35.4,6.03-i,.12,.25,silver);
  k.cyl(0,h+11.17,35.4,.21,.28,0xff5038,'lit');
  k.cyl(0,h+4.4,32,.23,2.21,steel);
  const radar=group(ship,'雷达',0,h+5.6,32),rk=new Kit(radar);
  rk.box(0,0,0,3.18,.26,.43,cream);rk.flush();
  k.box(0,13.8,45.57,5.25,10.89,4.6,0x883930);
  k.box(0,19.69,45.57,5.31,1.36,4.66,black);
  k.box(0,16.39,45.57,5.3,1.82,4.61,cream);
  for(let i=-1;i<=1;i++)k.cyl(i*1.4,20.88,45.5,.55,1.61,black);
  k.ladder(3.44,8.5,28.13,8.27,cream);
  for(const q of [-1,1])for(let i=0;i<8;i++)k.disc(q*7.17,7.45,30.6+i*1.8,.26,.12,0x172d38,v(1,0,0));
  k.flush();return radar;
}
export function makeTanker(scene,low){
  const ship=group(scene,'装载油轮',shipX,0,0),k=new Kit(ship,{low});
  const outline=hull(ship,stations,[[-5.3,.62,5],[-2.52,.95,2],[1.16,1,0],[1.36,1],[5.22,1,0,1.25],[5.45,1,0,1.3]],[0x753a29,0xa94332,0xede8c4,0x172d36,0x853528]);
  const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
  const mainDeck=createMesh(ship,new T.ShapeGeometry(shape),paint(0x8e4334,{roughness:.84}),0,deck+.006,0);
  mainDeck.rotation.x=-PI/2;
  const radar=bridge(ship,low);
  const y=deck;
  for(const side of [-1,1]){
    for(let j=1;j<stations.length;j++){
      const [a,u]=stations[j-1],[b,w]=stations[j];
      const z1=y+Math.max(0,1-(a+58)/18)**2*1.3,z2=y+Math.max(0,1-(b+58)/18)**2*1.3;
      const p=[side*u,z1,a],q=[side*w,z2,b];
      k.rod(p,q,.137,0xb75d37);
      if(a===-28&&side<0){k.rail(p,[-9.1,y,-1.6],1.12,cream,16);k.rail([-9.1,y,1.6],q,1.12,cream,17);}
      else k.rail(p,q,1.12,cream);
    }
    for(let z=-24;z<=23;z+=7.64){
      const x=side*4.9;
      k.cyl(x,y+.26,z,1.15,.47,0x8f8f81,'base','drum');
      k.cyl(x,y+.59,z,1.25,.21,cream,'base','drum');
      k.cyl(x,y+.75,z,.91,.16,0xc1c0ad);
      k.cyl(x,y+.88,z,.32,.12,steel);
      if(!low) for(let n=0;n<12;n++)k.cyl(x+1.09*Math.cos(n*PI/6),y+.74,z+1.09*Math.sin(n*PI/6),.052,.126,steel,'metal','nut');
      k.box(x+side*1.8,y+.41,z,.24,.8,1.8,0xab6344);
      k.cyl(side*3,y+.7,z+1.28,.142,1.44,steel);
      wheel(k,side*3,y+1.51,z+1.28,.258,gold);
      k.rod([side*.6,y+.48,z+1.28],[x,y+.48,z+1.28],.134,0xbfbcaa);
    }
    for(const x of [7.74,8.63])k.box(x*side,y+.038,2,.097,.035,57.53,0xffd45e);
    for(const z of [-36,-26,21,39]){
      const x=side*(z===-36?7.25:8);
      k.box(x,y+.096,z,1.05,.19,1.74,black);
      for(const a of [-.47,.47]){
        k.cyl(x,y+.45,z+a,.28,.71,black);k.cyl(x,y+.89,z+a,.36,.14,gold);
      }
    }
    for(const z of [-36,23]){
      k.cyl(side*3.3,y+2.82,z,.27,5.6,0xdcd8c6);
      k.cyl(side*3.3,y+5.84,z,.44,.47,red);
      k.cyl(side*3.3,y+5.28,z,.49,.125,steel);
      k.rod([side*3.3,y+3.0,z],[side*4.16,y,z+.96],.081,cream);
    }
  }
  for(let i=-3;i<=3;i++){
    const x=i*.608;
    k.rod([x,y+.887,-38],[x,y+.887,28.2],.196,[silver,red,cream,gold,silver,cream,steel][i+3],'metal','post');
    for(let z=-36;z<=26;z+=6.7){
      k.rod([x,y+.887,z],[x,y+.887,z+.23],.293,steel,'metal','post');
      k.rod([x,y+.887,z+.27],[x,y+.887,z+.38],.217,i===0?orange:0x715f55);
    }
  }
  for(let z=-36;z<28;z+=3.32){
    k.box(0,y+.42,z,4.79,.35,.28,steel);k.box(0,y+1.41,z,1.83,.12,3.35,0xadab98);
    if(Math.abs(z)>1.9)for(const x of [-.91,.91])k.rail([x,y+1.52,z-1.62],[x,y+1.52,z+1.64],.97,cream,2,.028);
  }
  // Receiver manifold is part of the moving ship. A bolted connection stays
  // intact throughout the animation, distinct from the tear on the hose.
  const mh=7.53,bx=shipLink-shipX;
  k.rod([bx,mh,0],[0,mh,0],.231,0xddd4b7,'metal','drum');
  for(const x of [bx+.18,bx+.83,-4.4,-2.4])flange(k,x,mh,0,.236);
  for(const z of [-1.12,1.12]){
    k.rod([bx+.82,mh-.28,z],[-1.43,mh-.28,z],.175,0xba8661,'metal','post');
    flange(k,bx+.83,mh-.28,z,.18,'x',0xbab29e);
    k.disc(bx+.73,mh-.28,z,.23,.13,red,v(1,0,0));
  }
  k.box(-5.24,y+.19,0,5,.36,3.16,0x6c372e);
  for(let i=0;i<6;i++)k.box(-5.24,y+.39,-1.3+.52*i,4.8,.061,.054,0xeab64c);
  for(const x of [-6.3,-3.37]){
    k.box(x,6.42,0,.35,1.61,1.23,0x84948d);
    k.box(x,7.12,0,.42,.205,2.83,steel);
  }
  k.cyl(-3.34,mh+.56,0,.131,1.19,silver);
  k.cyl(-3.34,mh+.25,0,.323,.49,0x1c7573);
  wheel(k,-3.34,mh+1.21,0,.364,red);
  for(const z of [-.56,.56])k.box(-7.07,6.88,z,.166,2.73,.166,cream);
  k.rod([-7.07,8.26,-.67],[-7.07,8.26,.67],.078,cream);
  // Raised forecastle, winches, chain, mast and draft marks.
  k.box(0,y+.62,-40.55,13.92,1.3,7.24,0x913e2e);
  for(const x of [-3.07,3.07]){
    k.cyl(x,y+2,-41.28,1.06,1.32,0x373f40);k.cyl(x,y+2.76,-41.28,1.18,.17,silver);
    k.rod([x,y+1.85,-42.1],[x*.44,y+1.48,-51],.19,0x353b3b);
  }
  k.cyl(0,y+5.97,-49.1,.112,10.55,cream);
  for(let j=0;j<3;j++)k.box(0,y+6+j*2.05,-49.1,4.6-j,.17,.124,cream);
  k.rod([0,y+9.1,-49.1],[0,y+.91,-41.4],.052,black);
  for(let j=0;j<10;j++)k.box(-9.131,1.07+j*.28,-21,.064,.079,j%2?.22:.49,cream);
  k.flush();
  sign(ship,'C9',-6.03,7.5,.241,.67,.27,0,'#266557');
  sign(ship,'03',-9.122,3.21,-19.83,1.86,1.04,-PI/2,null,'#f4e3c1');
  function set(s){
    ship.position.set(shipX+s.approach*45,s.vessel,s.approach*32);
    radar.rotation.y=s.t*.72;
  }
  return {ship,set};
}
