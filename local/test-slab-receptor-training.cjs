const assert=require('assert/strict'),fs=require('fs/promises'),mysql=require('mysql2/promise'),JSZip=require('jszip'),path=require('path');
const {createApp,initializeSchema}=require('./server.cjs'),{phaseFields,previousPhaseValues}=require('./diffusion-phases.cjs'),slab=require('./slab.cjs'),{runtime}=require('./install-slab.cjs');
const config=require('../.local/config.json'),database=`fjcj_receptor_training_${Date.now()}_${process.pid}`,password='Receptor-Training-only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const r=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),d=binary?Buffer.from(await r.arrayBuffer()):await r.json();assert.equal(r.status,status,`${url}: ${binary?'binary':JSON.stringify(d).slice(0,500)}`);return d;}
function values(fields){return Object.fromEntries(fields.map(f=>[f.key,f.required===false?(['model','reference','files','multiple','rows'].includes(f.type)?[]:null):f.type==='select'?f.options[0]:f.type==='number'?26:f.type==='datetime'?'2026-11-08T10:00':'虚构课堂练习，核对本阶段模型来源、参数、单位与适用条件。']));}
async function main(){
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login',null,{username:'admin',password}),users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['other','student'],['otherTeacher','teacher']]){const u=await req('/users',admin.token,{username,displayName:username,role,password},201);users[username]={id:u.id,...await req('/login',null,{username,password})};}const{teacher:t,student:s,other:x,otherTeacher:ot}=users;
 const event=await req('/ops/events',t.token,{name:'虚构关心点课堂',category:'大气泄漏',description:'测试',location:'虚构',occurredAt:'2026-11-08T12:00:00Z',lon:119.3,lat:26},201);await req(`/ops/events/${event.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'}]},200,'PUT');
 const source=await req('/ops/models',s.token,{name:'水平射流原程序参考',model:'slab',input:slab.decode(await fs.readFile(path.join(runtime,'INPR2'),'ascii')),eventId:event.id},201);
 const params={sourceId:source.id,weatherIndex:0,x:100,y:20,z:1,basis:'使用官方水平源参考参数核对虚构受体，仅用于课堂公式验证。'};
 const shared=await req('/ops/models',s.token,{name:'虚构关心点',model:'slab-receptor',input:params,eventId:event.id},201);
 // Duplicate immutable calculation evidence under a personal owner only to exercise scope checks.
 const personal=require('crypto').randomUUID(),foreign=require('crypto').randomUUID();
 for(const [id,owner]of [[personal,s.id],[foreign,x.id]])await pool.execute('INSERT INTO operation_model(id,event_id,author_id,name,model,model_version,input_json,output_json) SELECT ?,NULL,?,name,model,model_version,input_json,output_json FROM operation_model WHERE id=?',[id,owner,shared.id]);
 const created=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',eventId:event.id,title:'关心点引用全流程'},201),url=`/ops/manual/records/${created.id}`;let r=await req(url,s.token);assert.equal(r.definition.version,6);
 const review='虚构受体x100/y20/z1米，气象1，核对原61时刻与首点缺失。按本阶段原参数公式复算，仅采用样本峰值，不判定连续峰值、影响时长或疏散距离。';
 for(const step of r.definition.steps){
  const input=values(phaseFields(step,r.data));if(step.part==='selection')Object.assign(input,{airModel:'SLAB',waterModel:'不使用'});
  if(step.part==='results'){
   Object.assign(input,{slabRefs:[source.id],slabReceptorRefs:[shared.id],slabReceptorReview:review});
   if(step.phase==='initial'){
    for(const id of [personal,foreign])await req(url,s.token,{version:r.version,step:step.id,values:{...input,slabReceptorRefs:[id]}},403,'PUT');
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,slabReceptorRefs:[source.id]}},400,'PUT');
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,slabReceptorRefs:[shared.id,shared.id]}},400,'PUT');
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,slabReceptorRefs:[shared.id,source.id,personal,foreign]}},400,'PUT');
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,slabReceptorReview:''},completeStep:true},400,'PUT');
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,slabReceptorReview:''}},200,'PUT');r=await req(url,s.token);assert.deepEqual(r.data[step.id].slabReceptorRefs,[shared.id]);
   }else assert.deepEqual(previousPhaseValues(step,r.data,r.completed).values.slabReceptorRefs,[shared.id]);
  }
  await req(url,s.token,{version:r.version,step:step.id,values:input,completeStep:true},200,'PUT');r=await req(url,s.token);
 }
 assert.equal(r.completed.length,15);assert.deepEqual(r.data['late-results'].slabReceptorRefs,[shared.id]);
 console.log('PASS 三期15步、前期沿用和草稿保存，引用理由必填、模型类型、重复及个人/事件边界');
 const xml=await (await JSZip.loadAsync(await req(url+'/export.docx',s.token,undefined,200,'GET',true))).file('word/document.xml').async('string');for(const value of [shared.id,source.id,shared.sourcePredictSha256,'SLAB关心点公式后处理引用依据','非原生指定点输出','未定义',review,'不是连续时间真峰值'])assert.ok(xml.includes(value),value);
 await req(url+'/submit',s.token,{version:r.version});r=await req(url,s.token);assert.equal(r.status,'submitted');await req(url,s.token,{version:r.version,step:'initial-results',values:r.data['initial-results']},409,'PUT');await req(url+'/review',ot.token,{version:r.version,status:'approved',score:100,feedback:'越权'},403);
 const detail=await req(url,t.token);assert.deepEqual(detail.data['initial-results'].slabReceptorRefs,[shared.id]);await req(url+'/review',t.token,{version:r.version,status:'returned',feedback:'说明离散样本局限并重新核对。'});r=await req(url,s.token);
 await req(url,s.token,{version:r.version,step:'initial-results',values:{...r.data['initial-results'],slabReceptorReview:review+'已按教师意见核对。'},completeStep:true},200,'PUT');r=await req(url,s.token);assert.ok(!r.completed.includes('middle-results'));
 for(const step of r.definition.steps.filter(st=>!r.completed.includes(st.id))){await req(url,s.token,{version:r.version,step:step.id,values:r.data[step.id],completeStep:true},200,'PUT');r=await req(url,s.token);}
 await req(url+'/submit',s.token,{version:r.version});r=await req(url,s.token);await req(url+'/review',t.token,{version:r.version,status:'approved',score:88,feedback:'来源与局限清楚，课堂样本已复核。'});r=await req(url,s.token);assert.equal(r.score,88);await req(url,x.token,undefined,403);
 console.log('PASS 实训Word含来源哈希、采样缺失和采用理由，提交锁定、教师退回/重核/评分与跨用户隔离');
 for(const version of [4,5]){
  const draft=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',title:'旧定义兼容'+version},201),u='/ops/manual/records/'+draft.id,now=await req(u,s.token),def=structuredClone(now.definition);def.version=version;
  for(const step of def.steps)step.fields=step.fields.filter(f=>!['slabReceptorRefs','slabReceptorReview',...(version===4?['meteorologyRefs','meteorologyReview']:[])].includes(f.key));
  const data={'initial-selection':{airModel:'SLAB',waterModel:'不使用',basis:'保留原选择。'},'initial-results':{airResult:'原结果说明。',slabRefs:[]}},completed=['incident','initial-selection','initial-results'];
  for(const status of ['draft','returned','submitted','approved','finished']){
   await pool.execute('UPDATE operation_form_record SET definition_json=?,data_json=?,completed_json=?,status=? WHERE id=?',[JSON.stringify(def),JSON.stringify(data),JSON.stringify(completed),status,draft.id]);const got=await req(u,s.token),editable=['draft','returned'].includes(status);
   assert.equal(got.definition.version,editable?6:version);assert.deepEqual(got.completed,completed);assert.equal(got.data['initial-results'].airResult,data['initial-results'].airResult);
   if(editable){assert.deepEqual(got.data['initial-results'].slabReceptorRefs,[]);assert.equal(got.data['initial-results'].slabReceptorReview,null);}else{assert.deepEqual(got.definition,def);assert.deepEqual(got.data,data);}
  }
 }
 console.log('PASS v4/v5草稿及退回只增可选证据，完成状态保留，提交/通过/自主完成的历史快照不变');
 const guard=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',eventId:event.id,title:'损坏和模型切换'},201),u='/ops/manual/records/'+guard.id;let g=await req(u,s.token);
 for(const id of ['incident','initial-selection','initial-parameters','initial-results']){const step=g.definition.steps.find(st=>st.id===id),input=values(phaseFields(step,g.data));if(step.part==='selection')Object.assign(input,{airModel:'SLAB',waterModel:'不使用'});if(step.part==='results')Object.assign(input,{slabReceptorRefs:[shared.id],slabReceptorReview:review});await req(u,s.token,{version:g.version,step:id,values:input,completeStep:true},200,'PUT');g=await req(u,s.token);}
 await req(u,s.token,{version:g.version,step:'initial-selection',values:{...g.data['initial-selection'],airModel:'AFTOX'},completeStep:true},200,'PUT');g=await req(u,s.token);assert.equal(g.data['initial-results'].slabReceptorRefs,undefined);assert.equal(g.data['initial-results'].slabReceptorReview,undefined);assert.ok(!phaseFields(g.definition.steps.find(s=>s.id==='initial-results'),g.data).some(f=>f.key==='slabReceptorRefs'));
 const corrupt=structuredClone(shared);corrupt.points[5].concentration=1;await pool.execute('UPDATE operation_model SET output_json=? WHERE id=?',[JSON.stringify(corrupt),shared.id]);await req(url+'/export.docx',t.token,undefined,422);
 const personalDraft=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',title:'个人引用损坏保护'},201),pu='/ops/manual/records/'+personalDraft.id;let pr=await req(pu,s.token);
 for(const id of ['incident','initial-selection','initial-parameters']){const step=pr.definition.steps.find(st=>st.id===id),input=values(phaseFields(step,pr.data));if(step.part==='selection')Object.assign(input,{airModel:'SLAB',waterModel:'不使用'});await req(pu,s.token,{version:pr.version,step:id,values:input,completeStep:true},200,'PUT');pr=await req(pu,s.token);}
 const results=values(phaseFields(pr.definition.steps.find(st=>st.id==='initial-results'),pr.data));await req(pu,s.token,{version:pr.version,step:'initial-results',values:{...results,slabReceptorRefs:[foreign],slabReceptorReview:review}},403,'PUT');
 await pool.execute('UPDATE operation_model SET output_json=? WHERE id=?',[JSON.stringify(corrupt),personal]);await req(pu,s.token,{version:pr.version,step:'initial-results',values:{...results,slabReceptorRefs:[personal],slabReceptorReview:review}},422,'PUT');
 console.log('PASS 改选模型清除失效关心点证据，个人归属及损坏记录的新引用/实训Word导出保护');
 await fs.writeFile('.local/slab-receptor-training-proof.json',JSON.stringify({trainingId:r.id,sourceId:source.id,receptorId:shared.id,status:r.status,score:r.score,steps:15,sourcePredictSha256:shared.sourcePredictSha256,definitionVersion:6,legacyVersions:[4,5]},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_receptor_training_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
