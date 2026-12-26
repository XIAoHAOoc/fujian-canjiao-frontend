// An independent, dimensionless colour-tracer toy. This does not invoke or
// approximate the production hazard models, real coordinates or health limits.
const VERSION=1;
const SIZE=15, CENTRE=7, MAX_FRAME=6;
const DIRECTIONS={east:{label:'向右',dx:1,dy:0},west:{label:'向左',dx:-1,dy:0},north:{label:'向上',dx:0,dy:-1},south:{label:'向下',dx:0,dy:1}};
const STATIONS=[
  {id:'A',name:'中心',x:7,y:7},{id:'B',name:'右侧',x:9,y:7},{id:'C',name:'上方',x:7,y:5},
  {id:'D',name:'左侧',x:5,y:7},{id:'E',name:'下方',x:7,y:9}
];
const DEFAULT={direction:'east',drift:1,spread:1,frame:3,sensor:'A'};
const TASKS=[
  {id:'reverse',title:'方向发现',description:'保存一个有流动的对照，保持步数、流动强度和散开程度不变，将流动方向反转。观察颜料中心的变化。'},
  {id:'spread',title:'扩散发现',description:'保存对照，只提高散开程度；比较同一帧的颜料分布半径。'},
  {id:'timeline',title:'测点日记',description:'选定一个测点并保存对照，只增加观察步数，找出这个测点读数发生变化的一组实验。'},
];
const isInt=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;

function validateTrial(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.direction!=='string'||!Object.hasOwn(DIRECTIONS,value.direction)||
    !isInt(value.drift,0,2)||!isInt(value.spread,0,2)||!isInt(value.frame,0,MAX_FRAME)||
    !STATIONS.some(station=>station.id===value.sensor))return null;
  return {direction:value.direction,drift:value.drift,spread:value.spread,frame:value.frame,sensor:value.sensor};
}
function simulate(input){
  const trial=validateTrial(input);
  if(!trial)return null;
  const count=SIZE*SIZE, frames=[];
  let grid=Array(count).fill(0);grid[CENTRE*SIZE+CENTRE]=1;
  const direction=DIRECTIONS[trial.direction];
  const travel=trial.drift*.19, spread=trial.spread*.24;
  const offsets=[[1,0],[-1,0],[0,1],[0,-1]];
  for(let frame=0;frame<=MAX_FRAME;frame++){
    let mx=0,my=0,peak=0,mass=0;
    for(let i=0;i<count;i++){
      const value=grid[i];mx+=value*(i%SIZE-CENTRE);my+=value*(Math.floor(i/SIZE)-CENTRE);mass+=value;peak=Math.max(peak,value);
    }
    mx/=mass;my/=mass;
    let variance=0;
    for(let i=0;i<count;i++)variance+=grid[i]*((i%SIZE-CENTRE-mx)**2+(Math.floor(i/SIZE)-CENTRE-my)**2);
    const samples=Object.fromEntries(STATIONS.map(point=>[point.id,grid[point.y*SIZE+point.x]]));
    frames.push({grid,mx,my,peak,mass,radius:Math.sqrt(variance/mass),samples});
    if(frame===MAX_FRAME)break;
    const next=Array(count).fill(0);
    for(let i=0;i<count;i++){
      const value=grid[i];
      if(!value)continue;
      const x=i%SIZE,y=Math.floor(i/SIZE);
      const add=(dx,dy,share)=>{
        // The start is central and each simulated round travels at most one grid
        // cell, so the six-round lesson stays within the board.
        const nx=x+dx,ny=y+dy;
        next[ny*SIZE+nx]+=value*share;
      };
      add(0,0,1-travel-spread);
      add(direction.dx,direction.dy,travel);
      for(const [dx,dy] of offsets)add(dx,dy,spread/4);
    }
    grid=next;
  }
  return {trial,frames,current:frames[trial.frame]};
}
function evaluate(baseline,input){
  const base=simulate(baseline),trial=simulate(input);
  if(!base||!trial)return TASKS.map(task=>({id:task.id,complete:false,feedback:'先保存一组对照，再调整当前实验。'}));
  const a=base.trial,b=trial.trial,A=base.current,B=trial.current;
  const same=(...fields)=>fields.every(key=>a[key]===b[key]);
  const d1=DIRECTIONS[a.direction],d2=DIRECTIONS[b.direction];
  const opposite=d1.dx===-d2.dx&&d1.dy===-d2.dy;
  const reverse=opposite&&a.drift>0&&a.frame>0&&same('drift','spread','frame')&&
    A.mx*B.mx+A.my*B.my< -1e-8;
  const wider=b.spread>a.spread&&same('direction','drift','frame')&&a.frame>0&&B.radius>A.radius+1e-8;
  const changed=b.frame>a.frame&&same('direction','drift','spread','sensor')&&
    Math.abs(B.samples[b.sensor]-A.samples[a.sensor])>=.0001;
  return [
    {id:'reverse',complete:reverse,feedback:reverse?'中心朝相反方向移动：已观察到方向变化。':'保留相同流动强度、散开程度和非零步数，且流动不为零，再反转方向。'},
    {id:'spread',complete:wider,feedback:wider?'分布半径增大：已观察到散开程度变化。':'只提高散开程度，其他参数和非零观察步数保持不变。'},
    {id:'timeline',complete:changed,feedback:changed?'同一个测点在后续观察中读数改变：已记录时间变化。':'保持方向、流动、散开程度和测点不变，只增加观察步数，直到读数发生变化。'},
  ];
}

function recordKey(userId){
  if(typeof userId!=='string'||!userId)return null;
  try{return 'fjcj:student-sandbox:v1:'+encodeURIComponent(userId);}catch{return null;}
}
function emptyRecord(){return {schema:VERSION,current:{...DEFAULT},baseline:null,findings:{}};}
function validFinding(id,value){
  const baseline=validateTrial(value?.baseline),current=validateTrial(value?.current);
  if(!baseline||!current||!evaluate(baseline,current).some(task=>task.id===id&&task.complete))return null;
  return {baseline,current};
}
function readRecord(raw){
  let value;
  try{value=JSON.parse(raw);}catch{return null;}
  if(value?.schema!==VERSION)return null;
  const current=validateTrial(value.current),baseline=value.baseline===null?null:validateTrial(value.baseline);
  if(!current||value.baseline!==null&&!baseline||!value.findings||typeof value.findings!=='object'||Array.isArray(value.findings))return null;
  const findings={};
  for(const task of TASKS){const found=validFinding(task.id,value.findings[task.id]);if(found)findings[task.id]=found;}
  return {schema:VERSION,current,baseline,findings};
}
function updateRecord(previous,current,baseline,collect=false,remote=null){
  const trial=validateTrial(current),base=baseline===null?null:validateTrial(baseline);
  if(!trial||baseline!==null&&!base)return null;
  const findings={};
  for(const task of TASKS){
    // Keep saved discoveries on replay; merge existing collections before
    // storing a new local snapshot, and re-evaluate every stored claim.
    for(const old of [previous,remote]){
      const found=validFinding(task.id,old?.findings?.[task.id]);
      if(found)findings[task.id]=found;
    }
  }
  if(collect&&base)for(const task of evaluate(base,trial)){
    if(task.complete)findings[task.id]={baseline:base,current:trial};
  }
  return {schema:VERSION,current:trial,baseline:base,findings};
}
module.exports={SIZE,CENTRE,MAX_FRAME,DIRECTIONS,STATIONS,DEFAULT,TASKS,validateTrial,simulate,evaluate,recordKey,emptyRecord,readRecord,updateRecord};
