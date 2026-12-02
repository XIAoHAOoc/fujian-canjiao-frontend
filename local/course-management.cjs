const {randomUUID,createHash}=require('crypto'),multer=require('multer'),ExcelJS=require('exceljs'),JSZip=require('jszip');
const headers=['课程名称','班级','教学案例编号','案例版本','课前任务确认'];
const modeNames={required:'学生确认后教师开放',none:'直接进入任务'},statusNames={draft:'待开课',running:'进行中',completed:'已完成'};
function register(app,c){
 const {pool,route,tx,rows,one,check,text,parse,teacher,owner,audit}=c,base='/local-api/courses';
 async function list(db,user,query={}){
  check(query.archived==null||['0','1'].includes(query.archived),'回收站筛选无效');const archived=query.archived==='1';if(archived)teacher(user);
  const condition=user.role==='student'?'EXISTS(SELECT 1 FROM teaching_member m WHERE m.course_id=c.id AND m.user_id=?)':user.role==='admin'?'1=1':'c.owner_id=?';
  let data=await rows(db,`SELECT c.*,u.display_name AS teacher_name FROM teaching_course c JOIN teaching_user u ON u.id=c.owner_id WHERE ${condition} AND c.archived=? ORDER BY c.created_at DESC,c.id`,user.role==='admin'?[archived]:[user.id,archived]);
  const exact={};for(const key of ['className','name','status','date'])if(query[key]!=null)exact[key]=text(query[key],'课程筛选',200,true);
  check(!exact.status||Object.hasOwn(statusNames,exact.status),'课程状态无效');const day=exact.date&&new Date(exact.date+'T00:00:00Z');check(!exact.date||/^\d{4}-\d{2}-\d{2}$/.test(exact.date)&&Number.isFinite(day.getTime())&&day.toISOString().slice(0,10)===exact.date,'课程日期无效');
  const offset=query.dateOffsetMinutes==null?0:Number(query.dateOffsetMinutes);check(Number.isInteger(offset)&&Math.abs(offset)<=840,'日期时区偏移无效');
  const from=query.dateFromUTC==null?null:Date.parse(query.dateFromUTC),to=query.dateToUTC==null?null:Date.parse(query.dateToUTC);check(from===null&&to===null||typeof query.dateFromUTC==='string'&&typeof query.dateToUTC==='string'&&Number.isFinite(from)&&Number.isFinite(to)&&from<to&&to-from<=48*3600000,'日期区间无效');
  data=data.filter(c=>(!exact.className||c.class_name===exact.className)&&(!exact.name||c.name===exact.name)&&(!exact.status||c.status===exact.status)&&(from!==null?new Date(c.created_at).getTime()>=from&&new Date(c.created_at).getTime()<to:!exact.date||new Date(new Date(c.created_at).getTime()-offset*60000).toISOString().slice(0,10)===exact.date));
  return data.map(c=>({id:c.id,name:c.name,className:c.class_name,templateName:parse(c.snapshot).name,teacherName:c.teacher_name,status:c.status,stageIndex:c.stage_index,stageCount:parse(c.snapshot).stages.length,createdAt:c.created_at,archived:!!c.archived,archiveVersion:c.archive_version,archivedAt:c.archived_at,confirmationMode:c.confirmation_mode}));
 }
 const sendWorkbook=async(res,book,name)=>{res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="${name}.xlsx"`);await book.xlsx.write(res);res.end();};
 app.get(base,route(async(req,res)=>res.json(await list(pool,req.localUser,req.query))));
 app.get(base+'/export.xlsx',route(async(req,res)=>{
  const data=await list(pool,req.localUser,req.query),book=new ExcelJS.Workbook(),sheet=book.addWorksheet('课程清单');
  sheet.addRow(['课程编号','班级','课程名称','冻结案例名称','任课教师','状态','当前环节序号','环节总数','创建时间UTC','回收站','移入时间UTC','课前任务确认']);
  for(const r of data)sheet.addRow([r.id,r.className,r.name,r.templateName,r.teacherName,statusNames[r.status],r.stageIndex+1,r.stageCount,new Date(r.createdAt).toISOString(),r.archived?'是':'否',r.archivedAt?new Date(r.archivedAt).toISOString():'',modeNames[r.confirmationMode]]);
  sheet.columns.forEach(c=>c.width=24);sheet.getRow(1).font={bold:true};sheet.views=[{state:'frozen',ySplit:1}];
  const info=book.addWorksheet('筛选与说明');info.addRow(['项目','值']);info.addRows([['导出时间UTC',new Date().toISOString()],['条数',data.length],['范围',req.query.archived==='1'?'回收站':'有效课程'],...Object.entries(req.query).map(([k,v])=>[k,String(v)]),['说明','仅导出当前账号可读取课程；日期筛选按指定时区偏移，时间列保留UTC原值。清单不是建课导入模板。']]);info.columns=[{width:25},{width:100}];await sendWorkbook(res,book,'course-list');
 }));
 async function archive(db,id,user,input,legacy=false){
  teacher(user);const r=await one(db,'SELECT * FROM teaching_course WHERE id=? FOR UPDATE',[text(id,'课程编号',36)]);check(r,'课程不存在',404);owner(user,r);
  check(typeof input.archived==='boolean','请选择移入回收站或恢复');if(!legacy||input.version!=null)check(input.version===r.archive_version,'课程回收状态已变化，请刷新后重试',409);
  if(legacy)check(r.status==='draft','进行中或已完成课程请使用课程回收站操作',409);
  check(!!r.archived!==input.archived,'课程已在所选状态，请刷新',409);await rows(db,'UPDATE teaching_course SET archived=?,archived_at=IF(?,UTC_TIMESTAMP(),NULL),archive_version=archive_version+1 WHERE id=?',[input.archived,input.archived,r.id]);await audit(db,user,input.archived?'course.archive':'course.restore',r.id,{name:r.name,status:r.status,stageIndex:r.stage_index,version:r.archive_version+1});
 }
 app.post(base+'/:id/archive',route(async(req,res)=>{await tx(db=>archive(db,req.params.id,req.localUser,req.body));res.json({message:'课程回收状态已保存'});}));
 app.delete(base+'/:id',route(async(req,res)=>{await tx(db=>archive(db,req.params.id,req.localUser,{archived:true,version:req.body.version},true));res.json({message:'课程已移入回收站，可恢复'});}));
 app.get(base+'/import-template.xlsx',route(async(req,res)=>{
  teacher(req.localUser);const data=await rows(pool,'SELECT id,name,version FROM teaching_template'+(req.localUser.role==='admin'?'':' WHERE owner_id=?')+' ORDER BY created_at DESC',req.localUser.role==='admin'?[]:[req.localUser.id]);
  const book=new ExcelJS.Workbook(),sheet=book.addWorksheet('建课清单');sheet.addRow(headers);sheet.columns=[{width:35},{width:25},{width:42},{width:15},{width:28}];sheet.views=[{state:'frozen',ySplit:1}];
  const help=book.addWorksheet('案例与填写说明');help.addRow(['案例名称','教学案例编号','案例版本']);data.forEach(r=>help.addRow([r.name,r.id,r.version]));help.addRow([]);help.addRow(['填写规则','在建课清单填写1～100行；不填示例行，不接受公式、合并单元格或其他文件格式。']);help.addRow(['课前任务确认','填写“学生确认后教师开放”或“直接进入任务”。']);help.addRow(['案例版本','按本表填写当前版本；预览和提交均检查版本，期间修改案例需重新上传预览。']);help.addRow(['导入结果','仅新建待开课课程，冻结当次案例；不覆盖旧课程，不自动分组或开课。']);help.columns=[{width:40},{width:100},{width:16}];await sendWorkbook(res,book,'course-import-template');
 }));
 const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:2*1024*1024,files:1,fields:0}}).single('file');
 app.post(base+'/import/preview',(req,_res,next)=>{try{teacher(req.localUser);check(req.localUser.role==='admin','教师端课程创建功能已关闭',403);next();}catch(e){next(e);}},upload,route(async(req,res)=>{
  check(req.file&&/\.xlsx$/i.test(req.file.originalname),'请选择不超过2MB的批量建课.xlsx文件');let zip;try{zip=await JSZip.loadAsync(req.file.buffer);}catch{check(false,'不是有效的Excel工作簿');}
  const files=Object.values(zip.files).filter(f=>!f.dir);check(zip.file('xl/workbook.xml')&&files.length<=150&&files.reduce((n,f)=>n+(f._data?.uncompressedSize??Infinity),0)<=12*1024*1024&&!zip.file('xl/vbaProject.bin'),'工作簿结构或展开大小不受支持');
  const book=new ExcelJS.Workbook();try{await book.xlsx.load(req.file.buffer);}catch{check(false,'无法读取Excel工作簿');}const sheet=book.getWorksheet('建课清单');check(sheet&&sheet.rowCount>=2&&sheet.rowCount<=101,'建课清单须填写1～100行数据');check(!sheet.model.merges?.length,'建课清单不能包含合并单元格');
  check(headers.every((h,i)=>sheet.getCell(1,i+1).value===h)&&sheet.columnCount===5,'请使用下载模板，保留建课清单的五列表头');
  const manifest=[];for(let i=2;i<=sheet.rowCount;i++){
   const cells=Array.from({length:5},(_,j)=>sheet.getCell(i,j+1).value);if(cells.every(v=>v===null||v===''))continue;
   const errors=[],entry={row:i,name:cells[0],className:cells[1],templateId:cells[2],templateVersion:cells[3],confirmationMode:Object.keys(modeNames).find(k=>modeNames[k]===cells[4])};
   const clean=(v,max,label)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max){errors.push(`${label}须为1～${max}字纯文本`);return '';}return v.trim();};
   entry.name=clean(entry.name,200,'课程名称');entry.className=clean(entry.className,100,'班级');entry.templateId=clean(entry.templateId,36,'案例编号');
   if(!Number.isSafeInteger(entry.templateVersion)||entry.templateVersion<1){errors.push('案例版本须为正整数数值');entry.templateVersion=null;}if(!entry.confirmationMode)errors.push('课前任务确认方式无效');
   const t=entry.templateId&&await one(pool,'SELECT id,name,owner_id,version FROM teaching_template WHERE id=?',[entry.templateId]);
   if(!t||req.localUser.role!=='admin'&&t.owner_id!==req.localUser.id)errors.push('案例不存在或不属于当前教师');else if(t.version!==entry.templateVersion)errors.push(`案例已更新为版本${t.version}，请重新核对`);
   manifest.push({...entry,templateName:t&&(req.localUser.role==='admin'||t.owner_id===req.localUser.id)?t.name:'',errors});
  }
  check(manifest.length>0,'建课清单没有有效数据行');const sourceSha256=createHash('sha256').update(req.file.buffer).digest('hex'),canImport=manifest.every(r=>!r.errors.length);let previewId=null;
  let sourceName=req.file.originalname;if([...sourceName].every(c=>c.charCodeAt(0)<=255)){const utf8=Buffer.from(sourceName,'latin1').toString('utf8');if(!utf8.includes('\uFFFD'))sourceName=utf8;}
  if(canImport){previewId=randomUUID();await rows(pool,'INSERT INTO teaching_course_import(id,owner_id,source_name,source_sha256,manifest_json,expires_at) VALUES(?,?,?,?,?,?)',[previewId,req.localUser.id,sourceName.slice(0,200),sourceSha256,JSON.stringify(manifest),new Date(Date.now()+15*60000)]);}
  res.json({previewId,canImport,rows:manifest,sourceSha256,expiresInMinutes:15});
 }));
 app.post(base+'/import/:id/commit',route(async(req,res)=>{
  teacher(req.localUser);check(req.localUser.role==='admin','教师端课程创建功能已关闭',403);const result=await tx(async db=>{
   const p=await one(db,'SELECT * FROM teaching_course_import WHERE id=? FOR UPDATE',[text(req.params.id,'预览编号',36)]);check(p,'导入预览不存在',404);check(p.owner_id===req.localUser.id,'不能提交其他教师的预览',403);
   if(p.result_json)return {...parse(p.result_json),repeated:true};check(new Date(p.expires_at).getTime()>Date.now(),'导入预览已过期，请重新上传',409);
   const manifest=parse(p.manifest_json),templates=new Map();for(const id of [...new Set(manifest.map(r=>r.templateId))].sort()){
    const t=await one(db,'SELECT * FROM teaching_template WHERE id=? FOR UPDATE',[id]);check(t&&(req.localUser.role==='admin'||t.owner_id===req.localUser.id),'案例已失效，请重新预览',409);templates.set(id,t);
   }
   for(const r of manifest)check(templates.get(r.templateId).version===r.templateVersion,'案例在预览后发生更新，未创建任何课程，请重新预览',409);
   const created=[];for(const r of manifest){const id=randomUUID(),t=templates.get(r.templateId);await rows(db,'INSERT INTO teaching_course(id,owner_id,template_id,name,class_name,snapshot,confirmation_mode) VALUES(?,?,?,?,?,?,?)',[id,req.localUser.id,t.id,r.name,r.className,t.definition,r.confirmationMode]);await audit(db,req.localUser,'course.create',id,{templateId:t.id,templateVersion:t.version,confirmationMode:r.confirmationMode,importId:p.id,row:r.row,sourceSha256:p.source_sha256});created.push({id,name:r.name,className:r.className});}
   const result={courses:created,importId:p.id,sourceSha256:p.source_sha256,repeated:false};await rows(db,'UPDATE teaching_course_import SET result_json=?,committed_at=UTC_TIMESTAMP() WHERE id=?',[JSON.stringify(result),p.id]);await audit(db,req.localUser,'course.import',p.id,{courses:created.map(c=>c.id),sourceSha256:p.source_sha256,rows:created.length});return result;
  });res.status(result.repeated?200:201).json(result);
 }));
}
module.exports={register,headers,modeNames};
