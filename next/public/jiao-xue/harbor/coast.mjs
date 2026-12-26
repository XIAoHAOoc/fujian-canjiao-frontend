import * as T from './three.module.mjs';
import {Kit,PI,TAU,group,v,createMesh,paint,randomSource,ease,clamp,steel,cream,gold,black,red,blue,silver,orange} from './geometry.mjs';

// Z15 Web Mercator imagery in the original classroom project, centred on the berth.
// One texture pixel spans about 4.32 m at the latitude of this bay.
import {metre,X,Z,site} from './layout.mjs';
export {metre,X,Z,site,references} from './layout.mjs';
const land=[
  [[-700,-480],[-436,-480],[-511,-436],[-479,-378],[-401,-355],[-458,-315],[-455,-262],[-245,-262],[-161,-329],[-119,-318],[-95,-270],[-171,-190],[-175,-161],[-112,-197],[-67,-213],[5,-301],[78,-283],[122,-376],[247,-332],[219,-215],[319,-155],[324,-102],[258,-128],[260,-94],[175,-121],[132,-100],[176,-64],[244,-31],[269,-39],[302,-6],[280,35],[328,61],[365,62],[408,57],[448,29],[465,-20],[493,-29],[517,7],[530,33],[508,55],[487,69],[472,96],[446,112],[426,140],[418,167],[413,194],[394,215],[390,240],[373,266],[387,281],[402,295],[403,323],[447,323],[459,331],[461,434],[478,495],[491,568],[518,577],[516,617],[490,604],[478,584],[373,583],[365,599],[385,618],
    [458,679],[452,697],[463,728],[439,743],[353,837],[224,734],[191,778],[184,821],[161,868],
    [183,842],[282,917],[247,958],[147,894],[137,902],[105,952],[76,984],[40,999],[-32,1000],
    [-65,962],[-83,968],[-92,990],[-125,1014],[-168,1047],[-228,1078],[-276,1139],[-300,1236],[-329,1312],[-700,1312]],
  [[245,-327],[380,-250],[322,-72],[167,-155],[169,-161],[321,-78],[376,-248],[243,-323]],
  [[527,206],[530,161],[542,116],[545,94],[583,64],[554,110],[551,146],[545,187],[540,206]],
  [[778,555],[771,527],[776,496],[765,453],[764,413],[778,388],[798,372],[820,391],[814,425],[806,466],[800,517],[793,563]],
  [[803,379],[852,369],[863,300],[891,247],[927,201],[948,186],[1009,165],[991,203],[973,233],[1014,249],[973,313],[944,316],[920,338],[888,381],[861,395],[834,391],[803,397]],
  [[762,-480],[1027,-480],[1022,-410],[975,-403],[873,-400],[842,-377],[779,-393],[728,-449]],
  [[462,-184],[475,-155],[486,-104],[474,-85],[461,-94],[453,-163]],
  [[1276,349],[1290,251],[1364,212],[1417,272],[1604,143],[1604,567],[1501,592],[1407,554],[1327,538],[1288,418]],
  [[460,678],[605,677],[606,738],[603,738],[602,680],[460,681]],
  [[428,745],[611,839],[585,945],[582,945],[608,840],[427,748]]
];
const gauss=(u,w,x,z,rx,rz)=>Math.exp(-((u-x)**2/rx**2+(w-z)**2/rz**2));
export function elevation(u,w) {
  const relief=73*gauss(u,w,344,182,49,87)+41*gauss(u,w,400,128,32,54)
    +142*gauss(u,w,116,458,86,98)+60*gauss(u,w,182,510,80,84)
    +118*gauss(u,w,-98,328,115,178)+158*gauss(u,w,25,9,146,160)
    +72*gauss(u,w,796,462,18,77)+26*gauss(u,w,540,141,9,50)
    +54*gauss(u,w,973,283,39,76)+160*gauss(u,w,1420,481,120,101)
    +62*gauss(u,w,466,-126,8,33);
  return 4.38+relief*(.88+.056*Math.sin(.17*u)+.043*Math.sin(.14*w+.25*u)+.03*Math.cos(w*.47));
}
const inside=(u,w,polygon)=>{
  let on=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const [x,z]=polygon[i],[x0,z0]=polygon[j];
    if((z>w)!==(z0>w)&&u<(x0-x)*(w-z)/(z0-z)+x)on=!on;
  }
  return on;
};
export function coast(scene,texture,low){
  const shore=group(scene,'沿海地形');
  const rnd=randomSource(2471);
  const kit=new Kit(shore,{low:true,shadow:false});
  const sx=low?250:500,sz=low?196:392;
  const g=new T.PlaneGeometry(2304*metre,1792*metre,sx,sz);
  g.rotateX(-PI/2);
  const {position,uv}=g.attributes;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i)*2304-700,w=(1-uv.getY(i))*1792-480;
    position.setXYZ(i,X(u),elevation(u,w),Z(w));
  }
  g.computeVertexNormals();
  const mask=document.createElement('canvas');mask.width=2304;mask.height=1792;
  const ctx=mask.getContext('2d');ctx.fillStyle='black';ctx.fillRect(0,0,2304,1792);
  ctx.fillStyle='white';
  for(const polygon of land){
    ctx.beginPath();
    for(let j=0;j<polygon.length;j++){
      const [x,z]=polygon[j],[u,w]=polygon[(j+1)%polygon.length];
      ctx.lineTo(x+700,z+480);
      const count=Math.ceil(Math.hypot(x-u,z-w)/3);
      for(let k=0;k<count;k++){
        const ax=x+(u-x)*k/count,az=z+(w-z)*k/count,bx=x+(u-x)*(k+1)/count,bz=z+(w-z)*(k+1)/count;
        if(ax < -100 || ax>990 || az < -125 || az>840)continue;
        const h=elevation(ax,az)+6,straight=ax>=403&&ax<=520&&az>320&&az<620;
        kit.box(X((ax+bx)/2),h*.5-6.4,Z((az+bz)/2),straight?3.2:5,h,metre*Math.hypot(ax-bx,az-bz)+.45,
          straight?0x848787:0x766e5a,Math.atan2(bx-ax,bz-az),'matte');
        if(straight){
          kit.box(X((ax+bx)/2),3.67,Z((az+bz)/2),4,1.55,metre*Math.hypot(ax-bx,az-bz)+.7,0xaba99e,Math.atan2(bx-ax,bz-az),'matte');
        }else{
          for(let n=0;n<3;n++)kit.part('tree',X(ax)+(rnd()-.5)*10,-.4,Z(az)+(rnd()-.5)*12,4+rnd()*5,2+rnd()*4,3+rnd()*5,rnd()<.4?0x625c4e:0x857969,[rnd(),rnd(),.2],'matte');
        }
      }
    }
    ctx.closePath();ctx.fill();
  }
  const alphaMap=new T.CanvasTexture(mask);alphaMap.anisotropy=4;
  const ground=createMesh(shore,g,new T.MeshLambertMaterial({color:0xb4b7ad,map:texture,alphaMap,alphaTest:.45}),0,0,0,false);
  ground.name='港湾岸线和山体 · 形态示意';
  // Continuous, distant 3D ridges behind the industrial skyline.
  const ridges=[];
  for(let j=0;j<3;j++){
    const points=[],indices=[];
    for(let i=0;i<=260;i++){
      const a=i*TAU/260,r=3900+j*640+135*Math.cos(a*11);
      const y=(97+60*Math.sin(a*6+j)+47*Math.cos(a*13-j)+rnd()*44+j*71);
      points.push(Math.cos(a)*r,-6,Math.sin(a)*r,Math.cos(a)*r,y,Math.sin(a)*r);
      if(i){const n=i*2;indices.push(n-2,n-1,n,n-1,n+1,n);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);
    ridges.push(createMesh(shore,geo,new T.MeshBasicMaterial({color:[0x41636a,0x526875,0x687c83][j],side:T.DoubleSide}),0,0,0,false));
  }
  // A skyline is only seen from the side. Fade it when orbiting above the
  // bay so the silhouette meshes don't appear as arcs on the aerial map.
  shore.updateElevation=height=>{
    const opacity=1-ease(480,1100,height);
    for(const ridge of ridges){
      ridge.visible=opacity>.001;
      ridge.material.transparent=opacity<1;
      ridge.material.opacity=opacity;
    }
  };
  const shade=[0x385d3f,0x375c35,0x677b3e,0x365a39,0x6d8043,0x285240];
  for(const [a,b,c,d,count,polygon] of [[82,20,379,615,5400,0],[302,35,470,280,3450,0],[782,355,815,541,480,3],[525,72,567,204,260,2],[863,203,1000,488,460,4],[187,-266,306,-122,620,1]]){
    for(let i=0;i<(low?count*.43:count);i++){
      const u=a+(c-a)*rnd(),w=b+(d-b)*rnd(),h=elevation(u,w);
      if(!inside(u,w,land[polygon])||h<15||polygon===0&&u>314&&w>310)continue;
      const r=5+8*rnd();
      kit.part('tree',X(u),h+r*.35,Z(w),r,r*(.7+rnd()*.55),r,shade[~~(rnd()*shade.length)],rnd()*PI,'matte');
    }
  }
  // The residential strip follows the road west of the main wharf.
  const roofColors=[0x988270,0xbab1a0,0x946451,0x727e80,0xc1af9a,0x985948];
  const streets=randomSource(629);
  for(const [a,b,n,m,ang] of [[178,207,64,9,-.77],[296,137,55,6,-.78],[323,290,18,5,.36],[377,212,23,6,-1.28],[210,629,26,9,.14],[35,648,25,9,-.31],[214,46,16,16,-.7],[347,630,13,8,.39],
    [4,706,21,7,-.06],[126,684,13,4,.06],[288,592,14,5,.48],[365,241,12,5,-1.19]]){
    const focus=b>=570 || b===290 || b===212;
    const cs=Math.cos(ang),sn=Math.sin(ang);
    const map=(p,q)=>[a+cs*p-sn*q,b+sn*p+cs*q];
    if(focus){
      // Narrow streets sit in the wider spaces between every third row of
      // buildings. Follow the terrain in individual spans across a slope.
      for(let j=0;j<m;j+=3){
        const q=j*4.25+Math.floor(j/3)*2-3.13;
        for(let i=0;i<n;i++){
          const p=i*3.95,[u,w]=map(p,q);
          if(!inside(u,w,land[0])||elevation(u,w)>32)continue;
          const h=elevation(u,w),rise=elevation(...map(p+2,q))-elevation(...map(p-2,q));
          const tilt=Math.atan2(rise,4*metre);
          kit.box(X(u),h+.1,Z(w),4.1*metre,.24,6.46,0x6a6a62,[0,-ang,tilt],'matte');
          for(const k of [-1,1]){
            const [r,s]=map(p,q+k*.787);
            kit.box(X(r),h+.216,Z(s),4.1*metre,.17,.394,0xb2ab95,[0,-ang,tilt],'matte');
          }
          if(streets()<.6){
            const [r,s]=map(p-1.91,q+1.01),ground=elevation(r,s);
            kit.cyl(X(r),ground+1.84,Z(s),.22,4.23,0x655a45,'matte','rod');
            kit.part('tree',X(r),ground+4,Z(s),2.31,2.53,2.31,shade[~~(streets()*shade.length)],ang,'matte');
          }
        }
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      if(rnd()<.18)continue;
      const du=i*3.95, dw=j*4.25+Math.floor(j/3)*2;
      const u=a+Math.cos(ang)*du-Math.sin(ang)*dw,w=b+Math.sin(ang)*du+Math.cos(ang)*dw;
      const h=elevation(u,w);
      if(!inside(u,w,land[0])||h>36)continue;
      const height=5+Math.floor(rnd()*4)*3,W=9+rnd()*5,D=11+rnd()*5;
      kit.box(X(u),h+height/2-1,Z(w),W,height+2,D,rnd()<.65?0xb5afa4:0xc4a289,-ang,'matte');
      kit.box(X(u),h+height+.2,Z(w),W+.5,.77,D+.4,roofColors[Math.floor(rnd()*6)],-ang,'matte');
      if(focus || u>280&&u<411&&w>169&&w<376){
        // Recessed rows and rooftop plant are only needed on the village
        // approach, close enough to see individual buildings.
        const px=X(u),pz=Z(w);
        kit.box(px,h+.08,pz,W+1.25,.21,D+1.12,0x8e8c80,-ang,'matte');
        for(let dy=2.45;dy<height;dy+=3.1){
          for(let side=-1;side<=1;side+=2){
            kit.box(px+cs*W*side*.5,h+dy,pz+sn*W*side*.5,.2,1.14,D*.74,0x31414b,-ang,'matte');
            kit.box(px-sn*D*side*.5,h+dy,pz+cs*D*side*.5,W*.71,1.14,.21,0x445667,-ang,'matte');
          }
        }
        kit.box(px-.16*W,h+height+1.22,pz-.2*D,W*.31,1.54,D*.29,0xc1baad,-ang,'matte');
        if(streets()<.28)kit.cyl(px+.21*W,h+height+1.61,pz+.17*D,1.18,2.24,0x749599,'matte');
      }
    }
  }
  kit.flush();
  makeTankFarm(shore,low);
  return shore;
}
function makeTankFarm(parent,low){
  const farm=group(parent,'罐区、围堰与管廊'),kit=new Kit(farm,{low,shadow:true});
  const y=4.62,rnd=randomSource(1986);
  function tank(x,z,r,h){
    const col=rnd()<.56?0xd5d5cd:0xbfc8c5;
    kit.cyl(x,y+h/2,z,r,h,col,'base','drum');
    kit.cyl(x,y+h,z,r*.99,.48,0xddd9cc,'base','drum');
    kit.cyl(x,y+h+.34,z,r*.23,.4,steel);
    for(const f of [.04,.8,.99])kit.cyl(x,y+h*f,z,r+.15,.45,f===.8?0xb64d39:0x838b84,'base','drum');
    const n=low?10:22;
    for(let j=0;j<n;j++){
      const a=j*TAU/n,b=a+TAU/n;
      const A=[x+Math.cos(a)*r,y+h+1.14,z+Math.sin(a)*r],B=[x+Math.cos(b)*r,y+h+1.14,z+Math.sin(b)*r];
      kit.rod(A,B,.09,0x737b74);kit.cyl(A[0],A[1]-.6,A[2],.07,1.2,0x747e76,'base','rod');
    }
    for(let j=0;j<12;j++){
      const a=j*.13,b=a+.13;
      kit.rod([x+(r+.5)*Math.cos(a),y+h*j/12,z+(r+.5)*Math.sin(a)],[x+(r+.5)*Math.cos(b),y+h*(j+1)/12,z+(r+.5)*Math.sin(b)],.58,steel);
    }
    kit.rod([x,y+h+.6,z],[x+r,y+h+.6,z],.42,silver);
  }
  for(const [u,w,n,m,r,spacing,h] of [[408,425,3,1,32,77,22],[430,448,2,3,21.5,53,20],[358,506,2,2,26,69,21],[447,504,2,3,15.3,40,16],[356,540,2,2,16,45,14],[386,540,2,2,16,45,15],[416,543,5,3,8.2,24,11],[454,543,5,3,8.2,24,11],[268,311,5,2,13.4,33,18]]){
    const x=X(u),z=Z(w),W=n*spacing,D=m*spacing,cx=x+W/2-spacing/2,cz=z+D/2-spacing/2;
    kit.box(cx,4.56,cz,W,.5,D,0x747773,0,'matte');
    for(const k of [-1,1]){
      kit.box(cx,y+1,cz+D*k*.5,W,2.1,1.1,0xc0baa9);
      kit.box(cx+W*k*.5,y+1,cz,1.1,2.1,D,0xc0baa9);
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)tank(x+i*spacing,z+j*spacing,r,h);
  }
  // The southern industrial plots adjoin the SX reference area. Their tank
  // rows are diagonal to the axes of the loading terminal.
  for(const [u,w,r] of [[324,684,37],[345,703,35],[299,713,37],[320,733,35],[282,742,25],[300,756,25],[341,760,21],[358,744,23],[373,730,21],[392,709,19],[413,695,19],[422,677,16],[404,662,16]]){
    kit.box(X(u),4.55,Z(w),r*2.36,.48,r*2.36,0x797873,-PI*.25,'matte');
    tank(X(u),Z(w),r,13+r*.27);
  }
  for(const [u,w,du,dw,n,m] of [[342,389,23,14,5,2],[311,466,22,12,5,2],[342,355,28,21,3,1],[425,346,15,15,2,2]]){
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const x=X(u+i*du),z=Z(w+j*dw),h=7+Math.floor(rnd()*3)*3,W=du*3.46,D=dw*3.2;
      kit.box(x,y+h/2,z,W,h,D,0xcecabb);
      kit.box(x,y+h,z,W+.6,1,D+.7,rnd()<.6?0x3f687b:0xa9a69c);
      for(let k=-1;k<=1;k+=2){
        kit.box(x,y+h*.73,z+k*D*.5,W-6,1.55,.5,0x36536a);
        kit.box(x+k*W*.5,y+h*.73,z,.47,1.43,D-5,0x314957);
        kit.box(x,y+.63,z+k*D*.5,W+.22,1.31,.39,0x6e7370);
        kit.box(x+k*W*.5,y+.63,z,.39,1.31,D+.22,0x6e7370);
        for(let m=-W*.47;m<W*.49;m+=6)kit.box(x+m,y+h*.5,z+k*D*.5,.28,h,.56,0xc4c0b8);
        for(let m=-D*.46;m<D*.48;m+=6)kit.box(x+k*W*.5,y+h*.5,z+m,.53,h,.27,0xbbbdb3);
        for(const q of [-1,1]){
          kit.box(x+k*(W*.5+.27),y+2.11,z+q*D*.23,.19,4.39,5.81,0x526675);
          kit.box(x+k*(W*.5+.79),y+4.44,z+q*D*.23,1.69,.14,6.58,0x788591);
        }
        for(let m=-.41*W;m<W*.44;m+=8)kit.box(x+m,y+h+.69,z,.34,.39,D*.97,0x8b9ea1);
      }
    }
  }
  for(const [u,w,du,dw] of [[344,375,455,375],[335,412,458,412],[334,440,450,440],[453,336,453,413],[329,488,457,488]]){
    const x=X(u),z=Z(w),xx=X(du),zz=Z(dw);
    const horizontal=zz===z;
    kit.box((x+xx)/2,4.65,(z+zz)/2,horizontal?xx-x:11,.28,horizontal?11:zz-z,0x5d6563,0,'matte');
    for(let j=-1;j<=1;j+=2)kit.box((x+xx)/2+(horizontal?0:j*4.3),4.83,(z+zz)/2+(horizontal?j*4.3:0),horizontal?xx-x:.24,.04,horizontal?.24:zz-z,cream);
  }
  kit.flush();
}
