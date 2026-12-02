const {randomUUID,createHash}=require('crypto');
const {pattern,actionImageFields,projectImagePath}=require('./media-paths.cjs');
const {photoGroups,caseCoordinate}=require('./case-photo-points.cjs');
const {normalizeGeometry}=require('./case-map-geometry.cjs');
const stageNames=[['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']];
const fields=['eventType','pollutantType','sceneObject','pollutionType','eventName','pollutantName','cas','eventCharacteristic','eventTime','eventLocation','eventBackground','consequence','source','sourceNote'];
const fail=m=>{const e=new Error(m);e.status=400;throw e;};
const text=(v,k,max=1000,required=true)=>{if(!required&&v==null)return '';if(typeof v!=='string'||v.trim().length>max||required&&!v.trim())fail(`${k}须为${required?'1':'0'}～${max}字文本`);return v.trim();};
function validate(def){
 if(!def||typeof def!=='object'||Array.isArray(def)||JSON.stringify(def).length>1200000)fail('案例内容格式不正确或过大');const result={};
 for(const key of fields)result[key]=text(def[key],key,['eventBackground','consequence'].includes(key)?20000:1000,!['sourceNote','cas'].includes(key));
 if(!Array.isArray(def.stages)||def.stages.length!==6)fail('案例须包含六个完整环节');let total=0;const ids=new Set();
 result.stages=def.stages.map((s,i)=>{if(!s||s.key!==stageNames[i][0])fail('六幕顺序或环节标识不正确');if(!Array.isArray(s.actions)||s.actions.length>50)fail('每幕最多50个动作');total+=s.actions.length;
  return {key:stageNames[i][0],name:stageNames[i][1],description:text(s.description,'环节说明',20000),actions:s.actions.map(a=>{
   if(!a||typeof a!=='object'||Array.isArray(a))fail('动作格式无效');const id=text(a.id,'动作编号',50);if(ids.has(id))fail('动作编号不能重复');ids.add(id);
   const out={id,eventAction:text(a.eventAction,'动作名称',200),actionValue:text(a.actionValue,'动作说明',20000),infoName:text(a.infoName,'信息卡标题',300,false),infoContent:text(a.infoContent,'信息卡正文',20000,false)};
   if(!!out.infoName!==!!out.infoContent)fail('信息卡标题和正文须同时填写或同时清空');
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
 for(const {builtinSourceKey,...d} of library){
  if(!builtinSourceKey){await pool.execute('INSERT IGNORE INTO operation_case(id,owner_id,builtin,definition_json,published) VALUES(?,?,1,?,1)',[d.eventId,owner.id,JSON.stringify(d)]);await pool.execute('INSERT IGNORE INTO operation_case_revision(case_id,version,definition_json,published) VALUES(?,1,?,1)',[d.eventId,JSON.stringify(d)]);continue;}
  // The original number may already belong to a teacher on installations with only four seeds.
  const db=await pool.getConnection();
  try{
   await db.beginTransaction();
   await db.execute('SELECT id FROM teaching_user WHERE id=? FOR UPDATE',[owner.id]);
   const [[existing]]=await db.execute('SELECT id FROM operation_case WHERE builtin_source_key=?',[builtinSourceKey]);
   if(!existing){
    const [[occupied]]=await db.execute('SELECT id FROM operation_case WHERE id=? FOR UPDATE',[d.eventId]);
    const [inserted]=await db.execute('INSERT INTO operation_case(id,owner_id,builtin,builtin_source_key,definition_json,published) VALUES(?,?,1,?,?,1)',[occupied?null:d.eventId,owner.id,builtinSourceKey,'{}']);
    const id=occupied?inserted.insertId:d.eventId,definition=JSON.stringify(assignId(d,id));
    await db.execute('UPDATE operation_case SET definition_json=? WHERE id=?',[definition,id]);
    await db.execute('INSERT INTO operation_case_revision(case_id,version,definition_json,published) VALUES(?,1,?,1)',[id,definition]);
   }
   await db.commit();
  }catch(error){await db.rollback();throw error;}finally{db.release();}
 }
}
function register(app,c){
 const {base,pool,route,tx,rows,one,check,body,parse,excel,teacher,audit,optimistic}=c;
 const manager=(u,r)=>u.role==='admin'||u.role==='teacher'&&r.owner_id===u.id;
 const row=async(db,id,u,write=false,lock=false)=>{check(/^\d+$/.test(String(id)),'案例编号无效');const r=await one(db,`SELECT * FROM operation_case WHERE id=?${lock?' FOR UPDATE':''}`,[Number(id)]);check(r,'案例不存在',404);if(write){teacher(u);check(manager(u,r),'只能维护本人案例；内置案例可复制后修改',403);}else check(manager(u,r)||r.published&&!r.archived,'案例尚未发布或已删除',403);return r;};
 const view=(r,u)=>({...parse(r.definition_json),eventId:r.id,definitionVersion:r.version,published:!!r.published,archived:!!r.archived,builtin:!!r.builtin,ownerId:r.owner_id,canEdit:manager(u,r)});
 async function list(req){const u=req.localUser,archived=req.query.archived==='true';const condition=u.role==='admin'?'1=1':u.role==='teacher'?'(owner_id=? OR (published=1 AND archived=0))':'published=1 AND archived=0';return (await rows(pool,`SELECT * FROM operation_case WHERE archived=? AND ${condition} ORDER BY id LIMIT 1000`,[archived,...(u.role==='teacher'?[u.id]:[])])).map(r=>view(r,u));}
 const revision=async(db,r)=>rows(db,'INSERT INTO operation_case_revision(case_id,version,definition_json,published) VALUES(?,?,?,?)',[r.id,r.version,r.definition_json,!!r.published]);
 async function insert(db,def,user){await require('./media.cjs').validateReferences(db,def,user,check);const result=await rows(db,'INSERT INTO operation_case(owner_id,definition_json) VALUES(?,?)',[user.id,'{}']);const id=result.insertId,d=assignId(def,id);await rows(db,'UPDATE operation_case SET definition_json=? WHERE id=?',[JSON.stringify(d),id]);await revision(db,{id,version:1,definition_json:JSON.stringify(d),published:false});await audit(db,user,'case.create',String(id),{name:d.eventName});return id;}
 require('./case-bundle.cjs').register(app,c,{list,insert});
 app.get(`${base}/cases`,route(async(req,res)=>res.json(await list(req))));
 app.get(`${base}/cases/export.xlsx`,route(async(req,res)=>{const library=await list(req);const ids=req.query.ids?String(req.query.ids).split(',').map(Number):null;const selected=ids?library.filter(r=>ids.includes(r.eventId)):library;check(!ids||ids.length===selected.length,'选中的案例已变更或无权限',409);await excel(res,'teaching-case-index',[['eventName','情景模拟名称'],['eventType','事故类型'],['pollutantType','典型污染物类别'],['sceneObject','情景对象'],['pollutantName','污染物名称'],['cas','cas编号']].map(([key,header])=>({key,header,width:key==='eventName'?65:25})),selected);}));
 app.get(`${base}/cases/export.json`,route(async(req,res)=>{const library=await list(req),ids=req.query.ids?String(req.query.ids).split(',').map(Number):null,selected=ids?library.filter(r=>ids.includes(r.eventId)):library;check(!ids||ids.length===selected.length,'选中的案例已变更或无权限',409);res.type('application/json');res.setHeader('Content-Disposition','attachment; filename="teaching-cases.json"');res.send(JSON.stringify({format:'local-case-library-1',cases:selected.map(d=>({definition:Object.fromEntries([...fields.map(k=>[k,d[k]]),['stages',d.stages]])}))},null,2));}));
 app.post(`${base}/cases`,route(async(req,res)=>{teacher(req.localUser);const d=validate(body(req).definition),id=await tx(db=>insert(db,d,{...req.localUser,access:req.localAccess}));res.status(201).json({id});}));
 app.put(`${base}/cases/:id`,route(async(req,res)=>{const input=body(req),d=validate(input.definition);check(typeof input.published==='boolean','请选择发布状态');await tx(async db=>{const r=await row(db,req.params.id,req.localUser,true,true);optimistic(r,{version:input.version});check(!r.archived,'请先恢复已删除案例',409);await require('./media.cjs').validateReferences(db,d,{...req.localUser,access:req.localAccess},check);const json=JSON.stringify(assignId(d,r.id));await rows(db,'UPDATE operation_case SET definition_json=?,published=?,version=version+1 WHERE id=?',[json,input.published,r.id]);await revision(db,{...r,definition_json:json,version:r.version+1,published:input.published});await audit(db,req.localUser,'case.update',String(r.id),{from:r.version,to:r.version+1,published:input.published});});res.json({message:'案例已保存'});}));
 app.post(`${base}/cases/:id/archive`,route(async(req,res)=>{const input=body(req);check(typeof input.archived==='boolean','请选择删除或恢复');await tx(async db=>{const r=await row(db,req.params.id,req.localUser,true,true);optimistic(r,input);await rows(db,'UPDATE operation_case SET archived=?,version=version+1 WHERE id=?',[input.archived,r.id]);await revision(db,{...r,version:r.version+1});await audit(db,req.localUser,input.archived?'case.archive':'case.restore',String(r.id),{name:parse(r.definition_json).eventName});});res.json({message:input.archived?'案例已移入可恢复删除列表':'案例已恢复'});}));
 app.post(`${base}/cases/batch-archive`,route(async(req,res)=>{const input=body(req);teacher(req.localUser);check(typeof input.archived==='boolean'&&Array.isArray(input.targets)&&input.targets.length>0&&input.targets.length<=1000,'请选择1～1000例进行删除或恢复');check(new Set(input.targets.map(t=>t.id)).size===input.targets.length,'案例不能重复');await tx(async db=>{const targets=[];for(const item of [...input.targets].sort((a,b)=>a.id-b.id)){const r=await row(db,item.id,req.localUser,true,true);optimistic(r,item);targets.push(r);}for(const r of targets){await rows(db,'UPDATE operation_case SET archived=?,version=version+1 WHERE id=?',[input.archived,r.id]);await revision(db,{...r,version:r.version+1});await audit(db,req.localUser,input.archived?'case.archive':'case.restore',String(r.id),{name:parse(r.definition_json).eventName,batch:true});}});res.json({count:input.targets.length});}));
 app.post(`${base}/cases/preview`,route(async(req,res)=>{teacher(req.localUser);const input=body(req);check(input.format==='local-case-library-1'&&Array.isArray(input.cases)&&input.cases.length>0&&input.cases.length<=20,'请导入本系统导出的案例JSON（一次1～20例）');res.json({definitions:input.cases.map(x=>validate(x.definition)),requestId:randomUUID()});}));
 app.post(`${base}/cases/import`,route(async(req,res)=>{teacher(req.localUser);const input=body(req);check(Array.isArray(input.definitions)&&input.definitions.length>0&&input.definitions.length<=20,'一次导入1～20例');check(typeof input.requestId==='string'&&/^[0-9a-f-]{36}$/i.test(input.requestId),'导入标识无效');const defs=input.definitions.map(validate),hash=createHash('sha256').update(JSON.stringify(defs)).digest('hex');const result=await tx(async db=>{await one(db,'SELECT id FROM teaching_user WHERE id=? FOR UPDATE',[req.localUser.id]);const old=await one(db,'SELECT * FROM operation_case_import WHERE request_id=? FOR UPDATE',[input.requestId]);if(old){check(old.owner_id===req.localUser.id&&old.payload_hash===hash,'导入标识已用于其他内容',409);return {...parse(old.result_json),repeated:true};}const ids=[];for(const d of defs)ids.push(await insert(db,d,{...req.localUser,access:req.localAccess}));const out={ids,count:ids.length};await rows(db,'INSERT INTO operation_case_import(request_id,owner_id,payload_hash,result_json) VALUES(?,?,?,?)',[input.requestId,req.localUser.id,hash,JSON.stringify(out)]);return out;});res.status(201).json(result);}));
 async function progress(db,userId,r){const p=await one(db,'SELECT * FROM operation_case_progress WHERE user_id=? AND case_id=?',[userId,r.id]);const version=p?.case_version||r.version,snapshot=await one(db,'SELECT definition_json FROM operation_case_revision WHERE case_id=? AND version=?',[r.id,version]);check(snapshot,'案例版本资料缺失',409);return {caseId:r.id,stage:p?.stage_index||0,resumeActionId:p?.resume_action_id??null,completedActions:p?parse(p.completed_json):[],version:p?.version||0,caseVersion:version,latestVersion:r.version,definition:parse(snapshot.definition_json),updatedAt:p?.updated_at||null};}
 async function learningRow(db,id,u,lock=false){check(/^\d+$/.test(String(id)),'案例编号无效');const r=await one(db,`SELECT * FROM operation_case WHERE id=?${lock?' FOR UPDATE':''}`,[Number(id)]);check(r,'案例不存在',404);const p=await one(db,'SELECT case_id FROM operation_case_progress WHERE user_id=? AND case_id=?',[u.id,r.id]);check(manager(u,r)||r.published&&!r.archived||p,'案例尚未发布或已删除',403);return r;}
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
 app.post(`${base}/cases/:id/progress/latest`,route(async(req,res)=>{const input=body(req);const out=await tx(async db=>{await one(db,'SELECT id FROM teaching_user WHERE id=? FOR UPDATE',[req.localUser.id]);const r=await row(db,req.params.id,req.localUser,false,true),before=await progress(db,req.localUser.id,r);check(input.version===before.version,'学习记录已更新，请刷新',409);if(before.caseVersion===r.version)return before;await rows(db,'INSERT INTO operation_case_progress(user_id,case_id,case_version,stage_index,completed_json,version) VALUES(?,?,?,0,\'[]\',1) ON DUPLICATE KEY UPDATE case_version=VALUES(case_version),stage_index=0,resume_action_id=NULL,completed_json=\'[]\',version=version+1,updated_at=CURRENT_TIMESTAMP',[req.localUser.id,r.id,r.version]);await audit(db,req.localUser,'case.learning.latest',String(r.id),{from:before.caseVersion,to:r.version,previousStage:before.stage,previousCompleted:before.completedActions,previousAction:before.resumeActionId});return progress(db,req.localUser.id,r);});res.json(out);}));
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
