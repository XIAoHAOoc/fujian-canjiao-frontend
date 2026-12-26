import {buildWorld} from './world.mjs';
import {draw,drawComparison} from './graphics.mjs';
try{
  const query=new URLSearchParams(location.search);
  const w=Number(query.get('width')),h=Math.round(w*9/16);
  const el=document.querySelector('canvas');
  const world=await buildWorld(el,query.get('low')==='1');
  world.resize(w,h);
  const gl=world.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  console.log(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL');
  const timeline=await (await fetch('timeline.json')).json();
  const frame=document.createElement('canvas');frame.width=w;frame.height=h;
  const ctx=frame.getContext('2d',{alpha:false});
  window.capture=({t,view,raw,comparison,lesson})=>{
    try{
      const start=performance.now();
      const f=world.render(t,view,undefined,comparison);
      ctx.drawImage(el,0,0,w,h);
      if(lesson)drawComparison(ctx,f);
      else if(!raw)draw(ctx,f,timeline);
      const data=frame.toDataURL('image/jpeg',.968).split(',')[1];
      return {data,ms:Math.round(performance.now()-start),info:[f.triangles,f.draws]};
    }catch(e){return {error:e.message+'\n'+e.stack};}
  };
}catch(e){console.error(e.message,e.stack);window.failure=e.message+'\n'+e.stack;}
