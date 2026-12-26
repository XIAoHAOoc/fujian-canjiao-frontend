// Session-local organization of existing classroom evidence. The board stores
// only source references and the student's own annotations. It never authors
// a conclusion, modifies a report, creates evidence, or verifies a claim.
const reader=require('./monitoring-reader.cjs');
const review=require('./student-evidence-review.cjs');
const MAX_CARDS=12,MAX_NOTE=800;
const KINDS=['case','parameter','reading','monitoring','calculation'];
const ROLES=['unassigned','basis','observation','model','limit'];
const text=v=>typeof v==='string'&&v.trim().length>0;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const positive=v=>Number.isSafeInteger(v)&&v>0;
const arr=value=>Array.isArray(value)?value:[];
const stableId=value=>text(value)?value:positive(value)?String(value):null;
const key=(kind,id)=>JSON.stringify([kind,id]);
const sourcePresent=value=>text(value)&&!['未记录','未提供','来源未记录','无','—'].includes(value.trim());
const detail=(label,value)=>({label,value});
const phaseNames={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const originalUnit=unit=>text(unit)?unit:'（单位未记录）';
const sourceInfo=(kind,id,token,title,source,version,details,boundary)=>({
  key:key(kind,id),kind,token,title,source:text(source)?source:'未记录',sourceKnown:sourcePresent(source),version,details,boundary
});
function modelDuration(frame){
  const time=review.modelLabel(frame);
  return time.kind==='duration'?String(time.seconds)+' 秒（模型推演时长）':time.kind==='steady'?'稳态计算（无运行时刻）':'未记录';
}
function refsForPair(record,frame){
  const recordToken=reader.token(record),frameToken=review.frameToken(frame);
  if(!recordToken||!frameToken)return null;
  return [{key:key('monitoring',record.key),token:recordToken},{key:key('calculation',frame.id),token:frameToken}];
}
function refsForCalculations(base,candidate){
  const first=review.frameToken(base),second=review.frameToken(candidate);
  if(!first||!second||base.id===candidate.id)return null;
  return [{key:key('calculation',base.id),token:first},{key:key('calculation',candidate.id),token:second}];
}
function catalog({plan,fields,readings,records,baselines,frames,phaseName,version,caseVersion}={}){
  const sources=new Map(),conflicts=new Set();let excluded=0;
  const configVersion='配置 v'+(positive(version)?version:'未记录');
  const phase=text(phaseName)?phaseName:'本阶段';
  const phaseVersion=phase+' · '+configVersion;
  const add=item=>{
    if(!item||!text(item.token)){excluded++;return;}
    if(conflicts.has(item.key)){excluded++;return;}
    const old=sources.get(item.key);
    if(old){
      if(old.token!==item.token||JSON.stringify(old)!==JSON.stringify(item)){sources.delete(item.key);conflicts.add(item.key);excluded+=2;}
      return;
    }
    sources.set(item.key,item);
  };
  for(const field of arr(plan?.fields)){
    if(!text(field?.key)||!text(field.label)||!text(field.value)){add(null);continue;}
    const v=phaseVersion+' · 案例版本 '+(text(caseVersion)?caseVersion:'未记录');
    add(sourceInfo('case',field.key,JSON.stringify([field.key,field.label,field.value,field.source??null,version,phase,caseVersion??null]),field.label,field.source,v,
      [detail('原始资料',field.value)],'核对资料所属阶段与来源，不把案例背景当作本次监测或计算结果。'));
  }
  const fieldMetadata=new Map(),duplicateFields=new Set();
  for(const field of arr(fields)){
    if(!text(field?.key)||!text(field.label)||!finite(field.value)){add(null);continue;}
    if(fieldMetadata.has(field.key)&&JSON.stringify(fieldMetadata.get(field.key))!==JSON.stringify(field))duplicateFields.add(field.key);
    else fieldMetadata.set(field.key,field);
    const unit=originalUnit(field.unit);
    add(sourceInfo('parameter',field.key,JSON.stringify([field.key,field.label,field.value,field.unit??null,field.source??null,field.editable===true,version,phase]),field.label+' · 发布初值',field.source,phaseVersion,
      [detail('发布初值',String(field.value)+' '+unit),detail('开放编辑',field.editable===true?'是':'否')],
      '这是冻结配置发布的初值、单位及来源，可能与本人保存计算中的实际参数不同。'));
  }
  for(const raw of arr(readings)){
    const id=stableId(raw?.id);
    if(!id||!positive(raw.version)||!text(raw.title)||!Array.isArray(raw.fields)){add(null);continue;}
    const details=[],keys=new Map();let valid=true;
    for(const field of raw.fields){
      if(!text(field?.key)||!text(field.label)||typeof field.value!=='string'||keys.has(field.key)&&JSON.stringify(keys.get(field.key))!==JSON.stringify(field)){valid=false;break;}
      if(keys.has(field.key))continue;
      keys.set(field.key,field);details.push(detail(field.label,field.value));
    }
    if(!valid){add(null);continue;}
    const v='资料 v'+raw.version+' · '+phaseVersion;
    add(sourceInfo('reading',JSON.stringify([id,raw.version]),JSON.stringify([id,raw.version,raw.title,raw.category??null,raw.source??null,raw.url??null,details,version,phase]),
      raw.title,raw.source,v,[detail('类别',text(raw.category)?raw.category:'未记录'),detail('资料编号',id),...details],
      '教师指定的冻结阅读资料；核对它支持的是哪条判读或实验条件，不自动生成引用说明。'));
  }
  const monitoring=reader.project(records,baselines);excluded+=monitoring.excluded;
  for(const entry of monitoring.entries){
    const token=reader.token(entry);
    if(!token){add(null);continue;}
    const v=(entry.kind==='current'?phaseVersion:(phaseNames[entry.phase]??'较早阶段')+' · 配置 v'+entry.configVersion)+' · 记录 v'+entry.version;
    add(sourceInfo('monitoring',entry.key,token,entry.point+' · '+entry.parameter,entry.source,v,
      [detail('原始读数',String(entry.value)+' '+entry.unit),detail('原始采样时间',entry.measuredAt),
       detail('点位标识',entry.pointId??'未记录'),detail('采样坐标',review.samplePosition(entry)?entry.lon+'°, '+entry.lat+'°':'未记录'),detail('记录编号',entry.id)],
      '原始观察值只属于该点位、项目、单位与采样时刻；缺失位置不推断，较早阶段不作为本阶段新采样。'));
  }
  for(const frame of arr(frames)){
    const token=review.frameToken(frame);
    if(!token){add(null);continue;}
    const r=frame.result;
    const params=Object.keys(frame.parameters).sort().map(k=>{
      const meta=duplicateFields.has(k)?null:fieldMetadata.get(k);
      return detail('参数 · '+(meta?.label??k),String(frame.parameters[k])+' '+originalUnit(meta?.unit));
    });
    add(sourceInfo('calculation',frame.id,token,r.input.model+' · '+modelDuration(frame),r.source.model+' '+r.source.version,
      r.version+' · '+phaseVersion,[detail('计算编号',frame.id),detail('计算域最大值',String(r.maximum)+' '+r.unit),
       detail('课堂阈值',String(frame.parameters.level)+' '+r.unit),detail('模型时间',modelDuration(frame)),detail('绘制范围',r.clipped?'已裁剪':'未标记裁剪'),...params],
      '本人已保存的课堂计算；模型时长不是采样时间，计算域最大值不是采样点浓度，不能据此直接判定实地风险。'));
  }
  return {entries:[...sources.values()],excluded};
}
function requestMatches(request,scope,handled){
  return text(scope)&&request?.scope===scope&&positive(request.sequence)&&request.sequence>(handled??0)&&
    Array.isArray(request.refs)&&request.refs.length>0&&request.refs.every(ref=>text(ref?.key)&&text(ref.token));
}
function fresh(){return {nextId:1,items:[],notice:null};}
function view(state,entries){
  const authorized=new Map(entries.map(entry=>[entry.key,entry]));
  return state.items.map(item=>{
    const entry=authorized.get(item.key);
    return {item,evidence:entry&&entry.token===item.token?entry:null};
  });
}
function addSources(state,refs,entries){
  const fail=code=>({...state,notice:{code,added:0}});
  if(!Array.isArray(refs)||!refs.length||refs.some(ref=>!text(ref?.key)||!text(ref.token)))return fail('invalid');
  const authorized=new Map(entries.map(e=>[e.key,e]));
  if(refs.some(ref=>authorized.get(ref.key)?.token!==ref.token))return fail('stale');
  const candidates=[];
  for(const ref of refs){
    if(state.items.some(item=>item.key===ref.key&&item.token===ref.token)||candidates.some(item=>item.key===ref.key&&item.token===ref.token))continue;
    candidates.push({key:ref.key,token:ref.token});
  }
  if(!candidates.length)return fail('duplicate');
  if(state.items.length+candidates.length>MAX_CARDS)return fail('full');
  const additions=candidates.map((ref,i)=>({id:state.nextId+i,...ref,role:'unassigned',note:'',sourceChecked:false,boundaryChecked:false}));
  return {nextId:state.nextId+additions.length,items:[...state.items,...additions],notice:{code:'added',added:additions.length}};
}
function edit(state,id,patch,entries){
  const current=view(state,entries).find(row=>row.item.id===id);
  if(!current||!patch||typeof patch!=='object')return state;
  const editNote=typeof patch.note==='string'?patch.note.slice(0,MAX_NOTE):current.item.note;
  const role=ROLES.includes(patch.role)?patch.role:current.item.role;
  const sourceChecked=current.evidence&&typeof patch.sourceChecked==='boolean'?patch.sourceChecked:current.item.sourceChecked;
  const boundaryChecked=current.evidence&&typeof patch.boundaryChecked==='boolean'?patch.boundaryChecked:current.item.boundaryChecked;
  return {...state,items:state.items.map(item=>item.id===id?{...item,note:editNote,role,sourceChecked,boundaryChecked}:item),notice:null};
}
function move(state,id,direction){
  const index=state.items.findIndex(item=>item.id===id),next=index+direction;
  if(index<0||![-1,1].includes(direction)||next<0||next>=state.items.length)return state;
  const items=[...state.items];[items[index],items[next]]=[items[next],items[index]];
  return {...state,items,notice:null};
}
function remove(state,id){
  return state.items.some(item=>item.id===id)?{...state,items:state.items.filter(item=>item.id!==id),notice:null}:state;
}
function clear(state){return {...state,items:[],notice:null};}
function summary(state,entries){
  const rows=view(state,entries),active=rows.filter(row=>row.evidence),counts=Object.fromEntries(KINDS.map(kind=>[kind,active.filter(row=>row.evidence.kind===kind).length]));
  return {active:active.length,stale:rows.length-active.length,counts,
    labelled:active.filter(row=>row.item.role!=='unassigned').length,notes:active.filter(row=>text(row.item.note)).length,
    sourceChecked:active.filter(row=>row.item.sourceChecked).length,boundaryChecked:active.filter(row=>row.item.boundaryChecked).length};
}
module.exports={MAX_CARDS,MAX_NOTE,KINDS,ROLES,catalog,refsForPair,refsForCalculations,requestMatches,fresh,view,addSources,edit,move,remove,clear,summary};
