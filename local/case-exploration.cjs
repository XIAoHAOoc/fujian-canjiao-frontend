// Student atlas: use only existing, sourced geographic references; never invent
// sampling locations, historical evacuation routes, or response instructions.
const {verifiedCaseMapPoints}=require('./verified-case-map.cjs');
const {caseDisplay}=require('./case-display.cjs');
const kinds=new Set(['地理参照','村落参考','养殖水域参考','监测地区参考','周边参照','市域参考','园区参考','区域参考','异味投诉地区','居民转移地区','相关设施']);
const secure=value=>typeof value==='string'&&/^https:\/\//i.test(value);
const validCoordinate=value=>Array.isArray(value)&&value.length===2&&value.every(Number.isFinite)&&Math.abs(value[0])<=180&&Math.abs(value[1])<=90;
const stages=new Set(['find','control','response','evacuation','site','emergency']);
const rounded=coordinate=>coordinate.map(value=>value.toFixed(6)).join(',');
function explorationSites(definition){
  if(!secure(definition?.sourceUrl)||!Array.isArray(definition.stages))return [];
  const found=[],keys=new Set(),coordinates=new Set();
  for(const stage of definition.stages){
    if(!stages.has(stage?.key))continue;
    for(const point of verifiedCaseMapPoints(definition.sourceUrl,stage,undefined,true)){
      // Keep broad public reference points rather than precise accident facilities or route endpoints.
      if(!kinds.has(point.kind)||typeof point.key!=='string'||!point.key||typeof point.name!=='string'||
        /原危险品仓库/.test(point.name)||!validCoordinate(point.coordinate)||!secure(point.source)||
        typeof point.locationNote!=='string'||!point.locationNote.trim()||keys.has(point.key)||coordinates.has(rounded(point.coordinate)))continue;
      keys.add(point.key);coordinates.add(rounded(point.coordinate));
      found.push(caseDisplay({id:point.key,key:point.key,name:point.name,kind:point.kind,
        coordinate:[...point.coordinate],source:point.source,
        evidenceSource:secure(point.evidenceSource)?point.evidenceSource:definition.sourceUrl,
        note:point.locationNote}));
    }
  }
  return found.slice(0,8);
}

const directions=[
  {axis:1,sign:1,title:'最北侧',explain:'北向上，纬度越大越靠北。'},
  {axis:0,sign:1,title:'最东侧',explain:'东向右，经度越大越靠东。'},
  {axis:1,sign:-1,title:'最南侧',explain:'南向下，纬度越小越靠南。'},
  {axis:0,sign:-1,title:'最西侧',explain:'西向左，经度越小越靠西。'},
];
const evidence=[
  {prompt:'这张地理参照卡可以直接支持哪项结论？',choices:[
    {id:'confirmed',label:'在课堂地图上描述该参照点的位置'},
    {id:'sampling',label:'确认事故当天的精确采样位置'},
    {id:'route',label:'确认历史撤离路线和集合点'}],
    correct:'confirmed',explanation:'地理参照能帮助定位，但实际事故采样与历史人员活动仍需对应的现场记录。'},
  {prompt:'如果需要核实事故监测点与参照点是否一致，应优先查看哪种资料？',choices:[
    {id:'title',label:'仅凭地图地点名称'},
    {id:'confirmed',label:'对应日期、监测项目与位置的原始监测记录'},
    {id:'color',label:'地图标记的颜色'}],
    correct:'confirmed',explanation:'应将采样日期、项目、位置及原始记录一一对照，不能仅凭地名推断。'},
  {prompt:'两个地理参照点在地图上具有相对方位，能够说明什么？',choices:[
    {id:'spread',label:'污染物一定沿两点之间传播'},
    {id:'time',label:'两个地点的实际事件发生顺序'},
    {id:'confirmed',label:'两处地图参照的相对位置关系'}],
    correct:'confirmed',explanation:'空间相对位置不等于污染传播方向、事件时间顺序或实际影响范围。'},
  {prompt:'读到不同日期的地图或调查资料时，应该怎样归档？',choices:[
    {id:'merge',label:'把不同日期的资料当作同一份现场记录'},
    {id:'confirmed',label:'分别注明来源、日期和用途，并保留待核实项'},
    {id:'ignore',label:'只记录地点名称，不区分来源'}],
    correct:'confirmed',explanation:'明确资料的时空条件与证据范围，才能避免把地理参照误当成历史现场事实。'},
];
function missionDeck(sites){
  const remaining=[...sites],result=[];
  while(remaining.length){
    let target=remaining[0],direction;
    if(remaining.length>1){
      for(let step=0;step<directions.length;step++){
        const d=directions[(result.length+step)%directions.length];
        const sorted=[...remaining].sort((a,b)=>d.sign*(b.coordinate[d.axis]-a.coordinate[d.axis]));
        if(Math.abs(sorted[0].coordinate[d.axis]-sorted[1].coordinate[d.axis])>0.000001){target=sorted[0];direction=d;break;}
      }
    }
    const question=evidence[result.length%evidence.length];
    result.push({id:target.id,site:target,
      prompt:direction?`在尚未收集的标记中，找到${direction.title}的一个。`:`在地图中核对坐标 ${target.coordinate.map(value=>value.toFixed(6)).join('，')}，选择对应标记。`,
      hint:direction?direction.explain:'可使用地图下方的坐标列表，逐项与任务坐标核对。',
      evidence:{...question,choices:question.choices.map(choice=>({...choice}))}});
    remaining.splice(remaining.indexOf(target),1);
  }
  return result;
}
function plotSites(sites){
  if(!sites.length)return {points:[],extent:null};
  const axis=(index,limit)=>{
    const values=sites.map(site=>site.coordinate[index]);
    const min=Math.min(...values),max=Math.max(...values);
    const pad=Math.max((max-min)*.18,.0001);
    return [Math.max(-limit,min-pad),Math.min(limit,max+pad)];
  };
  const [west,east]=axis(0,180),[south,north]=axis(1,90);
  return {extent:{west,east,south,north},points:sites.map(site=>({id:site.id,
    x:(site.coordinate[0]-west)/(east-west)*100,y:(north-site.coordinate[1])/(north-south)*100}))};
}
const totalCollected=state=>state.index+(state.phase==='collected'?1:0);
function newSession(deck,completed=0){
  const index=Number.isInteger(completed)&&completed>=0&&completed<=deck.length?completed:0;
  return {index,phase:index===deck.length?'complete':'locate',wrongPins:[],wrongEvidence:[],hint:false};
}
function selectPin(deck,state,id){
  if(state.phase!=='locate'||!deck[state.index]||state.wrongPins.includes(id)||!deck.slice(state.index).some(mission=>mission.id===id))return state;
  return id===deck[state.index].id?{...state,phase:'evidence'}:{...state,wrongPins:[...state.wrongPins,id]};
}
function answerEvidence(deck,state,id){
  const mission=deck[state.index];
  if(state.phase!=='evidence'||!mission||state.wrongEvidence.includes(id)||!mission.evidence.choices.some(choice=>choice.id===id))return state;
  return id===mission.evidence.correct?{...state,phase:'collected'}:{...state,wrongEvidence:[...state.wrongEvidence,id]};
}
function showHint(state){return state.phase==='locate'&&!state.hint?{...state,hint:true}:state;}
function advance(deck,state){return state.phase==='collected'?newSession(deck,state.index+1):state;}
function signature(deck){return JSON.stringify(deck.map(mission=>[mission.id,...mission.site.coordinate,mission.site.source]));}
function readRecord(raw,deck){
  try{
    const value=typeof raw==='string'?JSON.parse(raw):raw;
    if(value?.schema!==1||value.signature!==signature(deck)||!Number.isInteger(value.completed)||value.completed<0||value.completed>deck.length)return null;
    return {schema:1,signature:value.signature,completed:value.completed};
  }catch{return null;}
}
function updateRecord(previous,deck,state){
  const old=readRecord(previous,deck);
  const completed=totalCollected(state);
  if(!Number.isInteger(completed)||completed<0||completed>deck.length)return old;
  return {schema:1,signature:signature(deck),completed:Math.max(old?.completed||0,completed)};
}
function recordKey(userId,caseId,version){
  if(typeof userId!=='string'||!userId||!Number.isSafeInteger(caseId)||caseId<=0||!Number.isSafeInteger(version)||version<=0)return null;
  return ['fjcj:map-exploration:v1',encodeURIComponent(userId),caseId,version].join(':');
}
module.exports={explorationSites,missionDeck,plotSites,newSession,selectPin,answerEvidence,showHint,advance,totalCollected,signature,readRecord,updateRecord,recordKey};
