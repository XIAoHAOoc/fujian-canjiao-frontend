const {isDeepStrictEqual}=require('node:util');
const {practiceTemplate}=require('./case-practice-templates.cjs');
const {learningSummary,filterStudents,progressSheet,statuses,practiceStatuses}=require('./case-learning.cjs');
const {practiceMetadata,practiceSummary,learningOverview}=require('./case-learning-analytics.cjs');
const {allowed}=require('./access.cjs');
const {caseDisplay}=require('./case-display.cjs');
const {pattern,actionImageFields,projectImagePath}=require('./media-paths.cjs');
const {photoGroups,caseCoordinate}=require('./case-photo-points.cjs');
const {normalizeGeometry}=require('./case-map-geometry.cjs');
const stageNames=[['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']];
const textFields=['eventType','pollutantType','sceneObject','pollutionType','eventName','pollutantName','cas','eventCharacteristic','eventTime','eventLocation','eventBackground','consequence','source','sourceNote'];
const caseSources = ['sourceUrl', 'supportingSourceUrl'];
const fields = [...textFields, ...caseSources];
const fail=m=>{const e=new Error(m);e.status=400;throw e;};
const text=(v,k,max=1000,required=true)=>{if(!required&&v==null)return '';if(typeof v!=='string'||v.trim().length>max||required&&!v.trim())fail(`${k}须为${required?'1':'0'}～${max}字文本`);return v.trim();};
function validate(def){
 if(!def||typeof def!=='object'||Array.isArray(def)||JSON.stringify(def).length>1200000)fail('案例内容格式不正确或过大');const result={};
 for(const key of textFields)result[key]=text(def[key],key,['eventBackground','consequence'].includes(key)?20000:1000,!['sourceNote','cas'].includes(key));
 for(const key of caseSources){
  const value=text(def[key],key,1000,false);
  if(!value)continue;
  let url;
  try{url=new URL(value);}catch{fail('案例来源网址无效');}
  if(url.protocol!=='https:'||url.username||url.password)fail('案例来源须为 HTTPS 公开网址');
  result[key]=url.href;
 }
 if(!Array.isArray(def.stages)||def.stages.length!==6)fail('案例须包含六个完整环节');let total=0;const ids=new Set();
 result.stages=def.stages.map((s,i)=>{if(!s||s.key!==stageNames[i][0])fail('六幕顺序或环节标识不正确');if(!Array.isArray(s.actions)||s.actions.length>50)fail('每幕最多50个动作');total+=s.actions.length;
  return {key:stageNames[i][0],name:stageNames[i][1],description:text(s.description,'环节说明',20000),actions:s.actions.map(a=>{
   if(!a||typeof a!=='object'||Array.isArray(a))fail('动作格式无效');const id=text(a.id,'动作编号',50);if(ids.has(id))fail('动作编号不能重复');ids.add(id);
   const out={id,eventAction:text(a.eventAction,'动作名称',200),actionValue:text(a.actionValue,'动作说明',20000),infoName:text(a.infoName,'信息卡标题',300,false),infoContent:text(a.infoContent,'信息卡正文',20000,false)};
   if(!!out.infoName!==!!out.infoContent)fail('信息卡标题和正文须同时填写或同时清空');
   if(a.reviewQuestion!=null){
    const {prompt,answer,choices}=a.reviewQuestion;
    if(!Array.isArray(choices)||choices.length<2||choices.length>6)fail('判读题须有2至6个选项');
    const options=choices.map(value=>text(value,'判读题选项',200));
    const correct=text(answer,'判读题答案',200);
    if(new Set(options).size!==options.length||!options.includes(correct)||!out.actionValue.includes(correct))fail('判读题选项须唯一，答案须同时出现在选项及动作说明中');
    out.reviewQuestion={prompt:text(prompt,'判读题题干',500),answer:correct,choices:options};
   }
   if(a.effectLocation!=null&&a.effectLocation!==''&&!caseCoordinate(a.effectLocation))fail('动作位置须为WGS84经度、纬度数组');out.effectLocation=a.effectLocation||'';
   for(const key of actionImageFields){
    const list=a[key]==null||a[key]===''?[]:Array.isArray(a[key])?a[key]:[a[key]];
    if(list.length>20||list.some(v=>typeof v!=='string'||!projectImagePath(v)&&!pattern.test(v)))fail('图片须上传到本地或引用项目现有素材');
    out[key]=key==='effectImage'?(list[0]||''):list;
   }
   for(const {group,location} of photoGroups){
    const point=a[location];
    if(point==null)continue;
    if(point!==''&&!caseCoordinate(point))fail(`附图组 ${group} 位置须为 WGS84 经度、纬度数组`);
    out[location]=point;
   }
   for(const key of ['actionDetailsA','actionDetailsB'])if(a[key]!=null){if(JSON.stringify(a[key]).length>30000)fail('动作附加说明过长');out[key]=a[key];}
   if(a.resourceOptions!=null){if(!Array.isArray(a.resourceOptions)||a.resourceOptions.length>30)fail('资源选项最多30项');out.resourceOptions=a.resourceOptions.map(v=>text(v,'资源选项',120));if(new Set(out.resourceOptions).size!==out.resourceOptions.length)fail('资源选项不可重复');}
   if(a.responseText!=null)out.responseText=text(a.responseText,'响应级别说明',1000,false);
   return {...out,...normalizeGeometry(a,fail)};
  })};
 });if(total<1||total>200)fail('每例至少1个、最多200个动作');return result;
}
const assignId=(def,id)=>({...def,eventId:id,stages:def.stages.map(s=>({...s,actions:s.actions.map(a=>({...a,eventId:id,eventLink:s.name}))}))});
async function initialize(pool,library){
 const [[owner]]=await pool.query("SELECT id FROM teaching_user WHERE role='admin' ORDER BY created_at,id LIMIT 1");if(!owner)return;
 const db=await pool.getConnection();
 try{
  await db.beginTransaction();
  await db.execute('SELECT id FROM teaching_user WHERE id=? FOR UPDATE',[owner.id]);
  for(const {builtinSourceKey,...definition} of library){
   const sourceKey=builtinSourceKey||`scet-case-${definition.eventId}`;
   const [[existing]]=builtinSourceKey
    ? await db.execute('SELECT * FROM operation_case WHERE builtin_source_key=?',[sourceKey])
    : await db.execute('SELECT * FROM operation_case WHERE builtin=1 AND (builtin_source_key=? OR id=?) ORDER BY builtin_source_key DESC LIMIT 1',[sourceKey,definition.eventId]);
   if(existing){
    const canonical=assignId(definition,existing.id);
    if(existing.published&&!existing.archived&&isDeepStrictEqual(JSON.parse(existing.definition_json),canonical))continue;
    const version=existing.version+1,json=JSON.stringify(canonical);
    await db.execute('UPDATE operation_case SET definition_json=?,version=?,published=1,archived=0 WHERE id=?',[json,version,existing.id]);
    await db.execute('INSERT INTO operation_case_revision(case_id,version,definition_json,published) VALUES(?,?,?,1)',[existing.id,version,json]);
    continue;
   }
   // A legacy teacher case may have used the built-in source's original ID.
   const [[occupied]]=await db.execute('SELECT id FROM operation_case WHERE id=?',[definition.eventId]);
   const [inserted]=await db.execute('INSERT INTO operation_case(id,owner_id,builtin,builtin_source_key,definition_json,published) VALUES(?,?,1,?,?,1)',
    [occupied?null:definition.eventId,owner.id,sourceKey,'{}']);
   const id=occupied?inserted.insertId:definition.eventId,json=JSON.stringify(assignId(definition,id));
   await db.execute('UPDATE operation_case SET definition_json=? WHERE id=?',[json,id]);
   await db.execute('INSERT INTO operation_case_revision(case_id,version,definition_json,published) VALUES(?,1,?,1)',[id,json]);
  }
  await db.commit();
 }catch(error){await db.rollback();throw error;}finally{db.release();}
}

function register(app,c){
 const {base,pool,route,tx,rows,one,check,body,parse,excel,audit,teacher}=c;
 const view=r=>({...parse(r.definition_json),eventId:r.id,definitionVersion:r.version,published:true,archived:false,builtin:true,hasPractice:!!practiceTemplate(r.builtin_source_key),ownerId:r.owner_id,canEdit:false});
 async function list(req){
  if(req?.query.archived==='true')return [];
  return (await rows(pool,'SELECT * FROM operation_case WHERE builtin=1 AND published=1 AND archived=0 ORDER BY id')).map(view);
 }
 require('./case-bundle.cjs').register(app,c,{list});
 const summarize=(definition,row)=>learningSummary(definition,row?.updated_at ? {
  completedActions:parse(row.completed_json),stage:row.stage_index,
  resumeActionId:row.resume_action_id,updatedAt:row.updated_at,
 } : null);
 app.get(`${base}/cases`,route(async(req,res)=>{
  if(req.query.archived==='true')return res.json([]);
  const compact=req.query.view==='summary';
  const cases=await rows(pool,`SELECT c.*,p.completed_json,p.stage_index,p.resume_action_id,p.updated_at AS saved_at,
    p.case_version,r.definition_json AS historical_definition
    FROM operation_case c
    LEFT JOIN operation_case_progress p ON p.case_id=c.id AND p.user_id=?
    LEFT JOIN operation_case_revision r ON r.case_id=c.id AND r.version=p.case_version AND p.case_version<>c.version
    WHERE c.builtin=1 AND c.published=1 AND c.archived=0 ORDER BY c.id`,[req.localUser.id]);
  res.json(cases.map(row=>{
   const item=view(row);
   const definition=row.historical_definition?parse(row.historical_definition):item;
   const learning=summarize(definition,{...row,updated_at:row.saved_at});
   if(compact)return {eventId:item.eventId,eventName:caseDisplay(item.eventName),learning};
   return {...item,learning,learningComplete:learning.status==='complete'};
  }));
 }));
 app.get(`${base}/cases/learning-progress`,route(async(req,res)=>{
  teacher(req.localUser);
  const library=await list();
  const cases=library.map(item=>({id:item.eventId,name:item.eventName}));
  const selected=req.query.caseId===undefined?library[0]:library.find(item=>String(item.eventId)===req.query.caseId);
  check(req.query.caseId===undefined||selected,'该案例不在系统内置目录中',404);
  if(!selected)return res.json({cases,caseId:null,students:[]});
  // Endpoint-specific role grants must not be bypassed by the combined dashboard.
  const includePractice=selected.hasPractice && allowed(req,'GET',`${base}/cases/${selected.eventId}/practice/submissions`);
  const [students,versions,practices]=await Promise.all([
   rows(pool,`SELECT u.id,u.username,u.display_name,p.case_version,p.completed_json,p.updated_at,p.stage_index,p.resume_action_id
    FROM teaching_user u LEFT JOIN operation_case_progress p ON p.user_id=u.id AND p.case_id=?
    WHERE u.role='student' AND u.active=1 ORDER BY u.display_name,u.username`,[selected.eventId]),
   rows(pool,'SELECT version,definition_json FROM operation_case_revision WHERE case_id=?',[selected.eventId]),
   includePractice?practiceMetadata(pool,rows,selected.eventId):[],
  ]);
  const byLearner=new Map(practices.map(row=>[row.user_id,row]));
  const definitions=new Map(versions.map(row=>[row.version,parse(row.definition_json)]));
  const report=students.map(row=>{
   const definition=definitions.get(row.case_version);
   const summary=summarize(definition??selected,definition?row:null);
   return {id:row.id,username:row.username,displayName:row.display_name,caseVersion:row.case_version,...summary,
    ...(includePractice?{practice:practiceSummary(byLearner.get(row.id))}:{})};
  });
  if(req.query.format==='xlsx'){
   const {q='',status='',practiceStatus=''}=req.query;
   check(typeof q==='string'&&q.length<=120&&typeof status==='string'&&(!status||Object.hasOwn(statuses,status))&&
    typeof practiceStatus==='string'&&(!practiceStatus||includePractice&&Object.hasOwn(practiceStatuses,practiceStatus)),'筛选条件无效');
   const filtered=filterStudents(report,q,status,practiceStatus);
   const {columns,data}=progressSheet(selected.eventName,filtered,selected.stages,includePractice);
   return excel(res,'case-progress-'+selected.eventId,columns,data);
  }
  res.json({cases,caseId:selected.eventId,hasPractice:selected.hasPractice,students:report,overview:learningOverview(report,includePractice)});
 }));
 app.get(`${base}/cases/export.xlsx`,route(async(req,res)=>{const library=await list(req);const ids=req.query.ids?String(req.query.ids).split(',').map(Number):null;const selected=ids?library.filter(r=>ids.includes(r.eventId)):library;check(!ids||ids.length===selected.length,'选中的案例已变更或无权限',409);await excel(res,'teaching-case-index',[['eventName','情景模拟名称'],['eventType','事故类型'],['pollutantType','典型污染物类别'],['sceneObject','情景对象'],['pollutantName','污染物名称'],['cas','cas编号']].map(([key,header])=>({key,header,width:key==='eventName'?65:25})),selected);}));
 app.get(`${base}/cases/export.json`,route(async(req,res)=>{const library=await list(req),ids=req.query.ids?String(req.query.ids).split(',').map(Number):null,selected=ids?library.filter(r=>ids.includes(r.eventId)):library;check(!ids||ids.length===selected.length,'选中的案例已变更或无权限',409);res.type('application/json');res.setHeader('Content-Disposition','attachment; filename="teaching-cases.json"');res.send(JSON.stringify({format:'local-case-library-1',cases:selected.map(d=>({definition:Object.fromEntries([...fields.map(k=>[k,d[k]]),['stages',d.stages]])}))},null,2));}));
 async function progress(db,userId,r){const p=await one(db,'SELECT * FROM operation_case_progress WHERE user_id=? AND case_id=?',[userId,r.id]);const version=p?.case_version||r.version,snapshot=await one(db,'SELECT definition_json FROM operation_case_revision WHERE case_id=? AND version=?',[r.id,version]);check(snapshot,'案例版本资料缺失',409);return {caseId:r.id,stage:p?.stage_index||0,resumeActionId:p?.resume_action_id??null,completedActions:p?parse(p.completed_json):[],version:p?.version||0,caseVersion:version,latestVersion:r.version,definition:parse(snapshot.definition_json),updatedAt:p?.updated_at||null};}
 async function learningRow(db,id,u,lock=false){check(/^\d+$/.test(String(id)),'案例编号无效');const r=await one(db,`SELECT * FROM operation_case WHERE id=?${lock?' FOR UPDATE':''}`,[Number(id)]);check(r,'案例不存在',404);const p=await one(db,'SELECT case_id FROM operation_case_progress WHERE user_id=? AND case_id=?',[u.id,r.id]);check(r.builtin&&r.published&&!r.archived||p,'该案例不在系统内置目录中',403);return r;}
 app.get(`${base}/cases/:id/progress`,route(async(req,res)=>{const r=await learningRow(pool,req.params.id,req.localUser);res.json(await progress(pool,req.localUser.id,r));}));
 app.put(`${base}/cases/:id/progress`,route(async(req,res)=>{
  const input=body(req);
  const result=await tx(async db=>{
   await one(db,'SELECT id FROM teaching_user WHERE id=? FOR UPDATE',[req.localUser.id]);
   const r=await learningRow(db,req.params.id,req.localUser,true),before=await progress(db,req.localUser.id,r);
   const cursor=validateProgressUpdate(input,before,check);
   await rows(db,`INSERT INTO operation_case_progress(user_id,case_id,case_version,stage_index,completed_json,resume_action_id,version)
    VALUES(?,?,?,?,?,?,1) ON DUPLICATE KEY UPDATE stage_index=VALUES(stage_index),completed_json=VALUES(completed_json),
    resume_action_id=VALUES(resume_action_id),version=version+1,updated_at=CURRENT_TIMESTAMP`,
   [req.localUser.id,r.id,before.caseVersion,input.stage,JSON.stringify(input.completedActions),cursor]);
   return progress(db,req.localUser.id,r);
  });
  res.json(result);
 }));
 app.post(`${base}/cases/:id/progress/latest`,route(async(req,res)=>{const input=body(req);const out=await tx(async db=>{await one(db,'SELECT id FROM teaching_user WHERE id=? FOR UPDATE',[req.localUser.id]);const r=await learningRow(db,req.params.id,req.localUser,true);check(r.builtin&&r.published&&!r.archived,'该案例不在系统内置目录中',403);const before=await progress(db,req.localUser.id,r);check(input.version===before.version,'学习记录已更新，请刷新',409);if(before.caseVersion===r.version)return before;await rows(db,'INSERT INTO operation_case_progress(user_id,case_id,case_version,stage_index,completed_json,version) VALUES(?,?,?,0,\'[]\',1) ON DUPLICATE KEY UPDATE case_version=VALUES(case_version),stage_index=0,resume_action_id=NULL,completed_json=\'[]\',version=version+1,updated_at=CURRENT_TIMESTAMP',[req.localUser.id,r.id,r.version]);await audit(db,req.localUser,'case.learning.latest',String(r.id),{from:before.caseVersion,to:r.version,previousStage:before.stage,previousCompleted:before.completedActions,previousAction:before.resumeActionId});return progress(db,req.localUser.id,r);});res.json(out);}));
}

function validateProgressUpdate(input,before,check){
 const stages=before.definition.stages, valid=new Set(stages.flatMap(s=>s.actions.map(a=>a.id)));
 check(Number.isInteger(input.stage)&&input.stage>=0&&input.stage<stages.length,'演示环节无效');
 check(Number.isInteger(input.version)&&input.version===before.version,'学习记录已在其他页面更新，请刷新记录后重试',409);
 if(input.caseVersion!=null)check(input.caseVersion===before.caseVersion,'案例学习版本已变更，请刷新',409);
 check(Array.isArray(input.completedActions)&&input.completedActions.length<=valid.size&&new Set(input.completedActions).size===input.completedActions.length&&input.completedActions.every(id=>typeof id==='string'&&valid.has(id)),'学习动作无效');
 const cursor=input.resumeActionId===undefined?(input.stage===before.stage?before.resumeActionId:null):input.resumeActionId;
 check(cursor===null||stages[input.stage].actions.some(action=>action.id===cursor),'续播动作不属于所选幕');
 return cursor;
}

module.exports={initialize,register,validate,assignId,fields,stageNames,validateProgressUpdate};
