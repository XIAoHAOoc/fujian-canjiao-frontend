const {randomUUID,createHash}=require('crypto');
const files=require('./map-files.cjs');
function register(app,c){
 const {base,pool,route,tx,rows,one,body,text,check,event,isManager,optimistic,parse,audit,upload}=c;
 app.get(`${base}/features/original-regions`,route(async(req,res)=>{
  const reference=require('./original-region-map.json');
  const region=req.query.region;
  check(region===undefined||['福江区','近海区'].includes(region),'请选择福江区或近海区');
  res.json({...reference,features:reference.features.filter(f=>!region||f.region===region)});
 }));
 app.get(`${base}/features/original-regions/export.kml`,route(async(req,res)=>{
  const reference=require('./original-region-map.json'),{region,folder,query}=req.query;
  check(['福江区','近海区'].includes(region),'请选择福江区或近海区');
  check((folder===undefined||typeof folder==='string')&&(query===undefined||typeof query==='string'),'筛选条件无效');
  const list=reference.features.filter(f=>f.region===region&&(!folder||f.properties.folder.join(' / ')===folder)&&
   (!query||`${f.properties.name} ${f.properties.folder.join(' ')}`.toLowerCase().includes(query.toLowerCase())));
  check(list.length>0,'当前筛选没有可导出的标注');
  const enriched=list.map(f=>({...f,properties:{...f.properties,data:{...f.properties.data,
   '原站标注编号':f.id,'原始资料':reference.collectionName,'资料来源':reference.source,'取得时间':reference.capturedAt}}}));
  res.type('application/vnd.google-earth.kml+xml');res.setHeader('Content-Disposition','attachment; filename="original-region.kml"');
  res.send(files.toKml(enriched,region+'教学图层'));
 }));
 const decode=r=>({id:r.id,version:r.version,archived:!!r.archived,authorId:r.author_id,eventId:r.event_id,createdAt:r.created_at,...files.feature({geometry:parse(r.geojson),properties:{...(r.properties_json?parse(r.properties_json):{}),name:r.name,category:r.category}})});
 const insert=async(db,eventId,u,f)=>{const id=randomUUID(),{name,category,...meta}=f.properties;await rows(db,'INSERT INTO operation_feature(id,event_id,author_id,name,category,geojson,properties_json) VALUES(?,?,?,?,?,?,?)',[id,eventId,u.id,name,category,JSON.stringify(f.geometry),JSON.stringify(meta)]);return id;};
 async function editable(db,id,u){const r=await one(db,'SELECT * FROM operation_feature WHERE id=?',[id]);check(r,'标注不存在',404);const e=await event(db,r.event_id,u,true,true);check(isManager(u,e)||r.author_id===u.id,'只能修改本人标注；事件负责人可维护全部标注',403);return one(db,'SELECT * FROM operation_feature WHERE id=? FOR UPDATE',[id]);}
 app.get(`${base}/events/:id/features`,route(async(req,res)=>{await event(pool,req.params.id,req.localUser);const list=await rows(pool,'SELECT * FROM operation_feature WHERE event_id=? ORDER BY created_at,id',[req.params.id]);res.json(list.map(decode));}));
 app.post(`${base}/events/:id/features/preview`,upload.single('file'),route(async(req,res)=>{await event(pool,req.params.id,req.localUser,true);check(req.file,'请选择地理文件');const result=await files.readFile(req.file.buffer,req.file.originalname);res.json({...result,requestId:randomUUID()});}));
 app.post(`${base}/events/:id/features/import`,route(async(req,res)=>{
  const input=body(req);check(Array.isArray(input.features)&&input.features.length>0&&input.features.length<=500,'一次导入1～500个标注');const features=input.features.map(files.feature),requestId=text(input.requestId,'导入标识',36);check(/^[0-9a-f-]{36}$/i.test(requestId),'导入标识无效');
  const hash=createHash('sha256').update(JSON.stringify(features)).digest('hex');
  const result=await tx(async db=>{const e=await event(db,req.params.id,req.localUser,true,true);const old=await one(db,'SELECT * FROM operation_feature_import WHERE request_id=? FOR UPDATE',[requestId]);if(old){check(old.event_id===e.id&&old.author_id===req.localUser.id&&old.payload_hash===hash,'导入标识已用于其他内容',409);return {...parse(old.result_json),repeated:true};}
   const ids=[];for(const f of features)ids.push(await insert(db,e.id,req.localUser,f));const out={ids,count:ids.length};await rows(db,'INSERT INTO operation_feature_import(request_id,event_id,author_id,payload_hash,result_json) VALUES(?,?,?,?,?)',[requestId,e.id,req.localUser.id,hash,JSON.stringify(out)]);await audit(db,req.localUser,'map.import',e.id,{requestId,count:ids.length,ids});return out;});res.status(201).json(result);
 }));
 app.put(`${base}/features/:id`,route(async(req,res)=>{const input=body(req),f=files.feature(input);await tx(async db=>{const r=await editable(db,req.params.id,req.localUser);optimistic(r,input);check(!r.archived,'请先恢复已归档标注',409);const {name,category,...meta}=f.properties;await rows(db,'UPDATE operation_feature SET name=?,category=?,geojson=?,properties_json=?,version=version+1 WHERE id=?',[name,category,JSON.stringify(f.geometry),JSON.stringify(meta),r.id]);await audit(db,req.localUser,'map.edit',r.event_id,{featureId:r.id,before:decode(r),after:f});});res.json({message:'标注已保存'});}));
 app.post(`${base}/features/:id/archive`,route(async(req,res)=>{const input=body(req);check(typeof input.archived==='boolean','请选择归档或恢复');const reason=text(input.reason,'操作依据',2000);await tx(async db=>{const r=await editable(db,req.params.id,req.localUser);optimistic(r,input);await rows(db,'UPDATE operation_feature SET archived=?,version=version+1 WHERE id=?',[input.archived,r.id]);await audit(db,req.localUser,input.archived?'map.archive':'map.restore',r.event_id,{featureId:r.id,reason,from:!!r.archived,to:input.archived});});res.json({message:input.archived?'标注已归档，可恢复':'标注已恢复'});}));
 app.get(`${base}/events/:id/features/export.kml`,route(async(req,res)=>{const e=await event(pool,req.params.id,req.localUser);const list=await rows(pool,'SELECT * FROM operation_feature WHERE event_id=? AND archived=0 ORDER BY created_at,id',[e.id]);res.type('application/vnd.google-earth.kml+xml');res.setHeader('Content-Disposition','attachment; filename="event-features.kml"');res.send(files.toKml(list.map(decode),e.name));}));
}
module.exports={register};
