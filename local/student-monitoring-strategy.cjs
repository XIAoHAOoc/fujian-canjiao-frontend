// A student's optional classroom observation plan, based only on retained runs
// and the existing candidate landmarks. No new simulation or formal answer.
const replay=require('./diffusion-replay.cjs');
const review=require('./student-evidence-review.cjs');
const placement=require('./student-monitoring-placement.cjs');
const MAX_ENTRIES=40,MAX_NOTE=240;
const INTENTS=['focus','contrast','later'];
const finite=n=>typeof n==='number'&&Number.isFinite(n);
function validFrame(frame){
  const token=review.frameToken(frame);
  return token&&frame.parameters.level>0&&Array.isArray(frame.result.features)&&
    (frame.result.input.model!=='河流一维对流扩散'||!!frame.result.river)?token:null;
}
function series(frames,catalog,rows){
  if(!catalog||!Array.isArray(frames)||!Array.isArray(rows))return null;
  const newest=frames.at(-1),currentToken=validFrame(newest);
  if(!currentToken||currentToken!==catalog.frameToken||frames.filter(frame=>frame?.id===newest.id).length!==1)return null;
  const points=rows.flatMap((row,index)=>{
    const item=catalog.items.find(p=>p.id===row?.item?.id&&p.token===row.item.token);
    return item&&row.point?.token===item.token&&placement.pointToken(item.point)===item.token?
      [{id:item.id,token:item.token,point:item.point,name:item.point.properties.name,number:index+1}]:[];
  });
  const key=replay.timeKey(newest.result.input.model);
  if(!key)return {timeKey:null,frames:[],points};
  const byTime=new Map();
  for(const frame of frames.slice(-replay.MAX_FRAMES)){
    const token=validFrame(frame);
    if(!token||frames.filter(f=>f?.id===frame.id).length!==1||!replay.sameConditions(newest,frame,key)||
      !finite(frame.parameters[key])||frame.parameters[key]<=0)continue;
    // For repeated model times, use the most recently confirmed retained result.
    byTime.set(frame.parameters[key],{frame,token,time:frame.parameters[key],isCurrent:token===currentToken});
  }
  return {timeKey:key,frames:[...byTime.values()].sort((a,b)=>a.time-b.time),points};
}
const fresh=scope=>({scope,open:false,frameToken:null,pointToken:null,entries:[],sequence:0,notice:null});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
const setOpen=(state,scope,open)=>({...current(state,scope),open:!!open});
const frameAt=(data,token)=>data?.frames.find(f=>f.token===token)??null;
const pointAt=(data,token)=>data?.points.find(p=>p.token===token)??null;
const cellAt=(state,frameToken,pointToken)=>state.entries.find(e=>!e.archived&&e.frameToken===frameToken&&e.pointToken===pointToken)??null;
const validPair=(data,frameToken,pointToken)=>!!frameAt(data,frameToken)&&!!pointAt(data,pointToken);
const available=data=>!!data?.timeKey&&data.frames.length>=2&&data.points.length>0;
function view(state,scope,data){
  const s=current(state,scope);
  const frame=s.frameToken===null?data?.frames[0]??null:frameAt(data,s.frameToken);
  const point=s.pointToken===null?data?.points[0]??null:pointAt(data,s.pointToken);
  const active=s.entries.filter(e=>!e.archived&&validPair(data,e.frameToken,e.pointToken));
  const archived=s.entries.filter(e=>e.archived||!validPair(data,e.frameToken,e.pointToken));
  return {frame,point,active,archived,cell:frame&&point?cellAt({...s,entries:active},frame.token,point.token):null,
    available:available(data),frameMissing:s.frameToken!==null&&!frame,pointMissing:s.pointToken!==null&&!point};
}
function reconcile(state,scope,data){
  const s=current(state,scope);
  // A temporarily unavailable catalog (e.g. draft parameters) is not a change in
  // saved evidence. Once a confirmed catalog is available, archive invalid cells.
  if(!data)return s;
  let changed=false;
  const entries=s.entries.map(entry=>{
    if(entry.archived||validPair(data,entry.frameToken,entry.pointToken))return entry;
    changed=true;return {...entry,archived:true};
  });
  return changed?{...s,entries,notice:null}:s;
}
function selectFrame(state,scope,data,token){
  const s=current(state,scope);
  return frameAt(data,token)?{...s,frameToken:token,notice:null}:s;
}
function selectPoint(state,scope,data,token){
  const s=current(state,scope);
  return pointAt(data,token)?{...s,pointToken:token,notice:null}:s;
}
function selectCell(state,scope,data,frameToken,pointToken){
  const s=current(state,scope);
  return validPair(data,frameToken,pointToken)?{...s,frameToken,pointToken,notice:null}:s;
}
function change(state,scope,data,frameToken,pointToken,patch){
  const s=reconcile(state,scope,data);
  if(!available(data)||!validPair(data,frameToken,pointToken)||!patch||typeof patch!=='object')return s;
  const old=cellAt(s,frameToken,pointToken);
  const intent=Object.hasOwn(patch,'intent')?patch.intent:old?.intent??null;
  const note=Object.hasOwn(patch,'note')?patch.note:old?.note??'';
  if((intent!==null&&!INTENTS.includes(intent))||typeof note!=='string')return s;
  if(intent===null&&!note.trim())return old?{...s,entries:s.entries.filter(e=>e.id!==old.id),notice:null}:s;
  if(old)return {...s,entries:s.entries.map(e=>e.id===old.id?{...e,intent,note:note.slice(0,MAX_NOTE)}:e),notice:null};
  if(s.entries.length>=MAX_ENTRIES)return {...s,notice:'full'};
  const sequence=s.sequence+1,entry={id:sequence,frameToken,pointToken,intent,note:note.slice(0,MAX_NOTE),archived:false};
  return {...s,sequence,entries:[...s.entries,entry],notice:null};
}
function remove(state,scope,id){
  const s=current(state,scope);
  return {...s,entries:s.entries.filter(e=>e.id!==id),notice:null};
}
// Only user-authored intent changes, never inferred model or monitoring changes.
function transitions(state,scope,data){
  const {active}=view(state,scope,data);
  const out=[];
  if(!data)return out;
  for(let i=1;i<data.frames.length;i++){
    const from=data.frames[i-1],to=data.frames[i];
    const changes=[];
    for(const p of data.points){
      const a=active.find(e=>e.frameToken===from.token&&e.pointToken===p.token)?.intent;
      const b=active.find(e=>e.frameToken===to.token&&e.pointToken===p.token)?.intent;
      if(a&&b&&a!==b)changes.push({pointToken:p.token,name:p.name,from:a,to:b});
    }
    if(changes.length)out.push({from:from.time,to:to.time,changes});
  }
  return out;
}
module.exports={MAX_ENTRIES,MAX_NOTE,INTENTS,series,fresh,current,setOpen,view,reconcile,selectFrame,selectPoint,selectCell,change,remove,transitions};
