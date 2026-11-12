const assert=require('assert/strict'),fs=require('fs/promises'),path=require('path'),mysql=require('mysql2/promise'),JSZip=require('jszip'),ExcelJS=require('exceljs');
const native=require('./aftox-native.cjs'),compat=require('./aftox-source-runtime.cjs'),sample=require('./aftox-native-example.json');
const buoyantSample=require('./aftox-buoyant-example.json');
const {createApp,initializeSchema}=require('./server.cjs');
const config=require('../.local/config.json'),database=`fjcj_aftox_test_${Date.now()}_${process.pid}`,attachmentDir=path.resolve('.local','aftox-test-files',database),password='Aftox-Test-only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};
let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const response=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=binary?Buffer.from(await response.arrayBuffer()):await response.json();assert.equal(response.status,status,`${url}: ${binary?'binary':JSON.stringify(data)}`);return data;}
async function main(){
 assert.equal((await native.catalog()).ready,true);
 const prefix=['','','N','1','Y','11-07-2026','1200','','2','25','25','270','2','','0','N','N','','','','0','2','10',''];
 const protocols=[[...prefix,'2','1','0','100','0','Q'],[...prefix,'3','10','0','Q']];const continuous=prefix.slice(0,23);continuous[8]='1';protocols.push([...continuous,'N','5','1','2','1','0','100','0','Q']);
 const comparisons=[];for(const input of protocols){const dos=await native.runProtocol(input),source=await compat.runProtocol(input),a=native.parseReport(dos.report),b=native.parseReport(source.report);assert.equal(a.maximumDistance,b.maximumDistance);assert.equal(a.negligible,b.negligible);for(const key of ['ppm','mgM3'])assert.ok(Math.abs(a[key]-b[key])<=Math.max(1e-9,Math.abs(a[key])*1e-4),'兼容版偏差超过复核阈值');comparisons.push({dos:a,source:b});}
 assert.equal(comparisons[0].dos.ppm,comparisons[0].source.ppm);assert.equal(comparisons[1].dos.mgM3,.07315891);
 console.log('PASS 原DOS独立运行与源码复核：指定点一致，最大值有约8e-6相对差异；网页采用原DOS结果');
 const cases=[{name:'baseline',input:sample},{name:'cold-cloud-night',input:{...sample,temperature:10,cloud:8,localTime:'2026-11-07T23:00'}},{name:'day-cloud-inversion',input:{...sample,cloud:8,inversion:200,wet:true}},{name:'other-chemical-page',input:{...sample,chemicalId:68}},{name:'ongoing',input:{...sample,release:'ongoing',rateKgMinute:10}}];
 const results=[];for(const item of cases){const result=await native.runModel(item.input);native.verify(result);assert.ok(result.summary.ppm!==null||result.summary.negligible);results.push({name:item.name,result});}
 assert.equal(results[0].result.summary.ppm,17.5);assert.equal(results[0].result.summary.mgM3,20);
 await fs.writeFile('.local/aftox-native-proof.json',JSON.stringify({comparisons,cases:results},null,2));
 console.log('PASS 结构化参数生成原程序协议：昼夜、云型、低温、潮湿、逆温、分页物质和持续释放');
 for(const patch of [{mass:999},{chemicalId:2},{averageMinutes:2},{release:'bad'},{localTime:'2026-02-30T12:00'},{basis:'短'},{cloud:1.5}])await assert.rejects(native.normalize({...sample,...patch}),{status:400});
 const tampered={...results[0].result,artifact:{...results[0].result.artifact,report:'changed'}};assert.throws(()=>native.verify(tampered),{status:422});
 console.log('PASS 液相误用、原菜单保留值、无效日期/单位范围及原报告哈希错误拦截');
 const buoyant=await native.runModel(buoyantSample);assert.equal(buoyant.summary.effectiveHeight,36);assert.equal(buoyant.summary.equilibriumDistance,36);assert.equal(buoyant.summary.mgM3,.41);assert.equal(buoyant.summary.ppm,.36);
 const massOnly=await native.runModel({...buoyantSample,knownMolecularWeight:false});assert.equal(massOnly.summary.ppm,null);assert.equal(massOnly.summary.mgM3,buoyant.summary.mgM3);assert.equal(massOnly.summary.effectiveHeight,36);
 const zeroHeat=await native.runModel({...buoyantSample,stackTemperature:25.01});assert.equal(zeroHeat.summary.effectiveHeight,buoyantSample.stackHeight);assert.equal(zeroHeat.summary.equilibriumDistance,0);
 const lowInversion=await native.runModel({...buoyantSample,inversion:35});assert.equal(lowInversion.summary.effectiveHeight,36);assert.ok(lowInversion.artifact.report.includes('VERTICAL STABILITY PARAMETER IS 6'));
 assert.ok(lowInversion.notes.some(n=>n.includes('10000m')));
 const capped=await native.runModel({...buoyantSample,inversion:50,stackTemperature:500,volumeFlowMinute:6000});assert.equal(capped.summary.effectiveHeight,50);assert.equal(capped.summary.equilibriumDistance,973);
 const finitePlume=await native.runModel({...buoyantSample,release:'finite',durationMinutes:10,elapsedMinutes:10,output:'maximum'});assert.ok(finitePlume.artifact.report.includes('ELAPSED TIME OF EMISSIONS IS 10 MIN'));assert.ok(finitePlume.summary.mgM3!==null||finitePlume.summary.negligible);
 const normalizedBuoyant=await native.normalize(buoyantSample),sourceBuoyant=await compat.runProtocol(native.protocol(normalizedBuoyant));
 assert.deepEqual(native.parseReport(sourceBuoyant.report),buoyant.summary);
 const sourceMassOnly=await compat.runProtocol(native.protocol(await native.normalize({...buoyantSample,knownMolecularWeight:false})));assert.deepEqual(native.parseReport(sourceMassOnly.report),massOnly.summary);
 await fs.writeFile('.local/aftox-buoyant-proof.json',JSON.stringify({buoyant,massOnly,zeroHeat,lowInversion,capped,finitePlume,sourceBuoyant},null,2));
 console.log('PASS 原DOS浮力烟羽与源码独立对照，已知/未知分子量、有限持续最大值、逆温封顶及原整数精度');
 for(const patch of [{release:'instantaneous'},{stackHeight:60,inversion:50},{stackTemperature:20},{volumeFlowMinute:0},{molecularWeight:999},{knownMolecularWeight:'unknown'},{stackHeight:999},{stackTemperature:999}])await assert.rejects(native.normalize({...buoyantSample,...patch}),{status:400});
 const pUnknown=await native.normalize({...buoyantSample,knownMolecularWeight:false});assert.equal(pUnknown.molecularWeight,undefined);assert.equal(pUnknown.chemicalId,undefined);assert.equal(pUnknown.height,undefined);assert.equal(pUnknown.sourceRoughnessCm,3);
 assert.equal((await native.normalize(sample)).sourceType,'gas');
 console.log('PASS 浮力分支错误类型、烟囱高于逆温、低温/零流量/原菜单值拦截，忽略无效残留字段，旧气体输入仍兼容');
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});
 server=await new Promise(resolve=>{const s=createApp(pool,{...config,database,attachmentDir}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login',null,{username:'admin',password});const users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['observer','student'],['outsider','student']]){const user=await req('/users',admin.token,{username,displayName:username,role,password},201);users[username]={id:user.id,...await req('/login',null,{username,password})};}const {teacher:t,student:s,observer:o,outsider:x}=users;
 const saved=await req('/ops/models',s.token,{name:'原DOS课堂复核',model:'aftox-native',input:sample},201);assert.equal(saved.summary.ppm,17.5);
 const list=await req('/ops/models',s.token);assert.equal(list[0].artifact.reportSha256,saved.artifact.reportSha256);
 await req(`/ops/models/${saved.id}/artifacts.zip`,x.token,undefined,403);
 const zip=await JSZip.loadAsync(await req(`/ops/models/${saved.id}/artifacts.zip`,s.token,undefined,200,'GET',true));assert.equal(await zip.file('AFT.DAT').async('string'),saved.artifact.report);assert.equal(await zip.file('SD.DAT').async('string'),saved.artifact.station);
 const doc=await JSZip.loadAsync(await req(`/ops/models/${saved.id}/export.docx`,s.token,undefined,200,'GET',true));assert.ok((await doc.file('word/document.xml').async('string')).includes(saved.artifact.reportSha256));
 const book=new ExcelJS.Workbook();await book.xlsx.load(await req(`/ops/models/${saved.id}/export`,s.token,undefined,200,'GET',true));assert.equal(book.getWorksheet('原程序结果').getCell('B1').value,17.5);
 console.log('PASS 登录后原程序实际计算入库，私有隔离、原文件ZIP、Word来源及Excel原值');
 const legacyId=require('crypto').randomUUID(),legacy={...saved,version:'epa-aftox-4.1-dos-adapter-1.0',input:{...saved.input}};delete legacy.input.sourceType;
 const legacyJson=JSON.stringify(legacy);await pool.execute('INSERT INTO operation_model(id,author_id,name,model,model_version,input_json,output_json) VALUES(?,?,?,?,?,?,?)',[legacyId,s.id,'旧版气体记录复核','aftox-native',legacy.version,JSON.stringify(legacy.input),legacyJson]);
 const legacyDoc=await JSZip.loadAsync(await req(`/ops/models/${legacyId}/export.docx`,s.token,undefined,200,'GET',true));assert.ok((await legacyDoc.file('word/document.xml').async('string')).includes(legacy.version));
 await req(`/ops/models/${legacyId}/artifacts.zip`,s.token,undefined,200,'GET',true);const [legacyRows]=await pool.execute('SELECT output_json,model_version FROM operation_model WHERE id=?',[legacyId]);assert.equal(legacyRows[0].output_json,legacyJson);assert.equal(legacyRows[0].model_version,legacy.version);
 console.log('PASS 1.0旧气体记录可继续只读导出，原输入输出与求解版本未被改写');
 const stackSaved=await req('/ops/models',s.token,{name:'虚构烟囱浮力复核',model:'aftox-native',input:{...buoyantSample,knownMolecularWeight:false}},201);assert.equal(stackSaved.summary.ppm,null);assert.equal(stackSaved.summary.effectiveHeight,36);
 const stackDoc=await JSZip.loadAsync(await req(`/ops/models/${stackSaved.id}/export.docx`,s.token,undefined,200,'GET',true)),stackXml=await stackDoc.file('word/document.xml').async('string');assert.ok(stackXml.includes('有效烟羽高度')&&stackXml.includes('原报告整数')&&stackXml.includes('CONTINUOUS BUOYANT PLUME')&&stackXml.includes('烟囱出口体积流量'));
 const stackBook=new ExcelJS.Workbook();await stackBook.xlsx.load(await req(`/ops/models/${stackSaved.id}/export`,s.token,undefined,200,'GET',true));assert.ok(stackBook.getWorksheet('原程序结果').getSheetValues().some(row=>row?.[1]==='有效烟羽高度(m，原报告整数)'&&row[2]===36));
 await req(`/ops/models/${stackSaved.id}/artifacts.zip`,x.token,undefined,403);
 console.log('PASS 浮力烟羽真实HTTP保存、未知ppm保留为空、中文Word/Excel高度及流量、私有文件隔离');
 const event=await req('/ops/events',t.token,{name:'AFTOX测试',category:'大气泄漏',description:'虚构测试',location:'虚构',occurredAt:new Date().toISOString(),lon:119.3,lat:26},201);
 await req(`/ops/events/${event.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'},{userId:o.id,role:'observer'}]},200,'PUT');
 await req('/ops/models',o.token,{name:'禁止观察写入',model:'aftox-native',eventId:event.id,input:sample},403);
 const shared=await req('/ops/models',s.token,{name:'事件原程序',model:'aftox-native',eventId:event.id,input:sample},201);
 await req(`/ops/models/${shared.id}/artifacts.zip`,o.token,undefined,200,'GET',true);await req(`/ops/models/${shared.id}/artifacts.zip`,x.token,undefined,403);
 const draft=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',title:'AFTOX原程序引用'},201);let training=await req(`/ops/manual/records/${draft.id}`,s.token);assert.equal(training.definition.version,4);
 const {phaseFields}=require('./diffusion-phases.cjs');
 for(const stepId of ['incident','initial-selection','initial-parameters','initial-results']){
  const step=training.definition.steps.find(step=>step.id===stepId),values=Object.fromEntries(phaseFields(step,training.data).map(f=>[f.key,f.required===false?(['model','files','reference'].includes(f.type)?[]:null):f.type==='select'?f.options[0]:f.type==='number'?2:f.type==='datetime'?'2026-11-07T12:00':'AFTOX原程序课堂复核，填写物性、参数及适用边界。']));
  if(stepId==='initial-selection')Object.assign(values,{airModel:'AFTOX',waterModel:'不使用'});
  if(stepId==='initial-results'){values.aftoxNativeRefs=[saved.id,stackSaved.id];await req(`/ops/manual/records/${draft.id}`,s.token,{version:training.version,step:stepId,values:{...values,aftoxNativeRefs:[shared.id]},completeStep:true},403,'PUT');}
  await req(`/ops/manual/records/${draft.id}`,s.token,{version:training.version,step:stepId,values,completeStep:true},200,'PUT');training=await req(`/ops/manual/records/${draft.id}`,s.token);
 }
 assert.deepEqual(training.data['initial-results'].aftoxNativeRefs,[saved.id,stackSaved.id]);
 const role=await req('/ops/admin/access/roles',admin.token,{name:'原模型只读',pages:['models'],menus:['models'],apis:['models.read']},201);await req(`/ops/admin/access/users/${s.id}`,admin.token,{version:0,roleIds:[role.id]},200,'PUT');
 await req('/ops/models',s.token,{name:'受限不得运行',model:'aftox-native',input:sample},403);
 console.log('PASS 事件共享、观察写保护、跨事件下载拦截、正式实训实际引用、个人/事件范围及只读角色');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_aftox_test_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}assert.equal(path.dirname(attachmentDir),path.resolve('.local','aftox-test-files'));await fs.rm(attachmentDir,{recursive:true,force:true});});
