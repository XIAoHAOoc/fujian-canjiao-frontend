import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Checkbox,Space} from 'antd';
import {TeachingImage} from './media-input';
import {casePhotoSource} from './map-photo-player';
import s from '../../styles/original-cases.module.css';

function useNarration(text:string,speed:number,enabled:boolean,hold=0){
 const [elapsed,setElapsed]=useState(0),[paused,setPaused]=useState(false),[visible,setVisible]=useState(true);
 const characters=Array.from(text), revealTime=characters.length*speed, duration=revealTime+hold;
 const playing=enabled&&!paused&&elapsed<duration;
 useEffect(()=>{
  const update=()=>setVisible(!document.hidden);
  update();
  document.addEventListener('visibilitychange',update);
  return ()=>document.removeEventListener('visibilitychange',update);
 },[]);
 useEffect(()=>{
  if(!playing||!visible)return;
  let last=performance.now();
  const timer=window.setInterval(()=>{
   const now=performance.now(), delta=now-last;
   last=now;
   if(!document.hidden)setElapsed(value=>Math.min(duration,value+delta));
  },speed);
  return ()=>window.clearInterval(timer);
 },[playing,visible,speed,duration]);
 const revealed=!enabled||elapsed>=revealTime;
 return {playing,revealed,done:elapsed>=duration,text:revealed?text:characters.slice(0,Math.floor(elapsed/speed)).join(''),
  toggle:()=>setPaused(value=>!value),showAll:()=>{setElapsed(revealTime);setPaused(true);}};
}

function NarrationText({full,visible,className}:{full:string;visible:string;className?:string}){
 return <p className={className}>
  {visible===full?full:<><span className={s.narrationAccessible}>{full}</span><span aria-hidden="true">{visible}</span></>}
 </p>;
}

export function CaseIntro({api,title,description,image,hasActions,reduceMotion,busy,onEnter,onBack}:{
 api:any;title:string;description:string;image:string;hasActions:boolean;reduceMotion:boolean;busy:boolean;onEnter:()=>void;onBack:()=>void;
}){
 const narration=useNarration(description,50,hasActions&&!reduceMotion,5000);
 const enter=useRef(onEnter),heading=useRef<HTMLHeadingElement>(null);
 enter.current=onEnter;
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{if(narration.done&&hasActions&&!reduceMotion)enter.current();},[narration.done,hasActions,reduceMotion]);
 return <section className={s.introPanel} aria-labelledby="case-intro-title">
  <TeachingImage api={api} src={image} alt=""/>
  <div className={s.introBody}>
   <span className={s.playbackEyebrow}>幕前导入</span>
   <h2 id="case-intro-title" ref={heading} tabIndex={-1}>{title}</h2>
   <NarrationText full={description} visible={narration.text}/>
   <small role="status">{!hasActions?'本幕只有情景说明。':reduceMotion?'阅读完毕后可手动进入。':narration.playing?'导入结束后自动进入演示。':'可按自己的节奏阅读，或手动进入演示。'}</small>
   <Space wrap>
    <Button disabled={busy} onClick={onBack}>返回六幕目录</Button>
    {hasActions&&!reduceMotion&&!narration.done&&<Button disabled={busy} onClick={narration.toggle}>{narration.playing?'暂停导入':'继续导入'}</Button>}
    {!narration.revealed&&<Button onClick={narration.showAll}>显示完整幕前说明</Button>}
    <Button type="primary" loading={busy} onClick={onEnter}>{hasActions?'进入本幕演示':'完成本幕'}</Button>
   </Space>
  </div>
 </section>;
}

export function CaseStepNarration({text,reduceMotion,waitForRanges,onRevealed}:{
 text:string;reduceMotion:boolean;waitForRanges:boolean;onRevealed:()=>void;
}){
 const narration=useNarration(text,20,!reduceMotion);
 useEffect(()=>{if(narration.revealed)onRevealed();},[narration.revealed,onRevealed]);
 return <div>
  <NarrationText full={text} visible={narration.text} className={s.stepText}/>
  {!narration.revealed&&<Space wrap>
   <Button size="small" onClick={narration.toggle}>{narration.playing?'暂停正文':'继续正文'}</Button>
   <Button size="small" onClick={narration.showAll}>显示完整正文</Button>
  </Space>}
  {waitForRanges&&!narration.revealed&&<p className={s.sourceNote}>正文播完或显示全文后，地图将显示范围圈。</p>}
 </div>;
}

const {actionGeometry}=require('../../../local/case-map-geometry.cjs');
export type CaseGeometry={circles:{kilometre:number;description:string;center:[number,number]}[];routes:{id:number;locations:[number,number][]}[];points:{name:string;location:[number,number];icon:string}[]};
export const sceneActionGeometry=(action:any):CaseGeometry=>actionGeometry(action);

export function CaseResponseExercise({action}:any){
 const [selection,setSelection]=useState<string[]>([]),[confirmed,setConfirmed]=useState(false);
 const options=action.resourceOptions??(action.eventAction==='调动资源分析'?action.actionDetailsA:null);
 const resources=Array.isArray(options)?[...new Set(options.filter(name=>typeof name==='string'&&name.trim()))]:[];
 const response=action.responseText??(action.eventAction==='确定响应级别'&&typeof action.actionDetailsA==='string'?action.actionDetailsA:'');
 if(!resources.length&&!response)return null;
 return <>
  {resources.length>0&&<section className={s.stepDetails} aria-label="资源调动选择">
   <h3>资源调动选择</h3><p>按本步情景勾选需要协调的单位，再确认你的选择。</p>
   <Checkbox.Group value={selection} onChange={values=>{setSelection(values as string[]);setConfirmed(false);}}>
    <Space direction="vertical">{resources.map(name=><Checkbox key={name} value={name}>{name}</Checkbox>)}</Space>
   </Checkbox.Group>
   <div style={{marginTop:12}}><Button disabled={!selection.length} onClick={()=>setConfirmed(true)}>确认资源选择</Button></div>
   {confirmed&&<p role="status">已确认本步选择：{selection.join('、')}。本步练习不计成绩，可继续下一步。</p>}
  </section>}
  {response&&<Alert showIcon type="info" message="案例中的应急响应级别" description={response}/>}
 </>;
}

const rangeColor=(kilometre:number)=>kilometre<=1?'#ff6658':kilometre<=3?'#ffd54f':'#9aec72';

export function drawCaseGeometry(m:any,layer:any,geometry:CaseGeometry,base:string,actionName:string,waitForRanges:boolean){
 const geometries=[],circles=[],rangeLabels=[],routes=[],points=[];
 for(const {center,kilometre} of geometry.circles){
  const color=rangeColor(kilometre);
  const circle=new m.Circle(center,kilometre*1000,{symbol:{lineColor:color,lineWidth:2,lineOpacity:1,polygonFill:color,polygonOpacity:.14}});
  circles.push({circle,center,kilometre,color});
  geometries.push(circle);
 }
 for(const {locations} of geometry.routes){
  const route=new m.LineString(locations,{symbol:{lineColor:'#39def5',lineWidth:5,lineOpacity:.9}});
  routes.push(route);
  geometries.push(route);
  geometries.push(new m.Marker(locations[locations.length-1],{symbol:{markerFile:`${base}/marker/lineo.png`,markerWidth:30,markerHeight:36}}));
  if(/隔离和[撤撒]离/.test(actionName)){
   for(const location of locations.slice(0,-1))geometries.push(new m.Marker(location,{symbol:{markerFile:`${base}/marker/liner.png`,markerWidth:20,markerHeight:20}}));
  }
 }
 for(const {location,icon} of geometry.points){
  const point=new m.Marker(location,{symbol:{markerFile:`${base}/marker/${icon}.png`,markerWidth:25,markerHeight:34,markerOpacity:1}});
  points.push(point);
  geometries.push(point);
  if(actionName==='开展监测'){
   geometries.push(new m.Marker(location,{symbol:{markerFile:`${base}/marker/liner.png`,markerWidth:18,markerHeight:18}}));
  }
 }
 if(geometries.length)layer.addGeometry(geometries);
 for(const {circle,center,kilometre,color} of circles){
  const {xmax,ymax}=circle.getExtent();
  const location=[center[0]+(xmax-center[0])*.68,center[1]+(ymax-center[1])*.68];
  const label=new m.Marker(location,{symbol:{textName:`${kilometre} km`,textSize:14,textWeight:'bold',textFill:color,textHaloFill:'#092435',textHaloRadius:3}});
  layer.addGeometry(label);
  rangeLabels.push(label);
 }
 const extents=geometries.map(shape=>shape.getExtent());
 if(waitForRanges){
  for(const {circle} of circles)circle.hide();
  for(const label of rangeLabels)label.hide();
 }
 const animations=[];
 let rangesShown=false;
 let timer=0;
 function revealRanges(animate:boolean){
  if(rangesShown)return;
  rangesShown=true;
  for(const {circle} of circles){
   if(animate)circle.updateSymbol({lineOpacity:.2,polygonOpacity:0});
   circle.show();
   if(animate)animations.push(circle.animate({symbol:{lineOpacity:1,polygonOpacity:.14}},{duration:1000,easing:'out'}));
  }
  for(const label of rangeLabels)label.show();
 }
 function play(){
  if(!waitForRanges)revealRanges(true);
  if(actionName==='确定隔离点和疏散路线'){
   for(const route of routes)animations.push(route.animateShow({duration:2000,easing:'out'}));
  }
  let pulse=0;
  timer=points.length?window.setInterval(()=>{
   pulse++;
   for(const point of points)point.updateSymbol({markerOpacity:pulse%2?.65:1});
   if(pulse===6)window.clearInterval(timer);
  },450):0;
 }
 function stop(){
  window.clearInterval(timer);
  for(const animation of animations)if(animation?.playState!=='finished')animation?.finish();
 }
 return {extents,play,revealRanges,stop};
}

export function CaseMapLegend({geometry}:{geometry:CaseGeometry}){
 const {circles,routes,points}=geometry;
 if(!circles.length&&!routes.length&&!points.length)return null;
 const counts=new Map<string,number>();
 for(const {name} of points)counts.set(name,(counts.get(name)||0)+1);
 return <details className={s.mapLegend} open>
  <summary>本步地图图例</summary>
  <ul>
   {circles.map(({kilometre,description},i)=><li key={i}><i style={{background:rangeColor(kilometre)}}/>{kilometre} km{description&&` · ${description}`}</li>)}
   {routes.map(({id,locations})=><li key={id}><i style={{background:'#39def5'}}/>疏散路线 {id} · {locations.length} 个节点</li>)}
   {[...counts].map(([name,count])=><li key={name}>{name} · {count} 处</li>)}
  </ul>
  <small>图形来自案例资料，供课堂演示。</small>
 </details>;
}

export function CaseSupplyPicker({api,items,equipment}:{api:any;items:{path:string;label:string}[];equipment:boolean}){
 const [selection,setSelection]=useState<string[]>([]),[confirmed,setConfirmed]=useState(false);
 const category=equipment?'监测设备':'应急物资';
 return <section className={s.supplyPicker} aria-label={`${category}选择`}>
  <h3>选择{category}</h3>
  <p>根据本步说明，从下方已配图的项目中勾选。选择用于本次演示。</p>
  <div className={s.supplyList}>{items.map(({path,label})=><div key={path}>
   <TeachingImage api={api} src={casePhotoSource(path)} alt={label} loading="lazy" zoom/>
   <Checkbox checked={selection.includes(path)} onChange={event=>{
    setSelection(value=>event.target.checked?[...value,path]:value.filter(item=>item!==path));
    setConfirmed(false);
   }}>{label}</Checkbox>
  </div>)}</div>
  <Space wrap>
   <Button disabled={!selection.length||confirmed} onClick={()=>setConfirmed(true)}>确认选择</Button>
   <span role="status">{confirmed?`已确认 ${selection.length} 项${category}`:`已选 ${selection.length} 项`}</span>
  </Space>
 </section>;
}
