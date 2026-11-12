const assert=require('assert/strict'),fs=require('fs/promises'),path=require('path'),mysql=require('mysql2/promise'),JSZip=require('jszip');
const {createApp,initializeSchema}=require('./server.cjs'),{phaseFields}=require('./diffusion-phases.cjs'),{parseKml}=require('./map-files.cjs');
const config=require('../.local/config.json'),database=`fjcj_aftox_training_${Date.now()}_${process.pid}`,attachmentDir=path.resolve('.local','aftox-test-files',database),password='Training-Test-only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const form=body instanceof FormData,r=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body&&!form?{'content-type':'application/json'}:{})},...(body?{body:form?body:JSON.stringify(body)}:{})});const d=binary?Buffer.from(await r.arrayBuffer()):await r.json();assert.equal(r.status,status,`${method} ${url}: ${binary?'binary':JSON.stringify(d).slice(0,800)}`);return d;}
const input={...require('./aftox-native-example.json'),output:'contours',contourUnit:'mgM3',levels:[1,5],thresholdBasis:'虚构课堂阈值，平均1分钟，用于范围接续测试，不作为真实毒性终点。'};
const sample=fields=>Object.fromEntries(fields.map(f=>[f.key,f.required===false?(['files','reference','model'].includes(f.type)?[]:null):f.type==='rows'?[sample(f.columns)]:f.type==='select'?f.options[0]:f.type==='multiple'?[f.options[0]]:f.type==='datetime'?'2026-11-07T12:00':f.type==='integer'?60:f.type==='number'?(f.key==='lon'?119.3:f.key==='lat'?26:2):'虚构教学情景：核对源项、气象、时刻、阈值、坐标及适用依据。']));
const form=buffer=>{const f=new FormData();f.append('file',new Blob([buffer],{type:'application/vnd.google-earth.kml+xml'}),'AFTOX原生阈值范围.kml');return f;};
async function main(){
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database,attachmentDir}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login',null,{username:'admin',password}),users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['observer','student'],['outsider','student'],['otherTeacher','teacher']]){const u=await req('/users',admin.token,{username,displayName:username,role,password},201);users[username]={id:u.id,...await req('/login',null,{username,password})};}const {teacher:t,student:s,observer:o,outsider:x,otherTeacher:other}=users;
 const event=await req('/ops/events',t.token,{name:'AFTOX课堂范围接续',category:'大气泄漏',description:'虚构测试',location:'虚构教室',occurredAt:'2026-11-07T12:00:00Z',lon:119.3,lat:26},201);await req(`/ops/events/${event.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'},{userId:o.id,role:'observer'}]},200,'PUT');
 const model=await req('/ops/models',s.token,{name:'AFTOX原程序虚构范围',model:'aftox-native',eventId:event.id,input},201);
 const query=new URLSearchParams({lon:'119.3',lat:'26',basis:'虚构课堂WGS84源点，核对1分钟平均值、时刻及阈值，用于范围接续。'}),url=`/ops/models/${model.id}/aftox-contour?${query}`,kml=await req(url+'&format=kml',s.token,undefined,200,'GET',true),expected=parseKml(kml.toString());
 assert.equal(expected.features.length,2);const draft=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',eventId:event.id,title:'范围接续正式课堂测试'},201);let r=await req(`/ops/manual/records/${draft.id}`,s.token),file;
 for(const step of r.definition.steps){
  const values=sample(phaseFields(step,r.data));
  if(step.part==='selection')Object.assign(values,{airModel:'AFTOX',waterModel:'不使用'});
  if(step.id==='initial-results'){
   values.aftoxNativeRefs=[model.id];const old=await req(`/ops/manual/records/${draft.id}/attachments`,s.token,form(kml),201);
   file=await req(`/ops/manual/records/${draft.id}/attachments`,s.token,form(kml),201);values.mapFile=[file.id];
   await req(`/ops/manual/records/${draft.id}/attachments`,o.token,form(kml),403);await req(`/ops/manual/records/${draft.id}/attachments`,t.token,form(kml),403);
   assert.equal((await req(`/ops/manual/records/${draft.id}/attachments`,s.token)).length,2);
   const [rows]=await pool.execute('SELECT sha256 FROM operation_attachment WHERE id=?',[file.id]);assert.equal(rows[0].sha256,require('crypto').createHash('sha256').update(kml).digest('hex'));assert.notEqual(old.id,file.id);
  }
  await req(`/ops/manual/records/${draft.id}`,s.token,{version:r.version,step:step.id,values,completeStep:true},200,'PUT');r=await req(`/ops/manual/records/${draft.id}`,s.token);
 }
 assert.deepEqual(r.data['initial-results'].mapFile,[file.id]);const geometry=await req(`/ops/manual/records/${draft.id}/geometry/${file.id}`,s.token);assert.deepEqual(geometry.features.map(f=>f.geometry),expected.features.map(f=>f.geometry));
 assert.equal(geometry.features[0].properties.data['模型记录'],model.id);assert.equal(geometry.features[0].properties.data['原生坐标SHA-256'],model.artifact.contoursSha256);
 console.log('PASS 原程序真实求解→KML→实训附件→三期15步保存，刷新保留模型引用、原生坐标和来源；替换范围保留原附件');
 const download=await req(`/ops/attachments/${file.id}/download`,s.token,undefined,200,'GET',true);assert.deepEqual(download,kml);
 await req(`/ops/manual/records/${draft.id}/geometry/${file.id}`,o.token,undefined,403);await req(`/ops/attachments/${file.id}/download`,x.token,undefined,403);
 const doc=await JSZip.loadAsync(await req(`/ops/manual/records/${draft.id}/export.docx`,s.token,undefined,200,'GET',true)),xml=await doc.file('word/document.xml').async('string');
 for(const text of ['AFTOX 原生范围附件说明','AFT.DAT / CONCXY.DAT','不属于系统对专业结果的认证',model.id,model.artifact.reportSha256,model.artifact.contoursSha256,input.thresholdBasis,query.get('basis')])assert.ok(xml.includes(text),text);
 assert.equal((xml.match(/AFTOX 原生范围附件说明/g)||[]).length,2);
 const evidence=require('./contour-evidence.cjs').contourEvidence([...expected.features,...expected.features]);assert.equal(evidence.filter(b=>b.label).length,2);assert.deepEqual(require('./contour-evidence.cjs').contourEvidence([{properties:{data:{}}}]),[]);
 console.log('PASS 附件下载逐字节一致、私有实训范围隔离、Word包含两阈值的坐标/平均时间/来源/哈希且不冒充认证');
 const before=r.version;await req(`/ops/manual/records/${draft.id}`,s.token,{version:before-1,step:'initial-results',values:r.data['initial-results']},409,'PUT');
 await req(`/ops/manual/records/${draft.id}/submit`,s.token,{version:r.version});r=await req(`/ops/manual/records/${draft.id}`,s.token);assert.equal(r.status,'submitted');
 await req(`/ops/manual/records/${draft.id}/attachments`,s.token,form(kml),409);await req(`/ops/manual/records/${draft.id}`,s.token,{version:r.version,step:'initial-results',values:r.data['initial-results']},409,'PUT');
 await req(`/ops/manual/records/${draft.id}/review`,other.token,{version:r.version,status:'approved',score:100,feedback:'其他教师越权'},403);
 const reviewed=await req(`/ops/manual/records/${draft.id}`,t.token);assert.equal(reviewed.canReview,true);assert.deepEqual(reviewed.data['initial-results'].mapFile,[file.id]);assert.deepEqual((await req(`/ops/manual/records/${draft.id}/geometry/${file.id}`,t.token)).features.map(f=>f.geometry),expected.features.map(f=>f.geometry));
 await req(`/ops/manual/records/${draft.id}/review`,t.token,{version:r.version,status:'returned',feedback:'课堂测试：补充范围与走廊区别，原生文件需继续保留。'});r=await req(`/ops/manual/records/${draft.id}`,s.token);assert.equal(r.status,'returned');
 await req(`/ops/manual/records/${draft.id}`,s.token,{version:r.version,step:'initial-results',values:{...r.data['initial-results'],airResult:'已补充：指定时刻原生等值线与风向不确定性走廊分开解释，仅用于虚构课堂。'},completeStep:true},200,'PUT');r=await req(`/ops/manual/records/${draft.id}`,s.token);
 await req(`/ops/manual/records/${draft.id}/submit`,s.token,{version:r.version},409);
 for(const step of r.definition.steps.filter(st=>!r.completed.includes(st.id))){await req(`/ops/manual/records/${draft.id}`,s.token,{version:r.version,step:step.id,values:r.data[step.id],completeStep:true},200,'PUT');r=await req(`/ops/manual/records/${draft.id}`,s.token);}
 await req(`/ops/manual/records/${draft.id}/submit`,s.token,{version:r.version});r=await req(`/ops/manual/records/${draft.id}`,s.token);await req(`/ops/manual/records/${draft.id}/review`,t.token,{version:r.version,status:'approved',score:88,feedback:'课堂测试：范围、原生坐标和依据完整。'});r=await req(`/ops/manual/records/${draft.id}`,s.token);assert.equal(r.status,'approved');assert.equal(r.score,88);assert.deepEqual(r.data['initial-results'].mapFile,[file.id]);
 await req(`/ops/attachments/${file.id}/archive`,s.token,{},409);await req(`/ops/manual/records/${draft.id}/attachments`,s.token,form(kml),409);
 const finalDoc=await JSZip.loadAsync(await req(`/ops/manual/records/${draft.id}/export.docx`,t.token,undefined,200,'GET',true)),finalXml=await finalDoc.file('word/document.xml').async('string');assert.ok(finalXml.includes('88')&&finalXml.includes(model.artifact.contoursSha256));
 console.log('PASS 旧版本冲突、正式提交锁定、负责教师查看/退回/重审评分、他教师拦截和已引用文件归档保护');
 const personal=await req('/ops/manual/records',x.token,{workflow:'diffusion-phases',title:'其他个人范围'},201);await req(`/ops/manual/records/${personal.id}/geometry/${file.id}`,x.token,undefined,404);
 await fs.writeFile('.local/aftox-training-proof.json',JSON.stringify({modelId:model.id,trainingId:r.id,status:r.status,score:r.score,attachmentId:file.id,attachmentSha256:require('crypto').createHash('sha256').update(kml).digest('hex'),sourceReportSha256:model.artifact.reportSha256,sourceCoordinatesSha256:model.artifact.contoursSha256,features:expected.features.length},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_aftox_training_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}assert.equal(path.dirname(attachmentDir),path.resolve('.local','aftox-test-files'));await fs.rm(attachmentDir,{recursive:true,force:true});});
