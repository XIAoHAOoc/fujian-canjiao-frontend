const fs=require('fs'),path=require('path');
const {randomUUID,createHash}=require('crypto');
const {definitions}=require('./manual-definitions.cjs');
const {wordDocument}=require('./word-export.cjs');
const {planProjects,planSchedule,planSummary,coreMonitoringMedia}=require('./monitoring-plan.cjs');
const {layoutDistance,lineDistance}=require('./monitoring-layout.cjs');
const {trackingSummary,statisticsNote,statisticNumber,sewageStandardUrl,waterMeanMode,componentTotalsNote,componentContribution}=require('./tracking-summary.cjs');
const {dischargeNote,dischargeStandardUrl,dischargeGroupText,dischargeEntryText}=require('./tracking-summary.cjs');
const {phaseFields,noModel,modelFields,previewFileLimit,previewMonitoringWorkbook}=require('./diffusion-phases.cjs');
const mapFiles=require('./map-files.cjs');
const get=(object,key)=>String(key).split('.').reduce((a,k)=>a?.[k],object);
function matches(rule,values){const v=get(values,rule.field);return rule.in?rule.in.includes(v):rule.contains?Array.isArray(v)&&v.includes(rule.contains):v===rule.equals;}
function visible(field,values){return (!field.when||matches(field.when,values))&&(!field.whenAll||field.whenAll.every(r=>matches(r,values)))&&(!field.whenAny||field.whenAny.some(r=>matches(r,values)));}
const activeSteps=(def,data)=>def.steps.filter(s=>visible(s,data));
function register(app,c){
 const {base,pool,config,route,tx,rows,one,body,text,number,check,event,isManager,manage,record,parse,audit,optimistic,upload}=c;
 require('./investigation-reference.cjs').register(app,{base,route,check});
 const root=path.resolve(config.attachmentDir||path.join('.local','uploads',config.database));
 const currentPlan=definitions.find(d=>d.id==='monitoring-plan');
 const trackingDefinition=definitions.find(d=>d.id==='tracking-monitoring');
 const drawingKeys=['layoutCircles','layoutLines'];
 const readGeometry=async attachment=>{
  check(/\.(kml|geojson)$/i.test(attachment.filename)&&attachment.bytes<=mapFiles.MAX_BYTES,'请选择不超过 2 MB 的 KML 或 GeoJSON 范围文件');
  const buffer=await fs.promises.readFile(path.join(root,attachment.id));
  check(buffer.length===attachment.bytes&&createHash('sha256').update(buffer).digest('hex')===attachment.sha256,'范围附件完整性校验失败，请核对原文件',409);
  return mapFiles.readFile(buffer,attachment.filename);
 };
 const readMonitoringWorkbook=async attachment=>{
  check(/\.xlsx$/i.test(attachment.filename)&&attachment.bytes<=previewFileLimit,'请选择不超过 2 MB 的 .xlsx 文件');
  return previewMonitoringWorkbook(await fs.promises.readFile(path.join(root,attachment.id)));
 };
 const decode=r=>{
  const definition=parse(r.definition_json),data=parse(r.data_json);
  const editablePlan=r.workflow==='monitoring-plan'&&['draft','returned'].includes(r.status);
  // Offer optional drawings on existing editable version 3 plans.
  if(editablePlan&&definition.version===3){
   const pointStep=definition.steps.find(s=>s.id==='points');
   const drawings=currentPlan.steps.find(s=>s.id==='points').fields.filter(f=>drawingKeys.includes(f.key));
   pointStep.fields.splice(pointStep.fields.findIndex(f=>f.key==='points'),0,...drawings);
   definition.version=4;
   if(data.points){
    data.points=Object.fromEntries(pointStep.fields.map(f=>[f.key,drawingKeys.includes(f.key)?[]:data.points[f.key]]));
   }
  }
  const frequencyStarted=Object.values(data.frequency||{}).some(value=>Array.isArray(value)?value.length>0:value!=null&&value!=='');
  if(editablePlan&&definition.version===4&&!frequencyStarted){
   definition.version=currentPlan.version;
   definition.steps=definition.steps.map(s=>s.id==='frequency'?currentPlan.steps.find(x=>x.id==='frequency'):s);
  }
  // Add optional statistics fields only to editable records with typed laboratory results.
  if(r.workflow==='tracking-monitoring'&&[3,4,5].includes(definition.version)&&['draft','returned'].includes(r.status)){
   definition.version=trackingDefinition.version;
   definition.steps=definition.steps.map(s=>s.id==='laboratory'?trackingDefinition.steps.find(x=>x.id===s.id):s);
  }
  // Optional teaching evidence only: keep existing values, completion and locked snapshots.
  if(r.workflow==='diffusion-phases'&&definition.version===4&&['draft','returned'].includes(r.status)){
   const current=definitions.find(d=>d.id==='diffusion-phases');
   for(const step of definition.steps.filter(s=>s.part==='parameters')){
    const added=current.steps.find(s=>s.id===step.id).fields.filter(f=>['meteorologyRefs','meteorologyReview'].includes(f.key));
    step.fields.push(...added);if(data[step.id])Object.assign(data[step.id],{meteorologyRefs:[],meteorologyReview:null});
   }
   definition.version=5;definition.notice=current.notice;
  }
  if(r.workflow==='diffusion-phases'&&definition.version===5&&['draft','returned'].includes(r.status)){
   const current=definitions.find(d=>d.id==='diffusion-phases');
   for(const step of definition.steps.filter(s=>s.part==='results')){
    const added=current.steps.find(s=>s.id===step.id).fields.filter(f=>['slabReceptorRefs','slabReceptorReview'].includes(f.key));
    step.fields.push(...added);if(data[step.id])Object.assign(data[step.id],{slabReceptorRefs:[],slabReceptorReview:null});
   }
   definition.version=6;definition.notice=current.notice;
  }
  return {...r,definition,data,completed:parse(r.completed_json)};
 };
 async function access(db,id,user,write=false,lock=false){
  let r=await one(db,'SELECT * FROM operation_form_record WHERE id=?',[text(id,'表单记录',36)]);check(r,'表单记录不存在',404);
  const e=r.event_id?await event(db,r.event_id,user,write,lock):null;
  const owner=r.author_id===user.id,manager=user.role==='admin'||e&&isManager(user,e);
  check(owner||manager,'无权访问他人的实训表单',403);
  if(write)check(owner,'只有作者可以编辑实训表单',403);
  if(lock)r=await one(db,'SELECT * FROM operation_form_record WHERE id=? FOR UPDATE',[r.id]);
  return {...decode(r),canReview:!!e&&manager,event:e};
 }
 async function validateFields(db,fields,input,user,r,complete=false){
  check(input&&typeof input==='object'&&!Array.isArray(input),'表单内容格式不正确');
  check(Object.keys(input).every(k=>fields.some(f=>f.key===k)),'包含未定义的表单字段');const result={};
  for(const f of fields){
   if(!visible(f,input))continue;
   let v=input[f.key];const empty=v===null||v===undefined||v===''||Array.isArray(v)&&v.length===0;
   if(empty){check(!complete||!f.required,`请填写${f.label}`);result[f.key]=f.type==='rows'||['files','multiple'].includes(f.type)||f.multiple?[]:null;continue;}
   if(f.type==='rows'){
    const maxRows=f.maxRows??100;check(Array.isArray(v)&&v.length<=maxRows,`${f.label}最多${maxRows}行`);
    if(f.minRows)check(v.length>=f.minRows,`${f.label}至少${f.minRows}行`);
    const list=[];
    for(const x of v)list.push(await validateFields(db,f.columns,x,user,r,complete||!!f.layoutTool));v=list;
    if(f.key==='layoutLines')for(const {vertices} of v){
     check(vertices.every((point,i)=>i===0||layoutDistance(vertices[i-1],point)>0),'测线相邻顶点不能重合');
    }
   }else if(f.type==='number'||f.type==='integer'){
    number(v,f.label,f.min??-1e15,f.max??1e15);
    if(f.positive)check(v>0,`${f.label}须大于零`);
    if(f.type==='integer')check(Number.isSafeInteger(v),`${f.label}须为整数`);
   }else if(f.type==='select'){check(f.options.includes(v),`${f.label}选项无效`);}
   else if(f.type==='multiple'){
    check(Array.isArray(v)&&v.length<=f.options.length&&v.every(x=>f.options.includes(x))&&new Set(v).size===v.length,`${f.label}选项无效或重复`);
    if(f.exclusiveOption)check(!v.includes(f.exclusiveOption)||v.length===1,`「${f.exclusiveOption}」不能与其他选项同时选择`);
   }
   else if(['files','reference','model'].includes(f.type)){
    const max=f.maxFiles??50;
    check(Array.isArray(v)&&v.length<=max&&new Set(v).size===v.length,`${f.label}最多${max}项且不能重复`);
    for(const id of v){text(id,f.label,36);
     if(f.type==='reference'){
      const target=await record(db,id,user);check(target.kind===f.target&&!target.archived,'引用的资料类型不正确或已归档');
      if(f.target==='professional-model-result'&&f.modelChoice)check(String(parse(target.data_json).modelName||'').trim().toUpperCase()===f.modelChoice.toUpperCase(),`${f.label}与所选模型不匹配，请核对资料中的模型名称`);
     }
     else if(f.type==='model'){
      const m=await one(db,'SELECT author_id,event_id,model FROM operation_model WHERE id=?',[id]);
      check(m,'引用的模型结果不存在');
      check(r.event_id?m.event_id===r.event_id:m.author_id===user.id&&(!f.modelType||!m.event_id),'模型结果与本次事件或作者不匹配',403);
      if(f.modelType)check(m.model===f.modelType,`${f.label}与所选模型不匹配`);
      if(m.model==='risk-comparison'){
       check(r.event_id?m.event_id===r.event_id:!m.event_id,'比较实验必须与实训属于同一事件或个人空间',403);
       const source=await one(db,'SELECT output_json FROM operation_model WHERE id=?',[id]);
       require('./risk-comparison.cjs').verify(parse(source.output_json));
      }
      if(f.modelType==='meteorology-summary'){
       const source=await one(db,'SELECT output_json FROM operation_model WHERE id=?',[id]);
       require('./meteorology.cjs').verify(parse(source.output_json));
      }
      if(f.modelType==='slab-receptor'){
       const source=await one(db,'SELECT output_json FROM operation_model WHERE id=?',[id]);
       require('./slab-receptor.cjs').verify(parse(source.output_json));
      }
     }
     else {const a=await one(db,'SELECT * FROM operation_attachment WHERE id=? AND archived=0',[id]);check(a,'附件不存在或已归档');check(a.owner_id===user.id,'只能引用本人上传的实训附件',403);check(r.event_id?a.event_id===r.event_id:a.owner_id===user.id&&!a.event_id,'附件不属于本次事件或个人记录',403);check(!(await one(db,'SELECT r.id FROM operation_form_attachment f JOIN operation_form_record r ON r.id=f.record_id WHERE f.attachment_id=? AND r.author_id<>? LIMIT 1',[a.id,user.id])),'不能引用其他学生的私有实训附件',403);
      if(f.extensions)check(f.extensions.includes(path.extname(a.filename).slice(1).toLowerCase()),`${f.label}须为 ${f.extensions.join(' 或 ')} 文件`);
      if(complete&&f.mapPreview)await readGeometry(a);
      if(complete&&f.workbookPreview)await readMonitoringWorkbook(a);
      await rows(db,'INSERT IGNORE INTO operation_form_attachment(record_id,attachment_id) VALUES(?,?)',[r.id,id]);}
    }
   }else if(f.type==='datetime'){check(typeof v==='string'&&v.length<=50&&Number.isFinite(Date.parse(v)),`${f.label}须为有效时间`);}
   else v=text(v,f.label,f.maxLength||(f.type==='text'?1000:12000));
   result[f.key]=v;
  }
  return result;
 }
 function validatePlanSchedule(data,complete){
  const {phase,stages}=data.frequency;
  check(new Set(stages.map(stage=>stage.phase)).size===stages.length,'同一事故阶段不能重复设置频次');
  for(const stage of stages){
   const byMedium=new Map(stage.frequencies.map(row=>[row.medium,row.decision]));
   check(byMedium.size===stage.frequencies.length,`事故${stage.phase}的同一环境对象不能重复设置频次`);
   if(complete)for(const medium of coreMonitoringMedia)check(byMedium.has(medium),`请选择事故${stage.phase}的${medium}是否监测`);
  }
  if(!complete)return;
  check(stages.some(stage=>stage.phase===phase),`请填写本方案采用的事故${phase}设置`);
  const {points,frequencies}=planSchedule(data);
  check(points.length>0,'本方案采用的阶段至少需要一个监测点位');
  for(const point of points)check(frequencies.some(row=>row.medium===point.medium),`事故${phase}的「${point.name}」缺少监测频次或监测决定`);
  for(const row of frequencies)check(points.some(point=>point.medium===row.medium),`事故${phase}选择了监测${row.medium}，请先在点位布设中添加对应点位`);
 }
 function validateTermination(record,values){
  if(record.workflow!=='termination'||record.definition.version<2||values.decision!=='申请终止')return;
  const {none,waterSourceType}=require('./termination-reference.json');
  const conditions=values.type===waterSourceType?values.waterSourceConditions:values.ordinaryConditions;
  check(conditions?.length&&!conditions.includes(none),'请先勾选有依据的现场情形，才能记录申请终止');
 }
 function validatePhaseStep(step,values){
  if(step.part==='selection'){
   check(values.airModel!==noModel||values.waterModel!==noModel,'至少选择一个大气或水模型');
   check(typeof values.basis==='string'&&values.basis.trim().length>=8,'请说明模型选择理由、源项和资料依据');
  }
  if(step.part==='parameters'&&values.meteorologyRefs?.length){
   check(typeof values.meteorologyReview==='string'&&values.meteorologyReview.trim().length>=10,'引用气象统计后，请说明资料完整性、适用情景和采用条件（至少10字）');
  }
  if(step.part==='results'&&values.slabReceptorRefs?.length){
   check(typeof values.slabReceptorReview==='string'&&values.slabReceptorReview.trim().length>=10,'引用关心点复算后，请说明受体、气象组、原时刻范围和本阶段采用理由（至少10字）');
  }
 }
 function clearChangedModelValues(definition,step,previous,data){
  if(step.part!=='selection'||!previous)return;
  const changed=Object.keys(modelFields).filter(medium=>previous[modelFields[medium]]!==data[step.id][modelFields[medium]]);
  if(!changed.length)return;
  for(const part of definition.steps.filter(s=>s.phase===step.phase&&['parameters','results'].includes(s.part))){
   if(!data[part.id])continue;
   const discard=new Set(part.fields.filter(f=>changed.includes(f.modelMedium)).map(f=>f.key));
   if(part.part==='results'){discard.add('mapFile');discard.add('resultFiles');}
   data[part.id]=Object.fromEntries(Object.entries(data[part.id]).filter(([key])=>!discard.has(key)));
  }
 }
 async function completeData(db,r,user){
  const data={...r.data};
  for(const s of activeSteps(r.definition,data)){
   data[s.id]=await validateFields(db,phaseFields(s,data),data[s.id]||{},user,r,true);
   validatePhaseStep(s,data[s.id]);
  }
  if(r.workflow==='termination')validateTermination(r,data.conditions);
  if(r.workflow==='tracking-monitoring'&&r.definition.version>=2)validateSampling(data,true,r.definition.version);
  if(r.workflow==='monitoring-plan'){
   if(r.definition.steps.some(step=>step.stagedFrequencies))validatePlanSchedule(data,true);
   const {points,frequencies}=planSchedule(data),projects=planProjects(r.definition,data.projects.projects),methods=data.methods.methods;
   check(new Set(data.points.points.map(p=>p.name)).size===data.points.points.length,'点位名称不能重复');
   check(new Set(frequencies.map(f=>f.medium)).size===frequencies.length,'同一环境对象不能重复设置频次');
   check(new Set(methods.map(m=>m.project)).size===methods.length,'同一监测项目不能重复设置方法');
   for(const p of points){check(projects.some(x=>x.medium===p.medium),`${p.name}缺少对应环境对象的监测项目`);check(frequencies.some(x=>x.medium===p.medium),`${p.name}缺少监测频次`);}
   for(const p of projects){const m=methods.find(m=>m.project===p.project);check(m,`${p.project}缺少对应监测方法`);check(m.lowerLimit==null||m.upperLimit==null||m.lowerLimit<=m.upperLimit,'预警下限不能高于上限');}
   check(points.reduce((n,p)=>n+projects.filter(x=>x.medium===p.medium).length,0)<=500,'方案组合最多生成500个监测点项目，请减少点位或项目');
   for(const p of points)text(p.name,'点位名称',200);
   for(const p of projects){check(!p.units||p.units.length===1,`${p.medium}的“${p.project}”存在不同单位，请在监测项目中统一单位`);text(p.project,'监测项目',100);text(p.unit,'单位',40);}
   for(const m of methods)text(m.method+'；依据：'+m.reference,'监测方法及依据合计',300);
  }
  return data;
 }
 function validateSampling(data,includeLaboratory,version){
  const sampling=data.sampling||{},samples=[...(sampling.airSamples||[]),...(sampling.waterSamples||[])];
  const keys=samples.map(sample=>JSON.stringify([sample.sampleId,sample.project]));
  check(new Set(keys).size===keys.length,'同一样品编号及项目不能重复记录');
  for(const sample of samples){
   check(sampling.containers.some(row=>row.project===sample.project),`${sample.sampleId}的${sample.project}缺少采样准备记录`);
   if(sample.endTime)check(Date.parse(sample.endTime)>=Date.parse(sample.sampleTime),'采样结束时间不能早于开始时间');
  }
  if(includeLaboratory)for(const result of data.laboratory?.results||[]){
   check(keys.includes(JSON.stringify([result.sampleId,result.project])),`实验室样品${result.sampleId}及项目${result.project}没有对应的采样记录`);
   if(version>=3&&result.resultType==='半定量'&&result.estimateType==='范围'){
    check(result.rangeLow<=result.rangeHigh,'半定量范围下限不能高于上限');
   }
   if(version>=3&&result.resultType==='定性'&&result.qualitativeLimit!=null){
    check(result.detectionUnit,'请填写定性结果的检出限单位');
   }
  }
  if(includeLaboratory){
   const resultKeys=(data.laboratory?.results||[]).map(result=>JSON.stringify([result.sampleId,result.project]));
   check(new Set(resultKeys).size===resultKeys.length,'同一样品及项目不能重复填写实验室结果');
   if(version>=4){
    const {statistics,componentTotals,discharge}=trackingSummary(data);
    const issue=statistics.issues[0];
    if(issue)check(false,`${issue.sampleId} · ${issue.project}：${issue.message}`);
    const totalIssue=componentTotals.issues[0];
    if(totalIssue)check(false,`分项汇总第 ${totalIssue.index+1} 组：${totalIssue.message}`);
    const dischargeIssue=discharge.issues[0];
    if(dischargeIssue)check(false,`排放量第 ${dischargeIssue.index+1} 个时段：${dischargeIssue.message}`);
   }
  }
 }
 const labelValue=value=>value==null?'未填写':Array.isArray(value)?value.join('；'):String(value);
 async function blocksFor(r,user){
  const comparisonEvidence=new Set();
  const blocks=[{text:`记录编号：${r.id}\n作者：${r.authorName||r.author_id}\n状态：${r.status}\n版本：${r.version}\n${r.event_id?'事件：'+(r.event?.name||r.event_id):'个人自主实训（非正式作业）'}`}];
  if(r.definition.source)blocks.push({heading:true,text:'教学资料与适用范围'},{text:r.definition.source.name+'\n'+r.definition.source.detail+'\n'+(r.definition.notice||'')});
  if(r.workflow==='tracking-monitoring'){
   const {rows,work,statistics,componentTotals,discharge}=trackingSummary(r.data);
   blocks.push({heading:true,text:'本期采样与分析结果汇总'},{text:work},
    {table:true,headers:['样品与项目','采样记录','分析结果','分析方法及质控'],rows:rows.map(row=>[
     `${labelValue(row.sampleId)}\n${labelValue(row.project)}`,
     `${labelValue(row.medium)}\n${labelValue(row.point)}\n${labelValue(row.sampleTime)}`,
     [row.resultText||'未填写',row.detectionText&&`方法检出限：${row.detectionText}`,
      row.assessmentText&&`${row.assessmentText}（上限 ${row.upperLimitText}，依据 ${row.standard}）`].filter(Boolean).join('\n'),
     `${labelValue(row.method)}\n${labelValue(row.quality)}`
    ])});
   if(statistics.groups.length||statistics.issues.length){
    blocks.push({heading:true,text:'监测样本均值与计算明细'},{text:statisticsNote});
    if(statistics.issues.length)blocks.push({text:'以下已选样品暂无法参与计算，请核对后再引用统计。\n'+statistics.issues.map(issue=>`${issue.sampleId} · ${issue.project} · ${issue.message}`).join('\n')});
    if(statistics.groups.length)blocks.push(
     {table:true,headers:['分组','统计规则及样品数量','样本均值'],rows:statistics.groups.map(group=>[
      `${group.date} · ${group.point}\n${group.project} · ${group.method}`,
      `${group.mode}\n${group.entries.length} 个样品，${group.substitutedCount} 个按半检出限代入`,
      `${statisticNumber(group.mean)} ${group.unit}`
     ])},
     {table:true,headers:['样品与项目','分组','参与计算的值'],rows:statistics.groups.flatMap(group=>group.entries.map(entry=>[
      `${entry.sampleId} · ${group.project}`,`${group.date} · ${group.point}\n${group.method}`,
      `${statisticNumber(entry.value)} ${group.unit}`+(entry.substituted?`（方法检出限 ${entry.limit} ${group.unit} × ½）`:'（原定量值）')
     ]))}
    );
    if(statistics.groups.some(group=>group.mode===waterMeanMode))blocks.push({text:'HJ 91.1—2019 官方文本：'+sewageStandardUrl});
   }
   if(componentTotals.groups.length||componentTotals.issues.length){
    blocks.push({heading:true,text:'污水污染物分项汇总'},{text:componentTotalsNote},{text:sewageStandardUrl});
    for(const group of componentTotals.groups){
     blocks.push({label:true,text:`${group.sampleId} · ${group.name}`},
      {text:`${group.point} · ${group.sampleTime}\n合计结果：${group.resultText}\n分项范围和质控确认依据：${group.basis}`},
      {table:true,headers:['分项及方法','原结果','方法检出限','计入合计'],rows:group.entries.map(entry=>[
       `${entry.project}\n${entry.method}`,entry.resultText,entry.detectionText,componentContribution(entry)
      ])});
    }
    if(componentTotals.issues.length)blocks.push({text:componentTotals.issues.map(issue=>
     `分项汇总第 ${issue.index+1} 组（${issue.sampleId||'待填样品'} · ${issue.name||'待填类别'}）：${issue.message}`).join('\n')});
   }
   if(discharge.groups.length||discharge.issues.length){
    blocks.push({heading:true,text:'污水排放量与水量加权浓度'},{text:dischargeNote},{text:dischargeStandardUrl});
    for(const group of discharge.groups){
     blocks.push({label:true,text:`${group.point} · ${group.project} · ${group.method}`},
      {text:dischargeGroupText(group)},
      {table:true,headers:['样品及代表时段','原结果及检出限','同期水量及依据','试算明细'],rows:group.entries.map(entry=>[
       `${entry.sampleId}\n${entry.start} 至 ${entry.end}`,`${entry.resultText}\n检出限 ${entry.detectionText}`,
       `${entry.volume} m³\n${entry.basis}`,dischargeEntryText(entry)
      ])});
    }
    if(discharge.issues.length)blocks.push({text:discharge.issues.map(issue=>
     `排放量第 ${issue.index+1} 个时段：${issue.message}`).join('\n')});
   }
  }
  if(r.workflow==='monitoring-plan'){
   const summary=planSummary(r.definition,r.data),document=r.data.document||{};
   blocks.push({heading:true,text:'应急监测方案成果'},{text:`采用阶段：${summary.phase?'事故'+summary.phase:'待选择'}`});
   if(summary.issues.length)blocks.push({label:true,text:'待补充内容'},{text:summary.issues.map(issue=>issue.message).join('\n')});
   blocks.push({heading:true,text:'一、概述'},{label:true,text:'事故概况'},{text:labelValue(document.overview)},{label:true,text:'监测目的'},{text:labelValue(document.purpose)});
   blocks.push({heading:true,text:'二、监测内容'});
   const layoutIds=r.data.points?.layout||[];
   if(layoutIds.length){
    blocks.push({label:true,text:'点位布设图'});
    const imageSize=require('next/dist/compiled/image-size');
    const {fileTypeFromBuffer}=await import('file-type');
    for(const id of layoutIds){
     const attachment=await one(pool,'SELECT a.* FROM operation_attachment a JOIN operation_form_attachment f ON f.attachment_id=a.id WHERE a.id=? AND f.record_id=? AND a.archived=0',[id,r.id]);
     check(attachment&&attachment.owner_id===r.author_id,'布点图附件不存在或不属于本方案作者',409);
     if(!/\.(png|jpe?g)$/i.test(attachment.filename)){
      blocks.push({text:`布点附件：${attachment.filename}。嵌入图片请采用 PNG 或 JPEG。`});continue;
     }
     let bytes;
     try{bytes=await fs.promises.readFile(path.join(root,attachment.id));}catch{check(false,`布点图文件无法读取：${attachment.filename}`,409);}
     check(createHash('sha256').update(bytes).digest('hex')===attachment.sha256,`布点图文件校验失败：${attachment.filename}`,409);
     const type=await fileTypeFromBuffer(bytes).catch(()=>null);
     check(['image/png','image/jpeg'].includes(type?.mime),`布点图格式无效：${attachment.filename}`,409);
     let dimensions;
     try{dimensions=imageSize(bytes);}catch{check(false,`布点图尺寸无法读取：${attachment.filename}`,409);}
     check(dimensions.width>0&&dimensions.height>0,`布点图尺寸无效：${attachment.filename}`,409);
     blocks.push({label:true,text:attachment.filename},{text:attachment.filename,image:{data:bytes,width:dimensions.width,height:dimensions.height,extension:type.ext==='jpg'?'jpeg':type.ext}});
    }
   }
   blocks.push({label:true,text:'点位、监测项目、方法与频次'},
    {table:true,headers:['点位及环境对象','污染物与项目','方法及依据','频次及依据'],rows:summary.rows.map(row=>[
     `${labelValue(row.point)}\n${labelValue(row.medium)}\n${labelValue(row.lon)}, ${labelValue(row.lat)}`,
     `${labelValue(row.source)}\n${labelValue(row.project)}\n单位：${labelValue(row.unit)}`,
     `${labelValue(row.method)}\n${labelValue(row.reference)}`,
     `${row.minutes==null?'待填写':row.minutes+' 分钟 / 次'}\n${labelValue(row.basis)}`
    ])});
   blocks.push({heading:true,text:'三、评价标准'},{text:labelValue(document.standard)},
    {heading:true,text:'四、监测数据及报告要求'},{text:labelValue(document.requirements)},
    {heading:true,text:'编制过程与记录'});
  }
  for(const s of activeSteps(r.definition,r.data)){blocks.push({heading:true,text:s.title});const data=r.data[s.id]||{};
   for(const f of phaseFields(s,r.data).filter(f=>visible(f,data))){const v=data[f.key];
    if(r.workflow==='tracking-monitoring'&&['componentTotals','dischargePeriods'].includes(f.key))continue;
    if(s.stagedFrequencies&&f.key==='stages'){
     for(const stage of v||[]){
      blocks.push({label:true,text:`事故${stage.phase}${stage.phase===data.phase?'（本方案采用）':''}`});
      const columns=f.columns.filter(col=>col.key!=='phase'&&col.key!=='frequencies');
      blocks.push({text:columns.map(col=>`${col.label}：${labelValue(stage[col.key])}`).join('\n')});
      blocks.push({table:true,headers:['环境对象','是否监测','间隔（分钟）','频次依据'],rows:stage.frequencies.map(row=>[
       labelValue(row.medium),labelValue(row.decision),row.decision==='监测'?labelValue(row.minutes):'—',row.decision==='监测'?labelValue(row.basis):'—'
      ])});
     }
    }else if(r.workflow==='tracking-monitoring'&&(
     s.id==='sampling'&&['airSamples','waterSamples'].includes(f.key)&&r.definition.version>=2 ||
     s.id==='laboratory'&&f.key==='results'&&r.definition.version>=3
    )){
     for(const [index,sample] of (v||[]).entries()){
      blocks.push({label:true,text:`${f.label} 第${index+1}条`},{table:true,headers:['字段','记录'],rows:f.columns
       .filter(col=>sample[col.key]!=null&&sample[col.key]!=='').map(col=>[col.label,labelValue(sample[col.key])])});
     }
    }else if(f.key==='layoutLines'){
     if(v?.length)blocks.push({label:true,text:f.label},{table:true,headers:['环境对象','名称','测线顶点（经度，纬度）','总长（米）'],rows:v.map(line=>[line.medium,line.name,line.vertices.map(p=>`${p.lon}, ${p.lat}`).join('\n'),lineDistance(line.vertices).toFixed(2)])});
    }else if(f.type==='rows'){
     if(!drawingKeys.includes(f.key)||v?.length)blocks.push({label:true,text:f.label},{table:true,headers:f.columns.map(c=>c.label),rows:(v||[]).map(row=>f.columns.map(c=>labelValue(row[c.key])))});
    }
    else if(['files','reference','model'].includes(f.type)){
     const labels=[];for(const id of v||[]){const x=await one(pool,f.type==='files'?'SELECT filename AS name FROM operation_attachment WHERE id=?':f.type==='reference'?'SELECT title AS name FROM operation_record WHERE id=?':'SELECT name FROM operation_model WHERE id=?',[id]);labels.push(`${x?.name||'引用记录'}（${id}）`);}blocks.push({label:true,text:f.label},{text:labels.join('\n')||'未填写'});
     if(f.type==='model')for(const id of v||[]){
      const m=await one(pool,'SELECT name,model,output_json FROM operation_model WHERE id=?',[id]);
      if(m?.model==='risk-comparison'&&!comparisonEvidence.has(id)){
       blocks.push({label:true,text:'已保存比较实验（含学生预测与解释）'},...require('./risk-comparison.cjs').report({id,name:m.name},parse(m.output_json)));
       comparisonEvidence.add(id);
      }
     }
     if(f.type==='model'&&f.modelType==='aftox-native')for(const id of v||[]){
      const m=await one(pool,'SELECT name,model,model_version,output_json FROM operation_model WHERE id=?',[id]),result=m&&parse(m.output_json);
      if(m?.model!=='aftox-native'||result?.input?.output!=='timeseries')continue;
      const summary=require('./aftox-native.cjs').verify(result);
      blocks.push({label:true,text:'AFTOX关心点时间序列引用摘要'},
       {text:`${m.name}（${id}）\n模型版本：${m.model_version}\n关心点下风/横向/高度(m)：${result.input.receptorX} / ${result.input.receptorY} / ${result.input.receptorZ}\n系列清单SHA-256：${result.seriesSha256}`},
       {text:require('./aftox-timeseries.cjs').scope},
       {table:true,headers:['事故后时刻(min)','ppm','mg/m³','实际平均时间(min)','原报告SHA-256'],rows:summary.points.map(p=>[String(p.minutes),p.ppm===null?'未报告':String(p.ppm),p.mgM3===null?'未报告':String(p.mgM3),String(p.actualAverageMinutes),p.reportSha256])});
     }
     if(f.type==='model'&&f.modelType==='meteorology-summary')for(const id of v||[]){
      const m=await one(pool,'SELECT name,output_json FROM operation_model WHERE id=?',[id]),result=parse(m.output_json);
      require('./meteorology.cjs').verify(result);
      blocks.push({label:true,text:'气象统计引用依据（不代表教师已核定）'},...require('./meteorology.cjs').report({id,name:m.name},result));
     }
     if(f.type==='model'&&f.modelType==='slab-receptor')for(const id of v||[]){
      const m=await one(pool,'SELECT name,output_json FROM operation_model WHERE id=?',[id]),result=parse(m.output_json);
      blocks.push({label:true,text:'SLAB关心点公式后处理引用依据（非原生指定点输出）'},...require('./slab-receptor.cjs').report({id,name:m.name},result));
     }
     if(f.mapPreview)for(const id of v||[]){
      const attachment=await one(pool,'SELECT a.* FROM operation_attachment a JOIN operation_form_attachment f ON f.attachment_id=a.id WHERE a.id=? AND f.record_id=? AND a.archived=0',[id,r.id]);
      check(attachment&&attachment.owner_id===r.author_id,'范围附件不存在或不属于本实训作者',409);
      const geometry=await readGeometry(attachment);
      blocks.push(...require('./contour-evidence.cjs').contourEvidence(geometry.features));
     }
    }else blocks.push({label:true,text:f.label},{text:labelValue(v)});
   }
  }
  if(r.feedback)blocks.push({heading:true,text:'教师反馈'},{text:`成绩：${r.score??'未评分'}\n${r.feedback}`});return blocks;
 }
 app.get(`${base}/manual/catalog`,route(async(_,res)=>res.json(definitions)));
 app.get(`${base}/manual/records`,route(async(req,res)=>{
  const u=req.localUser,params=[],where=[];
  if(u.role!=='admin'){where.push('(r.author_id=? OR EXISTS(SELECT 1 FROM operation_event e WHERE e.id=r.event_id AND e.owner_id=? AND ?=\'teacher\'))');params.push(u.id,u.id,u.role);}
  if(req.query.workflow){check(definitions.some(d=>d.id===req.query.workflow),'实训流程不存在');where.push('r.workflow=?');params.push(req.query.workflow);}
  if(req.query.eventId){await event(pool,req.query.eventId,u);where.push('r.event_id=?');params.push(req.query.eventId);}
  const list=await rows(pool,`SELECT r.id,r.workflow,r.event_id,r.author_id,r.title,r.status,r.version,r.current_step,r.score,r.feedback,r.report_id,r.applied_at,r.created_at,r.updated_at,u.display_name AS authorName,e.name AS eventName FROM operation_form_record r JOIN teaching_user u ON u.id=r.author_id LEFT JOIN operation_event e ON e.id=r.event_id ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY r.updated_at DESC LIMIT 1000`,params);res.json(list);
 }));
 app.post(`${base}/manual/records`,route(async(req,res)=>{
  const input=body(req),current=definitions.find(d=>d.id===input.workflow);check(current,'实训流程不存在');const id=randomUUID();
  let def=current,data={},mapAttachment;
  if(input.originalScenario!==undefined){
   check(current.id==='diffusion-phases','原版演示情景只适用于事故推演');
   const draft=require('./diffusion-scenarios.cjs').scenarioDraft(input.originalScenario);
   def={...current,source:draft.source};data=draft.data;
   mapAttachment={id:randomUUID(),filename:draft.map.filename,buffer:Buffer.from(draft.map.content,'utf8')};
   data['initial-results'].mapFile=[mapAttachment.id];
  }
  let written=false;
  try{
   await tx(async db=>{
    if(input.eventId)await event(db,input.eventId,req.localUser,true,true);
    await rows(db,'INSERT INTO operation_form_record(id,workflow,event_id,author_id,title,definition_json,data_json,completed_json,current_step) VALUES(?,?,?,?,?,?,?,?,?)',[id,def.id,input.eventId||null,req.localUser.id,text(input.title,'实训名称'),JSON.stringify(def),JSON.stringify(data),'[]',def.steps[0].id]);
    if(mapAttachment){
     const {id:fileId,filename,buffer}=mapAttachment;
     fs.mkdirSync(root,{recursive:true});fs.writeFileSync(path.join(root,fileId),buffer,{flag:'wx'});written=true;
     await rows(db,'INSERT INTO operation_attachment(id,event_id,owner_id,filename,mime,bytes,sha256) VALUES(?,?,?,?,?,?,?)',
      [fileId,input.eventId||null,req.localUser.id,filename,'application/vnd.google-earth.kml+xml',buffer.length,createHash('sha256').update(buffer).digest('hex')]);
     await rows(db,'INSERT INTO operation_form_attachment(record_id,attachment_id) VALUES(?,?)',[id,fileId]);
    }
    await audit(db,req.localUser,'manual.create',input.eventId||id,{recordId:id,workflow:def.id,...(input.originalScenario?{originalScenario:input.originalScenario}:{})});
   });
  }catch(error){if(written)fs.unlinkSync(path.join(root,mapAttachment.id));throw error;}
  res.status(201).json({id});
 }));
 app.get(`${base}/manual/records/:id`,route(async(req,res)=>{const r=await access(pool,req.params.id,req.localUser);const u=await one(pool,'SELECT display_name FROM teaching_user WHERE id=?',[r.author_id]);res.json({...r,authorName:u.display_name});}));
 app.put(`${base}/manual/records/:id`,route(async(req,res)=>{
  const input=body(req);const result=await tx(async db=>{const r=await access(db,req.params.id,req.localUser,true,true);optimistic(r,input);check(['draft','returned'].includes(r.status),'已提交或完成的表单不可修改',409);
   const s=r.definition.steps.find(s=>s.id===input.step);check(s,'流程步骤不存在');
   const fields=phaseFields(s,r.data),data={...r.data,[s.id]:await validateFields(db,fields,input.values,req.localUser,r,false)};
   const steps=activeSteps(r.definition,data),index=steps.findIndex(x=>x.id===s.id);check(index>=0,'本步骤不适用于当前条件',409);
   check(steps.slice(0,index).every(x=>r.completed.includes(x.id)),'请先完成前面的步骤',409);
   const unchanged=JSON.stringify(data[s.id])===JSON.stringify(r.data[s.id]);
   let completed=r.completed.filter(id=>steps.some(x=>x.id===id)&&(unchanged||steps.findIndex(x=>x.id===id)<index));
   if(input.completeStep){
    data[s.id]=await validateFields(db,fields,input.values,req.localUser,r,true);
    validatePhaseStep(s,data[s.id]);
    if(!completed.includes(s.id))completed.push(s.id);
   }
   if(!unchanged)clearChangedModelValues(r.definition,s,r.data[s.id],data);
   if(r.workflow==='termination')validateTermination(r,data[s.id]);
   if(input.completeStep&&r.workflow==='tracking-monitoring'&&r.definition.version>=2&&['sampling','laboratory'].includes(s.id))validateSampling(data,s.id==='laboratory',r.definition.version);
   if(s.stagedFrequencies)validatePlanSchedule(data,!!input.completeStep);
   const next=input.nextStep||s.id;check(steps.some(x=>x.id===next),'下一步骤不存在');const nextIndex=steps.findIndex(x=>x.id===next);check(steps.slice(0,nextIndex).every(x=>completed.includes(x.id)),'请保存并完成当前步骤后继续',409);
   await rows(db,"UPDATE operation_form_record SET title=?,definition_json=?,data_json=?,completed_json=?,current_step=?,status='draft',version=version+1 WHERE id=?",[input.title?text(input.title,'实训名称'):r.title,JSON.stringify(r.definition),JSON.stringify(data),JSON.stringify(completed),next,r.id]);await audit(db,req.localUser,'manual.save',r.event_id||r.id,{recordId:r.id,step:s.id,complete:!!input.completeStep});return{version:r.version+1};
  });res.json(result);
 }));
 app.post(`${base}/manual/records/:id/submit`,route(async(req,res)=>{
  const input=body(req);res.json(await tx(async db=>{const r=await access(db,req.params.id,req.localUser,true,true);optimistic(r,input);check(['draft','returned'].includes(r.status),'当前记录不可重复提交',409);
   if(r.workflow==='diffusion-phases'&&r.definition.version>=2)check(r.definition.steps.every(step=>r.completed.includes(step.id)),'请逐步完成事故推演后再提交',409);
   const data=await completeData(db,r,req.localUser),status=r.event_id?'submitted':'finished';
   await rows(db,'UPDATE operation_form_record SET definition_json=?,data_json=?,completed_json=?,status=?,version=version+1 WHERE id=?',[JSON.stringify(r.definition),JSON.stringify(data),JSON.stringify(activeSteps(r.definition,data).map(s=>s.id)),status,r.id]);await audit(db,req.localUser,'manual.submit',r.event_id||r.id,{recordId:r.id,status});return{status,version:r.version+1};
  }));
 }));
 app.post(`${base}/manual/records/:id/review`,route(async(req,res)=>{
  const input=body(req);await tx(async db=>{const r=await access(db,req.params.id,req.localUser,false,true);check(r.canReview,'需要该事件负责教师或管理员评阅',403);await event(db,r.event_id,req.localUser,true,true);optimistic(r,input);check(r.status==='submitted','记录尚未提交评阅',409);check(['approved','returned'].includes(input.status),'评阅结果无效');const score=input.score==null?null:number(input.score,'成绩',0,100);
   await rows(db,'UPDATE operation_form_record SET status=?,score=?,feedback=?,reviewer_id=?,version=version+1 WHERE id=?',[input.status,score,text(input.feedback,'评阅意见',10000),req.localUser.id,r.id]);await audit(db,req.localUser,'manual.review',r.event_id,{recordId:r.id,status:input.status,score});});res.json({message:'评阅已保存'});
 }));
 app.get(`${base}/manual/records/:id/export.docx`,route(async(req,res)=>{const r=await access(pool,req.params.id,req.localUser);const buffer=await wordDocument(r.title,await blocksFor(r,req.localUser));res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="training-record.docx"');res.send(buffer);}));
 app.post(`${base}/manual/records/:id/attachments`,upload.single('file'),route(async(req,res)=>{
  check(req.file&&/\.(pdf|docx|xlsx|png|jpe?g|webp|json|geojson|kml|csv|txt|mp4|webm)$/i.test(req.file.originalname),'请选择受支持的资料附件');const id=randomUUID(),destination=path.join(root,id);let written=false;
  let original=req.file.originalname;if([...original].every(ch=>ch.charCodeAt(0)<=255)){const decoded=Buffer.from(original,'latin1').toString('utf8');if(!decoded.includes('\uFFFD'))original=decoded;}
  const filename=text(path.basename(original.replace(/\\/g,'/')),'文件名',200);
  try{await tx(async db=>{const r=await access(db,req.params.id,req.localUser,true,true);check(['draft','returned'].includes(r.status),'记录已锁定，不可再上传',409);fs.mkdirSync(root,{recursive:true});fs.writeFileSync(destination,req.file.buffer,{flag:'wx'});written=true;
   await rows(db,'INSERT INTO operation_attachment(id,event_id,owner_id,filename,mime,bytes,sha256) VALUES(?,?,?,?,?,?,?)',[id,r.event_id,req.localUser.id,filename,text(req.file.mimetype||'application/octet-stream','文件类型',120),req.file.size,createHash('sha256').update(req.file.buffer).digest('hex')]);await rows(db,'INSERT INTO operation_form_attachment(record_id,attachment_id) VALUES(?,?)',[r.id,id]);await audit(db,req.localUser,'manual.attachment',r.event_id||r.id,{recordId:r.id,attachmentId:id});});}catch(e){if(written)fs.unlinkSync(destination);throw e;}res.status(201).json({id,filename});
 }));
 app.get(`${base}/manual/records/:id/attachments`,route(async(req,res)=>{const r=await access(pool,req.params.id,req.localUser);res.json(await rows(pool,'SELECT a.id,a.filename,a.bytes FROM operation_attachment a JOIN operation_form_attachment f ON f.attachment_id=a.id WHERE f.record_id=? AND a.archived=0',[r.id]));}));
 const diffusionAttachment=async req=>{
  const r=await access(pool,req.params.id,req.localUser);
  check(r.workflow==='diffusion-phases'&&r.definition.version>=2,'该记录未启用推演附件预览',404);
  const attachment=await one(pool,'SELECT a.id,a.filename,a.bytes,a.sha256 FROM operation_attachment a JOIN operation_form_attachment f ON f.attachment_id=a.id WHERE f.record_id=? AND a.id=? AND a.archived=0',[r.id,req.params.attachmentId]);
  check(attachment,'附件不在本实训记录中',404);
  return attachment;
 };
 app.get(`${base}/manual/records/:id/geometry/:attachmentId`,route(async(req,res)=>{
  res.json(await readGeometry(await diffusionAttachment(req)));
 }));
 app.get(`${base}/manual/records/:id/monitoring-workbook/:attachmentId`,route(async(req,res)=>{
  res.json(await readMonitoringWorkbook(await diffusionAttachment(req)));
 }));
 app.post(`${base}/manual/records/:id/apply-plan`,route(async(req,res)=>{
  const input=body(req);res.json(await tx(async db=>{const r=await access(db,req.params.id,req.localUser,false,true);check(r.event_id,'个人实训不能写入业务事件',409);const e=await event(db,r.event_id,req.localUser,true,true);manage(req.localUser,e);optimistic(r,input);check(r.status==='approved'&&r.workflow==='monitoring-plan','请先审核监测方案',409);if(r.applied_at)return{message:'本方案已应用',applied:true};
   const data=await completeData(db,r,{...req.localUser,id:r.author_id}),projects=planProjects(r.definition,data.projects.projects);
   const {points,frequencies,phase}=planSchedule(data);let count=0;
   for(const p of points)for(const project of projects.filter(x=>x.medium===p.medium)){check(++count<=500,'方案组合最多生成500个监测点项目');const method=data.methods.methods.find(m=>m.project===project.project),frequency=frequencies.find(f=>f.medium===p.medium);await rows(db,'INSERT INTO operation_point(id,event_id,name,lon,lat,parameter_name,unit,method,frequency_minutes,lower_limit,upper_limit) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[randomUUID(),e.id,p.name,p.lon,p.lat,project.project,project.unit,method.method+'；依据：'+method.reference,frequency.minutes,method.lowerLimit??null,method.upperLimit??null]);}
   await rows(db,'UPDATE operation_form_record SET applied_at=UTC_TIMESTAMP(),version=version+1 WHERE id=?',[r.id]);await audit(db,req.localUser,'manual.apply-plan',e.id,{recordId:r.id,count,phase});return{count};
  }));
 }));
 app.post(`${base}/manual/records/:id/to-report`,route(async(req,res)=>{
  const input=body(req),r=await access(pool,req.params.id,req.localUser);check(r.definition.reportKind,'此表单不是报告模板');const blocks=await blocksFor(r,req.localUser);
  res.json(await tx(async db=>{const current=await access(db,r.id,req.localUser,false,true);check(current.event_id,'个人实训不能归入正式事件报告',409);const e=await event(db,current.event_id,req.localUser,true,true);manage(req.localUser,e);optimistic(current,input);check(current.status==='approved','请先完成教师评阅',409);if(current.report_id)return{id:current.report_id};
   const id=randomUUID(),sections=[];let currentSection={heading:current.definition.title,content:''};for(const b of blocks){if(b.heading){if(currentSection.content)sections.push(currentSection);currentSection={heading:b.text,content:''};}else currentSection.content+=(b.table?[b.headers.join(' | '),...b.rows.map(r=>r.join(' | '))].join('\n'):b.text)+'\n';}if(currentSection.content)sections.push(currentSection);
   await rows(db,"INSERT INTO operation_report(id,event_id,author_id,title,kind,sections_json,status,review_note,reviewer_id) VALUES(?,?,?,?,?,?,'approved',?,?)",[id,e.id,current.author_id,current.title,current.definition.reportKind,JSON.stringify(sections),current.feedback,current.reviewer_id]);await rows(db,'UPDATE operation_form_record SET report_id=?,version=version+1 WHERE id=?',[id,current.id]);await audit(db,req.localUser,'manual.to-report',e.id,{recordId:current.id,reportId:id});return{id};
  }));
 }));
}
module.exports={register,visible,activeSteps,matches};
