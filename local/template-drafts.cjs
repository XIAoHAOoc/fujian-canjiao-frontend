const {createHash,randomUUID}=require('crypto');
const reference=require('./original-task-reference.json'),options=require('./original-task-option-reference.json');
const byTitle=new Map(options.matches.map(m=>[m.title,m])),types={单选:'single',多选:'multiple',排序:'sort'};
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function catalog(){return [...new Set(reference.packages.map(p=>p.courseId))].map(id=>{
 const groups=reference.packages.filter(p=>p.courseId===id);
 return {id,name:groups[0].courseName,event:groups[0].eventName,groups:groups.map(g=>g.groupName),tasks:groups.reduce((n,g)=>n+g.stages.filter(s=>s.index>=2).reduce((n,s)=>n+s.texts.length,0),0),missing:reference.source.missing.filter(m=>m.courseId===id)};
});}
function generate(courseId){
 const item=catalog().find(c=>c.id===courseId);if(!item)throw Object.assign(new Error('请选择已采集的原站课程'),{status:400});
 const groups=reference.packages.filter(p=>p.courseId===courseId),date=reference.source.retrievedAt.slice(0,10);
 const intro=groups.map(g=>`${g.groupName}：\n`+g.stages.filter(s=>s.index<2).map(s=>`原站环节${s.index}：${s.texts.join('\n')||'未返回文字'}`).join('\n')).join('\n\n');
 const stages=Array.from({length:5},(_,i)=>i+2).map(index=>({title:`原站环节 ${index}`,description:index===2?`原站确认与职责文字（用于课前阅读）：\n${intro}`:'',questions:groups.flatMap(g=>(g.stages.find(s=>s.index===index)?.texts||[]).map(prompt=>{
  const candidate=byTitle.get(prompt),label=prompt.trim().match(/[(（](单选|多选|排序)[)）]\s*[。.]?$/)?.[1],type=types[label]||types[candidate?.typeLabel]||'text';
  return {type,role:g.groupName,prompt,points:null,optionsText:candidate?.options.map(o=>o.content).join('\n')||'',correctKeys:type==='single'?undefined:[],rubric:'',explanation:'',source:`原站课程${courseId}：${g.courseName}；${g.eventName}；职责组${g.groupId}：${g.groupName}；原环节${index}；采集${date}。${candidate?'候选选项来自原源码titleList.ts，须核定。':'原接口未提供选项。'}${!label&&!candidate?'原文题型待核定；流程文字可移入环节说明。':''}标准答案、分值和评分标准由教师配置。`};
 }))})).filter(s=>s.questions.length||s.title==='原站环节 2');
 const source={kind:'original-course-reference',courseId,courseName:item.name,eventName:item.event,groups:groups.map(g=>({id:g.groupId,name:g.groupName})),retrievedAt:reference.source.retrievedAt,referenceSha256:hash(reference),optionsSha256:hash(options),missing:item.missing,taskCount:item.tasks};
 return {definition:{name:item.name+' · 教学案例草稿',description:`原站事件：${item.event}\n原站课程：${courseId} · ${item.name}\n资料采集：${date}。原站确认/职责文字并入首环节说明；任务沿用原环节编号。只恢复已返回文字和已匹配候选选项，未提供标准答案与分值。${item.missing.length?'存在原接口未返回的职责环节，详见来源清单。':''}`,stages},source};
}
const {issues}=require('./template-readiness.cjs');

function normalize(d,check,text){
 check(d&&typeof d==='object'&&!Array.isArray(d),'草稿内容格式不正确');
 check(Array.isArray(d.stages)&&d.stages.length>=1&&d.stages.length<=20,'草稿须有1～20个环节');let count=0;
 const definition={name:text(d.name,'草稿名称',200),description:text(d.description,'案例背景',6000,true),stages:d.stages.map(s=>{
  check(s&&Array.isArray(s.questions)&&s.questions.length<=50,'草稿每环节最多50项任务');count+=s.questions.length;
  return {title:text(s.title,'环节名称',200,true),description:text(s.description,'环节说明',6000,true),questions:s.questions.map(q=>{
   check(q&&typeof q==='object'&&!Array.isArray(q),'任务格式不正确');check(q.type==null||['single','multiple','sort','text'].includes(q.type),'题型不受支持');
   check(q.points==null||typeof q.points==='number'&&Number.isFinite(q.points)&&q.points>=0&&q.points<=1000,'满分须在0～1000之间');
   const keys=q.correctKeys==null?[]:Array.isArray(q.correctKeys)?q.correctKeys:[q.correctKeys];check(keys.length<=20&&keys.every(k=>typeof k==='string'&&k.length<=20),'答案标识格式不正确');
   check(!q.image||require('./media.cjs').pattern.test(q.image),'题目图片须使用本地素材');
   return {type:q.type||null,points:q.points??null,prompt:text(q.prompt,'题干',4000,true),role:text(q.role,'职责',100,true),source:text(q.source,'题目来源',1000,true),optionsText:text(q.optionsText,'选项',22000,true),correctKeys:q.type==='single'&&keys.length<=1?keys[0]||null:keys,rubric:text(q.rubric,'评分标准',4000,true),explanation:text(q.explanation,'教学解析',6000,true),image:q.image||''};
  })};
 })};check(count<=200,'草稿最多200项任务');return definition;
}
function asDefinition(d){return {...d,stages:d.stages.map(s=>({...s,questions:s.questions.map(q=>({...q,options:(q.optionsText||'').split('\n').map(s=>s.trim()).filter(Boolean).map((label,i)=>({id:String(i+1),label})),correct:Array.isArray(q.correctKeys)?q.correctKeys:q.correctKeys?[q.correctKeys]:[]}))}))};}
function register(app,c){
 const {pool,route,tx,rows,one,check,text,parse,teacher,owner,audit,validateDefinition}=c,base='/local-api/templates/drafts';
 const decode=r=>({id:r.id,version:r.version,ownerId:r.owner_id,definition:parse(r.definition_json),source:parse(r.source_json),archived:!!r.archived,publishedTemplateId:r.published_template_id,updatedAt:r.updated_at});
 async function access(db,id,user,lock=false){teacher(user);const r=await one(db,'SELECT * FROM teaching_template_draft WHERE id=?'+(lock?' FOR UPDATE':''),[text(id,'草稿编号',36)]);check(r,'草稿不存在',404);check(user.role==='admin'||r.owner_id===user.id,'无权访问其他教师的案例草稿',403);return r;}
 const mutable=r=>check(!r.archived&&!r.published_template_id,'请先恢复草稿，已发布草稿请从教学案例编辑',409);
 app.get(base,route(async(req,res)=>{teacher(req.localUser);const list=await rows(pool,'SELECT * FROM teaching_template_draft'+(req.localUser.role==='admin'?'':' WHERE owner_id=?')+' ORDER BY updated_at DESC,id',req.localUser.role==='admin'?[]:[req.localUser.id]);res.json(list.map(decode));}));
 app.get(base+'/original',route(async(req,res)=>{teacher(req.localUser);res.json({courses:catalog(),retrievedAt:reference.source.retrievedAt});}));
 app.post(base+'/original',route(async(req,res)=>{teacher(req.localUser);const {definition,source}=generate(req.body.courseId),id=randomUUID();await tx(async db=>{await rows(db,'INSERT INTO teaching_template_draft(id,owner_id,name,definition_json,source_json) VALUES(?,?,?,?,?)',[id,req.localUser.id,definition.name,JSON.stringify(definition),JSON.stringify(source)]);await audit(db,req.localUser,'template-draft.create',id,source);});res.status(201).json(decode(await access(pool,id,req.localUser)));}));
 app.get(base+'/:id',route(async(req,res)=>res.json(decode(await access(pool,req.params.id,req.localUser)))));
 app.put(base+'/:id',route(async(req,res)=>{const saved=await tx(async db=>{const r=await access(db,req.params.id,req.localUser,true);mutable(r);check(r.version===req.body.version,'草稿已更新，请刷新后重试',409);const d=normalize(req.body.definition,check,text);await require('./media.cjs').validateReferences(db,asDefinition(d),{...req.localUser,access:req.localAccess},check);await rows(db,'UPDATE teaching_template_draft SET name=?,definition_json=?,version=version+1 WHERE id=?',[d.name,JSON.stringify(d),r.id]);await audit(db,req.localUser,'template-draft.save',r.id,{version:r.version+1});return decode(await access(db,r.id,req.localUser));});res.json(saved);}));
 app.post(base+'/:id/publish',route(async(req,res)=>{const published=await tx(async db=>{const r=await access(db,req.params.id,req.localUser,true);mutable(r);check(r.version===req.body.version,'草稿已更新，请刷新后重试',409);const raw=parse(r.definition_json),pending=issues(raw);check(!pending.length,`还有${pending.length}项待核定：${pending.slice(0,5).map(p=>`${p.stageIndex===undefined?'案例':`环节${p.stageIndex+1}${p.questionIndex===undefined?'':`任务${p.questionIndex+1}`}`} ${p.message}`).join('；')}`);const d=validateDefinition(asDefinition(raw));await require('./media.cjs').validateReferences(db,d,{...req.localUser,access:req.localAccess},check);const id=randomUUID();await rows(db,'INSERT INTO teaching_template(id,owner_id,name,definition) VALUES(?,?,?,?)',[id,r.owner_id,d.name,JSON.stringify(d)]);await rows(db,'UPDATE teaching_template_draft SET published_template_id=?,version=version+1 WHERE id=?',[id,r.id]);await audit(db,req.localUser,'template-draft.publish',r.id,{templateId:id,source:parse(r.source_json)});return {id,draftId:r.id};});res.status(201).json(published);}));
 app.post(base+'/:id/archive',route(async(req,res)=>{await tx(async db=>{const r=await access(db,req.params.id,req.localUser,true);check(r.version===req.body.version,'草稿已更新，请刷新后重试',409);check(typeof req.body.archived==='boolean','请选择移入回收站或恢复');await rows(db,'UPDATE teaching_template_draft SET archived=?,version=version+1 WHERE id=?',[req.body.archived,r.id]);await audit(db,req.localUser,'template-draft.archive',r.id,{archived:req.body.archived});});res.json({message:'草稿状态已保存'});}));
}
module.exports={catalog,generate,issues,normalize,asDefinition,register};
