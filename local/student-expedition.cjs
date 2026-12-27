// A fictional museum expedition. The record is a sequential receipt journal,
// not another score or an alternative source of truth for the four games.
const SCHEMA=1;
const LAB_IDS=['reverse','spread','timeline'];
const CHAPTERS=[
  {id:'arrival',title:'线索启航',description:'档案馆收到一份散开的案例目录。先找回索引与地理参照，为展柜建立入口。',seal:'线索印章',steps:[
    {id:'index',kind:'challenge',title:'找回案例索引',brief:'完成本次绑定案例的侦探挑战，向虚构档案馆提交索引凭证。'},
    {id:'first-landmark',kind:'map',title:'标记展柜地图',brief:'在同一案例中找到至少一个地理参照档案。',goal:'one'},
    {id:'reference-check',kind:'quiz',title:'核对地标展签',brief:'同伴递来三种展签。哪一种可以与已收集的地理参照一同归档？',
      choices:[{id:'sample',label:'这里就是历史事故的实际采样点。'},{id:'scope',label:'这是课堂地理参照，能帮助定位；历史采样仍需核实。'},{id:'route',label:'相对方位已经证明现场行动路线。'}],
      correct:'scope',explanation:'地理参照只说明地图位置或相对方位，不能代替真实采样、历史路线及现场事实。'},
  ]},
  {id:'review',title:'证据拼图',description:'索引已经恢复，但编辑想知道不同材料为何支持不同结论。用情景调查和虚拟实验完成复核。',seal:'复核印章',steps:[
    {id:'first-story',kind:'story',title:'调查分支展稿',brief:'在绑定案例的虚构剧情中发现任意一个结局。',goal:'one'},
    {id:'first-lab',kind:'sandbox',title:'验证方向发现',brief:'在颜料沙盒中完成并收录「方向发现」，保留其他参数只反转流动方向。',goal:'reverse'},
    {id:'comparison-check',kind:'quiz',title:'选择可比凭证',brief:'档案员要展示虚拟颜料流动方向改变带来的差异，哪种比较最清楚？',
      choices:[{id:'many',label:'同时改变方向、散开程度和观察步数。'},{id:'colors',label:'只比较两幅图的颜色，不记录参数。'},{id:'single',label:'固定强度、散开程度和观察步数，只反转方向，并保留两组记录。'}],
      correct:'single',explanation:'只改变需要观察的变量，并保留两组参数和结果，能在这个虚拟模型内形成可复核的对照。'},
  ]},
  {id:'opening',title:'展馆开幕',description:'最后一批展品正在等待校验。补齐同一案例的档案和实验发现，再亲手整理一份有证据边界的虚构展签。',seal:'策展印章',steps:[
    {id:'all-landmarks',kind:'map',title:'拼合完整地图册',brief:'集齐本次绑定案例的全部可用地理参照档案。',goal:'all'},
    {id:'all-endings',kind:'story',title:'收齐三条剧情结局',brief:'尝试不同调查分支，收录本次案例的三个虚构剧情结局。',goal:'all'},
    {id:'all-labs',kind:'sandbox',title:'复核三项实验发现',brief:'在自由沙盒中收录方向发现、扩散发现和测点日记。',goal:'all'},
    {id:'scope-check',kind:'quiz',title:'审阅最后一份展稿',brief:'以下哪一种做法最适合档案馆的模拟展览？',
      choices:[{id:'limits',label:'区分已核实记录、虚构剧情和无量纲实验，说明适用条件及待核内容。'},{id:'merge',label:'将三种剧情结局合并为历史经过。'},{id:'predict',label:'把虚拟颜料格子的颜色直接写成现场污染预测。'}],
      correct:'limits',explanation:'模拟剧情和无量纲实验是学习材料；真实案例结论必须独立核实，不能混用。'},
    {id:'final-order',kind:'order',title:'合卷封签 · 排序挑战',brief:'按这次展馆的归档约定，先建立可追溯记录，再进行有条件的比较，最后撰写展签。将三张凭证卡按顺序放入档案。',
      choices:[{id:'label',label:'展签：标明结论及适用边界'},{id:'source',label:'索引：登记出处、版本和记录条件'},{id:'compare',label:'复核：对照可比材料、保留差异'}],
      correct:['source','compare','label'],explanation:'先建立可追溯索引，再比较有条件的材料，最后写明结论与边界。档案馆的模拟展卷已经完成。'},
  ]},
];
const STEPS=CHAPTERS.flatMap(chapter=>chapter.steps.map(step=>({...step,chapter:chapter.id})));
const positive=value=>Number.isSafeInteger(value)&&value>0;
const puzzle=step=>step.kind==='quiz'||step.kind==='order';
const token=step=>puzzle(step)?step.id+':'+(Array.isArray(step.correct)?step.correct.join('|'):step.correct):step.id;
function recordKey(studentId){
  if(typeof studentId!=='string'||!studentId)return null;
  try{return 'fjcj:student-expedition:v1:'+encodeURIComponent(studentId);}catch{return null;}
}
function readRecord(raw){
  try{
    const value=typeof raw==='string'?JSON.parse(raw):raw;
    if(value?.schema!==SCHEMA||!positive(value.caseId)||!positive(value.version)||!Array.isArray(value.path)||
      value.path.length>STEPS.length||value.path.some((receipt,index)=>receipt!==token(STEPS[index])))return null;
    return {schema:SCHEMA,caseId:value.caseId,version:value.version,path:[...value.path]};
  }catch{return null;}
}
function eligible(progress){
  return (progress?.cases??[]).filter(row=>positive(row.id)&&positive(row.version)&&row.challenge?.available&&row.map?.total>0&&row.story?.total===3);
}
function proof(step,row,discoveries){
  let count=0,target=1;
  if(step.kind==='challenge')count=row.challenge.complete?1:0;
  if(step.kind==='map'){count=row.map.count;target=step.goal==='all'?row.map.total:1;}
  if(step.kind==='story'){count=row.story.count;target=step.goal==='all'?row.story.total:1;}
  if(step.kind==='sandbox'){
    const required=step.goal==='all'?LAB_IDS:[step.goal];
    target=required.length;
    count=required.filter(id=>discoveries.some(item=>item.id===id&&item.found)).length;
  }
  return {count:Math.min(count,target),target,ready:target>0&&count>=target};
}
function publicStep(step,row,discoveries,allowDetails){
  const base={id:step.id,kind:step.kind,title:step.title,brief:step.brief,chapter:step.chapter};
  if(!allowDetails)return base;
  if(puzzle(step))return {...base,choices:step.choices.map(({id,label})=>({id,label}))};
  return {...base,proof:proof(step,row,discoveries),action:{kind:step.kind,caseId:step.kind==='sandbox'?null:row.id}};
}
function project(raw,progress){
  const record=readRecord(raw);
  const rows=eligible(progress);
  const choices=rows.map(({id,version,name})=>({id,version,name}));
  const row=record?rows.find(item=>item.id===record.caseId&&item.version===record.version):null;
  const discoveries=progress?.discoveries??[];
  let cursor=0;
  if(row){
    // Each receipt is checked against the *current* underlying record again.
    // Lost facts cannot unlock later chapters. If they return, old receipts
    // can be validated again without prematurely dropping the saved journal.
    for(const step of STEPS.slice(0,record.path.length)){
      if(!puzzle(step)&&!proof(step,row,discoveries).ready)break;
      cursor++;
    }
  }
  let offset=0;
  const chapters=CHAPTERS.map(chapter=>{
    const start=offset,end=start+chapter.steps.length;offset=end;
    const completed=Math.min(chapter.steps.length,Math.max(0,cursor-start));
    const state=completed===chapter.steps.length?'complete':row&&cursor>=start&&cursor<end?'active':
      !row&&choices.length>0&&start===0?'ready':'locked';
    return {id:chapter.id,title:chapter.title,description:chapter.description,seal:chapter.seal,state,completed,total:chapter.steps.length,
      steps:chapter.steps.map((step,index)=>({id:step.id,title:step.title,kind:step.kind,state:start+index<cursor?'complete':
        row&&start+index===cursor?'active':'locked'}))};
  });
  const complete=!!row&&cursor===STEPS.length;
  const status=row?(complete?'complete':'active'):record?'stale':choices.length?'ready':'unavailable';
  return {status,choices,case:row?{id:row.id,version:row.version,name:row.name}:null,cursor,total:STEPS.length,
    completedChapters:chapters.filter(chapter=>chapter.state==='complete').length,chapters,
    repair:!!row&&cursor<record.path.length,step:row&&!complete?publicStep(STEPS[cursor],row,discoveries,true):null};
}
function transition(raw,progress,action){
  const record=readRecord(raw),view=project(record,progress);
  const fail=message=>({ok:false,record,message});
  if(action?.type==='start'){
    if(!['ready','stale'].includes(view.status))return fail('已经有一份远征档案，请先继续或重置。');
    const row=eligible(progress).find(item=>item.id===action.caseId&&item.version===action.version);
    if(!row)return fail('该案例版本已不可用，请重新选择。');
    return {ok:true,record:{schema:SCHEMA,caseId:row.id,version:row.version,path:[]},message:'档案已建立，第一章开始。'};
  }
  if(action?.type==='reset'){
    if(!record||action.caseId!==record.caseId||action.version!==record.version)return fail('远征档案已变化，请刷新。');
    if(view.status==='complete')return fail('完整远征已归档；可以从收藏图鉴自由复玩，不必清空印章。');
    return {ok:true,record:null,message:'已重置远征进度，原有四类探索收藏保留。'};
  }
  if(view.status!=='active'||!view.case||!view.step)return fail('当前没有可推进的远征阶段。');
  if(action?.caseId!==record.caseId||action?.version!==record.version||action.step!==view.step.id)return fail('阶段或案例版本已变化，请刷新后继续。');
  const step=STEPS[view.cursor];
  if(view.repair)return fail('请先补齐该阶段缺失的基础收藏，已有其他凭证不会被覆盖。');
  if(step.kind==='quiz'){
    if(action.type!=='answer')return fail('请选择一张展签。');
    if(action.answer!==step.correct)return fail('这张展签未通过复核。再核对题目中的证据范围和条件。');
  }else if(step.kind==='order'){
    if(action.type!=='order'||!Array.isArray(action.order)||action.order.length!==step.correct.length||
      action.order.some((id,index)=>id!==step.correct[index]))return fail('顺序尚未通过复核：回想题目约定的索引、复核和展签关系。');
  }else{
    if(action.type!=='claim'||!view.step.proof?.ready)return fail('尚未达到这一阶段的收藏要求，请完成对应玩法后再验收。');
  }
  const next={...record,path:[...record.path,token(step)]};
  const after=project(next,progress);
  const last=after.chapters.find(chapter=>chapter.state==='complete'&&view.chapters.find(old=>old.id===chapter.id)?.state!=='complete');
  const detail=puzzle(step)?step.explanation:'阶段凭证已验收。';
  const message=last?detail+' 已获得「'+last.seal+'」'+(after.status==='complete'?'，远征全部完成！':'，下一章已解锁。'):detail+' 继续下一阶段。';
  return {ok:true,record:next,message};
}
module.exports={SCHEMA,CHAPTERS,STEPS,recordKey,readRecord,eligible,project,transition};
