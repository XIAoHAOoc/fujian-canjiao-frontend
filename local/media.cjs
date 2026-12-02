const fs=require('fs');
const path=require('path');
const {randomUUID,createHash}=require('crypto');
const multer=require('multer');
const {pattern,actionImageFields}=require('./media-paths.cjs');

const mediaId=value=>typeof value==='string'?value.match(pattern)?.[1].toLowerCase():undefined;
const caseImages=def=>def.stages.flatMap(stage=>(stage.actions||[]).flatMap(action=>actionImageFields.flatMap(key=>action[key]||[])));
const caseHasImage=(definition,id)=>caseImages(definition).some(value=>mediaId(value)===id);
const questionImages=def=>def.stages.flatMap(stage=>(stage.questions||[]).map(question=>question.image));
const permitted=(user,key)=>user.role==='admin'||!user.access?.restricted||user.access.apis.includes(key);

async function readable(db,id,user){
 const [[media]]=await db.execute('SELECT * FROM teaching_media WHERE id=?',[id]);
 if(!media)return false;
 if(user.role==='admin'||media.owner_id===user.id)return media;

 // LIKE only finds candidates. A path in prose or auxiliary data never grants access.
 const needle=`%"/local-media/${id}"%`;
 const matches=value=>mediaId(value)===id;
 if(permitted(user,'cases.read')){
  const [cases]=await db.execute(`SELECT r.definition_json FROM operation_case c
   JOIN operation_case_revision r ON r.case_id=c.id
   LEFT JOIN operation_case_progress p ON p.case_id=c.id AND p.user_id=? AND p.case_version=r.version
   WHERE r.definition_json LIKE ? AND (c.owner_id=? OR (c.published=1 AND c.archived=0 AND r.version=c.version) OR p.user_id IS NOT NULL)`,[user.id,needle,user.id]);
  if(cases.some(row=>caseHasImage(JSON.parse(row.definition_json),id)))return media;
 }
 if(user.role==='teacher'&&permitted(user,'templates.read')){
  const [templates]=await db.execute('SELECT definition FROM teaching_template WHERE owner_id=? AND definition LIKE ?',[user.id,needle]);
  if(templates.some(row=>questionImages(JSON.parse(row.definition)).some(matches)))return media;
 }
 if(permitted(user,'courses.read')){
  const [courses]=await db.execute(`SELECT c.id,c.owner_id,c.snapshot,c.status,c.stage_index,c.dispatch_mode,c.confirmation_mode,c.confirmation_released,m.roles_json
   FROM teaching_course c LEFT JOIN teaching_member m ON m.course_id=c.id AND m.user_id=?
   WHERE c.archived=0 AND c.snapshot LIKE ? AND (c.owner_id=? OR m.user_id IS NOT NULL)`,[user.id,needle,user.id]);
  for(const course of courses){
   const def=JSON.parse(course.snapshot);
   if(course.owner_id===user.id){
    if(questionImages(def).some(matches))return media;
    continue;
   }
   if(user.role!=='student')continue;
   if(course.confirmation_mode==='required'&&(!course.confirmation_released||!(await db.execute('SELECT id FROM teaching_course_confirmation WHERE course_id=? AND user_id=?',[course.id,user.id]))[0].length))continue;
   const roles=JSON.parse(course.roles_json);
   const [released]=course.dispatch_mode==='instruction'?await db.execute('SELECT question_id FROM teaching_instruction WHERE course_id=? AND user_id=?',[course.id,user.id]):[[]];
   if(def.stages.some((stage,i)=>(course.status==='completed'||course.status==='running'&&i<=course.stage_index)&&stage.questions.some(question=>
    matches(question.image)&&(!question.role||roles.includes(question.role))&&(course.dispatch_mode!=='instruction'||released.some(row=>row.question_id===question.id)))))return media;
  }
 }
 return false;
}

async function validateReferences(db,def,user,check){
 const ids=new Set([...caseImages(def),...questionImages(def)].map(mediaId).filter(Boolean));
 for(const id of ids)check(await readable(db,id,user),'图片不存在或当前账号无权引用此图片',403);
}

function mediaDirectory(config){
 return path.resolve(config.teachingMediaRoot||'.local/attachments/teaching-media');
}

function serveImage(res,config,media,check){
 const file=path.join(mediaDirectory(config),media.id);
 check(fs.existsSync(file),'图片文件缺失',404);
 res.type(media.mime);
 res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
 res.sendFile(file,{cacheControl:false});
}

function register(app,{pool,config,route,tx,check,teacher,audit}){
 const dir=mediaDirectory(config);
 fs.mkdirSync(dir,{recursive:true});
 const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1,fields:0}});
 const requireTeacher=(req,_res,next)=>{teacher(req.localUser);next();};
 app.post('/local-api/ops/media',requireTeacher,upload.single('file'),route(async(req,res)=>{
  check(req.file,'请选择 PNG、JPEG 或 WebP 图片');
  const {fileTypeFromBuffer}=await import('file-type');
  const type=await fileTypeFromBuffer(req.file.buffer).catch(()=>undefined);
  check(type&&['image/png','image/jpeg','image/webp'].includes(type.mime),'图片内容不完整或格式无效，请选择 PNG、JPEG 或 WebP');
  const id=randomUUID(),file=path.join(dir,id);
  let written=false;
  try{
   await tx(async db=>{
    let name=req.file.originalname;
    if([...name].every(c=>c.charCodeAt(0)<=255)){
     const decoded=Buffer.from(name,'latin1').toString('utf8');
     if(!decoded.includes('\uFFFD'))name=decoded;
    }
    name=path.basename(name.replace(/\\/g,'/')).slice(0,200);
    await fs.promises.writeFile(file,req.file.buffer,{flag:'wx'});
    written=true;
    await db.execute('INSERT INTO teaching_media(id,owner_id,filename,mime,bytes,sha256) VALUES(?,?,?,?,?,?)',[id,req.localUser.id,name,type.mime,req.file.size,createHash('sha256').update(req.file.buffer).digest('hex')]);
    await audit(db,req.localUser,'media.upload',id,{filename:name,bytes:req.file.size,mime:type.mime});
   });
  }catch(error){
   if(written)await fs.promises.unlink(file);
   throw error;
  }
  res.status(201).json({id,path:`/local-media/${id}`,mime:type.mime});
 }));
 app.get('/local-api/ops/media/:id',route(async(req,res)=>{
  const id=mediaId(`/local-media/${req.params.id}`);
  check(id,'图片编号无效');
  const media=await readable(pool,id,{...req.localUser,access:req.localAccess});
  check(media,'图片不存在或无权查看',403);
  serveImage(res,config,media,check);
 }));
}

module.exports={pattern,validateReferences,register,mediaId,caseHasImage,serveImage};
