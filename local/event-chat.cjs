const {randomUUID,createHash}=require('crypto');
const fs=require('fs');
const path=require('path');
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function register(app,c){
 const {pool,base,config,upload,route,tx,rows,one,check,text,body,event,manage,isManager,audit,optimistic}=c;
 const fileRoot=path.resolve(config.attachmentDir||path.join('.local','uploads',config.database));
 fs.mkdirSync(fileRoot,{recursive:true});
 app.get(`${base}/event-chats/unread`,route(async(req,res)=>{
  const user=req.localUser;
  const items=await rows(pool,`
   SELECT g.id AS groupId,g.name AS groupName,e.id AS eventId,e.name AS eventName,
    g.archived,e.stage,COUNT(*) AS unreadCount,MAX(m.id) AS latestMessageId,MAX(m.created_at) AS latestAt
   FROM operation_chat_group g JOIN operation_event e ON e.id=g.event_id
   JOIN operation_chat_message m ON m.group_id=g.id AND m.author_id<>?
   LEFT JOIN operation_chat_read r ON r.group_id=g.id AND r.user_id=?
   WHERE m.id>COALESCE(r.last_message_id,0) AND
    (?='admin' OR ((?='teacher' AND e.owner_id=?) OR
     EXISTS(SELECT 1 FROM operation_member em WHERE em.event_id=e.id AND em.user_id=?))
     AND ((?='teacher' AND e.owner_id=?) OR
      EXISTS(SELECT 1 FROM operation_chat_member gm WHERE gm.group_id=g.id AND gm.user_id=?)))
   GROUP BY g.id,g.name,e.id,e.name,g.archived,e.stage ORDER BY latestMessageId DESC
  `,[user.id,user.id,user.role,user.role,user.id,user.id,user.role,user.id,user.id]);
  res.json({total:items.reduce((sum,item)=>sum+Number(item.unreadCount),0),
   items:items.map(item=>({...item,unreadCount:Number(item.unreadCount)}))});
 }));
 async function access(db,id,user,write=false,lock=false){const found=await one(db,'SELECT event_id FROM operation_chat_group WHERE id=?',[id]);check(found,'交流群不存在',404);const e=await event(db,found.event_id,user,false,lock);if(write)check(e.stage!=='closed','事件已结案，交流群只可查阅',409);const g=await one(db,`SELECT * FROM operation_chat_group WHERE id=?${lock?' FOR UPDATE':''}`,[id]);check(isManager(user,e)||await one(db,'SELECT user_id FROM operation_chat_member WHERE group_id=? AND user_id=?',[id,user.id]),'未加入此事件交流群',403);if(write)check(!g.archived,'交流群已归档，只可查阅',409);return {e,g};}
 async function members(db,e,list,user){check(Array.isArray(list)&&list.length<=200&&new Set(list).size===list.length&&list.every(uuid),'请选择最多200个不同的事件成员');const ids=[...new Set([...list,e.owner_id,user.id])];for(const id of ids){check(await one(db,'SELECT id FROM teaching_user WHERE id=? AND active=1',[id]),'交流群成员无效或已停用');check(id===e.owner_id||id===user.id&&user.role==='admin'||await one(db,'SELECT user_id FROM operation_member WHERE event_id=? AND user_id=?',[e.id,id]),'交流群只能包含此事件已授权的成员');}return ids;}
 app.get(`${base}/events/:id/chats`,route(async(req,res)=>{const e=await event(pool,req.params.id,req.localUser),groups=await rows(pool,`SELECT g.* FROM operation_chat_group g WHERE g.event_id=? ${isManager(req.localUser,e)?'':'AND EXISTS(SELECT 1 FROM operation_chat_member m WHERE m.group_id=g.id AND m.user_id=?)'} ORDER BY g.created_at,g.id`,[e.id,...(isManager(req.localUser,e)?[]:[req.localUser.id])]);const all=await rows(pool,'SELECT m.*,u.display_name AS displayName,u.username FROM operation_chat_member m JOIN operation_chat_group g ON g.id=m.group_id JOIN teaching_user u ON u.id=m.user_id WHERE g.event_id=?',[e.id]);const unread = await rows(pool, `SELECT m.group_id,COUNT(*) AS count FROM operation_chat_message m
 JOIN operation_chat_group g ON g.id=m.group_id
 LEFT JOIN operation_chat_read r ON r.group_id=m.group_id AND r.user_id=?
 WHERE g.event_id=? AND m.author_id<>? AND m.id>COALESCE(r.last_message_id,0) GROUP BY m.group_id`,[req.localUser.id,e.id,req.localUser.id]);
 res.json(groups.map(g=>({...g,members:all.filter(m=>m.group_id===g.id),unreadCount:Number(unread.find(row=>row.group_id===g.id)?.count||0)})));}));
 app.post(`${base}/events/:id/chats`,route(async(req,res)=>{const input=body(req),id=randomUUID();await tx(async db=>{const e=await event(db,req.params.id,req.localUser,true,true);manage(req.localUser,e);const ids=await members(db,e,input.memberIds,req.localUser),name=text(input.name,'交流群名称',100);check(!await one(db,'SELECT id FROM operation_chat_group WHERE event_id=? AND name=?',[e.id,name]),'该事件已有同名交流群（含已归档）',409);await rows(db,'INSERT INTO operation_chat_group(id,event_id,name,creator_id) VALUES(?,?,?,?)',[id,e.id,name,req.localUser.id]);for(const userId of ids)await rows(db,'INSERT INTO operation_chat_member(group_id,user_id) VALUES(?,?)',[id,userId]);await audit(db,req.localUser,'event.chat.create',e.id,{groupId:id,name,members:ids});});res.status(201).json({id});}));
 app.put(`${base}/event-chats/:id`,route(async(req,res)=>{const input=body(req);await tx(async db=>{const {e,g}=await access(db,req.params.id,req.localUser,true,true);manage(req.localUser,e);optimistic(g,input);const ids=await members(db,e,input.memberIds,req.localUser),name=text(input.name,'交流群名称',100);check(!await one(db,'SELECT id FROM operation_chat_group WHERE event_id=? AND name=? AND id<>?',[e.id,name,g.id]),'该事件已有同名交流群',409);await rows(db,'UPDATE operation_chat_group SET name=?,version=version+1 WHERE id=?',[name,g.id]);await rows(db,'DELETE FROM operation_chat_member WHERE group_id=?',[g.id]);for(const userId of ids)await rows(db,'INSERT INTO operation_chat_member(group_id,user_id) VALUES(?,?)',[g.id,userId]);await audit(db,req.localUser,'event.chat.update',e.id,{groupId:g.id,name,members:ids});});res.json({message:'交流群已更新'});}));
 app.post(`${base}/event-chats/:id/archive`,route(async(req,res)=>{const input=body(req);check(typeof input.archived==='boolean','请选择归档或恢复');await tx(async db=>{const {e,g}=await access(db,req.params.id,req.localUser,false,true);manage(req.localUser,e);check(e.stage!=='closed','事件已结案，不可修改交流群',409);optimistic(g,input);await rows(db,'UPDATE operation_chat_group SET archived=?,version=version+1 WHERE id=?',[input.archived,g.id]);await audit(db,req.localUser,input.archived?'event.chat.archive':'event.chat.restore',e.id,{groupId:g.id});});res.json({message:'交流群状态已更新'});}));
 app.get(`${base}/event-chats/:id/messages`,route(async(req,res)=>{await access(pool,req.params.id,req.localUser);const after=req.query.after,before=req.query.before;check(!after||!before,'不能同时指定前后游标');const cursor=after||before;if(cursor)check(typeof cursor==='string'&&/^\d{1,15}$/.test(cursor)&&Number.isSafeInteger(Number(cursor)),'消息游标无效');const reverse=!after,list=await rows(pool,`SELECT m.id,m.author_id,m.body,m.created_at,u.display_name AS authorName,f.id AS fileId,f.filename,f.bytes,f.sha256 FROM operation_chat_message m JOIN teaching_user u ON u.id=m.author_id LEFT JOIN operation_chat_file f ON f.message_id=m.id WHERE m.group_id=? ${cursor?`AND m.id${after?'>':'<'}?`:''} ORDER BY m.id ${reverse?'DESC':'ASC'} LIMIT 101`,[req.params.id,...(cursor?[Number(cursor)]:[])]),hasMore=list.length>100;let items=list.slice(0,100);if(reverse)items.reverse();res.json({items,hasMore});}));
 app.post(`${base}/event-chats/:id/messages`,route(async(req,res)=>{const input=body(req),content=text(input.content,'消息正文',4000);check(uuid(input.requestId),'发送请求编号无效');const out=await tx(async db=>{const {e,g}=await access(db,req.params.id,req.localUser,true,true),old=await one(db,'SELECT * FROM operation_chat_message WHERE request_id=?',[input.requestId]);if(old){check(old.group_id===g.id&&old.author_id===req.localUser.id&&old.body===content&&!await one(db,'SELECT id FROM operation_chat_file WHERE message_id=?',[old.id]),'该发送编号已用于其他内容',409);return {id:old.id,repeated:true};}const inserted=await rows(db,'INSERT INTO operation_chat_message(group_id,author_id,request_id,body) VALUES(?,?,?,?)',[g.id,req.localUser.id,input.requestId,content]);await audit(db,req.localUser,'event.chat.message',e.id,{groupId:g.id,messageId:inserted.insertId});return {id:inserted.insertId};});res.status(201).json(out);}));
 app.post(`${base}/event-chats/:id/read`,route(async(req,res)=>{
  const input=body(req);
  check(Number.isSafeInteger(input.messageId)&&input.messageId>0,'阅读消息编号无效');
  await tx(async db=>{
   const {g}=await access(db,req.params.id,req.localUser,false,true);
   check(await one(db,'SELECT id FROM operation_chat_message WHERE group_id=? AND id=?',[g.id,input.messageId]),'消息不属于当前交流群',400);
   await rows(db,`INSERT INTO operation_chat_read(group_id,user_id,last_message_id) VALUES(?,?,?)
    ON DUPLICATE KEY UPDATE last_message_id=GREATEST(last_message_id,VALUES(last_message_id))`,[g.id,req.localUser.id,input.messageId]);
  });
  res.json({message:'阅读状态已保存'});
 }));
 app.post(`${base}/event-chats/:id/messages/file`,upload.single('file'),route(async(req,res)=>{
  check(req.file&&/\.(pdf|docx|xlsx|png|jpe?g|webp|geojson|csv|txt)$/i.test(req.file.originalname),'请选择支持的讨论附件');
  const input=body(req);
  check(uuid(input.requestId),'发送请求编号无效');
  check(input.content===undefined||typeof input.content==='string','消息正文须为文字');
  const original=req.file.originalname,decoded=Buffer.from(original,'latin1').toString('utf8');
  const filename=text(path.basename((decoded.includes('\uFFFD')||[...original].some(ch=>ch.charCodeAt(0)>255)?original:decoded).replace(/\\/g,'/')),'文件名',200);
  const content=text(input.content?.trim()||`文件：${filename}`,'消息正文',4000);
  const sha256=createHash('sha256').update(req.file.buffer).digest('hex');
  const fileId=randomUUID(),destination=path.join(fileRoot,fileId);
  let written=false;
  try{
   const result=await tx(async db=>{
    const {e,g}=await access(db,req.params.id,req.localUser,true,true);
    const old=await one(db,'SELECT * FROM operation_chat_message WHERE request_id=?',[input.requestId]);
    if(old){
     const file=await one(db,'SELECT * FROM operation_chat_file WHERE message_id=?',[old.id]);
     check(old.group_id===g.id&&old.author_id===req.localUser.id&&old.body===content&&file?.filename===filename&&file.sha256===sha256,'该发送编号已用于其他消息或附件',409);
     return {id:old.id,fileId:file.id,repeated:true};
    }
    await fs.promises.writeFile(destination,req.file.buffer,{flag:'wx'});written=true;
    const inserted=await rows(db,'INSERT INTO operation_chat_message(group_id,author_id,request_id,body) VALUES(?,?,?,?)',[g.id,req.localUser.id,input.requestId,content]);
    await rows(db,'INSERT INTO operation_chat_file(id,message_id,filename,bytes,sha256) VALUES(?,?,?,?,?)',[fileId,inserted.insertId,filename,req.file.size,sha256]);
    await audit(db,req.localUser,'event.chat.file',e.id,{groupId:g.id,messageId:inserted.insertId,fileId,filename});
    return {id:inserted.insertId,fileId};
   });
   res.status(201).json(result);
  }catch(error){if(written)await fs.promises.unlink(destination).catch(()=>{});throw error;}
 }));
 app.get(`${base}/event-chats/:id/files/:fileId/download`,route(async(req,res)=>{
  await access(pool,req.params.id,req.localUser);
  check(uuid(req.params.fileId),'附件编号无效');
  const file=await one(pool,`SELECT f.* FROM operation_chat_file f JOIN operation_chat_message m ON m.id=f.message_id
   WHERE f.id=? AND m.group_id=?`,[req.params.fileId,req.params.id]);
  check(file,'群附件不存在',404);
  const destination=path.join(fileRoot,file.id);
  check(fs.existsSync(destination),'附件文件缺失',404);
  res.setHeader('Content-Security-Policy',"default-src 'none'");
  res.download(destination,file.filename);
 }));
}
module.exports={register};
