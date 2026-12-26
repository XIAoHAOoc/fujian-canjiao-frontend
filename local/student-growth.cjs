// A read-only projection of voluntary student play. Never infer formal grades,
// query unlisted accounts/versions, or add XP for repeated play.
const challenge=require('./case-challenge.cjs');
const exploration=require('./case-exploration.cjs');
const storyEngine=require('./case-story.cjs');
const sandbox=require('./student-sandbox.cjs');
const expedition=require('./student-expedition.cjs');
const room=require('./student-room.cjs');
const arcade=require('./student-arcade.cjs');
const {caseDisplay}=require('./case-display.cjs');
const positive=value=>Number.isSafeInteger(value)&&value>0;
const POINTS={challenge:30,map:10,story:20,sandbox:40};
const LEVELS=[
  {xp:0,title:'探索新手'},{xp:60,title:'线索学徒'},{xp:160,title:'进阶探索员'},
  {xp:320,title:'独立调查员'},{xp:600,title:'综合探索家'},{xp:1000,title:'档案研究员'}
];
const MODES=[
  {id:'challenge',title:'案例侦探',unit:'个案例'},
  {id:'map',title:'地图档案',unit:'个地标'},
  {id:'story',title:'剧情结局',unit:'个结局'},
  {id:'sandbox',title:'实验发现',unit:'项发现'},
];
function buildCatalog(definitions){
  const unique=new Map();
  for(const value of Array.isArray(definitions)?definitions:[]){
    if(!positive(value?.eventId)||!positive(value?.definitionVersion)||typeof value.eventName!=='string'||!value.eventName.trim())continue;
    const old=unique.get(value.eventId);
    if(!old||old.definitionVersion<value.definitionVersion)unique.set(value.eventId,value);
  }
  return [...unique.values()].map(value=>{
    const definition=caseDisplay(value);
    const sites=exploration.explorationSites(definition);
    const deck=exploration.missionDeck(sites);
    return {id:definition.eventId,version:definition.definitionVersion,name:definition.eventName,definition,
      challenge:challenge.buildDeck(definition,0).length>0,sites,deck,story:storyEngine.buildStory(definition)};
  });
}
function titleKey(studentId){
  if(!sandbox.recordKey(studentId))return null;
  return 'fjcj:student-growth-title:v1:'+encodeURIComponent(studentId);
}
function readProgress(catalog,studentId,getItem){
  if(!titleKey(studentId)||typeof getItem!=='function')return null;
  try{
    // Construct only the exact account + current library version keys. No
    // localStorage enumeration and no additional server-side student data.
    const cases=catalog.map(item=>{
      const key=engine=>engine.recordKey(studentId,item.id,item.version);
      const puzzle=item.challenge?challenge.readRecord(getItem(key(challenge))):null;
      const map=item.deck.length?exploration.readRecord(getItem(key(exploration)),item.deck):null;
      const story=item.story?storyEngine.readRecord(getItem(key(storyEngine)),item.story):null;
      const endings=storyEngine.ENDINGS.filter(ending=>!!story?.routes[ending.id]).map(({id,title})=>({id,title}));
      const landmarks=item.deck.map((mission,index)=>({id:mission.id,title:index<(map?.completed??0)?mission.site.name:null,found:index<(map?.completed??0)}));
      return {id:item.id,version:item.version,name:item.name,challenge:{available:item.challenge,complete:!!puzzle,best:puzzle?.best??null},
        map:{count:map?.completed??0,total:item.deck.length,landmarks},
        story:{count:endings.length,total:item.story?storyEngine.ENDINGS.length:0,endings,inProgress:!!story?.path.length&&!storyEngine.replay(item.story,story.path)?.ending}};
    });
    const record=sandbox.readRecord(getItem(sandbox.recordKey(studentId)));
    const discoveries=sandbox.TASKS.map(task=>({id:task.id,title:task.title,found:!!record?.findings[task.id]}));
    const raw=getItem(expedition.recordKey(studentId)),expeditionRecord=expedition.readRecord(raw);
    const roomRaw=getItem(room.recordKey(studentId)),roomRecord=room.readRecord(roomRaw);
    const arcadeRaw=getItem(arcade.recordKey(studentId)),arcadeRecord=arcade.readRecord(arcadeRaw);
    return {cases,discoveries,titleRaw:getItem(titleKey(studentId)),expeditionRecord,expeditionIssue:!!raw&&!expeditionRecord,roomRecord,roomIssue:!!roomRaw&&!roomRecord,arcadeRecord,arcadeIssue:!!arcadeRaw&&!arcadeRecord};
  }catch{return null;}
}

function levelFor(xp){
  let index=0;
  while(index+1<LEVELS.length&&xp>=LEVELS[index+1].xp)index++;
  const current=LEVELS[index],next=LEVELS[index+1]??null;
  return {number:index+1,title:current.title,xp,min:current.xp,next:next?.xp??null,
    progress:next?Math.min(100,Math.floor((xp-current.xp)*100/(next.xp-current.xp))):100,
    remaining:next?next.xp-xp:0};
}
function readTitle(raw,unlocked){
  try{
    const value=JSON.parse(raw);
    return value?.schema===1&&typeof value.title==='string'&&unlocked.some(item=>item.id===value.title)?value.title:null;
  }catch{return null;}
}
function badge(id,title,description,current,target,available=true){
  return {id,title,description,current:Math.min(current,target),target,available,unlocked:available&&current>=target};
}
function selectCase(cases,kind,advanced=false){
  const available=cases.filter(row=>kind==='challenge'?row.challenge.available&&!row.challenge.complete:
    kind==='map'?row.map.total>0&&row.map.count<row.map.total:row.story.total>0&&row.story.count<row.story.total);
  // Prioritise work already started (or the most complete collection);
  // don't recommend an already finished collection.
  if(kind==='map')available.sort((a,b)=>b.map.count-a.map.count||a.id-b.id);
  if(kind==='story')available.sort((a,b)=>{
    if(advanced)return b.story.count-a.story.count||Number(b.story.inProgress)-Number(a.story.inProgress)||a.id-b.id;
    return Number(b.story.inProgress)-Number(a.story.inProgress)||b.story.count-a.story.count||a.id-b.id;
  });
  return available[0]?.id??null;
}
function mission(id,title,description,kind,count,target,prerequisite,available,cases,advanced=false){
  const complete=available&&count>=target;
  const state=!available?'unavailable':complete?'complete':prerequisite?'ready':'locked';
  const caseId=kind==='sandbox'?null:selectCase(cases,kind,advanced);
  const action=state==='ready'&&(kind==='sandbox'||caseId!==null)?{kind,caseId}:null;
  return {id,title,description,kind,count:Math.min(count,target),target,state,action};
}
function summarize(progress){
  if(!progress)return null;
  const cases=progress.cases;
  const journey={...expedition.project(progress.expeditionRecord,progress),issue:!!progress.expeditionIssue};
  const metrics={
    challenge:{count:cases.filter(row=>row.challenge.complete).length,total:cases.filter(row=>row.challenge.available).length},
    map:{count:cases.reduce((n,row)=>n+row.map.count,0),total:cases.reduce((n,row)=>n+row.map.total,0)},
    story:{count:cases.reduce((n,row)=>n+row.story.count,0),total:cases.reduce((n,row)=>n+row.story.total,0)},
    sandbox:{count:progress.discoveries.filter(item=>item.found).length,total:progress.discoveries.length},
  };
  const {challenge:c,map:m,story:s,sandbox:l}=metrics;
  const perfect=cases.filter(row=>row.challenge.best&&row.challenge.best.firstTry===row.challenge.best.total).length;
  const fullMaps=cases.filter(row=>row.map.total>0&&row.map.count===row.map.total).length;
  const fullStories=cases.filter(row=>row.story.total>0&&row.story.count===row.story.total).length;
  const allModes=cases.filter(row=>row.challenge.complete&&row.map.total>0&&row.map.count===row.map.total&&row.story.total>0&&row.story.count===row.story.total).length;
  const breadth=Object.values(metrics).filter(mode=>mode.count>0).length;
  const badges=[
    badge('detective','初级侦探','完成首个案例侦探挑战',c.count,1,c.total>0),
    badge('perfect','完美档案','在一个侦探挑战中全部首次答对且未用提示',perfect,1,c.total>0),
    badge('atlas','地图漫游者','收集第一条地理参照档案',m.count,1,m.total>0),
    badge('map-master','地标收藏家','集齐任意一个案例的地图档案',fullMaps,1,m.total>0),
    badge('story','故事观察者','发现首个虚构剧情结局',s.count,1,s.total>0),
    badge('story-master','多结局探索家','集齐一个案例的三种剧情结局',fullStories,1,s.total>0),
    badge('lab','实验新星','收录第一项沙盒实验发现',l.count,1,l.total>0),
    badge('lab-master','实验发现家','收录全部沙盒实验发现',l.count,l.total,l.total>0),
    badge('all-round','全能探索员','四类玩法均获得至少一项成果',breadth,4,Object.values(metrics).every(mode=>mode.total>0)),
    badge('case-master','案例收藏家','在同一案例集齐侦探、地图与剧情成果',allModes,1,cases.some(row=>row.challenge.available&&row.map.total>0&&row.story.total>0)),
    badge('curator','档案馆策展人','完成校园档案馆远征并收集三枚印章',journey.completedChapters,expedition.CHAPTERS.length,journey.choices.length>0),
  ];
  const xp=Object.entries(metrics).reduce((n,[id,mode])=>n+mode.count*POINTS[id],0);
  const level=levelFor(xp);
  const unlocked=badges.filter(item=>item.unlocked);
  const chosenTitle=readTitle(progress.titleRaw,unlocked);
  const title=unlocked.find(item=>item.id===chosenTitle)?.title??level.title;
  const first=[
    mission('starter','初次探案','完成一个侦探挑战后，开启地图成长任务。','challenge',c.count,1,true,c.total>0,cases),
    mission('landmark','寻找地标','收集一个地图档案；无侦探题源的案例库可直接开始。','map',m.count,1,c.count>0||c.total===0,m.total>0,cases),
    mission('ending','故事开篇','发现一种剧情结局；无地图任务可直接开始。','story',s.count,1,m.count>0||m.total===0,s.total>0,cases),
    mission('experiment','第一项发现','完成沙盒控制变量实验并收录发现。','sandbox',l.count,1,s.count>0||s.total===0,l.total>0,cases),
  ];
  const advanced=[
    mission('map-collection','完整地图册','集齐任意一个案例的全部可用地标。','map',fullMaps,1,m.count>0,m.total>0,cases,true),
    mission('story-collection','结局图鉴','尝试不同调查路径，集齐一个案例的结局。','story',fullStories,1,s.count>0,s.total>0,cases,true),
    mission('lab-collection','实验图鉴','完成并收录三个不同的实验发现。','sandbox',l.count,l.total,l.count>0,l.total>0,cases,true),
  ];
  const data={...progress,expedition:journey,arcade:arcade.project(progress.arcadeRecord,!!progress.arcadeIssue),metrics,level,xp,title,chosenTitle,badges,missions:[...first,...advanced]};
  return {...data,room:room.project(progress.roomRecord,data,!!progress.roomIssue)};
}
module.exports={POINTS,LEVELS,MODES,buildCatalog,titleKey,readProgress,levelFor,readTitle,summarize};
