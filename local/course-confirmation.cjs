const {randomUUID}=require('crypto');
const required=c=>c.confirmation_mode==='required';
const released=c=>!required(c)||!!c.confirmation_released;
async function summary(db,c,ms,user,rows){
 const confirmations=await rows(db,'SELECT * FROM teaching_course_confirmation WHERE course_id=?',[c.id]),byUser=new Map(confirmations.map(r=>[r.user_id,r]));
 const visible=user.role==='student'?ms.filter(m=>m.user_id===user.id):ms;
 const people=visible.map(m=>{const ack=byUser.get(m.user_id);return {userId:m.user_id,groupId:m.group_id,groupName:m.group_name,name:m.display_name,username:m.username,roles:JSON.parse(m.roles_json),confirmed:!!ack,confirmedAt:ack?.created_at||null,snapshot:ack?JSON.parse(ack.snapshot_json):null};});
 const groups=[...new Set(people.map(p=>p.groupId))].map(id=>{const members=people.filter(p=>p.groupId===id);return {id,name:members[0].groupName,total:members.length,confirmed:members.filter(m=>m.confirmed).length};});
 return {mode:c.confirmation_mode,version:c.confirmation_version,released:released(c),organizationVersion:c.organization_version,total:people.length,confirmed:people.filter(p=>p.confirmed).length,groups,people};
}
function register(app,c){
 const {route,tx,rows,one,check,course,owner,members,eligible,audit}=c;
 app.put('/local-api/courses/:id/confirmation-mode',route(async(req,res)=>{await tx(async db=>{
  const r=await course(db,req.params.id,req.localUser,true);owner(req.localUser,r);check(r.status==='draft','开课后任务确认设置已锁定',409);check(req.body.version===r.confirmation_version,'任务确认设置已变化，请刷新',409);check(['none','required'].includes(req.body.mode),'请选择课前任务确认方式');
  await rows(db,'UPDATE teaching_course SET confirmation_mode=?,confirmation_version=confirmation_version+1 WHERE id=?',[req.body.mode,r.id]);await audit(db,req.localUser,'course.confirmation-mode',r.id,{mode:req.body.mode});
 });res.json({message:'课前任务确认设置已保存'});}));
 app.post('/local-api/courses/:id/confirmations',route(async(req,res)=>{
  check(req.localUser.role==='student','只有本人学生账号可以确认任务',403);
  const result=await tx(async db=>{
   const r=await course(db,req.params.id,req.localUser,true);check(required(r)&&r.status==='running','当前课程未开放学生任务确认',409);
   check(Object.keys(req.body).every(k=>['confirmed','organizationVersion'].includes(k)),'不能代其他人确认或改写职责');check(req.body.confirmed===true,'请先阅读并确认职责与任务');check(req.body.organizationVersion===r.organization_version,'组别或职责已变化，请刷新后核对',409);
   const m=await one(db,'SELECT m.*,g.name AS group_name,g.node_kind FROM teaching_member m JOIN teaching_group g ON g.id=m.group_id WHERE m.course_id=? AND m.user_id=?',[r.id,req.localUser.id]);check(m,'未分配到本课程',403);
   const existing=await one(db,'SELECT id,created_at FROM teaching_course_confirmation WHERE course_id=? AND user_id=?',[r.id,req.localUser.id]);if(existing)return {id:existing.id,confirmedAt:existing.created_at,repeated:true};
   check(!r.confirmation_released,'首环节已开放，请核对教师配置',409);
   const snapshot={courseId:r.id,courseName:r.name,className:r.class_name,caseName:r.definition.name,background:r.definition.description,organizationVersion:r.organization_version,groupId:m.group_id,groupName:m.group_name,groupKind:m.node_kind,roles:JSON.parse(m.roles_json),stages:r.definition.stages.map(s=>({title:s.title,tasks:s.questions.filter(q=>eligible(m,q)).length}))};
   const id=randomUUID();await rows(db,'INSERT INTO teaching_course_confirmation(id,course_id,user_id,snapshot_json) VALUES(?,?,?,?)',[id,r.id,req.localUser.id,JSON.stringify(snapshot)]);await audit(db,req.localUser,'course.confirm',r.id,snapshot);
   const saved=await one(db,'SELECT created_at FROM teaching_course_confirmation WHERE id=?',[id]);return {id,confirmedAt:saved.created_at,repeated:false};
  });res.json(result);
 }));
 app.post('/local-api/courses/:id/confirmations/open',route(async(req,res)=>{const result=await tx(async db=>{
  const r=await course(db,req.params.id,req.localUser,true);owner(req.localUser,r);check(required(r)&&r.status==='running','当前课程不在任务确认阶段',409);if(r.confirmation_released)return {repeated:true};
  check(req.body.version===r.confirmation_version,'任务确认设置已变化，请刷新',409);const people=await members(db,r.id),confirmed=await rows(db,'SELECT user_id FROM teaching_course_confirmation WHERE course_id=?',[r.id]);const ids=new Set(confirmed.map(c=>c.user_id));check(people.length>0&&people.every(m=>ids.has(m.user_id)),'还有学生未确认职责与任务，请先核对各组进度',409);
  await rows(db,'UPDATE teaching_course SET confirmation_released=TRUE,confirmation_version=confirmation_version+1 WHERE id=?',[r.id]);await audit(db,req.localUser,'course.confirmation-open',r.id,{students:people.length,organizationVersion:r.organization_version});return {repeated:false};
 });res.json(result);}));
}
module.exports={required,released,summary,register};
