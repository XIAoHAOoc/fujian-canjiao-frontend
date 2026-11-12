const assert=require('assert/strict'),fs=require('fs'),path=require('path'),mysql=require('mysql2/promise'),JSZip=require('jszip');
const {createApp,initializeSchema}=require('./server.cjs');
const {phaseFields,previousPhaseValues}=require('./diffusion-phases.cjs');
const config=JSON.parse(fs.readFileSync('.local/config.json','utf8')),database=`fjcj_manual_test_${Date.now()}_${process.pid}`,attachmentDir=path.resolve('.local/manual-test-files',database),password='Manual-Test-2026!';
const dbOptions={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,timezone:'Z',charset:'utf8mb4'};
let root,pool,server,base;
async function req(url,token,body,expected=200,method=body?'POST':'GET',binary=false){const form=body instanceof FormData;const response=await fetch(base+url,{method,headers:{authorization:`Bearer ${token}`,...(body&&!form?{'Content-Type':'application/json'}:{})},...(body?{body:form?body:JSON.stringify(body)}:{})});const data=binary?Buffer.from(await response.arrayBuffer()):await response.json();assert.equal(response.status,expected,`${method} ${url}: ${JSON.stringify(data).slice(0,700)}`);return data;}
const sample=(fields)=>Object.fromEntries(fields.map(f=>[f.key,f.required===false?(['files','reference','model'].includes(f.type)?[]:null):f.type==='rows'?[sample(f.columns)]:f.type==='select'?f.options[0]:f.type==='multiple'?[f.options[0]]:f.type==='datetime'?'2026-10-27T09:00':f.type==='integer'?60:f.type==='number'?(f.key==='lon'?119.3:f.key==='lat'?26:2):f.key==='project'?'监测项目A':'软件验收资料与操作依据，非实际应急结论']));
function stageSample(step,phase='初期',minutes=60){
 const result=sample(step.fields).stages[0];
 return {...result,phase,frequencies:[{...result.frequencies[0],minutes},{medium:'地表水',decision:'不监测'}]};
}
const stepSample=(step,data)=>step.stagedFrequencies?{phase:'初期',stages:[stageSample(step)]}:sample(phaseFields(step,data||{}));
async function main(){
 root=await mysql.createConnection(dbOptions);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...dbOptions,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database,attachmentDir}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const login=async username=>(await req('/login','',{username,password})).token,admin=await login('admin'),users={};
 for(const [username,role] of [['teacher1','teacher'],['teacher2','teacher'],['student1','student'],['student2','student'],['observer1','student']]){const {id}=await req('/users',admin,{username,role,displayName:username,password},201);users[username]={id,token:await login(username)};}
 const t=users.teacher1,s=users.student1,s2=users.student2,other=users.teacher2;
 const catalog=await req('/ops/manual/catalog',s.token);assert.equal(catalog.length,24);assert.equal(catalog.reduce((n,d)=>n+d.steps.length,0),84);assert.deepEqual(catalog.find(d=>d.id==='notification').steps.map(s=>s.title),['接收信息','内部通知','初次上报','周边通报','事件续报','事件终报']);
 const event=await req('/ops/events',t.token,{name:'手册流程验收事件',category:'软件测试',description:'仅用于软件测试',location:'测试教室',occurredAt:'2026-10-27T08:00:00Z',lon:119.3,lat:26},201);
 await req('/ops/manual/records',s.token,{workflow:'warning',title:'未分配',eventId:event.id},403);
 let e=await req('/ops/events/'+event.id,t.token);await req(`/ops/events/${event.id}/members`,t.token,{version:e.version,members:[{userId:s.id,role:'operator'},{userId:users.observer1.id,role:'observer'}]},200,'PUT');
 await req('/ops/manual/records',users.observer1.token,{workflow:'warning',title:'只读成员',eventId:event.id},403);
 const create=async(workflow,eventId=null,token=s.token)=>(await req('/ops/manual/records',token,{workflow,title:workflow+'软件验收',eventId},201)).id;
 const detail=(id,token=s.token)=>req('/ops/manual/records/'+id,token);
 const save=(r,step,values,completeStep=false,token=s.token,nextStep)=>req('/ops/manual/records/'+r.id,token,{version:r.version,step,values,completeStep,nextStep},200,'PUT');
 let id=await create('warning'),r=await detail(id);
 await req(`/ops/manual/records/${id}`,s.token,{version:r.version,step:'judgment',values:{level:'Ⅰ级',basis:'软件测试',reference:'教学资料'}},409,'PUT');
 await req(`/ops/manual/records/${id}`,s.token,{version:r.version,step:'receive',values:{unexpected:'不能注入未知字段'}},400,'PUT');
 await save(r,'receive',{object:'企业',alarm:'报警记录A',source:'教学材料A'},true);r=await detail(id);assert.equal(r.data.receive.alarm,'报警记录A');assert.deepEqual(r.completed,['receive']);
 await req(`/ops/manual/records/${id}`,s.token,{version:1,step:'receive',values:{object:'企业'}},409,'PUT');
 await req(`/ops/manual/records/${id}`,s2.token,undefined,403);await req(`/ops/manual/records/${id}`,t.token,undefined,403);await req(`/ops/manual/records/${id}/export.docx`,s2.token,undefined,403);await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version},400);
 console.log('PASS 原手册与化工教材24项/84步、初报续报终报顺序、事件成员门禁、个人隐私、必填校验与版本冲突');
 const fill=async(id,token=s.token)=>{let record=await detail(id,token);for(const step of record.definition.steps){await save(record,step.id,stepSample(step,record.data),true,token);record=await detail(id,token);}return record;};
 const navigationId=await create('grading');let navigation=await fill(navigationId);await save(navigation,'initial',navigation.data.initial,false,s.token,'adjust');navigation=await detail(navigationId);assert.equal(navigation.current_step,'adjust');assert.ok(navigation.completed.includes('initial'));
 // All templates must be usable rather than merely listed in navigation.
 for(const d of catalog){const rid=await create(d.id);const record=await fill(rid);const out=await req(`/ops/manual/records/${rid}/submit`,s.token,{version:record.version});assert.equal(out.status,'finished');const persisted=await detail(rid);assert.equal(persisted.status,'finished');assert.ok(persisted.completed.length>0);await req(`/ops/manual/records/${rid}`,s.token,{version:persisted.version,step:d.steps[0].id,values:{}},409,'PUT');}
 console.log('PASS 24项手册/教材表单均可逐步填写、独立保存并完成；已完成成果不能改写');
 const samplingId=await create('tracking-monitoring');let samplingRecord=await fill(samplingId);
 assert.equal(samplingRecord.definition.version,6);
 const samplingData=JSON.parse(JSON.stringify(samplingRecord.data.sampling));
 samplingData.airSamples[0]={...samplingData.airSamples[0],instrument:'课堂采样仪01',endTime:'2026-10-27T10:00',flowBefore:1,flowAfter:1.2,pressure:101.3,humidity:60};
 const badSampling=values=>req(`/ops/manual/records/${samplingId}`,s.token,{version:samplingRecord.version,step:'sampling',values,completeStep:true},400,'PUT');
 await badSampling({...samplingData,airSamples:[{...samplingData.airSamples[0],endTime:'2026-10-27T08:00'}]});
 await badSampling({...samplingData,airSamples:[{...samplingData.airSamples[0],project:'未准备项目'}]});
 await badSampling({...samplingData,airSamples:[{...samplingData.airSamples[0],flowBefore:-1}]});
 await badSampling({...samplingData,airSamples:[samplingData.airSamples[0],samplingData.airSamples[0]]});
 await save(samplingRecord,'sampling',samplingData,true);samplingRecord=await detail(samplingId);
 const laboratory=JSON.parse(JSON.stringify(samplingRecord.data.laboratory));
 await req(`/ops/manual/records/${samplingId}`,s.token,{version:samplingRecord.version,step:'laboratory',completeStep:true,values:{...laboratory,results:[{...laboratory.results[0],sampleId:'未采样的编号'}]}},400,'PUT');
 await req(`/ops/manual/records/${samplingId}`,s.token,{version:samplingRecord.version,step:'laboratory',completeStep:true,values:{...laboratory,results:[laboratory.results[0],laboratory.results[0]]}},400,'PUT');
 laboratory.results[0].value=0;
 await save(samplingRecord,'laboratory',laboratory,true);samplingRecord=await detail(samplingId);
 const samplingWord=await JSZip.loadAsync(await req(`/ops/manual/records/${samplingId}/export.docx`,s.token,undefined,200,'GET',true));
 const samplingXml=await samplingWord.file('word/document.xml').async('string');
 assert.match(samplingXml,/课堂采样仪01/);assert.match(samplingXml,/采样前流量（L\/min）/);assert.match(samplingXml,/101.3/);
 assert.match(samplingXml,/本期采样与分析结果汇总/);
 const {trackingSummary}=require('./tracking-summary.cjs');
 const tracking=trackingSummary(samplingRecord.data);assert.equal(tracking.rows[0].value,0);assert.equal(tracking.rows[0].point,samplingData.airSamples[0].point);assert.equal(tracking.pending.length,0);
 assert.equal(trackingSummary({...samplingRecord.data,laboratory:{results:[]}}).pending.length,1);
 assert.match(tracking.work,/1 个样品编号、1 条样品与项目记录/);
 const originalResult=laboratory.results[0];
 const labResult=(patch,status=400)=>req(`/ops/manual/records/${samplingId}`,s.token,{version:samplingRecord.version,step:'laboratory',completeStep:true,values:{...laboratory,results:[{...originalResult,...patch}]}},status,'PUT');
 await labResult({detectionLimit:null});
 await labResult({compareLimit:'按上限比较',upperLimit:0,standard:'课堂上限'});
 await labResult({compareLimit:'按上限比较',upperLimit:2,standard:''});
 await labResult({resultType:'半定量',estimateType:'范围',rangeLow:4,rangeHigh:2});
 await labResult({resultType:'定性',detection:'未检出',qualitativeLimit:0.02});
 await labResult({resultType:'定性',detection:'未检出',qualitativeLimit:0.02,detectionUnit:'mg/L'},200);
 samplingRecord=await detail(samplingId);
 assert.equal(samplingRecord.data.laboratory.results[0].value,undefined);
 assert.equal(require('./tracking-summary.cjs').trackingSummary(samplingRecord.data).rows[0].resultText,'未检出');
 await labResult({resultType:'半定量',estimateType:'范围',rangeLow:1,rangeHigh:3,unit:'mg/L'},200);
 samplingRecord=await detail(samplingId);
 assert.equal(require('./tracking-summary.cjs').trackingSummary(samplingRecord.data).rows[0].resultText,'1 ～ 3 mg/L');
 await labResult({value:6,unit:'mg/L',detectionLimit:0.01,compareLimit:'按上限比较',upperLimit:2,standard:'课堂上限'},200);
 const evaluatedWord=await JSZip.loadAsync(await req(`/ops/manual/records/${samplingId}/export.docx`,s.token,undefined,200,'GET',true));
 const evaluatedXml=await evaluatedWord.file('word/document.xml').async('string');
 assert.match(evaluatedXml,/超标 2 倍（上限 2 mg\/L，依据 课堂上限）/);assert.match(evaluatedXml,/方法检出限：0.01 mg\/L/);
 console.log('PASS 完整采样现场参数保存与导出，结束时间、准备项目、流量、重复样品及实验室样品关联校验');
 const previousTracking=await detail(samplingId);
 previousTracking.definition.version=3;
 const previousLaboratory=previousTracking.definition.steps.find(x=>x.id==='laboratory');
 previousLaboratory.fields=previousLaboratory.fields.filter(f=>!['componentTotals','dischargePeriods'].includes(f.key));
 const previousColumns=previousLaboratory.fields.find(x=>x.key==='results').columns;
 previousColumns.splice(previousColumns.findIndex(c=>c.key==='statsMode'),1);
 await pool.execute('UPDATE operation_form_record SET definition_json=? WHERE id=?',[JSON.stringify(previousTracking.definition),samplingId]);
 samplingRecord=await detail(samplingId);
 assert.equal(samplingRecord.definition.version,6);
 assert.equal(samplingRecord.data.laboratory.results[0].value,6);
 const waterSample={...samplingData.airSamples[0],point:'课堂污水排口'};
 const waterFields=samplingRecord.definition.steps.find(x=>x.id==='sampling').fields.find(x=>x.key==='waterSamples').columns;
 const waterSamples=['W001','W002'].map(sampleId=>({...Object.fromEntries(waterFields.filter(f=>f.key in waterSample).map(f=>[f.key,waterSample[f.key]])),sampleId}));
 await save(samplingRecord,'sampling',{...samplingData,types:['水质采样'],waterSamples},true);
 samplingRecord=await detail(samplingId);
 const waterStatsMode='纳入污水日均规则试算';
 const statsResults=[
  {...originalResult,sampleId:'W001',value:4,unit:'mg/L',statsMode:waterStatsMode},
  {...originalResult,sampleId:'W002',resultType:'定性',detection:'未检出',qualitativeLimit:0.4,detectionUnit:'mg/L',statsMode:waterStatsMode}
 ];
 await req(`/ops/manual/records/${samplingId}`,s.token,{version:samplingRecord.version,step:'laboratory',completeStep:true,values:{...laboratory,results:[statsResults[0],{...statsResults[1],statsMode:'纳入大气浓度样本均值'}]}},400,'PUT');
 await save(samplingRecord,'laboratory',{...laboratory,results:statsResults},true);
 samplingRecord=await detail(samplingId);
 assert.equal(trackingSummary(samplingRecord.data).statistics.groups[0].mean,2.1);
 const statisticsWord=await JSZip.loadAsync(await req(`/ops/manual/records/${samplingId}/export.docx`,s.token,undefined,200,'GET',true));
 const statisticsXml=await statisticsWord.file('word/document.xml').async('string');
 for(const value of ['监测样本均值与计算明细','2.1 mg/L','0.2 mg/L（方法检出限 0.4 mg/L × ½）','未检出','HJ 91.1—2019'])assert.ok(statisticsXml.includes(value),value);
 console.log('PASS v3 草稿保留原值并补充统计选项、介质规则校验、污水半检出限计算及 Word 可追溯导出');
 const v4Tracking=structuredClone(samplingRecord.definition);
 v4Tracking.version=4;
 const v4Lab=v4Tracking.steps.find(step=>step.id==='laboratory');
 v4Lab.fields=v4Lab.fields.filter(f=>!['componentTotals','dischargePeriods'].includes(f.key));
 await pool.execute('UPDATE operation_form_record SET definition_json=? WHERE id=?',[JSON.stringify(v4Tracking),samplingId]);
 samplingRecord=await detail(samplingId);
 assert.equal(samplingRecord.definition.version,6);
 assert.equal(samplingRecord.data.laboratory.results[0].statsMode,waterStatsMode);
 const projectB='课堂分项 B';
 const groupSamples=[...waterSamples,{...waterSamples[0],project:projectB}];
 const groupContainers=[...samplingData.containers,{...samplingData.containers[0],project:projectB}];
 await save(samplingRecord,'sampling',{...samplingRecord.data.sampling,waterSamples:groupSamples,containers:groupContainers},true);
 samplingRecord=await detail(samplingId);
 const group={sampleId:'W001',name:'虚构类别',basis:'课堂完整清单及质控依据',projects:[{project:statsResults[0].project},{project:projectB}]};
 const incomplete={...samplingRecord.data.laboratory,componentTotals:[group]};
 await req(`/ops/manual/records/${samplingId}`,s.token,{version:samplingRecord.version,step:'laboratory',completeStep:true,values:incomplete},400,'PUT');
 await save(samplingRecord,'laboratory',incomplete,false);
 samplingRecord=await detail(samplingId);
 assert.deepEqual(samplingRecord.data.laboratory.componentTotals,[group]);
 const componentResult={...statsResults[1],sampleId:'W001',project:projectB,statsMode:null};
 await save(samplingRecord,'laboratory',{...samplingRecord.data.laboratory,results:[...statsResults,componentResult]},true);
 samplingRecord=await detail(samplingId);
 assert.equal(trackingSummary(samplingRecord.data).componentTotals.groups[0].resultText,'4 mg/L');
 const componentWord=await JSZip.loadAsync(await req(`/ops/manual/records/${samplingId}/export.docx`,s.token,undefined,200,'GET',true));
 const componentXml=await componentWord.file('word/document.xml').async('string');
 for(const value of ['污水污染物分项汇总','W001 · 虚构类别','课堂完整清单及质控依据','合计结果：4 mg/L','0 mg/L（低于检出限）','0.4 mg/L'])assert.ok(componentXml.includes(value),value);
 assert.ok(!componentXml.includes('[object Object]'));
 console.log('PASS v4 草稿保留均值，污水分项不全可暂存但不能完成，补齐后保存与 Word 导出');
 const v5Tracking=structuredClone(samplingRecord.definition);
 v5Tracking.version=5;
 const v5Lab=v5Tracking.steps.find(step=>step.id==='laboratory');
 v5Lab.fields=v5Lab.fields.filter(f=>f.key!=='dischargePeriods');
 await pool.execute('UPDATE operation_form_record SET definition_json=? WHERE id=?',[JSON.stringify(v5Tracking),samplingId]);
 samplingRecord=await detail(samplingId);
 assert.equal(samplingRecord.definition.version,6);
 assert.deepEqual(samplingRecord.data.laboratory.componentTotals,[group]);
 const trial={sampleId:'W001',project:statsResults[0].project,start:'2026-10-27T08:00',end:'2026-10-27T10:00',volume:500,basis:'课堂排水计量与质控依据'};
 const withDischarge=dischargePeriods=>({...samplingRecord.data.laboratory,dischargePeriods});
 await req(`/ops/manual/records/${samplingId}`,s.token,{version:samplingRecord.version,step:'laboratory',completeStep:true,values:withDischarge([{...trial,end:'2026-10-27T08:59'}])},400,'PUT');
 await save(samplingRecord,'laboratory',withDischarge([trial]),true);
 samplingRecord=await detail(samplingId);
 assert.deepEqual(samplingRecord.data.laboratory.dischargePeriods,[trial]);
 const dischargeWord=await JSZip.loadAsync(await req(`/ops/manual/records/${samplingId}/export.docx`,s.token,undefined,200,'GET',true));
 const dischargeXml=await dischargeWord.file('word/document.xml').async('string');
 for(const value of ['污水排放量与水量加权浓度','纳入时段排放量 2 kg','水量加权浓度 4 mg/L',trial.basis,'4 mg/L × 500 m³ ÷ 1000 = 2 kg'])assert.ok(dischargeXml.includes(value),value);
 console.log('PASS v5 草稿保留分项、排放时段校验、实测水量持久化及排放试算 Word 明细');
 const riskCatalog=require('./risk-catalog.json'),riskInput=key=>({...riskCatalog.find(c=>c.id===key).example,parameterSource:'软件验收虚构参数，仅核对公式与持久化'});
 const savedByType={};
 for(const model of riskCatalog.filter(model=>model.example)){const saved=await req('/ops/models',s.token,{name:model.title+'软件验收',model:model.id,input:riskInput(model.id)},201);assert.equal(saved.category,'risk-source');const list=await req('/ops/models',s.token);assert.deepEqual(list.find(x=>x.id===saved.id).metrics,saved.metrics);await req(`/ops/models/${saved.id}/export`,s2.token,undefined,403);await req(`/ops/models/${saved.id}/export.docx`,s2.token,undefined,403);savedByType[model.id]=saved;}
 const savedRisk=savedByType.richardson,grade=savedByType['risk-grade'];
 const sheetBytes=await req(`/ops/models/${savedRisk.id}/export`,s.token,undefined,200,'GET',true),riskSheetZip=await JSZip.loadAsync(sheetBytes);assert.ok((await riskSheetZip.file('xl/workbook.xml').async('string')).includes('输入及依据'));
 const wordBytes=await req(`/ops/models/${savedRisk.id}/export.docx`,s.token,undefined,200,'GET',true),riskWord=await JSZip.loadAsync(wordBytes),riskXml=await riskWord.file('word/document.xml').async('string');assert.ok(riskXml.includes('理查德森数'));assert.ok(riskXml.includes('不执行SLAB或AFTOX'));assert.ok(riskXml.includes('软件验收虚构参数'));
 assert.ok(riskXml.includes('平坦地形下待核验的候选模型'));
 const flashId=savedByType['flash-evaporation'].id;
 const flashWord=await JSZip.loadAsync(await req(`/ops/models/${flashId}/export.docx`,s.token,undefined,200,'GET',true));
 const flashWorkbook=await JSZip.loadAsync(await req(`/ops/models/${flashId}/export`,s.token,undefined,200,'GET',true));
 for(const xml of [await flashWord.file('word/document.xml').async('string'),await flashWorkbook.file('xl/sharedStrings.xml').async('string')]){
  for(const value of ['已核定的液体泄漏速率','闪蒸蒸气累计质量','闪蒸后尚为液相的质量','F.9','软件验收虚构参数'])assert.ok(xml.includes(value),value);
 }
 assert.equal(grade.metrics.find(m=>m.key==='q').value,10);
 assert.equal(grade.metrics.find(m=>m.key==='potential').value,'IV');
 const gradeWorkbook=await JSZip.loadAsync(await req(`/ops/models/${grade.id}/export`,s.token,undefined,200,'GET',true));
 const shared=await gradeWorkbook.file('xl/sharedStrings.xml').async('string');
 const gradeWord=await JSZip.loadAsync(await req(`/ops/models/${grade.id}/export.docx`,s.token,undefined,200,'GET',true));
 const gradeXml=await gradeWord.file('word/document.xml').async('string');
 for(const output of [shared,gradeXml])for(const value of ['虚构物质 A','最大存在量 12 t','课堂假定 B','综合评价工作等级','一级','地下水','不纳入','软件验收虚构参数'])assert.ok(output.includes(value),value);
 await req('/ops/models',users.observer1.token,{name:'观察成员不可写',model:'gas-leak',input:riskInput('gas-leak'),eventId:event.id},403);
 const eventRisk=await req('/ops/models',s.token,{name:'事件计算',model:'pool-evaporation',input:riskInput('pool-evaporation'),eventId:event.id},201);assert.ok((await req(`/ops/models?eventId=${event.id}`,t.token)).some(m=>m.id===eventRisk.id));await req(`/ops/models/${eventRisk.id}/export.docx`,other.token,undefined,403);
 assert.ok(!(await req('/ops/models',s.token)).some(m=>m.id===eventRisk.id),'个人实验范围不能混入事件计算');
 assert.ok(!(await req(`/ops/models?eventId=${event.id}`,s.token)).some(m=>m.id===savedRisk.id),'事件实验范围不能混入个人计算');
 const poolModel=savedByType['pool-evaporation'];
 const poolWorkbook=await JSZip.loadAsync(await req(`/ops/models/${poolModel.id}/export`,s.token,undefined,200,'GET',true));
 const poolWord=await JSZip.loadAsync(await req(`/ops/models/${poolModel.id}/export.docx`,s.token,undefined,200,'GET',true));
 for(const output of [await poolWorkbook.file('xl/sharedStrings.xml').async('string'),await poolWord.file('word/document.xml').async('string')]){
  for(const value of ['F.12','大气稳定度（表 F.3）','时段结束时剩余液体','软件验收虚构参数'])assert.ok(output.includes(value),value);
 }
 const heatModel=savedByType['pool-heat-evaporation'];
 const heatWorkbook=await JSZip.loadAsync(await req(`/ops/models/${heatModel.id}/export`,s.token,undefined,200,'GET',true));
 const heatWord=await JSZip.loadAsync(await req(`/ops/models/${heatModel.id}/export.docx`,s.token,undefined,200,'GET',true));
 for(const output of [await heatWorkbook.file('xl/sharedStrings.xml').async('string'),await heatWord.file('word/document.xml').async('string')]){
  for(const value of ['F.11','地面热扩散系数','热量蒸发累计质量','全时段平均蒸发速率','尚有剩余液体','软件验收虚构参数'])assert.ok(output.includes(value),value);
 }
 console.log('PASS 七类风险计算真实保存、权限隔离及 Word 和 Excel 导出（含液池热量蒸发）');
 const saveRisk=(model,parameters,scope={},token=s.token)=>req('/ops/models',token,{name:model+'衡算验收',model,input:{...riskInput(model),...parameters},...scope},201);
 const balanceName='三阶段物料衡算验收';
 const balanceInput={originId:flashId,heatId:heatModel.id,massId:poolModel.id,parameterSource:'同一虚构物料。闪蒸、导热和质量蒸发按独立时段核算，余液在围堰单独回收。'};
 const balanceRun=(patch={},status=201,scope={},token=s.token)=>req('/ops/models',token,{name:balanceName,model:'evaporation-balance',input:{...balanceInput,...patch},...scope},status);
 const matchedHeat=await saveRisk('pool-heat-evaporation',{availableMass:24});
 const matchedMass=await saveRisk('pool-evaporation',{availableMass:10});
 await balanceRun({},400); // 30 kg was leaked, 6 kg flashed; a 30 kg starting pool would count 6 kg twice.
 await balanceRun({heatId:matchedHeat.id},400); // The saved 20 kg mass-transfer pool exceeds the earlier stage's remainder.
 await balanceRun({heatId:null,massId:null},400);
 await balanceRun({heatId:flashId},400);
 await balanceRun({heatId:matchedHeat.id,massId:matchedMass.id,vaporMass:1},400);
 await balanceRun({heatId:matchedHeat.id,massId:matchedMass.id},403,{},s2.token);
 await balanceRun({heatId:matchedHeat.id,massId:eventRisk.id},403);
 await balanceRun({heatId:matchedHeat.id,massId:eventRisk.id},403,{eventId:event.id});
 const balance=await balanceRun({heatId:matchedHeat.id,massId:matchedMass.id});
 const value=(run,key)=>run.metrics.find(m=>m.key===key)?.value;
 assert.equal(value(balance,'leakedMass'),30);
 assert.equal(value(balance,'flashMass'),6);
 assert.ok(Math.abs(value(balance,'vaporMass')-21.670369)<0.00001);
 assert.ok(Math.abs(value(balance,'remainingMass')-8.152968532331027)<1e-10);
 assert.ok(Math.abs(value(balance,'vaporMass')+value(balance,'remainingMass')+value(balance,'untrackedMass')-30)<1e-10);
 const nonFlash=await balanceRun({originId:savedByType['liquid-leak'].id,heatId:null,massId:matchedMass.id});
 assert.equal(value(nonFlash,'flashMass'),undefined);
 assert.equal(value(nonFlash,'vaporMass'),value(matchedMass,'mass'));
 const storedBalance=(await req('/ops/models',s.token)).find(m=>m.id===balance.id);
 assert.deepEqual(storedBalance.metrics,balance.metrics);
 assert.deepEqual(storedBalance.input,balance.input);
 await req(`/ops/models/${balance.id}/export.docx`,s2.token,undefined,403);
 const balanceDoc=await JSZip.loadAsync(await req(`/ops/models/${balance.id}/export.docx`,s.token,undefined,200,'GET',true));
 const balanceExcel=await JSZip.loadAsync(await req(`/ops/models/${balance.id}/export`,s.token,undefined,200,'GET',true));
 for(const output of [await balanceDoc.file('word/document.xml').async('string'),await balanceExcel.file('xl/sharedStrings.xml').async('string')]){
  for(const expected of [flashId,matchedHeat.id,matchedMass.id,'所纳入阶段的累计蒸气总量','未转入后续计算的液体合计',balanceInput.parameterSource])assert.ok(output.includes(expected),expected);
 }
 const eventScope={eventId:event.id};
 const eventFlash=await saveRisk('flash-evaporation',{},eventScope,t.token);
 const eventBalance=await balanceRun({originId:eventFlash.id,heatId:null,massId:eventRisk.id},201,eventScope);
 assert.ok((await req(`/ops/models?eventId=${event.id}`,t.token)).some(record=>record.id===eventBalance.id));
 await req(`/ops/models/${eventBalance.id}/export.docx`,other.token,undefined,403);
 console.log('PASS 蒸发阶段物料衡算、重复计量拦截、个人与事件隔离、结果持久化及双格式导出');
 let chemicalId=await create('chemical-scenario',event.id),chemical=await detail(chemicalId);
 const eventGrade=await req('/ops/models',s.token,{name:'事件评价初判',model:'risk-grade',input:riskInput('risk-grade'),eventId:event.id},201);
 const eventHeat=await req('/ops/models',s.token,{name:'事件液池热量蒸发',model:'pool-heat-evaporation',input:riskInput('pool-heat-evaporation'),eventId:event.id},201);
 for(const step of chemical.definition.steps){const values=sample(step.fields);if(step.fields.some(f=>f.key==='models'))values.models=step.id==='source'?[eventHeat.id,eventBalance.id]:[{inventory:eventGrade.id}[step.id]||eventRisk.id];await save(chemical,step.id,values,true);chemical=await detail(chemicalId);}
 await req(`/ops/manual/records/${chemicalId}/submit`,s.token,{version:chemical.version});chemical=await detail(chemicalId);await req(`/ops/manual/records/${chemicalId}/review`,t.token,{version:chemical.version,status:'returned',feedback:'请说明液体到空气源强的转换依据'});chemical=await detail(chemicalId);assert.equal(chemical.status,'returned');await req(`/ops/manual/records/${chemicalId}/submit`,s.token,{version:chemical.version});chemical=await detail(chemicalId);await req(`/ops/manual/records/${chemicalId}/review`,t.token,{version:chemical.version,status:'approved',score:88,feedback:'论证与来源完整，课堂验收通过'});
 const chemicalWord=await JSZip.loadAsync(await req(`/ops/manual/records/${chemicalId}/export.docx`,s.token,undefined,200,'GET',true));const chemicalXml=await chemicalWord.file('word/document.xml').async('string');assert.ok(chemicalXml.includes('化工安全概论'));assert.ok(chemicalXml.includes('课堂验收通过'));assert.ok(chemicalXml.includes('事件计算'));assert.ok(chemicalXml.includes('事件评价初判'));assert.ok(chemicalXml.includes('事件液池热量蒸发'));assert.ok(chemicalXml.includes(eventBalance.id));
 console.log('PASS 化工情景关联真实计算、正式提交/退回/评分和含教材来源的成果导出');
 const recoveryReference=require('./recovery-reference.json');
 const recoveryId=await create('recovery',event.id);
 let recoveryRecord=await detail(recoveryId);
 assert.equal(recoveryRecord.definition.version,2);
 const recoveryStep=stepId=>recoveryRecord.definition.steps.find(step=>step.id===stepId);
 assert.deepEqual(recoveryStep('protection').fields[0].presetRows.items.map(row=>row.action),recoveryReference.protection);
 assert.deepEqual(recoveryStep('aftercare').fields[0].presetRows.items.map(row=>row.action),recoveryReference.aftercare);
 const recoveryAction={action:recoveryReference.protection[1],person:'现场保护小组',time:'2026-10-27T09:00',result:'证据标签 A-01'};
 await save(recoveryRecord,'protection',{actions:[recoveryAction]},true);
 recoveryRecord=await detail(recoveryId);
 await save(recoveryRecord,'cleanup',sample(recoveryStep('cleanup').fields),true);
 recoveryRecord=await detail(recoveryId);
 const uploadFollowUp=async(name)=>{
  const file=new FormData();file.append('file',new Blob([name],{type:'text/plain'}),name+'.txt');
  return (await req(`/ops/manual/records/${recoveryId}/attachments`,s.token,file,201)).id;
 };
 const airReport=await uploadFollowUp('课堂大气跟踪报告'),waterReport=await uploadFollowUp('课堂水体跟踪报告');
 const followUp={monitoredMedia:['大气','水体'],airReport:[airReport],waterReport:[waterReport],
  airPrediction:'随风向变化布置复核点',airAdjustments:'补充下风向监测',
  waterPrediction:'按断面研判迁移',waterAdjustments:'增加下游断面复测'};
 const recoveryPath=`/ops/manual/records/${recoveryId}`;
 await req(recoveryPath,s.token,{version:recoveryRecord.version,step:'tracking',values:{...followUp,waterPrediction:''},completeStep:true},400,'PUT');
 await req(recoveryPath,s.token,{version:recoveryRecord.version,step:'tracking',values:{monitoredMedia:['大气','本情景无需跟踪']},completeStep:true},400,'PUT');
 await req(recoveryPath,s.token,{version:recoveryRecord.version,step:'tracking',values:{monitoredMedia:['本情景无需跟踪']},completeStep:true},400,'PUT');
 await save(recoveryRecord,'tracking',{...followUp,monitoredMedia:['本情景无需跟踪'],noFollowUpBasis:'虚构情景无污染物进入环境'},true);
 recoveryRecord=await detail(recoveryId);
 assert.equal(recoveryRecord.data.tracking.airPrediction,undefined);
 assert.equal(recoveryRecord.data.tracking.waterReport,undefined);
 await save(recoveryRecord,'tracking',followUp,true);
 recoveryRecord=await detail(recoveryId);
 assert.deepEqual(recoveryRecord.data.tracking.airReport,[airReport]);
 assert.deepEqual(recoveryRecord.data.tracking.waterReport,[waterReport]);
 for(const stepId of ['plan','aftercare']){
  const values=stepId==='plan'?sample(recoveryStep(stepId).fields):{actions:[
   {...recoveryAction,action:recoveryReference.aftercare[0]},
   {...recoveryAction,action:'保留实训废物交接清单'}
  ]};
  await save(recoveryRecord,stepId,values,true);
  recoveryRecord=await detail(recoveryId);
 }
 await req(recoveryPath+'/submit',s.token,{version:recoveryRecord.version});
 recoveryRecord=await detail(recoveryId);
 await req(recoveryPath+'/review',t.token,{version:recoveryRecord.version,status:'approved',score:90,feedback:'两类跟踪报告与调整对策对应'});
 const recoveryWord=await JSZip.loadAsync(await req(recoveryPath+'/export.docx',t.token,undefined,200,'GET',true));
 const recoveryXml=await recoveryWord.file('word/document.xml').async('string');
 for(const value of ['保护现场被破坏的设备部件','课堂大气跟踪报告.txt','课堂水体跟踪报告.txt','补充下风向监测','增加下游断面复测','保留实训废物交接清单','两类跟踪报告与调整对策对应'])assert.ok(recoveryXml.includes(value),value);
 const legacyRecoveryId=await create('recovery');
 const legacyRecovery=(await detail(legacyRecoveryId)).definition;
 legacyRecovery.version=1;
 const oldTrackingFields=[
  {key:'air',label:'大气监测情况',type:'long',required:true},{key:'water',label:'水体监测情况',type:'long',required:true},
  {key:'attachments',label:'跟踪监测与评估报告',type:'files',required:false},
  {key:'prediction',label:'污染物迁移预测',type:'long',required:true},{key:'adjustments',label:'调整对策及依据',type:'long',required:true}
 ];
 legacyRecovery.steps.find(step=>step.id==='tracking').fields=oldTrackingFields;
 for(const step of legacyRecovery.steps)for(const field of step.fields)delete field.presetRows;
 await pool.execute('UPDATE operation_form_record SET definition_json=? WHERE id=?',[JSON.stringify(legacyRecovery),legacyRecoveryId]);
 const legacyRecoveryRecord=await fill(legacyRecoveryId);
 assert.equal(legacyRecoveryRecord.definition.version,1);
 assert.equal(legacyRecoveryRecord.data.tracking.prediction,'软件验收资料与操作依据，非实际应急结论');
 assert.equal(legacyRecoveryRecord.data.tracking.monitoredMedia,undefined);
 console.log('PASS 事后恢复分介质上传与研判、无需跟踪校验、原清单、自定义行动、教师评阅与旧版兼容');

 const evaluationId=await create('evaluation');
 let evaluation=await detail(evaluationId);
 const evaluationRows=evaluation.definition.steps[0].fields[0].presetRows.items;
 assert.deepEqual(evaluationRows.map(row=>[row.item,row.content]),recoveryReference.evaluation);
 await save(evaluation,'evaluation',{items:evaluationRows.map(row=>({...row,conclusion:'课堂评估结论',remarks:'证据编号 B-02'}))},true);
 evaluation=await detail(evaluationId);
 const planRows=evaluation.definition.steps[1].fields[0].presetRows.items;
 assert.deepEqual(planRows.map(row=>[row.item,row.content]),recoveryReference.plans);
 await save(evaluation,'plan',{plans:planRows.map(row=>({...row,started:'计划开展',plan:'下一次实训复核'}))},true);
 evaluation=await detail(evaluationId);
 await req(`/ops/manual/records/${evaluationId}/submit`,s.token,{version:evaluation.version});
 const evaluationWord=await JSZip.loadAsync(await req(`/ops/manual/records/${evaluationId}/export.docx`,s.token,undefined,200,'GET',true));
 const evaluationXml=await evaluationWord.file('word/document.xml').async('string');
 for(const value of ['证据编号 B-02','事件发生原因','应急工作是否符合保护公众、环境的总要求','环境风险单位风险防控措施','下一次实训复核'])assert.ok(evaluationXml.includes(value),value);
 const improvementId=await create('improvement');
 const improvement=await detail(improvementId);
 const items=improvement.definition.steps[0].fields[0].presetRows.items;
 assert.deepEqual(items.map(row=>row.item),recoveryReference.improvement);
 const improvementPath=`/ops/manual/records/${improvementId}`;
 await req(improvementPath,s.token,{version:improvement.version,step:'suggestions',values:{items:[{...items[0],started:'计划开展',measure:'复核预警触发'}]},completeStep:true},400,'PUT');
 await save(improvement,'suggestions',{items:[
  {...items[0],started:'计划开展',measure:'复核预警触发',person:'预警组',time:'2026-10-27T09:00'},
  {...items[1],started:'不适用',measure:'课堂场景无对外上报',person:'应被清除',time:'2026-10-27T10:00'}
 ]},true);
 const improvementSaved=await detail(improvementId);
 assert.equal(improvementSaved.data.suggestions.items[1].person,undefined);
 assert.equal(improvementSaved.data.suggestions.items[1].time,undefined);
 console.log('PASS 评估与防控原清单、备注 Word、改进不适用与适用项责任日期校验');

 const diffusionId=await create('diffusion-phases');
 let diffusion=await detail(diffusionId);
 const diffusionPath=`/ops/manual/records/${diffusionId}`;
 const diffusionStep=id=>diffusion.definition.steps.find(step=>step.id===id);
 const saveDiffusion=async(id,values)=>{
  await save(diffusion,id,values||stepSample(diffusionStep(id),diffusion.data),true);
  diffusion=await detail(diffusionId);
 };
 assert.equal(diffusion.definition.version,6);
 assert.equal(diffusion.definition.steps.length,15);
 await saveDiffusion('incident',{...sample(diffusionStep('incident').fields),name:'课堂事故点位',lon:119.31,lat:26.05});
 await req(diffusionPath,s.token,{version:diffusion.version,step:'initial-selection',values:{airModel:'不使用',waterModel:'不使用',basis:'暂不开展模型预测，先完成事故事实核对和源项资料整理。'},completeStep:true},400,'PUT');
 await req(diffusionPath,s.token,{version:diffusion.version,step:'initial-selection',values:{airModel:'AERMOD',waterModel:'不使用',basis:'太短'},completeStep:true},400,'PUT');
 await saveDiffusion('initial-selection',{airModel:'本地高斯烟羽',waterModel:'WASP',basis:'大气采用公开高斯公式复核，水体保留WASP外部结果；依据课堂情景源项和监测资料。'});
 await saveDiffusion('initial-parameters',{source:'初期独立来源',airParameters:'大气课堂输入',waterParameters:'初期 WASP 参数'});
 const savedGas=await req('/ops/models',s.token,{name:'初期高斯课堂结果',model:'gas',input:{rate:1,wind:2,horizontalDiffusion:2,verticalDiffusion:1,background:.01,decayRate:.001}},201);
 assert.equal(savedGas.version,'analytical-1.1');
 assert.equal((await req('/ops/models',s.token)).find(model=>model.id===savedGas.id).modelType,'gas');
 const savedRiver=await req('/ops/models',s.token,{name:'河流范围外峰值课堂结果',model:'river',
  input:{mass:5,velocity:1,diffusion:4,area:20,time:600,background:2,range:100}},201);
 for(const saved of [savedGas,savedRiver]){
  await req(`/ops/models/${saved.id}/export.docx`,s2.token,undefined,403);
  const word=await JSZip.loadAsync(await req(`/ops/models/${saved.id}/export.docx`,s.token,undefined,200,'GET',true));
  const document=await word.file('word/document.xml').async('string');
  for(const value of [saved.id,saved.name,saved.version,'输入参数','计算结果','公式与适用范围','参考来源','剖面抽样数据'])assert.ok(document.includes(value),value);
  const workbookBytes=await req(`/ops/models/${saved.id}/export`,s.token,undefined,200,'GET',true);
  const workbook=new (require('exceljs').Workbook)();await workbook.xlsx.load(workbookBytes);
  const profile=workbook.getWorksheet('diffusion-profile');
  assert.equal(profile.actualRowCount,saved.profile.length+1);
  assert.equal(profile.getCell('A2').value,saved.profile[0].distance);
  assert.equal(profile.getCell('B2').value,saved.profile[0].concentration);
  assert.equal(profile.getCell('B'+profile.actualRowCount).value,saved.profile.at(-1).concentration);
  assert.ok(workbook.getWorksheet('输入及依据').getColumn(2).values.includes(saved.id));
  if(saved.id===savedGas.id){
   assert.ok(document.includes('持续排放速率 Q（g/s）'));
   assert.ok(document.includes('烟羽增量等于总浓度减去所填背景浓度'));
   const parameters=workbook.getWorksheet('输入及依据');
   const decayRow=parameters.getColumn(1).values.indexOf('一阶衰减系数 λ（1/s，可选）');
   assert.equal(parameters.getRow(decayRow).getCell(2).value,.001);
   const grid=workbook.getWorksheet('地面浓度网格');
   assert.equal(grid.actualRowCount,1641);
   assert.equal(grid.getCell('E2').value,saved.grid[0].concentration);
   assert.equal(grid.getCell('C1641').value,saved.grid.at(-1).lon);
  }else{
   assert.ok(document.includes('瞬时释放质量 M（kg）'));
   assert.ok(document.includes('理论峰值是否在绘制距离内'));
   assert.ok(document.includes('否'));
   assert.equal(workbook.getWorksheet('地面浓度网格'),undefined);
   const summary=workbook.getWorksheet('结果摘要');
   const peakRow=summary.getColumn(1).values.indexOf('理论峰值位置');
   assert.equal(summary.getRow(peakRow).getCell(2).value,600);
  }
 }
 console.log('PASS 高斯与河流完整计算书、Excel原值、范围外峰值及导出隔离');
 const contourPath=`/ops/models/${savedGas.id}/contour`;
 const contour=await req(contourPath+'?level=0.05',s.token);
 assert.ok(contour.features.length>0);
 assert.equal(contour.level,.05);
 assert.equal(contour.background,.01);
 const allHigh=await req(contourPath+'?level=0.009',s.token);
 assert.equal(allHigh.features.length,0);
 assert.equal(allHigh.touchesBoundary,true);
 await req(contourPath+'?level=0',s.token,undefined,400);
 await req(contourPath+'?level=0.05&format=kml',s2.token,undefined,403);
 await req(`/ops/models/${grade.id}/contour?level=0.05`,s.token,undefined,422);
 const contourKml=await req(contourPath+'?level=0.05&format=kml',s.token,undefined,200,'GET',true);
 assert.match(contourKml.toString('utf8'),new RegExp(savedGas.id));
 const uploadDiffusion=async(name,content)=>{
  const file=new FormData();file.append('file',new Blob([content]),name);
  return (await req(diffusionPath+'/attachments',s.token,file,201)).id;
 };
 const polygon='<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><name>消防水课堂范围</name><Polygon><outerBoundaryIs><LinearRing><coordinates>119.3,26 119.31,26 119.31,26.01 119.3,26</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>';
 const mapFile=await uploadDiffusion('范围.kml',polygon);
 const contourFile=await uploadDiffusion('高斯等值线-0.05-mg-m3.kml',contourKml);
 const badKml=await uploadDiffusion('破损.kml','not a KML');
 const mapData=await req(diffusionPath+'/geometry/'+mapFile,s.token);
 assert.equal(mapData.features[0].geometry.type,'Polygon');
 assert.equal(mapData.features[0].properties.name,'消防水课堂范围');
 await req(diffusionPath+'/geometry/'+mapFile,s2.token,undefined,403);
 await req(diffusionPath+'/geometry/'+badKml,s.token,undefined,400);
 const contourData=await req(diffusionPath+'/geometry/'+contourFile,s.token);
 assert.deepEqual(contourData.features.map(f=>f.geometry),contour.features.map(f=>f.geometry));
 const results={airResult:'初期高斯结果摘要',airRefs:[savedGas.id],waterResult:'初期外部 WASP 结果',mapFile:[contourFile]};
 const saveResults=(values,status)=>req(diffusionPath,s.token,{version:diffusion.version,step:'initial-results',values,completeStep:true},status,'PUT');
 await saveResults({...results,airRefs:[grade.id]},400);
 await saveResults({...results,waterRefs:[savedGas.id]},400);
 await saveResults({...results,mapFile:[badKml]},400);
 await saveDiffusion('initial-results',results);
 await saveDiffusion('initial-advice');
 assert.deepEqual(previousPhaseValues(diffusionStep('middle-selection'),diffusion.data,diffusion.completed).values,{airModel:'本地高斯烟羽',waterModel:'WASP',basis:'大气采用公开高斯公式复核，水体保留WASP外部结果；依据课堂情景源项和监测资料。'});
 await saveDiffusion('middle-selection',{airModel:'本地高斯烟羽',waterModel:'EFDC',basis:'中期按消防水影响范围复核，水动力结果引用EFDC资料并保留边界条件。'});
 assert.deepEqual(previousPhaseValues(diffusionStep('middle-parameters'),diffusion.data,diffusion.completed).values,{airParameters:'大气课堂输入',meteorologyRefs:[],meteorologyReview:null});
 assert.deepEqual(previousPhaseValues(diffusionStep('middle-results'),diffusion.data,diffusion.completed).values,{airResult:'初期高斯结果摘要',airRefs:[savedGas.id]});
 assert.equal(previousPhaseValues(diffusionStep('middle-advice'),diffusion.data,diffusion.completed),null);
 await saveDiffusion('middle-parameters',{source:'中期独立来源',airParameters:'中期大气输入',waterParameters:'中期 EFDC 参数'});
 await saveDiffusion('middle-results',{...results,waterResult:'中期外部 EFDC 结果'});
 await saveDiffusion('middle-selection',{airModel:'不使用',waterModel:'EFDC',basis:'中期不重复计算大气，水体使用EFDC外部结果，依据现场水质和边界条件资料。'});
 assert.equal(diffusion.data['middle-parameters'].airParameters,undefined);
 assert.equal(diffusion.data['middle-parameters'].meteorologyRefs,undefined);
 assert.equal(diffusion.data['middle-parameters'].meteorologyReview,undefined);
 assert.equal(diffusion.data['middle-results'].airRefs,undefined);
 assert.equal(diffusion.data['middle-results'].mapFile,undefined);
 assert.equal(diffusion.data['middle-results'].waterResult,'中期外部 EFDC 结果');
 assert.ok(!diffusion.completed.includes('middle-results'));
 await saveDiffusion('middle-parameters',{source:'中期独立来源',waterParameters:'中期 EFDC 参数'});
 await saveDiffusion('middle-results',{waterResult:'中期外部 EFDC 结果'});
 await saveDiffusion('middle-pollution',{firewater:'消防水区域由课堂材料划定',mapFile:[mapFile],degree:'中期污染程度摘要'});
 await saveDiffusion('middle-advice');
 await saveDiffusion('late-selection',{airModel:'不使用',waterModel:'EFDC',basis:'后期只跟踪水体恢复趋势，沿用EFDC边界与监测资料，暂不开展大气预测。'});
 await saveDiffusion('late-parameters');
 await saveDiffusion('late-results');
 const workbook=new (require('exceljs').Workbook)();
 const monitoringSheet=workbook.addWorksheet('监测');
 monitoringSheet.addRow(['点位','浓度','单位']);
 monitoringSheet.addRow(['课堂断面',2.5,'mg/L',{formula:'B2*2',result:5}]);
 const monitoringXlsx=await uploadDiffusion('课堂污染监测.xlsx',await workbook.xlsx.writeBuffer());
 const invalidXlsx=await uploadDiffusion('伪造监测.xlsx','not a workbook');
 const workbookPreview=await req(diffusionPath+'/monitoring-workbook/'+monitoringXlsx,s.token);
 assert.equal(workbookPreview.sheets[0].name,'监测');
 assert.deepEqual(workbookPreview.sheets[0].rows[1].cells,['课堂断面','2.5','mg/L','=B2*2']);
 await req(diffusionPath+'/monitoring-workbook/'+monitoringXlsx,s2.token,undefined,403);
 await req(diffusionPath+'/monitoring-workbook/'+invalidXlsx,s.token,undefined,400);
 await req(diffusionPath,s.token,{version:diffusion.version,step:'late-pollution',values:{monitorData:'课堂采样摘要',monitorWorkbook:[mapFile],degree:'后期污染程度'},completeStep:true},400,'PUT');
 await req(diffusionPath,s.token,{version:diffusion.version,step:'late-pollution',values:{monitorData:'课堂采样摘要',monitorWorkbook:[invalidXlsx],degree:'后期污染程度'},completeStep:true},400,'PUT');
 await saveDiffusion('late-pollution',{monitorData:'课堂采样摘要',monitorWorkbook:[monitoringXlsx],degree:'后期污染程度'});
 await saveDiffusion('late-advice');
 await req(diffusionPath+'/submit',s.token,{version:diffusion.version});
 const diffusionWord=await JSZip.loadAsync(await req(diffusionPath+'/export.docx',s.token,undefined,200,'GET',true));
 const diffusionXml=await diffusionWord.file('word/document.xml').async('string');
 for(const value of ['课堂事故点位','初期高斯课堂结果','中期外部 EFDC 结果','高斯等值线-0.05-mg-m3.kml','范围.kml','课堂污染监测.xlsx'])assert.ok(diffusionXml.includes(value),value);
 console.log('PASS 15步扩散推演、按模型沿用、改选清空、等值线生成和附件、KML和Excel预览、文件权限及Word成果');
 const originals=require('./diffusion-scenarios.json');
 for(const scenario of originals.items){
  const seed=await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',title:'原情景实训 '+scenario.name,originalScenario:scenario.id},201);
  const record=await detail(seed.id);
  assert.equal(record.current_step,'incident');assert.deepEqual(record.completed,[]);
  assert.equal(record.status,'draft');assert.equal(record.data.incident.name,scenario.name);
  assert.equal(record.data['initial-selection'].airModel,scenario.modelType);
  assert.ok(record.data['initial-results'].airResult.startsWith(scenario.modelResult));
  assert.ok(record.data['initial-parameters'].source.includes(scenario.material));
  assert.ok(record.definition.source.detail.includes(originals.source));
  const sourceMap=require('./diffusion-scenario-maps.json').items.find(map=>map.id===scenario.id);
  assert.equal(record.data['initial-results'].mapFile.length,1);
  const originalMapId=record.data['initial-results'].mapFile[0];
  const geometry=await req(`/ops/manual/records/${seed.id}/geometry/${originalMapId}`,s.token);
  assert.deepEqual(geometry.features.map(f=>f.geometry),sourceMap.features.map(f=>f.geometry));
  assert.deepEqual(geometry.features.map(f=>f.properties.name),sourceMap.features.map(f=>f.properties.name));
  assert.ok(geometry.features.every(f=>f.properties.data['资料来源'].endsWith('?kind='+sourceMap.kind)));
  await req(`/ops/manual/records/${seed.id}/geometry/${originalMapId}`,s2.token,undefined,403);
  await req(`/ops/manual/records/${seed.id}`,s2.token,undefined,403);
  await req(`/ops/manual/records/${seed.id}/submit`,s.token,{version:record.version},409);
  const xml=await(await JSZip.loadAsync(await req(`/ops/manual/records/${seed.id}/export.docx`,s.token,undefined,200,'GET',true))).file('word/document.xml').async('string');
  assert.ok(xml.includes(scenario.modelType));assert.ok(xml.includes(originals.source));
 }
 await req('/ops/manual/records',s.token,{workflow:'diffusion-phases',title:'不存在情景',originalScenario:'bad-id'},400);
 await req('/ops/manual/records',s.token,{workflow:'recovery',title:'其他实训',originalScenario:originals.items[0].id},400);
 await req('/ops/manual/records',users.observer1.token,{workflow:'diffusion-phases',title:'只读成员',eventId:event.id,originalScenario:originals.items[0].id},403);
 console.log('PASS 原版两种扩散情景的草稿、18组原始图形、来源快照、附件隔离和Word内容');

 const terminationReference=require('./termination-reference.json');
 const terminationId=await create('termination',event.id);
 let terminationRecord=await detail(terminationId);
 const terminationPath=`/ops/manual/records/${terminationId}`;
 const terminationStep=terminationRecord.definition.steps[0];
 const approvedTermination={
  type:terminationReference.waterSourceType,
  waterSourceConditions:[terminationReference.waterSource[1]],
  conditions:'课堂核对取水口风险与连续监测记录',
  decision:'申请终止',
  approvalStatus:'已批准',
  approval:'课堂指挥机构同意，记录编号 YJ-01',
  basis:'课堂应急预案及监测证据',
  actions:[
   {action:terminationReference.actions[1],state:'已完成',person:'现场组',time:'2026-11-06T11:00',result:'课堂撤离清点记录'},
   {action:terminationReference.actions[4],state:'待执行',person:'监测组',time:'2026-11-06T12:00',result:'按计划继续核对水质'}
  ]
 };
 const rejectTermination=values=>req(terminationPath,s.token,{version:terminationRecord.version,step:'conditions',values,completeStep:true},400,'PUT');
 await rejectTermination({...approvedTermination,waterSourceConditions:[terminationReference.none,terminationReference.waterSource[1]]});
 await rejectTermination({...approvedTermination,waterSourceConditions:[terminationReference.none]});
 await rejectTermination({...approvedTermination,waterSourceConditions:[terminationReference.ordinary[0]]});
 await rejectTermination({...approvedTermination,actions:[]});
 const saveTermination=async values=>{
  await save(terminationRecord,'conditions',values,true);
  terminationRecord=await detail(terminationId);
 };
 await saveTermination({...approvedTermination,approvalStatus:'待审批'});
 assert.ok(!('actions' in terminationRecord.data.conditions));
 await saveTermination({...approvedTermination,type:terminationReference.ordinaryType,ordinaryConditions:[terminationReference.none],decision:'继续响应'});
 assert.equal(terminationRecord.data.conditions.decision,'继续响应');
 assert.ok(!('approvalStatus' in terminationRecord.data.conditions));
 assert.ok(!('waterSourceConditions' in terminationRecord.data.conditions));
 await saveTermination(approvedTermination);
 assert.deepEqual(terminationRecord.data.conditions,approvedTermination);
 await req(terminationPath+'/submit',s.token,{version:terminationRecord.version});
 terminationRecord=await detail(terminationId,t.token);
 await req(terminationPath+'/review',t.token,{version:terminationRecord.version,status:'approved',feedback:'核对了终止判断及后续行动'});
 const terminationWord=await JSZip.loadAsync(await req(terminationPath+'/export.docx',s.token,undefined,200,'GET',true));
 const terminationXml=await terminationWord.file('word/document.xml').async('string');
 for(const value of [terminationReference.waterSource[1],terminationReference.actions[1],'YJ-01','待执行','课堂撤离清点记录','核对了终止判断及后续行动'])assert.ok(terminationXml.includes(value),value);
 assert.ok(!terminationXml.includes(terminationReference.none));
 assert.notEqual((await req(`/ops/events/${event.id}`,t.token)).stage,'closed');
 assert.equal(terminationStep.fields.find(f=>f.key==='actions').actionChoices.length,5);
 console.log('PASS 应急终止两类现场情形、互斥与报批分支、行动责任和状态、教师评阅与真实 Word 导出');
 id=await create('monitoring-stop');r=await detail(id);await save(r,'conditions',{type:'突发水环境事件',conditions:'软件测试条件不具备',meets:'不具备',approval:'否',basis:'软件测试依据'},true);r=await detail(id);await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version});r=await detail(id);assert.deepEqual(r.completed,['conditions']);assert.equal(r.data.summary,undefined);
 id=await create('monitoring-stop');r=await detail(id);await save(r,'conditions',{type:'突发水环境事件',conditions:'测试条件具备',meets:'具备',approval:'是',basis:'测试审批材料'},true);r=await detail(id);await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version},400);
 id=await create('disposal');r=await detail(id);await req(`/ops/manual/records/${id}`,s.token,{version:r.version,step:'protection',values:{type:'大气事件',materials:[{name:'测试防护用品'}],risk:'测试'},completeStep:true},400,'PUT');
 assert.equal(r.definition.version,3);
 const protectionTypes=r.definition.steps.find(step=>step.id==='protection').fields.find(field=>field.key==='type').options;
 for(const type of ['火灾爆炸','泄漏','火灾爆炸、泄漏'])assert.ok(protectionTypes.includes(type));
 const protection={type:'泄漏',materials:[{name:'自定义防护装备',usage:'课堂指定说明书第3页：适用条件与穿戴检查，由教师核验',person:'使用人甲'},{name:'防护手套',usage:'课堂资料第5页：型号、材料相容性、使用与更换要求',person:'使用人乙'}],risk:'课堂核查记录，须教师确认'};
 await save(r,'protection',protection,true);r=await detail(id);assert.deepEqual(r.data.protection,protection);
 await req(`/ops/manual/records/${id}`,s2.token,undefined,403);
 const protectionZip=await JSZip.loadAsync(await req(`/ops/manual/records/${id}/export.docx`,s.token,undefined,200,'GET',true));
 const protectionXml=await protectionZip.file('word/document.xml').async('string');
 for(const text of ['泄漏','自定义防护装备','使用人甲','说明书第3页','材料相容性'])assert.ok(protectionXml.includes(text),text);
 const legacyDisposal=structuredClone(r.definition);legacyDisposal.version=1;legacyDisposal.steps.find(step=>step.id==='protection').fields.find(field=>field.key==='type').options=['大气事件','水环境事件','其他事件'];
 await pool.execute('UPDATE operation_form_record SET definition_json=? WHERE id=?',[JSON.stringify(legacyDisposal),id]);r=await detail(id);assert.equal(r.definition.version,1);
 await save(r,'protection',{...protection,type:'大气事件'},true);r=await detail(id);assert.equal(r.data.protection.materials[0].usage,protection.materials[0].usage);
 console.log('PASS 防护原事件类型、逐项说明与使用人保存、Word内容、账号隔离和旧定义兼容');
 const wasteId=await create('disposal');let wasteRecord=await fill(wasteId);
 const wasteRows=['待鉴别','危险废物','非危险废物'].map((classification,index)=>({name:`课堂废物${index}`,classification,basis:`课堂鉴别依据${index}`,measure:`课堂处置措施${index}`,standard:`课堂标准依据${index}`,destination:`课堂接收单位${index}`,evidence:`课堂凭证${index}`}));
 await save(wasteRecord,'waste',{waste:wasteRows},true);wasteRecord=await detail(wasteId);assert.deepEqual(wasteRecord.data.waste.waste,wasteRows);
 const wasteZip=await JSZip.loadAsync(await req(`/ops/manual/records/${wasteId}/export.docx`,s.token,undefined,200,'GET',true));const wasteXml=await wasteZip.file('word/document.xml').async('string');
 for(const row of wasteRows)for(const text of Object.values(row))assert.ok(wasteXml.includes(text),text);
 await req(`/ops/manual/records/${wasteId}/submit`,s.token,{version:wasteRecord.version});wasteRecord=await detail(wasteId);assert.equal(wasteRecord.status,'finished');
 await req(`/ops/manual/records/${wasteId}`,s.token,{version:wasteRecord.version,step:'waste',values:{waste:wasteRows}},409,'PUT');
 console.log('PASS 三类废物逐行保存与Word完整内容、完成后锁定且不能重写');
 const chemicalList=await req('/ops/manual/reference/chemicals?q=71-43-2',s.token);assert.ok(chemicalList.list.some(x=>x.id===648));
 await req('/ops/manual/reference/chemicals','',undefined,401);await req('/ops/manual/reference/chemicals?q=a&q=b',s.token,undefined,400);await req('/ops/manual/reference/chemicals?page=0',s.token,undefined,400);
 await req('/ops/manual/reference/chemicals/bad',s.token,undefined,400);await req('/ops/manual/reference/chemicals/9999999',s.token,undefined,404);
 const sourceChemical=await req('/ops/manual/reference/chemicals/648',s.token),surveyTraits=await req('/ops/manual/reference/traits',s.token);assert.equal(surveyTraits.colors.length,6);assert.equal(surveyTraits.odors.length,14);
 const surveyId=await create('disposal');let surveyRecord=await detail(surveyId);await save(surveyRecord,'protection',sample(surveyRecord.definition.steps[0].fields),true);surveyRecord=await detail(surveyId);
 const surveyStep=surveyRecord.definition.steps.find(step=>step.id==='survey');
 for(const pollutionStatus of surveyStep.fields.find(f=>f.key==='pollutionStatus').options)for(const sourceType of ['固定污染源','流动污染源']){
  const values={...sample(surveyStep.fields),pollutionStatus,sourceType,referenceEvidence:sourceChemical.excerpt+'\n'+surveyTraits.colors[0].conformingSubstance};
  await save(surveyRecord,'survey',values,true);surveyRecord=await detail(surveyId);
  const saved=surveyRecord.data.survey;assert.equal(saved.sourceType,sourceType);assert.equal('fixedLocation' in saved,sourceType==='固定污染源');assert.equal('mobileGoods' in saved,sourceType==='流动污染源');
  const sourceUnknown=pollutionStatus.includes('污染源未知');assert.equal('investigationMode' in saved,sourceUnknown);
  if(sourceUnknown)await req(`/ops/manual/records/${surveyId}`,s.token,{version:surveyRecord.version,step:'survey',values:{...values,technicalMethods:[]},completeStep:true},400,'PUT');
 }
 const surveyZip=await JSZip.loadAsync(await req(`/ops/manual/records/${surveyId}/export.docx`,s.token,undefined,200,'GET',true));const surveyXml=await surveyZip.file('word/document.xml').async('string');for(const value of ['人工排查','运输物品名称','71-43-2','物质条目 648','硝基化合物'])assert.ok(surveyXml.includes(value),value);
 const oldSurveyDefinition=structuredClone(surveyRecord.definition);oldSurveyDefinition.version=2;oldSurveyDefinition.steps.find(step=>step.id==='survey').fields=surveyStep.fields.filter(f=>['pollutionStatus','sourceType','knownPollutants','sourceSurvey','senses','color','odor','verification'].includes(f.key)).map(f=>f.key==='sourceSurvey'?{...f,required:true,label:'污染源现场调查与验证'}:f);
 await pool.execute('UPDATE operation_form_record SET definition_json=? WHERE id=?',[JSON.stringify(oldSurveyDefinition),surveyId]);surveyRecord=await detail(surveyId);assert.equal(surveyRecord.definition.version,2);
 await save(surveyRecord,'survey',sample(surveyRecord.definition.steps.find(step=>step.id==='survey').fields),true);surveyRecord=await detail(surveyId);assert.equal(surveyRecord.data.survey.pollutionStatus,'污染物已知、污染源已知');
 console.log('PASS 原站查询鉴权、八种排查分支、必填与隐藏字段、出处Word留存及旧排查定义兼容');
 console.log('PASS 监测终止条件分支：不具备条件不生成终止总结；具备且批准后必须填写总结；表格逐行校验');
 id=await create('field-report');const fd=new FormData();fd.append('file',new Blob(['测试附件实际落盘'],{type:'text/plain'}),'测试附件.txt');const file=await req(`/ops/manual/records/${id}/attachments`,s.token,fd,201);r=await detail(id);const values=sample(r.definition.steps[0].fields);values.sitePhotos=[file.id];await save(r,'survey',values,true);r=await detail(id);await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version});await req(`/ops/attachments/${file.id}/archive`,s.token,{},409);await req(`/ops/attachments/${file.id}/download`,s2.token,undefined,403);
 const ownFile=await req(`/ops/attachments/${file.id}/download`,s.token,undefined,200,'GET',true);assert.equal(ownFile.toString(),'测试附件实际落盘');
 console.log('PASS 个人实训附件真实上传下载、跨账号隔离、提交后引用保护');
 const privateRecord=await create('field-report',event.id),eventFile=new FormData();eventFile.append('file',new Blob(['正式事件学生私有草稿附件']),'private.txt');const privateAttachment=await req(`/ops/manual/records/${privateRecord}/attachments`,s.token,eventFile,201);
 assert.equal((await req(`/ops/attachments?eventId=${event.id}`,users.observer1.token)).some(x=>x.id===privateAttachment.id),false,'观察成员不可列出其他学生的草稿附件');await req(`/ops/attachments/${privateAttachment.id}/download`,users.observer1.token,undefined,403);assert.ok((await req(`/ops/attachments?eventId=${event.id}`,t.token)).some(x=>x.id===privateAttachment.id));
 console.log('PASS 事件中的个人实训附件同样隔离：同事件观察成员不能列出或下载他人草稿，负责教师可核验');
 id=await create('grading',event.id);r=await fill(id);await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version});r=await detail(id,t.token);assert.equal(r.canReview,true);await req(`/ops/manual/records/${id}/review`,s.token,{version:r.version,status:'approved',feedback:'学生越权'},403);await req(`/ops/manual/records/${id}/review`,other.token,{version:r.version,status:'approved',feedback:'其他教师越权'},403);await req(`/ops/manual/records/${id}/review`,t.token,{version:r.version,status:'approved',score:101,feedback:'分数越界'},400);await req(`/ops/manual/records/${id}/review`,t.token,{version:r.version,status:'returned',feedback:'请补充依据'});r=await detail(id);assert.equal(r.status,'returned');await save(r,'initial',r.data.initial,true);r=await detail(id);await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version});r=await detail(id);await req(`/ops/manual/records/${id}/review`,t.token,{version:r.version,status:'approved',score:88,feedback:'依据完整，软件测试通过'});r=await detail(id);assert.equal(r.score,88);assert.equal(r.status,'approved');assert.equal((await req('/ops/manual/records',other.token)).length,0);
 console.log('PASS 正式实训提交、负责教师退回/复审、0～100评分、其他教师与学生不能越权评阅');
 const initialId=await create('initial-monitoring');let initial=await fill(initialId);
 assert.equal(initial.definition.version,2);
 const initialProject={...initial.data.projects.projects[0],role:'伴生污染物',pollutant:'初判伴生物'};
 await save(initial,'projects',{...initial.data.projects,projects:[...initial.data.projects.projects,initialProject]},true);
 initial=await detail(initialId);assert.equal(initial.data.projects.projects[1].role,'伴生污染物');
 const legacyId=await create('initial-monitoring'),legacy=await detail(legacyId);
 legacy.definition.version=1;legacy.definition.steps.find(x=>x.id==='projects').fields.find(x=>x.key==='projects').columns=legacy.definition.steps.find(x=>x.id==='projects').fields.find(x=>x.key==='projects').columns.filter(x=>x.key!=='role').concat({key:'companion',label:'伴生污染物',type:'text',required:false});
 await pool.execute('UPDATE operation_form_record SET definition_json=? WHERE id=?',[JSON.stringify(legacy.definition),legacyId]);
 const filledLegacy=await fill(legacyId);assert.equal(filledLegacy.definition.version,1);assert.equal(filledLegacy.data.projects.projects[0].companion,null);assert.ok(!('role' in filledLegacy.data.projects.projects[0]));
 id=await create('monitoring-plan',event.id);r=await detail(id);assert.equal(r.definition.version,5);
 const version3=JSON.parse(JSON.stringify(r.definition));version3.version=3;
 version3.steps[0].fields=version3.steps[0].fields.filter(f=>!['layoutCircles','layoutLines'].includes(f.key));
 const oldFrequency={id:'frequency',title:'监测频次',fields:[
  {key:'phase',label:'事故阶段',type:'select',required:true,options:['初期','中期','后期']},
  {key:'frequencies',label:'环境对象与监测频次',type:'rows',required:true,columns:[
   {key:'medium',label:'环境对象',type:'select',required:true,options:['大气','地表水']},
   {key:'minutes',label:'监测间隔',type:'integer',required:true,min:1},
   {key:'basis',label:'频次依据',type:'long',required:true}
  ]}
 ]};
 version3.steps[1]=oldFrequency;
 const sites=[{kind:'事故点',name:'验收事故坐标',medium:'大气',lon:119.3,lat:26},{kind:'敏感点',name:'验收敏感点',medium:'地表水',lon:119.31,lat:26.01}];
 await pool.execute('UPDATE operation_form_record SET definition_json=?,data_json=? WHERE id=?',[JSON.stringify(version3),JSON.stringify({points:{layoutSites:sites}}),id]);
 r=await detail(id);assert.equal(r.definition.version,5);assert.deepEqual(r.data.points.layoutSites,sites);
 const circles=[{name:'验收圆形',medium:'大气',lon:119.3,lat:26,radius:320.5}];
 const vertices=[{lon:119.3,lat:26},{lon:119.31,lat:26.01},{lon:119.32,lat:26.02}];
 const lines=[{name:'验收测线',medium:'地表水',vertices}];
 const imageBytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
 const imageUpload=new FormData();imageUpload.append('file',new Blob([imageBytes],{type:'image/png'}),'布点图.png');
 const imageAttachment=await req(`/ops/manual/records/${id}/attachments`,s.token,imageUpload,201);
 const jpegBytes=fs.readFileSync('next/public/vendors/Cesium/Assets/Textures/waterNormalsSmall.jpg');
 const jpegUpload=new FormData();jpegUpload.append('file',new Blob([jpegBytes],{type:'image/jpeg'}),'布点附图.jpg');
 const jpegAttachment=await req(`/ops/manual/records/${id}/attachments`,s.token,jpegUpload,201);
 const unselectedUpload=new FormData();unselectedUpload.append('file',new Blob([imageBytes]),'未选布点图.png');
 await req(`/ops/manual/records/${id}/attachments`,s.token,unselectedUpload,201);
 const [airPoint]=sample(r.definition.steps[0].fields).points;
 const layoutValues={points:[airPoint,{...airPoint,medium:'地表水',name:'仅供另一期采用的水点'}],layout:[imageAttachment.id,jpegAttachment.id],layoutSites:sites,layoutWeather:[{direction:0,speed:0.2}],layoutCircles:circles,layoutLines:lines};
 const updateLayout=values=>req(`/ops/manual/records/${id}`,s.token,{version:r.version,step:'points',values},400,'PUT');
 await updateLayout({...layoutValues,layoutWeather:[{speed:0.2}]});
 await updateLayout({...layoutValues,layoutWeather:[{direction:361,speed:0.2}]});
 await updateLayout({...layoutValues,layoutSites:[{...sites[0],lat:90}]});
 await updateLayout({...layoutValues,layoutCircles:[{...circles[0],radius:0}]});
 await updateLayout({...layoutValues,layoutLines:[{...lines[0],vertices:vertices.slice(0,1)}]});
 await updateLayout({...layoutValues,layoutLines:[{...lines[0],vertices:[vertices[0],vertices[0]]}]});
 await save(r,'points',layoutValues,true);r=await detail(id);
 assert.deepEqual(r.data.points.layoutSites,sites);assert.equal(r.data.points.layoutWeather[0].direction,0);assert.equal(r.data.points.layoutWeather[0].speed,0.2);
 assert.deepEqual(r.data.points.layoutCircles,circles);assert.deepEqual(r.data.points.layoutLines,lines);
 const frequencyStep=r.definition.steps[1];
 const initialStage=stageSample(frequencyStep,'初期',60),middleStage=stageSample(frequencyStep,'中期',120);
 initialStage.frequencies[1]={medium:'地表水',decision:'监测',minutes:60,basis:'初期需要水环境监测'};
 const staged={phase:'中期',stages:[initialStage,middleStage,stageSample(frequencyStep,'后期',1440)]};
 const invalidSchedule=(values,completeStep)=>req(`/ops/manual/records/${id}`,s.token,{version:r.version,step:'frequency',values,completeStep},400,'PUT');
 await invalidSchedule({phase:'后期',stages:staged.stages.slice(0,2)},true);
 await invalidSchedule({phase:'初期',stages:[initialStage,initialStage]},false);
 await invalidSchedule({phase:'中期',stages:[{...middleStage,frequencies:[middleStage.frequencies[0]]}]},true);
 await save(r,'frequency',staged,true);r=await detail(id);
 assert.equal(r.data.frequency.stages[0].frequencies[1].decision,'监测');
 assert.equal(r.data.frequency.stages[1].frequencies[1].decision,'不监测');
 assert.equal(r.data.frequency.stages[2].frequencies[0].minutes,1440);
 const methodKind='scjx-monitoring-substances-way';
 const customMethod={title:'课堂检测方法',data:{monitoringProject:'监测项目A',monitoringWay:'课堂自定义方法',reference:'课堂标准2026'},published:false};
 await req(`/ops/records/${methodKind}`,s.token,customMethod,403);
 const localMethod=await req(`/ops/records/${methodKind}`,t.token,customMethod,201);
 assert.ok(!(await req(`/ops/records?kind=${methodKind}`,s.token)).some(row=>row.id===localMethod.id));
 await req(`/ops/records/${localMethod.id}`,t.token,{...customMethod,published:true,version:1},200,'PUT');
 const localCandidates=require('./monitoring-reference.cjs').methodCandidates('监测项目A',await req(`/ops/records?kind=${methodKind}`,s.token));
 const chosenMethod=localCandidates.find(row=>row.id===localMethod.id);assert.equal(chosenMethod.reference,'课堂标准2026');
 for(const step of r.definition.steps.slice(2)){
  const values=stepSample(step);
  if(step.id==='methods')values.methods=[{project:'监测项目A',method:chosenMethod.method,reference:chosenMethod.reference}];
  await save(r,step.id,values,true);r=await detail(id);
 }
 const mainProject={...r.data.projects.projects[0],role:'主要污染物',pollutant:'主要污染物甲'},companionProject={...mainProject,role:'伴生污染物',pollutant:'伴生污染物乙'};
 const withProjects=(...projects)=>({...r.data.projects,projects});
 await req(`/ops/manual/records/${id}`,s.token,{version:r.version,step:'projects',values:withProjects({...mainProject,role:'无效类别'})},400,'PUT');
 await save(r,'projects',withProjects(mainProject,{...companionProject,unit:'冲突单位'}),true);r=await detail(id);
 assert.match((await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version},400)).message,/单位/);
 await save(r,'projects',withProjects(mainProject,companionProject),true);r=await detail(id);
 await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version});r=await detail(id);
 const planWord=await JSZip.loadAsync(await req(`/ops/manual/records/${id}/export.docx`,s.token,undefined,200,'GET',true));
 const planXml=await planWord.file('word/document.xml').async('string');assert.match(planXml,/污染物类别/);assert.match(planXml,/主要污染物甲/);assert.match(planXml,/伴生污染物乙/);
 assert.match(planXml,/验收事故坐标/);assert.match(planXml,/验收敏感点/);assert.match(planXml,/大气智能布点气象记录/);
 assert.match(planXml,/验收圆形/);assert.match(planXml,/验收测线/);assert.match(planXml,/119.32, 26.02/);
 assert.ok(planXml.includes(require('./monitoring-layout.cjs').lineDistance(vertices).toFixed(2)));
 assert.match(planXml,/事故初期/);assert.match(planXml,/事故中期（本方案采用）/);assert.match(planXml,/初期需要水环境监测/);assert.match(planXml,/事故后期/);
 const finalPlanXml=planXml.split('应急监测方案成果')[1].split('编制过程与记录')[0];
 assert.match(finalPlanXml,/w:drawing/);assert.match(finalPlanXml,/布点图.png/);assert.ok(!planXml.includes('未选布点图.png'));
 assert.deepEqual(await planWord.file('word/media/image1.png').async('nodebuffer'),imageBytes);
 assert.deepEqual(await planWord.file('word/media/image2.jpeg').async('nodebuffer'),jpegBytes);
 assert.equal(Object.keys(planWord.files).filter(name=>/^word\/media\/image/.test(name)).length,2);
 for(const extent of planXml.matchAll(/<wp:extent cx="(\d+)" cy="(\d+)"/g)){
  assert.ok(Number(extent[1])<=624*9525);assert.ok(Number(extent[2])<=650*9525);
 }
 assert.match(await planWord.file('word/_rels/document.xml.rels').async('string'),/media\/image1.png/);
 await req(`/ops/manual/records/${id}/export.docx`,s2.token,undefined,403);
 fs.writeFileSync(path.join(attachmentDir,imageAttachment.id),Buffer.from('corrupted'));
 await req(`/ops/manual/records/${id}/export.docx`,s.token,undefined,409);
 fs.writeFileSync(path.join(attachmentDir,imageAttachment.id),imageBytes);
 assert.match(finalPlanXml,/二、监测内容/);assert.match(finalPlanXml,/120 分钟 \/ 次/);assert.match(finalPlanXml,/主要污染物甲/);assert.match(finalPlanXml,/伴生污染物乙/);
 assert.match(finalPlanXml,/课堂自定义方法/);assert.match(finalPlanXml,/课堂标准2026/);
 assert.ok(!finalPlanXml.includes('仅供另一期采用的水点'));assert.ok(!finalPlanXml.includes('待填写'));
 console.log('PASS Word 方案正文自动合并污染物来源、点位、方法与频次，只包含采用阶段的点位');
 await req(`/ops/manual/records/${id}/review`,t.token,{version:r.version,status:'approved',feedback:'方案软件验收通过'});r=await detail(id);const applied=await req(`/ops/manual/records/${id}/apply-plan`,t.token,{version:r.version});assert.equal(applied.count,1);const points=await req(`/ops/events/${event.id}/points`,t.token);assert.equal(points.length,1);assert.equal(points[0].lon,119.3);assert.equal(points[0].lat,26);assert.equal(points[0].frequency_minutes,120);assert.equal(points[0].parameter_name,'监测项目A');assert.equal(points[0].plan_status,'draft');r=await detail(id);await req(`/ops/manual/records/${id}/apply-plan`,t.token,{version:r.version});assert.equal((await req(`/ops/events/${event.id}/points`,t.token)).length,1);
 console.log('PASS 三期独立存储和导出，重复或缺项校验，只写入方案选中阶段的频次，停测介质点位保留在草稿');
 console.log('PASS 布点事故点、敏感点、气象、圆形和多段测线的校验、草稿兼容、持久化与 Word 导出；辅助图形不作为业务监测点生成');
 console.log('PASS 初判与布点方案区分主要和伴生项目，兼容旧初判，方案导出保留来源，单位冲突拦截，重复项目与重复应用均不重复生成业务点位');
 let limitsId=await create('monitoring-plan'),limits=await fill(limitsId);const longMethod={methods:[{...limits.data.methods.methods[0],method:'测'.repeat(299),reference:'软件测试依据'}]};await save(limits,'methods',longMethod,true);limits=await detail(limitsId);await req(`/ops/manual/records/${limitsId}/submit`,s.token,{version:limits.version},400);limits=await detail(limitsId);await save(limits,'methods',{methods:[{...limits.data.methods.methods[0],method:'测试方法',reference:'软件测试依据'}]},true);limits=await detail(limitsId);const manyPoints=Array.from({length:6},(_,i)=>({...limits.data.points.points[0],name:'软件测试点'+i}));await save(limits,'points',{...limits.data.points,points:manyPoints},true);limits=await detail(limitsId);const manyProjects=Array.from({length:100},(_,i)=>({...limits.data.projects.projects[0],project:'测试项目'+i}));for(const step of limits.definition.steps.slice(1)){let v=limits.data[step.id];if(step.id==='projects')v={...v,projects:manyProjects};if(step.id==='methods')v={methods:manyProjects.map(p=>({project:p.project,method:'测试方法',reference:'软件测试依据'}))};await save(limits,step.id,v,true);limits=await detail(limitsId);}await req(`/ops/manual/records/${limitsId}/submit`,s.token,{version:limits.version},400);
 console.log('PASS 方案方法长度及500组合上限在提交前校验，避免审核锁定后无法应用');
 const p=points[0];await req(`/ops/points/${p.id}/approve`,t.token,{reason:'软件测试审核点位'});
 const at=new Date(Date.now()-60000).toISOString(),m=(await req(`/ops/points/${p.id}/measurements`,s.token,{value:10,measuredAt:at,source:'测试监测设备'},201)).id;
 let measurements=await req(`/ops/events/${event.id}/measurements`,s.token),measurement=measurements.find(x=>x.id===m);
 await req(`/ops/measurements/${m}`,users.observer1.token,{version:measurement.version,value:11,measuredAt:at,source:'测试设备',reason:'观察成员不能写'},403,'PUT');
 await req(`/ops/measurements/${m}`,s.token,{version:measurement.version,value:11,measuredAt:at,source:'测试监测设备',reason:'纠正录入值'},200,'PUT');
 await req(`/ops/measurements/${m}/review`,t.token,{version:measurement.version,quality:'accepted',reason:'不可审核旧版本'},409);
 await req(`/ops/measurements/${m}/review`,t.token,{quality:'accepted',reason:'缺版本不可审核'},409);
 await req(`/ops/measurements/${m}`,s.token,{version:measurement.version,value:12,measuredAt:at,source:'测试设备',reason:'旧版本不能覆盖'},409,'PUT');
 measurement=(await req(`/ops/events/${event.id}/measurements`,s.token)).find(x=>x.id===m);await req(`/ops/measurements/${m}/review`,t.token,{version:measurement.version,quality:'accepted',reason:'软件验收质控'});
 measurement=(await req(`/ops/events/${event.id}/measurements`,s.token)).find(x=>x.id===m);await req(`/ops/measurements/${m}`,s.token,{version:measurement.version,value:12,measuredAt:at,source:'测试设备',reason:'已审核后作者不能修改'},403,'PUT');await req(`/ops/measurements/${m}`,t.token,{version:measurement.version,value:12,measuredAt:at,source:'测试设备',reason:'负责人修订'},200,'PUT');
 assert.equal((await req(`/ops/events/${event.id}/monitoring-summary`,t.token))[0].count,0);
 const xlsx=await req(`/ops/events/${event.id}/measurements.xlsx?ids=${m}`,t.token,undefined,200,'GET',true);assert.ok((await JSZip.loadAsync(xlsx)).file('xl/worksheets/sheet1.xml'));
 measurement=(await req(`/ops/events/${event.id}/measurements`,s.token)).find(x=>x.id===m);await req(`/ops/events/${event.id}/measurements/withdraw`,t.token,{reason:'软件验收批量撤回回滚',items:[{id:m,version:measurement.version},{id:'00000000-0000-0000-0000-000000000000',version:1}]},409);assert.equal((await req(`/ops/events/${event.id}/measurements`,t.token)).length,1);
 await req(`/ops/events/${event.id}/measurements/withdraw`,t.token,{reason:'软件验收撤回',items:[{id:m,version:measurement.version}]});assert.equal((await req(`/ops/events/${event.id}/measurements`,t.token)).length,0);const [[stored]]=await pool.query('SELECT voided,value FROM operation_measurement WHERE id=?',[m]);assert.equal(stored.voided,1);assert.equal(stored.value,12);
 console.log('PASS 历史数据修订、旧版本冲突、审核后修改权限、重新质控排除统计、选择导出、批量撤回事务和原值保留');
 await pool.execute('UPDATE operation_point SET upper_limit=5 WHERE id=?',[p.id]);const exceed=[];for(const value of [20,30]){const result=await req(`/ops/points/${p.id}/measurements`,s.token,{value,measuredAt:at,source:'超限修订测试'},201);exceed.push(result.id);await req(`/ops/measurements/${result.id}/review`,t.token,{version:1,quality:'accepted',reason:'软件验收超限质控'});}let high=(await req(`/ops/events/${event.id}/measurements`,t.token)).find(x=>x.id===exceed[1]);await req(`/ops/events/${event.id}/measurements/withdraw`,t.token,{reason:'撤回最新超限，仍保留之前超限',items:[{id:high.id,version:high.version}]});let activeAlerts=(await req(`/ops/events/${event.id}/alerts`,t.token)).filter(a=>a.status!=='resolved');assert.equal(activeAlerts.length,1);assert.equal(activeAlerts[0].measurement_id,exceed[0]);
 console.log('PASS 撤回最新超限数据后仍保持其他已质控超限记录的预警');
 id=await create('monitoring-summary',event.id);r=await fill(id);await req(`/ops/manual/records/${id}/submit`,s.token,{version:r.version});r=await detail(id);await req(`/ops/manual/records/${id}/review`,t.token,{version:r.version,status:'approved',feedback:'总结软件验收通过'});r=await detail(id);const linked=await req(`/ops/manual/records/${id}/to-report`,t.token,{version:r.version});const reports=await req(`/ops/events/${event.id}/reports`,t.token);assert.equal(reports.find(x=>x.id===linked.id).status,'approved');assert.equal(reports.find(x=>x.id===linked.id).kind,'summary');
 const docx=await req(`/ops/manual/records/${id}/export.docx`,s.token,undefined,200,'GET',true);assert.equal(docx.slice(0,2).toString(),'PK');const zip=await JSZip.loadAsync(docx);const xml=await zip.file('word/document.xml').async('string');assert.ok(xml.includes('应急监测工作开展情况'));assert.ok(xml.includes('总结软件验收通过'));assert.ok(zip.file('[Content_Types].xml'));const oldDocx=await req(`/ops/reports/${linked.id}/export.docx`,s.token,undefined,200,'GET',true);assert.ok((await JSZip.loadAsync(oldDocx)).file('word/styles.xml'));
 fs.writeFileSync('.local/manual-export-verification.docx',docx);
 console.log('PASS 已审核手册报告归入真实事件报告；新旧报告均可导出真正DOCX，含章节、状态及反馈');
 // The event closure rule applies to the new records too.
 id=await create('warning',event.id);r=await detail(id);await pool.execute("UPDATE operation_event SET stage='closed' WHERE id=?",[event.id]);await req(`/ops/manual/records/${id}`,s.token,{version:r.version,step:'receive',values:{object:'企业'}},409,'PUT');
 console.log('PASS 事件结案后手册实训同样不可写入');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}if(fs.existsSync(attachmentDir)){assert.equal(path.dirname(attachmentDir),path.resolve('.local/manual-test-files'));for(const name of fs.readdirSync(attachmentDir)){assert.match(name,/^[0-9a-f-]{36}$/);fs.unlinkSync(path.join(attachmentDir,name));}fs.rmdirSync(attachmentDir);}});
