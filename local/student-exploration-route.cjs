// A read-only navigation projection of the existing personal experiment.
// No new task, score, evidence, saved draft or formal selection.
const review=require('./student-evidence-review.cjs');
const samples=require('./student-sampling-overlay.cjs');
const placement=require('./student-monitoring-placement.cjs');
const plan=require('./student-sampling-plan-comparison.cjs');
const resource=require('./student-resource-comparison.cjs');
const board=require('./student-evidence-board.cjs');
const keys=['A','B'];
const countFrames=frames=>{
  const list=Array.isArray(frames)?frames:[];
  return list.filter(frame=>review.frameToken(frame)&&frame.result.input.mode==='calculation'&&list.filter(f=>f?.id===frame.id).length===1);
};
function confirmed(input){
  const frames=countFrames(input.frames),last=input.frames?.at(-1);
  const frame=input.mapReady===true&&last?.id===input.currentId&&frames.at(-1)===last?last:null;
  return {frames,frame,token:review.frameToken(frame)};
}
function exactSample(input,frame){
  if(!frame||!input.sampleCatalog||input.sampleState?.scope!==input.sampleScope)return null;
  const state=samples.current(input.sampleState,input.sampleScope,input.sampleCatalog);
  const entry=samples.resolve(input.sampleCatalog,state.record);
  return entry?{entry,ref:samples.reference(entry)}:null;
}
const available=(input,id)=>Array.isArray(input.tools)&&input.tools.some(tool=>tool.id===id&&tool.ready===true);
// A separate explicit action. Recheck the current record and saved calculation
// just before forwarding the real pair to the existing board's authorizer.
function handoff(input){
  const {frame}=confirmed(input),selected=exactSample(input,frame);
  if(!selected||!available(input,'board')||!input.hasLab)return null;
  return board.refsForPair(selected.entry,frame);
}
const action=(id,label,ready)=>({id,label,ready:!!ready});
function build(input){
  const {frames,frame,token}=confirmed(input);
  const selected=exactSample(input,frame);
  const pc=token&&input.placementCatalog?.frameToken===token?input.placementCatalog:null;
  const rc=token&&input.resourceCatalog?.frameToken===token?input.resourceCatalog:null;
  const placementReady=!!pc&&input.placementAvailable===true;
  const resourceReady=!!rc&&input.resourceAvailable===true;
  const sampleReady=!!frame&&input.sampleAvailable===true&&!!input.sampleCatalog?.positions.length;
  const currentPlacement=placementReady?placement.view(input.placementState,input.placementScope,pc):[];
  const validPoints=currentPlacement.filter(row=>row.point&&row.point.token===placement.pointToken(row.point.point)).length;
  let planCounts=null;
  if(placementReady&&input.planData?.runs?.current&&review.frameToken(input.planData.runs.current.frame)===token){
    const current=plan.reconcile(input.planState,input.placementScope,input.planData);
    // Revalidate against the original current placement identities as well.
    planCounts=Object.fromEntries(keys.map(key=>[key,current.plans[key].refs.filter(ref=>currentPlacement.some(row=>
      row.point?.id===ref.id&&row.point.token===ref.token&&placement.pointToken(row.point.point)===ref.token)).length]));
  }
  const resourceState=resourceReady?resource.current(input.resourceState,input.placementScope):null;
  // Count valid trial entries only; do not rerun resource distance calculations
  // just to render the navigation strip.
  const resourceCounts=resourceState?Object.fromEntries(keys.map(key=>[key,rc.items.filter(item=>{
    if(item.token!==resource.tokenFor(item.resource)||item.availableMilli!==resource.toMilli(item.resource.available)||rc.items.filter(other=>other.id===item.id).length!==1)return false;
    const draft=resourceState.plans[key].rows.find(row=>row.token===item.token);
    const parsed=resource.parseQuantity(draft?.raw??'',item.availableMilli);
    return parsed.status==='valid'&&parsed.milli>0;
  }).length])):null;
  const modelDetail=frame?frame.result.input.model+' · '+(review.modelLabel(frame).kind==='steady'?'稳态':String(review.modelLabel(frame).seconds)+' s'):'';
  const groups=[
    {id:'model',label:'观察计算',detail:frame?modelDetail+' · '+frames.length+' 次保存计算':frames.length?'保留 '+frames.length+' 次保存计算；当前参数或结果待核对':'先确认原参数并保存计算',
      actions:[action('parameters','确认参数',true),action('replay','计算快照回放',available(input,'replay')),action('controlled','控制变量实验',available(input,'controlled')),action('map','本次原地图',!!frame)]},
    {id:'sample',label:'核对监测',detail:selected?selected.entry.point+' · '+selected.entry.parameter+' · '+String(selected.entry.value)+' '+selected.entry.unit:
      sampleReady?input.sampleCatalog.positions.length+' 个可定位原坐标 · 尚未选中单条记录':available(input,'monitoring')?'可浏览现有监测资料；暂无可定位当前计算':'本阶段暂无监测记录',
      actions:[action('sample','原采样坐标观察',sampleReady),action('monitoring',selected?'查看所选记录的时间图':'采样点位与时间图',available(input,'monitoring')),action('reader','虚拟监测读数练习',available(input,'reader'))]},
    {id:'placement',label:'探索采样布局',detail:placementReady?validPoints+' 个有效课堂备选'+(planCounts?' · A '+planCounts.A+' / B '+planCounts.B+' 个候选':''):'待有效当前计算与课堂备选资料',
      actions:[action('placement','自主布点',placementReady),action('plan','采样 A/B 对照',placementReady)]},
    {id:'resource',label:'比较应急资源',detail:resourceCounts?'有效正用量：A '+resourceCounts.A+' / B '+resourceCounts.B+' 项资源':'待有效当前计算与本阶段资源资料',
      actions:[action('resource','自主资源组合',resourceReady),action('resource-run','资源与扩散联动',resourceReady)]},
    {id:'recap',label:'整理自己的观察',detail:selected&&available(input,'board')&&input.hasLab?'可明确送入所选原记录与本次保存计算；不修改正式引用':'使用原证据复盘与个人证据板整理已有资料',
      actions:[action('recap','环境事故证据复盘',available(input,'recap')),action('board','实验结论与证据组织',available(input,'board')),action('pair','将所选原记录与本次计算加入证据板',!!handoff(input))]}
  ];
  return {groups,selected:selected?{ref:selected.ref,id:selected.entry.id,version:selected.entry.version,measuredAt:selected.entry.measuredAt,source:selected.entry.source}:null,
    current:frame?{id:frame.id}:null};
}
function resolveAction(view,id){
  return view?.groups.flatMap(group=>group.actions).find(item=>item.id===id&&item.ready)??null;
}
function monitoringRequest(input,sequence){
  const {frame}=confirmed(input),selected=exactSample(input,frame);
  if(!selected||!available(input,'monitoring'))return null;
  // Do not alter the original overlay or select another record. The existing
  // target verifies the full record token and scope against its visible data.
  const located=samples.locate(input.sampleState,input.sampleScope,input.sampleCatalog,selected.ref);
  return samples.request(located,input.sampleScope,input.sampleCatalog,sequence);
}
module.exports={build,resolveAction,handoff,monitoringRequest};
