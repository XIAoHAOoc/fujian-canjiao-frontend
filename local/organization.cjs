const {randomUUID}=require('crypto');
function register(app,c){
 const {route,tx,rows,one,check,text,parse,course,owner,requiredRoles,tasks,audit}=c;
 app.put('/local-api/courses/:id/organization',route(async(req,res)=>{
  const result=await tx(async db=>{
   const current=await course(db,req.params.id,req.localUser,true);owner(req.localUser,current);
   check(current.status==='draft','开课后组织体系已锁定',409);
   const input=req.body;check(Number.isInteger(input.version)&&input.version===current.organization_version,'组织体系已在其他页面修改，请刷新后重试',409);
   check(Array.isArray(input.nodes)&&input.nodes.length<=50,'最多配置50个救援组或专家组');
   const existing=await rows(db,'SELECT id FROM teaching_group WHERE course_id=?',[current.id]);
   const known=new Set(existing.map(g=>g.id)),ids=new Set(),names=new Set(),people=new Set(),roles=requiredRoles(current.definition),all=tasks(current.definition),nodes=[];
   for(const node of input.nodes){
    check(node&&typeof node==='object'&&!Array.isArray(node),'组织节点格式不正确');
    const id=node.id?text(node.id,'节点编号',36):randomUUID();check(!ids.has(id)&&(!node.id||known.has(id)),'节点编号重复或不属于本课程');ids.add(id);
    const name=text(node.name,'组别名称',100);check(!names.has(name),'组别名称不能重复');names.add(name);
    check(['rescue','expert'].includes(node.kind),'请选择救援组或专家组');
    check(Array.isArray(node.duties)&&node.duties.length<=roles.length&&new Set(node.duties).size===node.duties.length&&node.duties.every(r=>roles.includes(r)),'职责须从本课程任务职责中选择，且不能重复');
    check(Array.isArray(node.members)&&node.members.length<=100,'每组最多100名学生');
    const members=[];
    for(const member of node.members){
     const userId=text(member?.userId,'学生编号',36);check(!people.has(userId),'同一学生只能属于本课程的一个组别');people.add(userId);
     check(await one(db,"SELECT id FROM teaching_user WHERE id=? AND role='student' AND active=1",[userId]),'只能选择有效学生账号');
     check(all.some(q=>!q.role||node.duties.includes(q.role)),'该组成员至少须承担一项课程任务，请先选择职责');members.push(userId);
    }
    nodes.push({id,name,kind:node.kind,duties:[...node.duties],members});
   }
   // Validate the whole tree before replacing any membership. A course row lock serializes
   // this operation with start, legacy group editing and other organization saves.
   await rows(db,'DELETE FROM teaching_member WHERE course_id=?',[current.id]);
   const removed=existing.filter(g=>!ids.has(g.id));for(const g of removed)await rows(db,'DELETE FROM teaching_group WHERE id=? AND course_id=?',[g.id,current.id]);
   // Temporary unique names allow renaming/swapping existing groups in one transaction.
   for(const g of existing.filter(g=>ids.has(g.id)))await rows(db,'UPDATE teaching_group SET name=? WHERE id=?',[`~${randomUUID()}`,g.id]);
   for(const n of nodes){
    if(known.has(n.id))await rows(db,'UPDATE teaching_group SET name=?,node_kind=?,duties_json=? WHERE id=? AND course_id=?',[n.name,n.kind,JSON.stringify(n.duties),n.id,current.id]);
    else await rows(db,'INSERT INTO teaching_group(id,course_id,name,node_kind,duties_json) VALUES(?,?,?,?,?)',[n.id,current.id,n.name,n.kind,JSON.stringify(n.duties)]);
    for(const userId of n.members)await rows(db,'INSERT INTO teaching_member(course_id,group_id,user_id,roles_json) VALUES(?,?,?,?)',[current.id,n.id,userId,JSON.stringify(n.duties)]);
   }
   await rows(db,"UPDATE teaching_course SET organization_mode='collaborative',organization_version=organization_version+1 WHERE id=?",[current.id]);
   await audit(db,req.localUser,'course.organization',current.id,{version:current.organization_version+1,previousMode:current.organization_mode,nodes:nodes.map(n=>({id:n.id,name:n.name,kind:n.kind,duties:n.duties,members:n.members})),previousGroups:existing.map(g=>g.id)});
   return {version:current.organization_version+1,count:nodes.length};
  });res.json(result);
 }));
}
module.exports={register};
