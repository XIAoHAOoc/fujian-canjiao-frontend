// Student-only navigation over already-authorized experiment data.
// No persistence, new data access, automatic answers or scoring.
const monitoring=require('./monitoring-explorer.cjs');
const definitions=[
  {id:'monitoring',label:'采样点位与时间图',group:'监测判读',waiting:'本阶段尚无监测记录'},
  {id:'reader',label:'虚拟监测读数练习',group:'监测判读',waiting:'本阶段尚无监测记录'},
  {id:'replay',label:'计算快照回放',group:'模型探索',waiting:'先成功运行一次模型'},
  {id:'controlled',label:'控制变量实验',group:'模型探索',waiting:'先成功运行一次模型'},
  {id:'recap',label:'环境事故证据复盘',group:'证据与结论',waiting:''},
  {id:'board',label:'实验结论与证据组织',group:'证据与结论',waiting:'先建立个人实验记录'}
];
function availability({recordCount,frameCount,hasLab}){
  const records=Number.isSafeInteger(recordCount)&&recordCount>0;
  const frames=Number.isSafeInteger(frameCount)&&frameCount>0;
  return definitions.map(tool=>{
    const ready=tool.group==='监测判读'?records:tool.group==='模型探索'?frames:tool.id==='board'?hasLab===true:true;
    const detail=ready?(tool.group==='监测判读'?recordCount+' 条本阶段记录':
      tool.group==='模型探索'?frameCount+' 次已保存计算':tool.id==='recap'?'案例、记录与计算':'整理已有证据'):tool.waiting;
    return {...tool,ready,detail};
  });
}
const fresh=scope=>({scope,active:null,visited:[],last:null});
const current=(state,scope)=>state?.scope===scope?state:fresh(scope);
function activate(state,scope,id,tools){
  const s=current(state,scope);
  if(!tools.some(tool=>tool.id===id&&tool.ready))return s;
  return {...s,active:id,last:id,visited:s.visited.includes(id)?s.visited:[...s.visited,id]};
}
function close(state,scope){const s=current(state,scope);return {...s,active:null};}
function recommended(state,scope,tools){
  const s=current(state,scope);
  return [s.active,s.last,'replay','monitoring','recap'].find(id=>tools.some(tool=>tool.id===id&&tool.ready))??null;
}
function panels(state,scope,tools){
  const s=current(state,scope);
  return tools.map(tool=>({...tool,visible:s.active===tool.id,mount:tool.ready&&s.visited.includes(tool.id)}));
}
// Explicit reference transfers only; invalid/ambiguous or stale records stay out.
function resolveSelection(records,baselines,measurementId,baselineId,recordVersion){
  const matches=records.filter(record=>record.id===measurementId);
  if(matches.length!==1)return null;
  const record=matches[0],entry=monitoring.normalize(record,'current');
  if(!entry||recordVersion!==undefined&&entry.version!==recordVersion)return null;
  if(baselineId!==undefined){
    const earlier=baselines.filter(record=>record.id===baselineId);
    if(earlier.length!==1||!monitoring.compare(entry,monitoring.normalize(earlier[0],'baseline')))return null;
  }
  return {record,measurementId:entry.id,baselineId};
}
module.exports={availability,fresh,current,activate,close,recommended,panels,resolveSelection};
