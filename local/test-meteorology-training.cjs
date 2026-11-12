const assert=require('assert/strict'),fs=require('fs/promises'),mysql=require('mysql2/promise'),JSZip=require('jszip');
const {createApp,initializeSchema}=require('./server.cjs'),weather=require('./meteorology.cjs'),{phaseFields,previousPhaseValues}=require('./diffusion-phases.cjs'),sample=require('./meteorology-example.json');
const config=require('../.local/config.json'),database=`fjcj_weather_training_${Date.now()}_${process.pid}`,password='Weather-Training-only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const r=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),d=binary?Buffer.from(await r.arrayBuffer()):await r.json();assert.equal(r.status,status,`${url}: ${binary?'binary':JSON.stringify(d).slice(0,500)}`);return d;}
function values(fields){return Object.fromEntries(fields.map(f=>[f.key,f.required===false?(['model','reference','files','multiple','rows'].includes(f.type)?[]:null):f.type==='select'?f.options[0]:f.type==='number'?26:f.type==='datetime'?'2026-11-08T10:00':'虚构课堂资料，核对来源、参数、单位和本阶段适用条件。']));}
async function main(){
 const result=weather.runMeteorology(sample);weather.verify(result);
 for(const mutate of [r=>r.sourceSha256='changed',r=>r.groups[3].meanNonCalmWind=0,r=>r.coverage.missingHours=0,r=>r.daily[0].hours=24,r=>r.warnings=[],r=>r.input.csv+='\nwrong']){const r=structuredClone(result);mutate(r);assert.throws(()=>weather.verify(r),{status:422});}
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login',null,{username:'admin',password}),users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['other','student'],['otherTeacher','teacher']]){const u=await req('/users',admin.token,{username,displayName:username,role,password},201);users[username]={id:u.id,...await req('/login',null,{username,password})};}const {teacher:t,student:s,other:x,otherTeacher:ot}=users;
 const event=await req('/ops/events',t.token,{name:'虚构气象引用课堂',category:'大气泄漏',description:'测试',location:'虚构',occurredAt:'2026-11-08T12:00:00Z',lon:119.3,lat:26},201);await req(`/ops/events/${event.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'}]},200,'PUT');
 const modelBody={name:'虚构两日气象样本',model:'meteorology-summary',input:sample},shared=await req('/ops/models',s.token,{...modelBody,eventId:event.id},201),personal=await req('/ops/models',s.token,modelBody,201),foreign=await req('/ops/models',x.token,modelBody,201),wrong=await req('/ops/models',s.token,{name:'错误类型',model:'gas',eventId:event.id,input:{rate:1,wind:2,horizontalDiffusion:2,verticalDiffusion:1}},201);
 const created=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',eventId:event.id,title:'气象引用端到端'},201),url=`/ops/manual/records/${created.id}`;let r=await req(url,s.token);
 assert.equal(r.definition.version,6);
 for(const step of r.definition.steps){
  let input=values(phaseFields(step,r.data));if(step.part==='selection')Object.assign(input,{airModel:'AFTOX',waterModel:'不使用'});
  if(step.part==='parameters'){
   input.meteorologyRefs=[shared.id];input.meteorologyReview='虚构8小时资料仅用于课堂演示，缺8752小时；采用D类3m/s、22℃及60%湿度，另核定云量和逆温，不能作全年结论。';
   if(step.phase==='initial'){
    for(const id of [personal.id,foreign.id])await req(url,s.token,{version:r.version,step:step.id,values:{...input,meteorologyRefs:[id]}},403,'PUT');
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,meteorologyRefs:[wrong.id]}},400,'PUT');
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,meteorologyRefs:[shared.id,shared.id]}},400,'PUT');
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,meteorologyReview:''},completeStep:true},400,'PUT');
    // Drafts may retain unfinished reasoning so learners can leave for the tool and return.
    await req(url,s.token,{version:r.version,step:step.id,values:{...input,meteorologyReview:''}},200,'PUT');r=await req(url,s.token);assert.deepEqual(r.data[step.id].meteorologyRefs,[shared.id]);
   }
   if(step.phase==='middle'){const previous=previousPhaseValues(step,r.data,r.completed);assert.deepEqual(previous.values.meteorologyRefs,[shared.id]);assert.ok(previous.values.meteorologyReview.includes('虚构8小时'));}
  }
  await req(url,s.token,{version:r.version,step:step.id,values:input,completeStep:true},200,'PUT');r=await req(url,s.token);
 }
 assert.equal(r.completed.length,15);assert.deepEqual(r.data['late-parameters'].meteorologyRefs,[shared.id]);
 console.log('PASS 事件气象引用三期15步持久化、前期沿用、草稿允许未写完、完成时要求采用理由，类型/重复/个人及跨作者拦截');
 const xml=await (await JSZip.loadAsync(await req(url+'/export.docx',s.token,undefined,200,'GET',true))).file('word/document.xml').async('string');for(const text of [shared.id,shared.sourceSha256,'8752','气象统计引用依据','不代表教师已核定','62.5','虚构8小时资料'])assert.ok(xml.includes(text),text);
 await req(url+'/submit',s.token,{version:r.version});r=await req(url,s.token);assert.equal(r.status,'submitted');await req(url,s.token,{version:r.version,step:'initial-parameters',values:r.data['initial-parameters']},409,'PUT');
 await req(url+'/review',ot.token,{version:r.version,status:'approved',score:100,feedback:'越权'},403);
 const reviewed=await req(url,t.token);assert.deepEqual(reviewed.data['initial-parameters'].meteorologyRefs,[shared.id]);await req(url+'/review',t.token,{version:r.version,status:'returned',feedback:'说明短样本不具全年代表性，并核对各阶段条件。'});r=await req(url,s.token);
 await req(url,s.token,{version:r.version,step:'initial-parameters',values:{...r.data['initial-parameters'],meteorologyReview:r.data['initial-parameters'].meteorologyReview+'已按教师意见复核。'},completeStep:true},200,'PUT');r=await req(url,s.token);assert.ok(!r.completed.includes('middle-parameters'));
 for(const step of r.definition.steps.filter(st=>!r.completed.includes(st.id))){await req(url,s.token,{version:r.version,step:step.id,values:r.data[step.id],completeStep:true},200,'PUT');r=await req(url,s.token);}
 await req(url+'/submit',s.token,{version:r.version});r=await req(url,s.token);await req(url+'/review',t.token,{version:r.version,status:'approved',score:86,feedback:'虚构课堂气象依据清晰，正式评价仍须全年资料。'});r=await req(url,s.token);assert.equal(r.score,86);assert.equal(r.status,'approved');await req(url,x.token,undefined,403);
 console.log('PASS 实训Word含来源、缺测与原文哈希、正式提交锁定、负责教师退回/重确认/评分和他人隔离');
 const legacy=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',title:'旧版可编辑气象兼容'},201),old=await req(`/ops/manual/records/${legacy.id}`,s.token),def=structuredClone(old.definition);def.version=4;for(const step of def.steps)step.fields=step.fields.filter(f=>!['meteorologyRefs','meteorologyReview','slabReceptorRefs','slabReceptorReview'].includes(f.key));
 const stored={'initial-selection':{airModel:'AFTOX',waterModel:'不使用',basis:'原来的选择依据需要保留。'},'initial-parameters':{source:'原来的源项',airParameters:'原来的大气参数',waterParameters:null}};
 await pool.execute('UPDATE operation_form_record SET definition_json=?,data_json=?,completed_json=? WHERE id=?',[JSON.stringify(def),JSON.stringify(stored),JSON.stringify(['incident','initial-selection','initial-parameters']),legacy.id]);
 let migrated=await req(`/ops/manual/records/${legacy.id}`,s.token);assert.equal(migrated.definition.version,6);assert.equal(migrated.data['initial-parameters'].airParameters,'原来的大气参数');assert.deepEqual(migrated.completed,['incident','initial-selection','initial-parameters']);assert.deepEqual(migrated.data['initial-parameters'].meteorologyRefs,[]);
 await pool.execute("UPDATE operation_form_record SET status='submitted' WHERE id=?",[legacy.id]);const locked=await req(`/ops/manual/records/${legacy.id}`,s.token);assert.equal(locked.definition.version,4);assert.deepEqual(locked.data,stored);assert.equal(locked.definition.steps.find(st=>st.id==='initial-parameters').fields.some(f=>f.key==='meteorologyRefs'),false);
 console.log('PASS 可编辑v4仅添加可选字段且保留原参数与完成状态，已提交v4定义和数据快照不变');
 const corrupt=structuredClone(shared);corrupt.groups[3].meanNonCalmWind=0;await pool.execute('UPDATE operation_model SET output_json=? WHERE id=?',[JSON.stringify(corrupt),shared.id]);
 for(const suffix of ['/export','/export.docx','/artifacts.zip'])await req('/ops/models/'+shared.id+suffix,s.token,undefined,422);
 const modelRefs=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',eventId:event.id,title:'完整性校验'},201);let guard=await req('/ops/manual/records/'+modelRefs.id,s.token);
 for(const id of ['incident','initial-selection']){const step=guard.definition.steps.find(s=>s.id===id),input=values(phaseFields(step,guard.data));if(step.part==='selection')Object.assign(input,{airModel:'AFTOX',waterModel:'不使用'});await req('/ops/manual/records/'+guard.id,s.token,{version:guard.version,step:id,values:input,completeStep:true},200,'PUT');guard=await req('/ops/manual/records/'+guard.id,s.token);}
 await req('/ops/manual/records/'+guard.id,s.token,{version:guard.version,step:'initial-parameters',values:{source:'虚构',airParameters:'虚构',meteorologyRefs:[shared.id],meteorologyReview:'依据已核对但原数据损坏应被拦截。'}},422,'PUT');await req(url+'/export.docx',t.token,undefined,422);
 console.log('PASS 哈希/统计/逐日/警告完整性保护，损坏记录禁止新引用与模型/实训导出');
 await fs.writeFile('.local/meteorology-training-proof.json',JSON.stringify({modelId:shared.id,trainingId:r.id,status:r.status,score:r.score,sourceSha256:shared.sourceSha256,steps:15,legacyEditableVersion:6,legacyLockedVersion:4},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_weather_training_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
