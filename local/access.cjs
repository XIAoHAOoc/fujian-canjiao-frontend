const {randomUUID}=require('crypto');
const pages=[['cases','案例演示'],['case-learning-progress','学生案例演示进度'],['info','案例与信息卡'],['events','事件管理'],['response','事件任务与过程'],['response-start','应急响应启动'],['warning','监控预警实训'],['notification','信息报告通报'],['grading','响应分级'],['emergency-monitoring','应急监测实训'],['disposal','处置实训'],['termination','终止实训'],['recovery-training','后期处置'],['diffusion-phases','初中后期推演'],['chemical-safety','化工安全实训'],['risk-tools','风险源项计算'],['models','扩散解析模型'],['student-diffusion','学生扩散实验'],['records','资料库'],['overview','工作总览'],['map','一张图'],['monitoring','实时监测'],['history','历史监测'],['manual-data','检测填报'],['monitor-data','检测与质控'],['boat-platform','无人船管理平台'],['tracks','走航分析'],['video','视频会商'],['resources','资源调度'],['isolation','隔离疏散'],['plans','监测方案'],['monitor-reports','监测报告'],['reports','事件报告']].map(([key,label])=>({key,label}));
const areas=[['teaching-media','教学图片素材'],['cases','案例与自学记录'],['records','专业资料库'],['events','事件、成员和任务'],['monitoring','监测、点位、质控及预警'],['resources','库存与资源调度'],['map','地图标注与文件'],['models','扩散与风险计算'],['teaching-diffusion','学生扩散实验与评阅'],['reports','报告与附件'],['video','会商信令'],['manual','分步实训'],['overview','业务总览']];
const apis=areas.flatMap(([key,label])=>['read','write'].filter(a=>key!=='overview'||a==='read').map(action=>({key:`${key}.${action}`,label:`${label} · ${action==='read'?'读取/导出':'新增/修改/提交'}`})));
const retiredPages = new Set(['teaching', 'roles', 'process', 'tasks', 'workbook', 'templates', 'event-flow']);
const retiredApi = key => /^(?:courses|learning|templates)\.(?:read|write)$/.test(key) ||
  /^endpoint:\S+ \/(?:courses|learning|templates)(?:\/|$)/.test(key);

function scope(method,path){
 const p=path.split('?')[0].replace(/^\/local-api/,'');
 if(method==='POST'&&/^\/ops\/event-chats\/[^/]+\/read$/.test(p))return 'events.read';
 if(['/me','/logout','/password'].includes(p)||method==='GET'&&['/users','/ops/people','/ops/catalog','/ops/presentation','/learning/catalog','/ops/manual/catalog'].includes(p))return null;
 if(/^\/ops\/media(?:\/|$)/.test(p))return method==='GET'?null:'teaching-media.write';
 if(p.startsWith('/ops/admin')||p==='/users')return 'admin';
 let area;
 if(/^\/courses(?:\/|$)/.test(p))area='courses';else if(/^\/templates(?:\/|$)/.test(p))area='templates';else if(p.startsWith('/learning/'))area='learning';
 else if(/^\/ops\/cases(?:\/|$)/.test(p))area='cases';
 else if(/^\/ops\/(records|catalog)\//.test(p)||p==='/ops/records')area='records';
 else if(/^\/ops\/manual\//.test(p))area='manual';
 else if(/^\/ops\/(reports|attachments)(?:\/|$)/.test(p)||/^\/ops\/events\/[^/]+\/(reports|report-context)(?:\/|$)/.test(p))area='reports';
 else if(/^\/ops\/(rooms|participants)(?:\/|$)/.test(p)||/^\/ops\/events\/[^/]+\/equipment-videos(?:\/|$)/.test(p))area='video';
 else if(/^\/ops\/(inventory|dispatches)(?:\/|$)/.test(p)||/^\/ops\/events\/[^/]+\/dispatches(?:\/|$)/.test(p))area='resources';
 else if(/^\/ops\/features(?:\/|$)/.test(p)||/^\/ops\/events\/[^/]+\/features(?:\/|$)/.test(p)||p==='/ops/geojson')area='map';
 else if(/^\/ops\/(points|measurements|alerts)(?:\/|$)/.test(p)||/^\/ops\/events\/[^/]+\/(points|measurements(?:\.xlsx|-template\.xlsx)?|alerts|monitoring-summary|mobile-tracks)(?:\/|$)/.test(p))area='monitoring';
 else if(/^\/ops\/teaching\/diffusion(?:\/|$)/.test(p))area='teaching-diffusion';
 else if(/^\/ops\/models(?:\/|$)/.test(p))area='models';else if(p==='/ops/dashboard')area='overview';else if(/^\/ops\/(events|tasks|flow-runs|event-chats)(?:\/|$)/.test(p))area='events';
 return area?`${area}.${method==='GET'?'read':'write'}`:'unclassified';
}
function endpoints(app){
 return (app?._router?.stack||[]).flatMap(layer=>{
  if(!layer.route||typeof layer.route.path!=='string')return [];
  return Object.keys(layer.route.methods).flatMap(method=>{
   const verb=method.toUpperCase(),path=layer.route.path.replace(/^\/local-api/,'');
   const group=scope(verb,path),definition=apis.find(item=>item.key===group);
   return definition?[{key:`endpoint:${verb} ${path}`,method:verb,path,scope:group,label:`${definition.label} · ${verb} ${path}`}]:[];
  });
 });
}
async function access(db,u,app){
 const [roles]=await db.execute('SELECT r.* FROM system_role_user a JOIN system_role r ON r.id=a.role_id WHERE a.user_id=? ORDER BY r.name,r.id',[u.id]);
 const [departments]=await db.execute('SELECT d.id,d.name,d.parent_id FROM system_department_member m JOIN system_department d ON d.id=m.department_id WHERE m.user_id=?',[u.id]);
 const allowed=roles.filter(r=>!r.archived),union=key=>[...new Set(allowed.flatMap(r=>JSON.parse(r[key])))].sort();
 const grants=union('apis_json').filter(key=>!retiredApi(key));
 return {restricted:u.role!=='admin'&&roles.length>0,version:u.access_version,department:departments[0]||null,roles:roles.map(r=>({id:r.id,name:r.name,archived:!!r.archived})),pages:union('pages_json').filter(key=>!retiredPages.has(key)),menus:union('menus_json').filter(key=>!retiredPages.has(key)),apis:grants,apiRoutes:endpoints(app).filter(item=>grants.includes(item.key))};
}
function allowed(req,method=req.method,requestPath=req.baseUrl+req.path){
 const a=req.localAccess;
 if(req.localUser.role==='admin'||!a.restricted)return true;
 method=method==='HEAD'?'GET':method.toUpperCase();
 requestPath=requestPath.split('?')[0];
 const key=scope(method,requestPath);
 if(!key||a.apis.includes(key))return true;
 const match=req.app._router.stack.find(layer=>layer.route?.methods[method.toLowerCase()]&&layer.regexp.test(requestPath));
 const endpoint=match&&`endpoint:${method} ${match.route.path.replace(/^\/local-api/,'')}`;
 return key!=='admin'&&key!=='unclassified'&&a.apis.includes(endpoint);
}
function enforce(req,check){
 check(allowed(req),'当前功能角色没有此接口的操作权限，请联系管理员调整',403);
}
function register(app,c){
 const {pool,route,tx,rows,one,check,text,admin,audit,parse}=c,base='/local-api/ops/admin/access';
 const lock=db=>one(db,'SELECT * FROM system_access_state WHERE id=1 FOR UPDATE');
 const changed=db=>rows(db,'UPDATE system_access_state SET version=version+1 WHERE id=1');
 const version=(r,v)=>check(Number.isInteger(v)&&v===r.version,'配置已更新，请刷新后重试',409);
 const list=async()=>({departments:await rows(pool,'SELECT * FROM system_department ORDER BY name,id'),roles:(await rows(pool,'SELECT * FROM system_role ORDER BY name,id')).map(r=>({id:r.id,name:r.name,description:r.description,archived:!!r.archived,version:r.version,pages:parse(r.pages_json).filter(key=>!retiredPages.has(key)),menus:parse(r.menus_json).filter(key=>!retiredPages.has(key)),apis:parse(r.apis_json).filter(key=>!retiredApi(key))})),users:await rows(pool,'SELECT u.id,u.username,u.display_name AS displayName,u.role,u.active,u.access_version AS version,m.department_id AS departmentId FROM teaching_user u LEFT JOIN system_department_member m ON m.user_id=u.id WHERE u.deleted_at IS NULL ORDER BY u.username'),assignments:await rows(pool,'SELECT * FROM system_role_user'),catalog:{pages,apis,endpoints:endpoints(app)}});
 app.get(base,route(async(req,res)=>{admin(req.localUser);res.json(await list());}));
 async function department(db,id){const d=await one(db,'SELECT * FROM system_department WHERE id=?',[id]);check(d,'部门不存在',404);return d;}
 async function parent(db,id,target){if(!id)return null;const found=await department(db,id);check(!found.archived,'上级部门已删除');const seen=new Set([target]);let p=found;while(p){check(!seen.has(p.id),'部门不能成为自己或下级的子部门');seen.add(p.id);p=p.parent_id?await department(db,p.parent_id):null;}return id;}
 async function unique(db,table,name,id){check(!await one(db,`SELECT id FROM ${table} WHERE name=? AND id<>?`,[name,id]),'名称已存在（包含已删除项），请更换名称',409);}
 app.post(base+'/departments',route(async(req,res)=>{admin(req.localUser);const id=randomUUID();await tx(async db=>{await lock(db);const name=text(req.body.name,'部门名称',100),description=text(req.body.description,'说明',4000,true),pid=await parent(db,req.body.parentId,id);await unique(db,'system_department',name,id);await rows(db,'INSERT INTO system_department(id,parent_id,name,description) VALUES(?,?,?,?)',[id,pid,name,description]);await changed(db);await audit(db,req.localUser,'department.create',id,{name,parentId:pid});});res.status(201).json({id});}));
 app.put(base+'/departments/:id',route(async(req,res)=>{admin(req.localUser);await tx(async db=>{await lock(db);const d=await department(db,req.params.id);version(d,req.body.version);check(!d.archived,'请先恢复部门',409);const name=text(req.body.name,'部门名称',100),description=text(req.body.description,'说明',4000,true),pid=await parent(db,req.body.parentId,d.id);await unique(db,'system_department',name,d.id);await rows(db,'UPDATE system_department SET name=?,parent_id=?,description=?,version=version+1 WHERE id=?',[name,pid,description,d.id]);await changed(db);await audit(db,req.localUser,'department.update',d.id,{name,parentId:pid});});res.json({message:'部门已更新'});}));
 app.post(base+'/departments/:id/archive',route(async(req,res)=>{admin(req.localUser);check(typeof req.body.archived==='boolean','请选择删除或恢复');await tx(async db=>{await lock(db);const d=await department(db,req.params.id);version(d,req.body.version);if(req.body.archived){check(!await one(db,'SELECT id FROM system_department WHERE parent_id=? AND archived=0',[d.id]),'请先移动或删除下级部门',409);check(!await one(db,'SELECT user_id FROM system_department_member WHERE department_id=?',[d.id]),'请先移动该部门用户',409);}else await parent(db,d.parent_id,d.id);await rows(db,'UPDATE system_department SET archived=?,version=version+1 WHERE id=?',[req.body.archived,d.id]);await changed(db);await audit(db,req.localUser,req.body.archived?'department.archive':'department.restore',d.id);} );res.json({message:'部门状态已更新'});}));
 const validateRole=input=>{const out={name:text(input.name,'角色名称',100),description:text(input.description,'说明',4000,true)};for(const [key,catalog]of [['pages',pages],['menus',pages],['apis',[...apis,...endpoints(app)]]]){check(Array.isArray(input[key])&&input[key].length<=catalog.length&&new Set(input[key]).size===input[key].length&&input[key].every(k=>catalog.some(p=>p.key===k)),`${key}须从功能清单中选择且不能重复`);out[key]=input[key];}check(out.menus.every(k=>out.pages.includes(k)),'菜单权限须包含在页面权限中');return out;};
 app.post(base+'/roles',route(async(req,res)=>{admin(req.localUser);const d=validateRole(req.body),id=randomUUID();await tx(async db=>{await lock(db);await unique(db,'system_role',d.name,id);await rows(db,'INSERT INTO system_role(id,name,description,pages_json,menus_json,apis_json) VALUES(?,?,?,?,?,?)',[id,d.name,d.description,JSON.stringify(d.pages),JSON.stringify(d.menus),JSON.stringify(d.apis)]);await changed(db);await audit(db,req.localUser,'access-role.create',id,d);});res.status(201).json({id});}));
 app.put(base+'/roles/:id',route(async(req,res)=>{admin(req.localUser);const d=validateRole(req.body);await tx(async db=>{await lock(db);const r=await one(db,'SELECT * FROM system_role WHERE id=?',[req.params.id]);check(r,'角色不存在',404);version(r,req.body.version);check(!r.archived,'请先恢复角色',409);await unique(db,'system_role',d.name,r.id);await rows(db,'UPDATE system_role SET name=?,description=?,pages_json=?,menus_json=?,apis_json=?,version=version+1 WHERE id=?',[d.name,d.description,JSON.stringify(d.pages),JSON.stringify(d.menus),JSON.stringify(d.apis),r.id]);await changed(db);await audit(db,req.localUser,'access-role.update',r.id,d);});res.json({message:'角色权限已更新'});}));
 app.post(base+'/roles/:id/archive',route(async(req,res)=>{admin(req.localUser);check(typeof req.body.archived==='boolean','请选择删除或恢复');await tx(async db=>{await lock(db);const r=await one(db,'SELECT * FROM system_role WHERE id=?',[req.params.id]);check(r,'角色不存在',404);version(r,req.body.version);await rows(db,'UPDATE system_role SET archived=?,version=version+1 WHERE id=?',[req.body.archived,r.id]);await changed(db);await audit(db,req.localUser,req.body.archived?'access-role.archive':'access-role.restore',r.id);});res.json({message:'角色状态已更新'});}));
 app.put(base+'/users/:id',route(async(req,res)=>{admin(req.localUser);const input=req.body;check(Array.isArray(input.roleIds)&&input.roleIds.length<=30&&new Set(input.roleIds).size===input.roleIds.length&&input.roleIds.every(r=>typeof r==='string'),'最多选择30个不同角色');await tx(async db=>{await lock(db);const u=await one(db,'SELECT * FROM teaching_user WHERE id=? AND deleted_at IS NULL FOR UPDATE',[req.params.id]);check(u,'账号不存在',404);check(input.version===u.access_version,'用户分配已在其他页面变化，请刷新',409);const pid=input.departmentId||null;if(pid){const d=await department(db,pid);check(!d.archived,'不能分配到已删除部门');}for(const id of input.roleIds){const r=await one(db,'SELECT * FROM system_role WHERE id=?',[id]),existing=await one(db,'SELECT role_id FROM system_role_user WHERE user_id=? AND role_id=?',[u.id,id]);check(r&&(!r.archived||existing),'只能新增分配有效角色');}
 const oldDepartment=await rows(db,'SELECT * FROM system_department_member WHERE user_id=?',[u.id]),oldRoles=await rows(db,'SELECT role_id FROM system_role_user WHERE user_id=?',[u.id]);await rows(db,'DELETE FROM system_department_member WHERE user_id=?',[u.id]);if(pid)await rows(db,'INSERT INTO system_department_member(user_id,department_id) VALUES(?,?)',[u.id,pid]);await rows(db,'DELETE FROM system_role_user WHERE user_id=?',[u.id]);for(const id of input.roleIds)await rows(db,'INSERT INTO system_role_user(user_id,role_id) VALUES(?,?)',[u.id,id]);await rows(db,'UPDATE teaching_user SET access_version=access_version+1 WHERE id=?',[u.id]);await changed(db);await audit(db,req.localUser,'user.access',u.id,{departmentId:pid,roleIds:input.roleIds,previousDepartment:oldDepartment[0]?.department_id||null,previousRoles:oldRoles.map(r=>r.role_id),adminBypass:u.role==='admin'});
 });res.json({message:'部门与功能角色已保存，后续请求按新权限校验'});}));
}
module.exports={pages,apis,endpoints,scope,access,allowed,enforce,register};
