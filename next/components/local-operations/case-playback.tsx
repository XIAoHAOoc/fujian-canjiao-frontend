import {useEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {Alert,Button,Checkbox,Radio,Space} from 'antd';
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

export function CaseIntro({api,title,description,image,imageCaption,illustration,hasActions,reduceMotion,busy,onEnter,onBack}:{
 api:any;title:string;description:string;image:string;imageCaption?:ReactNode;illustration?:ReactNode;hasActions:boolean;reduceMotion:boolean;busy:boolean;onEnter:()=>void;onBack:()=>void;
}){
 const narration=useNarration(description,50,hasActions&&!reduceMotion,5000);
 const enter=useRef(onEnter),heading=useRef<HTMLHeadingElement>(null);
 enter.current=onEnter;
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{if(narration.done&&hasActions&&!reduceMotion)enter.current();},[narration.done,hasActions,reduceMotion]);
 return <section className={s.introPanel} aria-labelledby="case-intro-title">
  {illustration ?? <TeachingImage api={api} src={image} alt=""/>}
  <div className={s.introBody}>
   <span className={s.playbackEyebrow}>幕前导入</span>
   <h2 id="case-intro-title" ref={heading} tabIndex={-1}>{title}</h2>
   <NarrationText full={description} visible={narration.text}/>
   {imageCaption&&<small>{imageCaption}</small>}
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
  {waitForRanges&&!narration.revealed&&<p className={s.sourceNote}>正文播完后，地图将显示范围圈。</p>}
 </div>;
}

const {actionGeometry}=require('../../../local/case-map-geometry.cjs');
export type CaseGeometry={circles:{kilometre:number;description:string;center:[number,number]}[];routes:{id:number;locations:[number,number][];name?:string;distanceKm?:number}[];points:{name:string;location:[number,number];icon:string}[]};
export const sceneActionGeometry=(action:any):CaseGeometry=>actionGeometry(action);

export function resourceExerciseFor(action:any){
 const options=action?.resourceOptions??(action?.eventAction==='调动资源分析'?action.actionDetailsA:null);
 const text=action?.actionValue;
 if(!Array.isArray(options)||typeof text!=='string')return null;
 const expected=[...new Set<string>(options.filter(name=>typeof name==='string'&&name.trim()))];
 const matches=expected.map(name=>({start:text.indexOf(name),length:name.length}));
 if(!matches.length||matches.some(match=>match.start<0))return null;
 const start=Math.min(...matches.map(match=>match.start));
 const end=Math.max(...matches.map(match=>match.start+match.length));
 const alternatives=['市市场监督管理部门','市气象部门'].filter(name=>!text.includes(name)&&!expected.includes(name));
 const choices=[...expected,...alternatives].sort((a,b)=>a.localeCompare(b,'zh-CN'));
 return {answer:text.slice(start,end),expected,choices};
}

function useWrongChoices(passed:boolean) {
 const [wrongChoices,setWrongChoices]=useState<string[]>([]);
 return {
  check(selection:string[],expected:string[]) {
   const wrong=selection.filter(choice=>!expected.includes(choice));
   setWrongChoices(wrong);
   return wrong.length===0;
  },
  retain(selection:string[]) {
   setWrongChoices(previous=>previous.filter(choice=>selection.includes(choice)));
  },
  props(choice:string) {
   return !passed&&wrongChoices.includes(choice)?{className:s.wrongChoice,'aria-invalid':true}:{};
  },
 };
}

export function CaseResourceExercise({exercise,passed,onPass}:{exercise:NonNullable<ReturnType<typeof resourceExerciseFor>>;passed:boolean;onPass:()=>void}){
 const [selection,setSelection]=useState<string[]>([]);
 const [feedback,setFeedback]=useState('');
 const wrongChoices=useWrongChoices(passed);
 const required=exercise.expected.length;
 function confirm(){
  if(!selection.length)setFeedback('请先勾选需要协调的单位。');
  else if(selection.length!==required)setFeedback(`请选择 ${required} 个单位后再确认。`);
  else if(!wrongChoices.check(selection,exercise.expected))setFeedback('标红的单位与案例记录不一致，请重新选择。');
  else onPass();
 }
 return <section className={s.protectionExercise} aria-label="资源调动选择">
  <h3>资源调动选择</h3><p>根据本案例情景，勾选实际寻求支援的 {required} 个单位。</p>
  <Checkbox.Group value={passed?exercise.expected:selection} disabled={passed} onChange={values=>{setSelection(values as string[]);wrongChoices.retain(values as string[]);setFeedback('');}}>
   <Space direction="vertical">{exercise.choices.map(name=><Checkbox key={name} value={name} {...wrongChoices.props(name)} disabled={passed||(selection.length>=required&&!selection.includes(name))}>{name}</Checkbox>)}</Space>
  </Checkbox.Group>
  {!passed&&<div style={{marginTop:12}}><Button onClick={confirm}>确认资源选择</Button></div>}
  <div role="status">{passed?'回答正确，正文已显示调动的单位，可以进入下一步。':feedback}</div>
 </section>;
}

export function CaseResponseNote({action}:any){
 const response=action.responseText??(action.eventAction==='确定响应级别'&&typeof action.actionDetailsA==='string'?action.actionDetailsA:'');
 return response?<Alert showIcon type="info" message="案例中的应急响应级别" description={response}/>:null;
}

export function CaseResponseGuide({portCase}:{portCase:boolean}){
 return <Alert showIcon type="info" message={portCase?'什么是Ⅰ级应急响应？':'如何理解应急响应级别？'} description={<>
  {portCase?<p>Ⅰ级是四级响应中的最高级。国家预案规定，初判为特别重大突发环境事件时启动Ⅰ级响应，由事发地省级人民政府负责应对。</p>:<p>国家预案将应急响应分为Ⅰ、Ⅱ、Ⅲ、Ⅳ四级，Ⅰ级最高。相应的事件初判为特别重大、重大、较大和一般。</p>}
  <p>{portCase?'本案例引用的是区级预案的响应记录。':'本题以案例记录中采用的预案和启动级别为准。'}实际启动条件和指挥职责以适用预案为准。</p>
  <a href="https://www.mee.gov.cn/ywgz/hjyj/yjzb/201912/t20191227_751708.shtml" target="_blank" rel="noreferrer">国家突发环境事件应急预案 · 4.1 响应分级</a>
 </>}/>;
}

const portCaseQuestions:Record<string,{pattern:RegExp;prompt:string;expected:string[];choices:string[]}>= {
 '确定响应级别':{
  pattern:/启动Q区人民政府突发环境事件应急预案\s*[ⅠI1]\s*级响应/,
  prompt:'案例记录中，Q区启动了哪一级应急响应？',
  expected:['Ⅰ级'],choices:['Ⅲ级','Ⅱ级','Ⅰ级','Ⅳ级'],
 },
 '确定隔离点和疏散路线':{
  pattern:/(?<=事故中心点)\s*5\s*(?:km|公里)(?=\s*范围)/i,
  prompt:'本案例安排转移事故中心点多大范围内的群众？',
  expected:['5 公里'],choices:['1 公里','3 公里','5 公里','5.2 公里'],
 },
 '开展处置':{
  pattern:/1[、.]\s*截断污染[\s\S]*?4[、.]\s*污染处置[^。]*。/,
  prompt:'从案例记录中选出现场处置队伍开展的工作。',
  expected:['拦截污染水域','降低事故区域油气浓度','委托有资质的单位转移油污','从水面回收漂浮油污'],
  choices:['拦截污染水域','记录日常设备巡检结果','降低事故区域油气浓度','委托有资质的单位转移油污','编制事后损失评估报告','从水面回收漂浮油污'],
 },
 '调用设备':{
  pattern:/VOCs便携式检测仪、VOCs走航在线监测仪、便携式水质多参数仪、便携式测油仪/i,
  prompt:'从下列选项中选出案例用于监测大气和水体的设备。',
  expected:['VOCs便携式检测仪','VOCs走航在线监测仪','便携式水质多参数仪','便携式测油仪'],
  choices:['VOCs便携式检测仪','便携式噪声计','便携式水质多参数仪','便携式测油仪','便携式氨气检测仪','VOCs走航在线监测仪'],
 },
};

export function portCaseQuestionFor(caseId:number,action:any){
 if(caseId!==1||typeof action?.actionValue!=='string')return null;
 if(action.eventAction==='确定隔离点和疏散路线'&&action.actionValue.includes('现状道路比选示例')){
  return {answer:'现状道路比选示例',prompt:'本步路线图可用于什么？',expected:['比较现状路网条件'],
   choices:['确认2018年人员转移的实际轨迹','认定沙格村为历史安置点','比较现状路网条件']};
 }
 const question=portCaseQuestions[action.eventAction];
 const answer=question&&action.actionValue.match(question.pattern)?.[0];
 return answer?{...question,answer}:null;
}

type TextQuestion={prompt:string;expected:string[];choices:string[];textbook?:{rationale:string;source:string;followUp:string};explanation?:{text:string;href:string;label:string}};

const protectionPhotoFallback:Record<string,string>={
 '防静电工作服':'/jiao-xue/F省Q市Q区D码头碳九泄漏事件/02/2-2/防静电工作服.jpg',
 '防苯耐油手套':'/jiao-xue/F省Q市Q区D码头碳九泄漏事件/02/2-2/防苯耐油手套.jpg',
 '胶鞋':'/jiao-xue/case-5/胶鞋.jpg',
};

export function protectionChoicePhotos(question:TextQuestion,items:{path:string;label:string}[]){
 const images=new Map(question.choices.map(label=>[label,items.find(item=>item.label===label)?.path??protectionPhotoFallback[label]]));
 return [...images.values()].every(Boolean)?images:undefined;
}

export function CaseTextQuestion({question,passed,onPass,api,photos}:{question:TextQuestion;passed:boolean;onPass:()=>void;api:any;photos?:Map<string,string>}){
 const [selection,setSelection]=useState<string[]>([]);
 const [incorrect,setIncorrect]=useState(false);
 const wrongChoices=useWrongChoices(passed);
 const count=question.expected.length;
 const value=passed?question.expected:selection;
 function select(values:string[]){setSelection(values);wrongChoices.retain(values);setIncorrect(false);}
 const checkboxes=question.choices.map(choice=><Checkbox key={choice} value={choice} {...wrongChoices.props(choice)} disabled={passed||(selection.length>=count&&!selection.includes(choice))}>
  {photos&&<TeachingImage api={api} src={casePhotoSource(photos.get(choice)!)} alt="" loading="lazy"/>}<span>{choice}</span>
 </Checkbox>);
 return <section className={`${s.protectionExercise} ${s.sourceControlExercise}`} aria-label="本步选择题">
  {question.textbook&&<strong>教材研判题</strong>}
  <p id="case-text-question">{question.prompt} 请选择 {count} 项。</p>
  {count===1?<Radio.Group aria-labelledby="case-text-question" value={value[0]} disabled={passed} onChange={e=>select([e.target.value])}>
   {question.choices.map(choice=><Radio key={choice} value={choice} {...wrongChoices.props(choice)}>{choice}</Radio>)}
  </Radio.Group>:<Checkbox.Group aria-labelledby="case-text-question" className={photos?s.supplyList:undefined} value={value} disabled={passed} onChange={values=>select(values as string[])}>
   {photos?checkboxes:<Space direction="vertical">{checkboxes}</Space>}
  </Checkbox.Group>}
  {!passed&&<div style={{marginTop:10}}><Button disabled={selection.length!==count} onClick={()=>wrongChoices.check(selection,question.expected)?onPass():setIncorrect(true)}>检查答案</Button></div>}
  <div role="status">{passed?'回答正确，正文已显示。':incorrect?question.textbook?'标红的选项无法支持题目要求的判断，请重新选择。':'标红的选项与案例记录不一致，请重新选择。':''}</div>
  {passed&&question.explanation&&<Alert style={{marginTop:8}} type="info" message="手套选型依据" description={<>
   <p>{question.explanation.text}</p>
   <a href={question.explanation.href} target="_blank" rel="noreferrer">{question.explanation.label}</a>
  </>}/>}
 </section>;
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

export function CaseMapLegend({geometry,roadSource,roadNote='基于现状道路数据的车辆路线，用于课堂比选。2018年路线和集合点未公开。'}:{geometry:CaseGeometry;roadSource?:string;roadNote?:string}){
 const {circles,routes,points}=geometry;
 if(!circles.length&&!routes.length&&!points.length)return null;
 const counts=new Map<string,number>();
 for(const {name} of points)counts.set(name,(counts.get(name)||0)+1);
 return <details className={s.mapLegend} open>
  <summary>本步地图图例</summary>
  <ul>
   {circles.map(({kilometre,description},i)=><li key={i}><i style={{background:rangeColor(kilometre)}}/>{kilometre} km{description&&` · ${description}`}</li>)}
   {routes.map(({id,locations,name,distanceKm})=><li key={id}><i style={{background:'#39def5'}}/>{name??`疏散路线 ${id}`}{distanceKm!=null?` · 约 ${distanceKm} km`:` · ${locations.length} 个节点`}</li>)}
   {[...counts].map(([name,count])=><li key={name}>{name} · {count} 处</li>)}
  </ul>
  {roadSource?<small>{roadNote}<br/><a href={roadSource} target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · OSRM</small>:<small>图形来自案例资料，供课堂演示。</small>}
 </details>;
}

export function CaseSupplyGallery({api,items,equipment}:{api:any;items:{path:string;label:string}[];equipment:boolean}){
 return <section className={s.supplyList} aria-label={equipment?'监测设备图片':'应急物资图片'}>
  {items.map(({path,label})=><TeachingImage key={path} api={api} src={casePhotoSource(path)} alt={label} loading="lazy"/>)}
 </section>;
}

export const protectionAnswer='自吸过滤式防毒面具、防护眼镜、防苯耐油手套，穿防静电工作服';
export const sourceControlAnswer='通过停泵关阀、围堵软管破裂处的做法';
const protectionLabels=['自吸过滤式防毒面具','防护眼镜','防苯耐油手套','防静电工作服'];
const otherProtection=[
 {label:'防护面罩',path:'/jiao-xue/case-5/防护面罩.jpg'},
 {label:'胶鞋',path:'/jiao-xue/case-5/胶鞋.jpg'},
 {label:'防碱手套',path:'/jiao-xue/N省C市Y园区B企业液氨储罐泄漏事件/02/2-2/防碱手套.jpg'},
];

export const isProtectionExercise=(caseId:number,action:any,items:{label:string}[])=>
 caseId===1&&action?.eventAction==='选择物资'&&action.actionValue?.includes(protectionAnswer)&&
 protectionLabels.every(label=>items.some(item=>item.label===label));

export function MaskedCaseText({text,answer,revealed,label}:{text:string;answer:string;revealed:boolean;label:string}){
 const start=text.indexOf(answer);
 return <p className={s.stepText}>{revealed||start<0?text:<>{text.slice(0,start)}<span className={s.protectionMask} role="img" aria-label={label}/>{text.slice(start+answer.length)}</>}</p>;
}

export function CaseSourceControlExercise({passed,onPass}:{passed:boolean;onPass:()=>void}){
 const [choice,setChoice]=useState('');
 const [incorrect,setIncorrect]=useState(false);
 const wrongChoices=useWrongChoices(passed);
 return <section className={`${s.protectionExercise} ${s.sourceControlExercise}`} aria-label="源头控制练习">
  <p id="source-control-question">输油软管破裂后，案例中现场人员采取了哪项措施来切断污染源？</p>
  <Radio.Group aria-labelledby="source-control-question" value={passed?'isolate':choice} disabled={passed} onChange={event=>{setChoice(event.target.value);wrongChoices.retain([event.target.value]);setIncorrect(false);}}>
   <Radio value="observe" {...wrongChoices.props('observe')}>先安排人员监测油品扩散范围，暂不停止输送</Radio>
   <Radio value="isolate">停止输送并隔断油路，同时在软管破口处围堵</Radio>
   <Radio value="offshore" {...wrongChoices.props('offshore')}>仅在外围布设围油设施，暂不处理破口</Radio>
  </Radio.Group>
  {!passed&&<Button disabled={!choice} onClick={()=>wrongChoices.check([choice],['isolate'])?onPass():setIncorrect(true)}>检查答案</Button>}
  <div role="status">{passed?'回答正确，正文已显示源头控制措施。':incorrect?'再想一想，哪项措施能直接阻止油品继续从破口流出？':''}</div>
 </section>;
}

export function CaseProtectionExercise({api,items,passed,onPass}:{api:any;items:{path:string;label:string}[];passed:boolean;onPass:()=>void}){
 const [selection,setSelection]=useState<string[]>([]);
 const [feedback,setFeedback]=useState('');
 const wrongChoices=useWrongChoices(passed);
 const required=protectionLabels.length;
 // Mix the choices in a stable order so a retry doesn't move the equipment cards.
 const choices=[...new Map([...otherProtection,...items].map(item=>[item.label,item])).values()].sort((a,b)=>a.label.localeCompare(b.label,'zh-CN'));
 return <section className={s.protectionExercise} aria-label="防护装备练习">
  <p>选出本案例记录中的 {required} 件防护装备。按案例作答，现场防护须另行评估。</p>
  <Checkbox.Group className={s.supplyList} value={passed?protectionLabels:selection} disabled={passed} onChange={values=>{setSelection(values as string[]);wrongChoices.retain(values as string[]);setFeedback('');}}>
   {choices.map(({path,label})=><Checkbox key={label} value={label} {...wrongChoices.props(label)} disabled={passed||(selection.length>=required&&!selection.includes(label))}>
    <TeachingImage api={api} src={casePhotoSource(path)} alt="" loading="lazy"/>
    <span>{label}</span>
   </Checkbox>)}
  </Checkbox.Group>
  {!passed&&<Button disabled={!selection.length} onClick={()=>{
   if(selection.length!==required)setFeedback(`请选择 ${required} 件防护装备后再检查。`);
   else if(wrongChoices.check(selection,protectionLabels))onPass();
   else setFeedback('标红的装备与案例记录不一致，请重新选择。');
  }}>检查答案</Button>}
  <div role="status">{passed?'已答对。正文已显示装备名称，可以进入下一步。':feedback}</div>
 </section>;
}
