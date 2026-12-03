const assert = require('assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const pathUtil = require('node:path');
const mysql = require('mysql2/promise');
const ExcelJS = require('exceljs');
const { createApp, initializeSchema } = require('./server.cjs');
const { run, preset, parameterPreset } = require('./event-diffusion.cjs');
const config = require('../.local/config.json');
const database = `fjcj_teaching_diffusion_test_${Date.now()}_${process.pid}`;
const password = 'Teaching-Diffusion-Test-2026!';
const options = { host:'127.0.0.1', port:config.dbPort, user:'root', password:config.dbPassword, charset:'utf8mb4', timezone:'Z' };
const labPath = '/ops/teaching/diffusion';
let root, pool, server, base, mediaRoot;

async function req(path, token, body, status=200, method=body ? 'POST' : 'GET') {
  const response = await fetch(base+path, {
    method,
    headers: {...(token ? { authorization:`Bearer ${token}` } : {}), ...(body ? { 'content-type':'application/json' } : {})},
    ...(body ? { body:JSON.stringify(body) } : {})
  });
  const data = await response.json();
  assert.equal(response.status, status, `${path}: ${JSON.stringify(data).slice(0, 400)}`);
  return data;
}

async function main() {
  root = await mysql.createConnection(options);
  await root.query(`CREATE DATABASE ${database}`);
  pool = mysql.createPool({...options, database});
  await initializeSchema(pool, {...config, database, adminPassword:password});
  await initializeSchema(pool, {...config, database, adminPassword:password});
  mediaRoot = await fs.mkdtemp(pathUtil.join(os.tmpdir(),'fjcj-diffusion-media-'));
  const service = createApp(pool, {...config,database,teachingMediaRoot:mediaRoot,origins:['http://127.0.0.1:8080']});
  server = await new Promise(resolve => { const s = service.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}/local-api`;
  const admin = (await req('/login', null, {username:'admin', password})).token;
  const accounts = {};
  for (const [username, role] of [['teacher','teacher'], ['colleague','teacher'], ['student','student'], ['peer','student'], ['other','student']]) {
    accounts[username] = await req('/users', admin, {username, role, displayName:username, password}, 201);
    accounts[username].token = (await req('/login', null, {username, password})).token;
  }
  const {teacher:{token:t}, student:{token:s, id:studentId}, peer:{token:p}, other:{token:o}} = accounts;
  // Different events can hold their event locks together and insert into the same empty lab index.
  const parallelRuns = [];
  for (const index of [1,2,3,4,5,6,7,8]) {
    const trial = await req(`${labPath}/lesson-pack`,t,{
      name:`并行初次计算 ${index}`,scenarioId:'qingwan-river',openStages:'initial'
    },201);
    await req(`/ops/events/${trial.id}/members/students`,t,{version:1,studentIds:[studentId]});
    const {configs:[phase]} = await req(`${labPath}/available?eventId=${trial.id}`,s);
    const path = `${labPath}/${phase.id}`;
    const detail = await req(path,s);
    parallelRuns.push({path,eventId:trial.id,configVersion:detail.config.version});
  }
  const firstRuns = await Promise.all(parallelRuns.map(({path,configVersion})=>
    req(`${path}/run`,s,{version:0,configVersion,parameters:{}})));
  for (const [index,{lab}] of firstRuns.entries()) {
    assert.equal(lab.eventId,parallelRuns[index].eventId);
    assert.equal(lab.version,1);
  }
  assert.equal(new Set(firstRuns.map(({lab})=>lab.id)).size,parallelRuns.length);

  const classroom = {name:'烟羽和布点样课验收',scenarioId:'ach-hcn'};
  assert.deepEqual((await req(`${labPath}/available`,s)).lessonPacks,[]);
  await req(`${labPath}/lesson-pack`,s,classroom,403);
  const generated = await req(`${labPath}/lesson-pack`,t,classroom,201);
  assert.equal((await req(`${labPath}/lesson-pack`,t,classroom)).id,generated.id);
  await req(`${labPath}/available?eventId=${generated.id}`,s,undefined,403);
  const sampleSetup = `${labPath}/setup?eventId=${generated.id}&scenarioId=${classroom.scenarioId}&phase=initial`;
  assert.deepEqual((await req(sampleSetup,t)).progress,{notStarted:0,draft:0,submitted:0,returned:0,reviewed:0});
  await req(`/ops/events/${generated.id}/members`,t,{version:1,members:[{userId:studentId,role:'operator'}]},200,'PUT');
  const {configs:prepared} = await req(`${labPath}/available?eventId=${generated.id}`,s);
  assert.deepEqual(prepared.map(item=>item.phase),['initial','middle','late']);
  const initialSampleEvent = await req(`/ops/events/${generated.id}`,s);
  const samplePoints = await req(`/ops/events/${generated.id}/points`,s);
  const historical = await req(`/ops/events/${generated.id}/measurements`,s);
  assert.equal(samplePoints.length,2);
  assert.equal(historical.length,6);
  assert.ok(historical.every(sample=>sample.quality==='accepted'));
  assert.deepEqual(new Set(historical.map(sample=>sample.point_id)),new Set(samplePoints.map(point=>point.id)));
  await req(`/ops/events/${generated.id}/measurements`,p,undefined,403);
  const sampleDetails = [];
  for (const [index,minutes] of [8,20,45].entries()) {
    const preparedDetail = await req(`${labPath}/${prepared[index].id}`,s);
    const {required,instruction,monitoring,referencePoints} = preparedDetail.config.config;
    assert.equal(monitoring.length,2);
    const monitoringQuery = `${labPath}/${prepared[index].id}/monitoring?eventId=${generated.id}`;
    const reference = await req(monitoringQuery,s);
    await req(monitoringQuery,p,undefined,403);
    await req(`${labPath}/${prepared[index].id}/monitoring?eventId=foreign`,s,undefined,404);
    assert.equal(reference.phase,prepared[index].phase);
    assert.deepEqual(reference.records,monitoring);
    assert.deepEqual(reference.points,referencePoints);
    assert.equal(reference.baselines.length,index*2);
    assert.ok(reference.records.every(item=>item.quality==='accepted' && item.pointId && Number.isFinite(item.lon)));
    assert.equal(required.includes('monitoringComparison'),index>0);
    assert.deepEqual(new Set(referencePoints.map(item=>item.id)),new Set(samplePoints.map(point=>point.id)));
    assert.ok(referencePoints.every(point=>point.unit==='mg/m³' && point.frequencyMinutes===30));
    assert.deepEqual(new Set(monitoring.map(item=>item.point)),new Set(samplePoints.map(point=>point.name)));
    assert.ok(monitoring.every(item=>item.source.includes(['事故初期','事故中期','事故后期'][index]) &&
      item.source.includes('虚构教学') && item.unit==='mg/m³' &&
      Date.parse(item.measuredAt)-Date.parse(initialSampleEvent.occurred_at)===minutes*60000));
    assert.match(instruction,/第三版第7\.3\.1节/);
    assert.ok(required.includes('monitoring'));
    assert.equal(required.includes('reading'),index===0);
    const [reading] = preparedDetail.config.config.readings;
    assert.match(reading.source,/第三版第7\.3\.1节/);
    assert.ok(reading.fields.some(field=>field.label==='课堂阅读提示' && field.value.length>10));
    const catalogue = await req(`${labPath}/${prepared[index].id}/resources?eventId=${generated.id}`,s);
    assert.equal(catalogue.phase,prepared[index].phase);
    assert.deepEqual(catalogue.resources,preparedDetail.config.config.resources);
    assert.equal(catalogue.resources.length,2);
    assert.ok(catalogue.resources.every(item=>item.source.includes('教学假设') && item.landmarkId && item.available>0));
    sampleDetails.push(preparedDetail);
    await req(`${labPath}/${prepared[index].id}/run`,s,{configVersion:1,version:0,parameters:{}});
  }
  const summaries = (await req(`${labPath}/available?eventId=${generated.id}`,s)).configs.map(item=>item.result);
  assert.ok(summaries.every(item=>item.bearing===90 && item.threshold===0.5 && item.maximum>0));
  assert.ok(summaries[0].maximum>summaries[1].maximum && summaries[1].maximum>summaries[2].maximum);
  const middlePath = `${labPath}/${prepared[1].id}`;
  const frozenInitial = sampleDetails[0].config.config.monitoring[0];
  await req(`/ops/measurements/${frozenInitial.id}`,t,{version:frozenInitial.version,value:9.99,
    measuredAt:frozenInitial.measuredAt,source:'仅用于验证实时记录修订',lon:frozenInitial.lon,lat:frozenInitial.lat,reason:'课堂修订验收'},200,'PUT');
  const updatedHistory = await req(`/ops/events/${generated.id}/measurements`,s);
  assert.equal(updatedHistory.find(item=>item.id===frozenInitial.id).value,9.99);
  const frozenHistory = await req(`${middlePath}/monitoring?eventId=${generated.id}`,s);
  assert.equal(frozenHistory.baselines.find(item=>item.id===frozenInitial.id).value,frozenInitial.value);
  await req(`${middlePath}/monitoring?eventId=${generated.id}`,t,undefined,403);
  const baseline = (await req(middlePath,s)).lab;
  assert.equal(baseline.previousRun,null);
  const changedRun = (await req(`${middlePath}/run`,s,{configVersion:1,version:baseline.version,parameters:{windFrom:90}})).lab;
  assert.equal(changedRun.result.bearing,270);
  assert.deepEqual(changedRun.previousRun,{parameters:baseline.input.parameters,result:baseline.result});
  const landmark = sampleDetails[1].landmarks[0].id;
  const measurement = sampleDetails[1].config.config.monitoring[0].id;
  const savedDraft = (await req(`${middlePath}/observations`,s,{version:changedRun.version,observations:{
    mapViewed:true,windTo:270,landmarks:[{id:landmark,state:'unavailable'}],
    basis:'采用阶段预设，根据课堂资料核对了数据来源与适用范围。',
    monitoring:{landmarkId:landmark,measurementId:measurement,reason:'保留拟布点记录，待比较。'}
  }},200,'PUT')).lab;
  const repeatedRun = (await req(`${middlePath}/run`,s,{configVersion:1,version:savedDraft.version,parameters:{windFrom:90}})).lab;
  assert.deepEqual(repeatedRun.previousRun,changedRun.previousRun);
  assert.deepEqual(repeatedRun.observations,savedDraft.observations);
  assert.deepEqual((await req(middlePath,s)).lab.previousRun,changedRun.previousRun);
  const edits = {...repeatedRun.observations,conclusion:'第一次分析已记录，重新计算后还要比较两次地图及点位变化。'};
  const runWithDraft = {configVersion:1,version:repeatedRun.version,parameters:{windFrom:180},runRequestId:'a'.repeat(32)};
  await req(`${middlePath}/run`,s,{...runWithDraft,runRequestId:'invalid'},400);
  await req(`${middlePath}/run`,s,{...runWithDraft,observations:{...edits,monitoring:{landmarkId:'invalid'}}},400);
  assert.equal((await req(middlePath,s)).lab.version,repeatedRun.version);
  const [firstResponse, retryResponse] = await Promise.all([1,2].map(()=>(
    req(`${middlePath}/run`,s,{...runWithDraft,observations:edits})
  )));
  const latestRun = firstResponse.lab;
  assert.deepEqual(retryResponse.lab,latestRun);
  assert.equal(latestRun.version,repeatedRun.version+1);
  await req(`${middlePath}/run`,s,{...runWithDraft,runRequestId:'b'.repeat(32),observations:edits},409);
  assert.equal(latestRun.result.bearing,0);
  assert.deepEqual(latestRun.previousRun,{parameters:repeatedRun.input.parameters,result:repeatedRun.result});
  assert.deepEqual(latestRun.observations,{...edits,mapViewed:false,windTo:null,landmarks:[]});
  assert.deepEqual((await req(middlePath,s)).lab.observations,latestRun.observations);
  await req(middlePath,p,undefined,403);
  await req(`${labPath}/available?eventId=${generated.id}`,p,undefined,403);
  const puff = '本地高斯烟团';
  const plume = '本地高斯烟羽';
  const middleSetup = sampleSetup.replace('phase=initial','phase=middle');
  const puffSetup = `${middleSetup}&model=${encodeURIComponent(puff)}`;
  await req(puffSetup,s,undefined,403);
  const preview = await req(puffSetup,t);
  assert.deepEqual(preview.modelOptions.map(item=>item.id),[plume,puff]);
  assert.equal(preview.fields.find(field=>field.key==='elapsed').unit,'s');
  assert.match(preview.config.sources.mass,/虚构惰性示踪物/);
  assert.equal((await req(middleSetup,t)).config.model,plume);
  await req(`${labPath}/config`,t,{
    ...preview.config,eventId:generated.id,scenarioId:classroom.scenarioId,phase:'middle',published:true,version:preview.version,monitoringIds:[]
  },400,'PUT');
  await req(`${labPath}/config`,t,{
    ...preview.config,eventId:generated.id,scenarioId:classroom.scenarioId,phase:'middle',published:true,version:preview.version
  },200,'PUT');
  const oldDraft = {configVersion:1,version:latestRun.version,parameters:{windFrom:180}};
  await req(`${middlePath}/run`,s,{...oldDraft,model:puff},400);
  const oldModel = (await req(`${middlePath}/run`,s,{...oldDraft,model:plume})).lab;
  assert.equal(oldModel.result.source.model,'gas');
  assert.deepEqual(oldModel.previousRun,latestRun.previousRun);
  await req(`${middlePath}/run`,s,{...runWithDraft,observations:edits},409);
  assert.equal((await req(middlePath,s)).config.config.model,plume);
  const generatedDetail = await req(`/ops/events/${generated.id}`,t);
  await req(`/ops/events/${generated.id}/members`,t,{version:generatedDetail.version,members:[
    {userId:studentId,role:'operator'},{userId:accounts.peer.id,role:'operator'}
  ]},200,'PUT');
  const puffDetail = await req(middlePath,p);
  assert.equal(puffDetail.lab,null);
  assert.equal(puffDetail.config.config.model,puff);
  assert.ok(!puffDetail.fields.some(field=>field.key==='rate'));
  const puffStart = {configVersion:puffDetail.config.version,version:0,model:puff};
  await req(`${middlePath}/run`,p,{...puffStart,parameters:{elapsed:0}},400);
  await req(`${middlePath}/run`,p,{...puffStart,parameters:{rate:150}},400);
  await req(`${middlePath}/run`,p,{...puffStart,parameters:{mass:10}},400);
  const firstPuff = (await req(`${middlePath}/run`,p,{...puffStart,parameters:{}})).lab;
  const {mass,elapsed,sigmaX,sigmaY,sigmaZ,height,wind} = firstPuff.input.parameters;
  const peak = 2*mass*1e6*Math.exp(-0.5*(height/sigmaZ)**2) / ((2*Math.PI)**1.5*sigmaX*sigmaY*sigmaZ);
  assert.ok(Math.abs(firstPuff.result.maximum-peak)<1e-9);
  assert.equal(firstPuff.result.unit,'mg/m³');
  assert.equal(firstPuff.result.source.version,'classroom-gaussian-puff-1.0');
  assert.equal(firstPuff.result.source.model,'gaussian-puff');
  assert.equal(firstPuff.result.bearing,90);
  assert.match(firstPuff.result.scope,/惰性示踪物/);
  assert.ok(firstPuff.result.features.some(feature => feature.geometry.type==='Polygon'));
  assert.ok(firstPuff.result.features.some(feature => feature.geometry.type==='LineString'));
  const secondPuff = (await req(`${middlePath}/run`,p,{...puffStart,version:firstPuff.version,parameters:{elapsed:elapsed+60}})).lab;
  const degreesToMetres = 6371008.8 * Math.PI / 180;
  const shift = degreesToMetres*Math.cos(firstPuff.result.windLine[0][1]*Math.PI/180)*
    (secondPuff.result.windLine[1][0]-firstPuff.result.windLine[1][0]);
  assert.ok(Math.abs(shift-wind*60)<0.01);
  assert.equal(secondPuff.result.maximum,firstPuff.result.maximum);
  assert.notDeepEqual(secondPuff.result.coverage,firstPuff.result.coverage);
  assert.deepEqual(secondPuff.previousRun,{parameters:firstPuff.input.parameters,result:firstPuff.result});
  assert.ok(secondPuff.checks.find(check=>check.key==='parameters').ok);
  assert.equal((await req(`${labPath}/available?eventId=${generated.id}`,p)).configs.find(item=>item.phase==='middle').result.model,puff);
  console.log('PASS 切换教学模型、旧草稿继续运行、烟团浓度和位移、绘制范围与上次结果');
  for (const [index,entry] of prepared.entries()) {
    const phasePath = `${labPath}/${entry.id}`;
    const {lab,landmarks,config} = await req(phasePath,s);
    const observation = {
      mapViewed:true,windTo:lab.result.bearing,landmarks:[{id:landmarks[8].id,state:'unavailable'}],
      basis:'采用课堂默认设置，说明当前模型假设、监测样例来源和局限。',
      conclusion:'对照本阶段的扩散图层、两个假设监测点以及质控通过的虚构监测数据。',
      monitoring:{landmarkId:landmarks[8].id,measurementId:config.config.monitoring[0].id,
        reason:'以两处假设点位位置和本阶段风向为布点参考。',analysis:'结合本阶段的采样时间、浓度单位及虚构来源理解结果。'},
      reading:{id:config.config.readings[0].id,explanation:'参考材料帮助我区分计算图层与现场监测结果。'}
    };
    const otherStage = sampleDetails[(index+1)%prepared.length].config.config.monitoring[0].id;
    await req(`${phasePath}/submit`,s,{version:lab.version,observations:{...observation,monitoring:{...observation.monitoring,measurementId:otherStage}}},400);
    if (index>0) {
      await req(`${phasePath}/submit`,s,{version:lab.version,observations:observation},400);
      const {pointId} = config.config.monitoring[0];
      const badBaseline = config.config.monitoringBaselines.find(item=>item.pointId!==pointId);
      await req(`${phasePath}/submit`,s,{version:lab.version,observations:{...observation,
        monitoring:{...observation.monitoring,baselineId:badBaseline.id}}},400);
      const baseline = config.config.monitoringBaselines.find(item=>item.pointId===pointId);
      observation.monitoring.baselineId = baseline.id;
      const saved = (await req(`${phasePath}/observations`,s,{version:lab.version,observations:observation},200,'PUT')).lab;
      assert.deepEqual(saved.observations.monitoring,observation.monitoring);
      assert.equal(saved.checks.find(item=>item.key==='monitoringComparison').ok,true);
      lab.version = saved.version;
    }
    const submission = (await req(`${phasePath}/submit`,s,{version:lab.version,observations:observation})).lab;
    assert.equal(submission.status,'submitted');
    const review = await req(`${labPath}/reviews/${submission.id}`,t);
    assert.deepEqual(review.lab.observations.monitoring,observation.monitoring);
    await req(`${labPath}/${submission.id}/review`,t,{version:submission.version,score:90,feedback:'已核对本阶段的监测依据。'});
  }
  assert.equal((await req(`${labPath}/reviews?eventId=${generated.id}&status=reviewed`,t)).length,3);
  const classroomExport = await fetch(`${base}${labPath}/reviews/export?eventId=${generated.id}&phase=middle`,{headers:{authorization:`Bearer ${t}`}});
  assert.equal(classroomExport.status,200);
  const classroomWorkbook = new ExcelJS.Workbook();
  await classroomWorkbook.xlsx.load(Buffer.from(await classroomExport.arrayBuffer()));
  const middleSheet = classroomWorkbook.worksheets[0];
  const monitoringCell = name=>middleSheet.getRow(2).getCell(middleSheet.getRow(1).values.indexOf(name)).value;
  assert.match(monitoringCell('本阶段监测记录'),/事故中期.*0\.1\d* mg\/m³.*虚构教学|事故中期.*0\.31 mg\/m³.*虚构教学/);
  assert.match(monitoringCell('较早阶段监测记录'),/事故初期.*质控通过.*虚构教学/);
  assert.doesNotMatch(monitoringCell('较早阶段监测记录'),/9\.99|实时记录修订/);
  assert.equal(monitoringCell('监测数据解读'),'结合本阶段的采样时间、浓度单位及虚构来源理解结果。');
  console.log('PASS 发布时冻结阶段监测与质控数据、同点位历史配对、旧版本评阅及导出');
  console.log('PASS 内置样例三阶段默认运行、六条分阶段历史记录、限制跨阶段证据、提交和评阅');
  const heavy = {name:'重气适用性验收',scenarioId:'trichloroethylene'};
  await req(`${labPath}/lesson-pack`,t,{...heavy,name:classroom.name},409);
  const heavyEvent = await req(`${labPath}/lesson-pack`,t,heavy,201);
  const heavySetup = await req(`${labPath}/setup?eventId=${heavyEvent.id}&scenarioId=${heavy.scenarioId}&phase=middle`,t);
  assert.equal(heavySetup.published,true);
  assert.match(heavySetup.config.instruction,/适用的重气模型/);
  assert.match(heavySetup.config.instruction,/diffusion-classroom-heavy-gas-6/);
  assert.match(heavySetup.config.objective,/用同一阈值比较两次计算/);
  assert.match(heavySetup.config.rubric,/解释模型局限 40 分/);
  assert.match(heavySetup.teacherReference,/同点位、同单位/);
  const river = {name:'虚构青湾河示踪物验收',scenarioId:'qingwan-river'};
  const riverOptions = (await req(`${labPath}/available`,t)).lessonPacks;
  assert.ok(riverOptions.some(item=>item.scenarioId===river.scenarioId));
  const riverEvent = await req(`${labPath}/lesson-pack`,t,river,201);
  const riverSetup = `${labPath}/setup?eventId=${riverEvent.id}&scenarioId=${river.scenarioId}&phase=initial`;
  const riverTeacher = await req(riverSetup,t);
  assert.deepEqual(riverTeacher.modelOptions.map(item=>item.id),['河流一维对流扩散']);
  assert.match(riverTeacher.teacherReference,/课堂/);
  await req(`${riverSetup}&model=${encodeURIComponent(plume)}`,t,undefined,400);
  await req(riverSetup,s,undefined,403);
  await req(`/ops/events/${riverEvent.id}/members`,t,{version:1,members:[{userId:studentId,role:'operator'}]},200,'PUT');
  const riverConfigs = (await req(`${labPath}/available?eventId=${riverEvent.id}`,s)).configs;
  assert.deepEqual(riverConfigs.map(item=>item.phase),['initial','middle','late']);
  for (const [index,entry] of riverConfigs.entries()) {
    const path = `${labPath}/${entry.id}`;
    const detail = await req(path,s);
    assert.equal(detail.teacherReference,undefined);
    assert.equal(detail.config.config.teacherReference,undefined);
    assert.equal(detail.fields.find(item=>item.key==='level').unit,'mg/L');
    assert.ok(detail.fields.every(item=>item.source));
    assert.ok(!detail.fields.some(item=>item.key==='windFrom'));
    assert.ok(detail.config.config.monitoring.every(item=>item.unit==='mg/L'));
    assert.equal(detail.config.config.monitoringBaselines.length,index*2);
    await req(path,o,undefined,403);
    const parameters = Object.fromEntries(detail.fields.map(({key,value})=>[key,value]));
    const request = {version:0,configVersion:detail.config.version,parameters:{}};
    await req(`${path}/run`,s,{...request,parameters:{windFrom:90}},400);
    const {lab} = await req(`${path}/run`,s,request);
    const centre = parameters.velocity*parameters.time;
    const peak = 1000*parameters.mass/(parameters.area*Math.sqrt(4*Math.PI*parameters.diffusion*parameters.time));
    const half = Math.sqrt(4*parameters.diffusion*parameters.time*Math.log(peak/parameters.level));
    assert.equal(lab.result.unit,'mg/L');
    assert.equal(lab.result.river.centreDistance,centre);
    assert.ok(Math.abs(lab.result.river.centreConcentration-peak)<1e-10);
    assert.ok(Math.abs(lab.result.river.interval[0]-Math.max(0,centre-half))<1e-10);
    assert.ok(Math.abs(lab.result.river.interval[1]-Math.min(lab.result.river.range,centre+half))<1e-10);
    assert.ok(lab.result.features.every(feature=>feature.geometry.type!=='Polygon'));
    assert.ok(lab.result.features.some(feature=>feature.geometry.type==='LineString' && feature.properties.style?.lineColor==='#ffad42'));
    assert.ok(!lab.checks.some(item=>item.key==='wind'||item.key==='windMatch'));
    const water = detail.landmarks.find(item=>item.properties.riverDistance===360);
    const shore = detail.landmarks.find(item=>item.properties.kind==='岸上参照');
    const recording = detail.config.config.monitoring[0];
    const earlier = detail.config.config.monitoringBaselines.find(item=>item.pointId===recording.pointId);
    const observations = {
      mapViewed:true,landmarks:[{id:water.id,state:index===0?'inside':'outside'},{id:shore.id,state:'unavailable'}],
      basis:'一维公式假设横断面已经混合，选用示例流速和纵向弥散系数。',
      conclusion:'沿假设河道查看峰值位置与阈值河段，结合两处虚构测站记录说明纵向差异。',reading:{
        id:detail.config.config.readings[0].id,explanation:'核对保守示踪物的横向混合及适用条件。'
      },monitoring:{landmarkId:water.id,measurementId:recording.id,baselineId:earlier?.id,
        reason:'在河道监测点查看本阶段的变化和经过情况。',analysis:'核对样例水质单位、采样位置、时刻与模型适用条件。'}
    };
    const sent = (await req(`${path}/submit`,s,{version:lab.version,observations})).lab;
    const graded = await req(`${labPath}/reviews/${sent.id}`,t);
    assert.ok(graded.lab.checks.find(item=>item.key==='landmarkMatch').ok);
    assert.match(graded.teacherReference,/课堂/);
    await req(`${labPath}/${sent.id}/review`,t,{version:sent.version,feedback:'沿河读图与监测依据充分。',score:95});
  }
  console.log('PASS 河流课堂样例三阶段、解析阈值区间、河道线图层、岸上判读、权限与评阅');
  const firstLesson = {...river,name:'仅开放初期的试教',openStages:'initial'};
  await req(`${labPath}/lesson-pack`,t,{...firstLesson,openStages:'middle'},400);
  const firstEvent = await req(`${labPath}/lesson-pack`,t,firstLesson,201);
  assert.equal((await req(`${labPath}/lesson-pack`,t,firstLesson)).id,firstEvent.id);
  await req(`${labPath}/lesson-pack`,t,{...firstLesson,openStages:'all'},409);
  await req(`/ops/events/${firstEvent.id}/members`,t,{version:1,members:[{userId:studentId,role:'operator'}]},200,'PUT');
  const firstAvailability = `${labPath}/available?eventId=${firstEvent.id}`;
  const teacherStages = (await req(firstAvailability,t)).configs;
  assert.deepEqual(teacherStages.map(({phase,published})=>[phase,published]),[['initial',true],['middle',false],['late',false]]);
  assert.deepEqual((await req(firstAvailability,s)).configs.map(item=>item.id),[teacherStages[0].id]);
  const studentOverview = (await req(`${labPath}/available`,s)).configs;
  assert.deepEqual(studentOverview.filter(item=>item.eventId===firstEvent.id).map(item=>item.id),[teacherStages[0].id]);
  assert.ok(studentOverview.every(item=>item.result===null));
  assert.ok(!(await req(`${labPath}/available`,p)).configs.some(item=>item.eventId===firstEvent.id));
  assert.deepEqual((await req(`${labPath}/available`,t)).configs,[]);
  for (const phase of ['middle','late']) {
    const phaseSetup = await req(`${labPath}/setup?eventId=${firstEvent.id}&scenarioId=${river.scenarioId}&phase=${phase}`,t);
    const phasePath = `${labPath}/${phaseSetup.id}`;
    assert.equal(phaseSetup.published,false);
    assert.ok(phaseSetup.config.monitoringIds.length>0);
    await req(phasePath,s,undefined,404);
    await req(`${phasePath}/run`,s,{version:0,configVersion:phaseSetup.version,parameters:{}},409);
    await req(`${labPath}/config`,t,{...phaseSetup.config,eventId:firstEvent.id,scenarioId:river.scenarioId,
      phase,version:phaseSetup.version,published:true},200,'PUT');
    const opened = await req(phasePath,s);
    assert.equal(opened.config.version,phaseSetup.version+1);
    const earlierPhases = [...new Set(opened.config.config.monitoringBaselines.map(item=>item.phase))];
    assert.deepEqual(earlierPhases,phase==='middle'?['initial']:['middle','initial']);
    if (phase==='middle') {
      const result = await req(`${phasePath}/run`,s,{version:0,configVersion:opened.config.version,parameters:{}});
      assert.equal(result.lab.result.river.centreDistance,900);
    }
  }
  assert.deepEqual((await req(firstAvailability,s)).configs.map(item=>item.phase),['initial','middle','late']);
  console.log('PASS 试教样例初期开放、重复创建保护、后续阶段开放与预设监测对照');
  const event = await req('/ops/events', t, {name:'课堂假设扩散事件', category:'教学', description:'学生实验接口验收', location:'课堂假设', occurredAt:'2026-11-13T08:00:00Z'}, 201);
  await req(`/ops/events/${event.id}/members`, t, {version:1, members:[{userId:studentId, role:'operator'}, {userId:accounts.peer.id, role:'observer'}]}, 200, 'PUT');
  const query = `?eventId=${event.id}`, scenarioId = 'ach-hcn';
  const setupPath = `${labPath}/setup${query}&scenarioId=${scenarioId}&phase=initial`;
  const setup = await req(setupPath, t);
  assert.ok(setup.demoCases.length);
  const equipmentPath = '/ops/records/yjzy-monitoring-equipment';
  const stock = async (title,published) => {
    const record = await req(equipmentPath,t,{title,published,data:{name:title,monitoringSubstance:'教学示例',lon:117.61,lat:23.78}},201);
    const inventory = await req('/ops/inventory',t,{recordId:record.id,unit:'套',total:3},201);
    return inventory.id;
  };
  const stockId = await stock('课堂监测备件箱',true);
  const privateStock = await stock('私有设备',false);
  const resourceChoices = (await req(setupPath,t)).resourceChoices;
  assert.ok(resourceChoices.some(item=>item.id===stockId && item.available===3));
  assert.ok(!resourceChoices.some(item=>item.id===privateStock));
  const readingKind = 'scjx-monitoring-substances-way';
  const readingInput = {title:'课堂资料检索验收',published:true,data:{monitoringProject:'课堂示例项目',
    monitoringWay:'课堂示例方法',reference:'初版检测方法的教学说明'}};
  const reading = await req(`/ops/records/${readingKind}`,t,readingInput,201);
  const hiddenReading = await req(`/ops/records/${readingKind}`,t,{...readingInput,title:'课堂资料检索验收（私有）',published:false},201);
  const archivedReading = await req(`/ops/records/${readingKind}`,t,{...readingInput,title:'课堂资料检索验收（归档）'},201);
  await req(`/ops/records/${archivedReading.id}/archive`,t,{version:1,archived:true});
  const readingSearch = `${labPath}/reading-choices${query}&kind=${readingKind}&q=${encodeURIComponent('课堂资料检索验收')}`;
  assert.deepEqual((await req(readingSearch,t)).map(item=>item.id),[reading.id]);
  assert.equal((await req(`/ops/records/${reading.id}`,s)).data.reference,readingInput.data.reference);
  await req(`/ops/records/${hiddenReading.id}`,s,undefined,403);
  await req(`/ops/records/${archivedReading.id}`,s,undefined,403);
  await req(readingSearch,s,undefined,403);
  await req(readingSearch,accounts.colleague.token,undefined,403);
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X1xkAAAAASUVORK5CYII=','base64');
  const uploadImage = async () => {
    const form = new FormData();
    form.append('file',new Blob([image],{type:'image/png'}),'case.png');
    const response = await fetch(`${base}/ops/media`,{method:'POST',headers:{authorization:`Bearer ${t}`},body:form});
    assert.equal(response.status,201);
    return response.json();
  };
  const oldImage = await uploadImage();
  const unrelatedImage = await uploadImage();
  const definition = (await req('/ops/cases',t)).find(item=>item.eventId===Number(setup.demoCases[0].id));
  definition.eventName = '课堂关联演示旧版本';
  const demoStage = definition.stages.findIndex(stage=>stage.actions.length>0);
  const demoAction = definition.stages[demoStage].actions[0];
  demoAction.effectImage = oldImage.path;
  const authored = await req('/ops/cases',t,{definition},201);
  const authoredPath = `/ops/cases/${authored.id}`;
  await req(authoredPath,t,{version:1,published:true,definition},200,'PUT');
  await req(setupPath, s, undefined, 403);
  await req(setupPath, accounts.colleague.token, undefined, 403);
  const expectProgress = async (counts) => {
    const expected = {notStarted:0,draft:0,submitted:0,returned:0,reviewed:0,...counts};
    const {progress,roster} = await req(setupPath,t);
    assert.deepEqual(progress,expected);
    assert.deepEqual(roster.map(item=>item.username).sort(),['peer','student']);
    for (const item of roster) assert.deepEqual(Object.keys(item).sort(),['id','name','status','username']);
    for (const [status,count] of Object.entries(expected)) {
      assert.equal(roster.filter(item=>item.status===status).length,count);
    }
  };
  await expectProgress({notStarted:2});
  const point = await req(`/ops/events/${event.id}/points`,t,{
    name:'下风参考点',parameter:'示例检测项目',unit:'mg/m³',method:'课堂示例',lon:117.622,lat:23.784,frequencyMinutes:30
  },201);
  const publish = {...setup.config, title:'首个课堂实验', eventId:event.id, scenarioId, phase:'initial', published:true, editable:['windFrom','level']};
  const publishPath = `${labPath}/config`;
  assert.deepEqual((await req(setupPath,t)).referencePointChoices,[]);
  await req(publishPath,t,{...publish,referencePointIds:[point.id]},400,'PUT');
  await req(`/ops/points/${point.id}/approve`,t,{reason:'课堂数据采样条件已核定'});
  assert.deepEqual((await req(setupPath,t)).referencePointChoices.map(item=>item.id),[point.id]);
  await req(publishPath,t,{...publish,referencePointIds:[samplePoints[0].id]},400,'PUT');
  await req(publishPath,t,{...publish,referencePointIds:[point.id,point.id]},400,'PUT');
  const sample = {value:0.22,measuredAt:'2026-11-13T08:30:00Z',source:'课堂虚构监测记录'};
  const reviewedSample = await req(`/ops/points/${point.id}/measurements`,t,sample,201);
  const pendingSample = await req(`/ops/points/${point.id}/measurements`,t,{...sample,value:0.4},201);
  await req(`/ops/measurements/${reviewedSample.id}/review`,t,{quality:'accepted',reason:'课堂质控示例',version:1});
  assert.deepEqual((await req(setupPath,t)).examples.map(item=>item.id),[reviewedSample.id]);
  const reference = await req('/ops/models', t, {
    eventId:event.id, name:'历史演示验收', model:'event-diffusion',
    input:(await run({scenario:preset(scenarioId), phase:'initial', mode:'reference', model:'AFTOX', parameters:parameterPreset(scenarioId)})).input
  }, 201);
  await req(`${labPath}/config`,t,{...publish,monitoringIds:[pendingSample.id]},400,'PUT');
  await req(`${labPath}/config`,t,{...publish,demoCaseId:'99999999'},400,'PUT');
  await req(`${labPath}/config`,t,{...publish,required:['monitoring']},400,'PUT');
  await req(`${labPath}/config`, t, {...publish, comparisonIds:[reference.id]}, 400, 'PUT');
  const professional = async (model, kind, input, mapping) => {
    const source = await req('/ops/models',t,{eventId:event.id,name:`${model} 课堂验证`,model:kind,input},201);
    const request = {eventId:event.id,name:`${model} 已计算范围`,model:'event-diffusion',input:{
      scenario:preset(scenarioId), phase:'initial', mode:'calculation', model, modelId:source.id,
      parameters:parameterPreset(scenarioId), mapping
    }};
    return {output:await req('/ops/models',t,request,201),request};
  };
  const slabCatalog = await req('/ops/models/slab/catalog',t);
  const slab = await professional('SLAB','slab',slabCatalog.examples[0].input,{
    weatherIndex:0,planeIndex:0,windFrom:270,unit:'ppmv',levels:[1,10],basis:'EPA 课堂验证案例，虚构阈值和源点对应依据。'
  });
  const aftox = await professional('AFTOX','aftox-native',{
    ...require('./aftox-native-example.json'),output:'contours',contourUnit:'mgM3',levels:[1,5],thresholdBasis:'课堂示例的阈值，用于验证展示'
  },{basis:'课堂验证案例采用当前案例源点坐标。'});
  const wrongPhase = await req('/ops/models',t,{...slab.request,input:{...slab.request.input,phase:'middle'}},201);
  await req(`${labPath}/config`, t, {...publish, comparisonIds:[wrongPhase.id]}, 400, 'PUT');
  assert.deepEqual((await req(setupPath,t)).candidates.map(item=>item.id).sort(), [slab.output.id,aftox.output.id].sort());
  publish.comparisonIds = [aftox.output.id,slab.output.id];
  publish.demoCaseId = String(authored.id);
  publish.demoCaseVersion = 2;
  publish.monitoringIds = [reviewedSample.id];
  publish.referencePointIds = [point.id];
  publish.required = [...publish.required,'monitoring','reading'];
  await req(`${labPath}/config`,t,publish,400,'PUT');
  await req(`${labPath}/config`,t,{...publish,readings:[{id:hiddenReading.id,version:1}]},400,'PUT');
  await req(`${labPath}/config`,t,{...publish,readings:[{id:archivedReading.id,version:1}]},400,'PUT');
  publish.readings = [{id:reading.id,version:1}];
  publish.required.push('resource');
  await req(`${labPath}/config`,t,publish,400,'PUT');
  await req(`${labPath}/config`,t,{...publish,resources:[{id:privateStock,version:1,recordVersion:1}]},400,'PUT');
  publish.resources = [{id:stockId,version:1,recordVersion:1}];
  const configRow = await req(`${labPath}/config`, t, publish, 201, 'PUT');
  const path = `${labPath}/${configRow.id}`;
  const resourceUrl = `${path}/resources${query}`;
  assert.equal((await req(resourceUrl,s)).resources[0].available,3);
  await req(resourceUrl,o,undefined,403);
  await req(`${path}/resources?eventId=unrelated`,s,undefined,404);
  const demoPath = `${path}/demo`;
  const demoUrl = demoPath+query;
  const oldImageUrl = `${demoPath}/media/${oldImage.id}${query}`;
  const imageResponse = (url,token) => fetch(base+url,{headers:{authorization:`Bearer ${token}`}});
  const eventInput = {name:'后续课堂事件', category:'教学', description:'复用验收', location:'课堂假设', occurredAt:'2026-11-14T08:00:00Z'};
  const target = await req('/ops/events',t,eventInput,201);
  const privateEvent = await req('/ops/events',accounts.colleague.token,{...eventInput,name:'另一教师的课堂事件'},201);
  const targetSetup = `${labPath}/setup?eventId=${target.id}&scenarioId=${scenarioId}&phase=initial`;
  const privateSetup = targetSetup.replace(target.id,privateEvent.id);
  assert.ok((await req(targetSetup,t)).presets.some(item=>item.id===configRow.id));
  assert.deepEqual((await req(privateSetup,accounts.colleague.token)).presets,[]);
  await req(`${privateSetup}&copyFrom=${configRow.id}`,accounts.colleague.token,undefined,403);
  await req(`${targetSetup.replace('initial','middle')}&copyFrom=${configRow.id}`,t,undefined,400);
  const copy = await req(`${targetSetup}&copyFrom=${configRow.id}`,t);
  assert.equal(copy.id,null);
  assert.equal(copy.version,0);
  assert.equal(copy.config.title,publish.title);
  assert.deepEqual(copy.config.editable,publish.editable);
  assert.deepEqual(copy.config.sources,publish.sources);
  assert.deepEqual(copy.config.comparisonIds,[]);
  assert.deepEqual(copy.config.monitoringIds,[]);
  assert.deepEqual(copy.config.referencePointIds,[]);
  assert.ok(!copy.config.required.includes('monitoring'));
  assert.deepEqual(copy.config.readings,[]);
  assert.ok(!copy.config.required.includes('reading'));
  assert.deepEqual(copy.config.resources,[]);
  assert.ok(!copy.config.required.includes('resource'));
  assert.equal(copy.config.demoCaseId,publish.demoCaseId);
  assert.notEqual((await req(targetSetup,t)).config.title,publish.title);
  await req(`${labPath}/config`,t,{...copy.config,eventId:target.id,scenarioId,phase:'initial',published:true,version:copy.version,monitoringIds:publish.monitoringIds},400,'PUT');
  const nextConfig = await req(`${labPath}/config`,t,{...copy.config,eventId:target.id,scenarioId,phase:'initial',published:true,version:copy.version},201,'PUT');
  assert.equal((await req(`${labPath}/available${query}`, s)).configs.length, 1);
  await req(`${labPath}/available${query}`, o, undefined, 403);
  await req(path, o, undefined, 403);
  await req(demoUrl,o,undefined,403);
  await req(`${demoPath}?eventId=${target.id}`,s,undefined,404);
  const firstReplay = await req(demoUrl,s);
  assert.equal(firstReplay.definition.eventName,definition.eventName);
  assert.equal(firstReplay.caseVersion,2);
  assert.equal(firstReplay.version,0);
  const firstStep = {caseId:authored.id,caseVersion:2,version:0,stage:demoStage,
    completedActions:[demoAction.id],resumeActionId:demoAction.id};
  assert.equal((await req(demoUrl,s,firstStep,200,'PUT')).resumeActionId,demoAction.id);
  await req(demoUrl,s,firstStep,409,'PUT');
  await req(demoUrl,s,{...firstStep,version:1,caseId:authored.id+1},409,'PUT');
  await req(demoUrl,s,{...firstStep,version:1,completedActions:['other-action']},400,'PUT');
  assert.deepEqual((await req(demoUrl,p)).completedActions,[]);
  assert.deepEqual((await req(authoredPath+'/progress',s)).completedActions,[]);
  assert.equal((await imageResponse(oldImageUrl,o)).status,403);
  assert.equal((await imageResponse(`${demoPath}/media/${unrelatedImage.id}${query}`,s)).status,403);
  const detail = await req(path, s);
  assert.equal(detail.config.phase, 'initial');
  assert.equal(detail.landmarks.length, 12);
  assert.equal(detail.lab, null);
  assert.deepEqual(detail.config.config.comparisons.map(item=>item.model),['AFTOX','SLAB']);
  assert.ok(detail.config.config.comparisons.every(item=>item.result.features.length && item.result.thresholds.length));
  assert.equal(detail.config.config.demoCase.id,publish.demoCaseId);
  assert.equal(detail.config.config.monitoring[0].source,sample.source);
  assert.equal(detail.config.config.monitoring[0].value,0.22);
  assert.deepEqual(detail.config.config.referencePoints,[{
    id:point.id,name:'下风参考点',parameter:'示例检测项目',unit:'mg/m³',method:'课堂示例',lon:117.622,lat:23.784,frequencyMinutes:30
  }]);
  const start = {configVersion:detail.config.version, version:0, parameters:{windFrom:270}};
  await req(`${path}/run`, s, {...start, parameters:{rate:500}}, 400);
  await req(`${path}/run`, t, start, 403);
  const result = await req(`${path}/run`, s, start);
  assert.equal(result.lab.status,'draft');
  assert.equal(result.lab.input.parameters.windFrom,270);
  assert.equal(result.lab.result.bearing,90);
  assert.ok(result.lab.result.features.some(f => f.geometry.type==='Polygon'));
  await expectProgress({notStarted:1,draft:1});
  assert.equal((await req(path, p)).lab,null);
  assert.equal((await req(`/ops/models${query}`,t)).length,6);
  await req(`${path}/run`, s, start, 409);
  const changedDefinition = structuredClone(definition);
  changedDefinition.eventName = '课堂关联演示新版本';
  changedDefinition.stages[demoStage].actions[0].effectImage = unrelatedImage.path;
  await req(authoredPath,t,{version:2,published:true,definition:changedDefinition},200,'PUT');
  assert.equal((await req(authoredPath+'/progress',s)).caseVersion,3);
  assert.equal((await req(demoUrl,s)).caseVersion,2);
  assert.equal((await req(demoUrl,s)).resumeActionId,demoAction.id);
  assert.equal((await imageResponse('/ops/media/'+oldImage.id,s)).status,403);
  const snapshotImage = await imageResponse(oldImageUrl,s);
  assert.equal(snapshotImage.status,200);
  assert.deepEqual(Buffer.from(await snapshotImage.arrayBuffer()),image);
  await req(`/ops/records/${reading.id}`,t,{...readingInput,version:1,
    data:{...readingInput.data,reference:'修订后检测方法的教学说明'}},200,'PUT');
  const updatedReading = await req(`/ops/records/${reading.id}`,s);
  assert.equal(updatedReading.version,2);
  assert.equal(updatedReading.data.reference,'修订后检测方法的教学说明');
  assert.equal((await req(path,s)).config.config.readings[0].fields.find(field=>field.key==='reference').value,readingInput.data.reference);
  await req(`/ops/inventory/${stockId}`,t,{version:1,total:8,reason:'验收资源更新'},200,'PUT');
  assert.equal((await req(resourceUrl,s)).resources[0].available,3);
  const observations = {
    mapViewed:true, windTo:80, landmarks:[{id:detail.landmarks[0].id,state:'unavailable'}],
    basis:'源项和阈值采用课堂预设，地面稳态模型仅用于本次课堂判读。',
    conclusion:'结合风向及课堂阈值，说明图示范围与地标位置，区域外也不能判定安全。',
    monitoring:{landmarkId:detail.landmarks[0].id,measurementId:reviewedSample.id,
      reason:'按下风方向提出拟布点建议并对照假设地标。',analysis:'参考已质控记录的浓度单位和采样时刻，说明结果局限。'},
    reading:{id:reading.id,explanation:'使用初版检测方法说明支持本阶段课堂布点。'},
    resource:{id:stockId,reason:'参考地图上的点位与可用资源，准备核对监测任务的物资。'}
  };
  await req(`${path}/submit`,s,{version:result.lab.version,observations:{...observations,resource:undefined}},400);
  await req(`${path}/observations`,s,{version:result.lab.version,observations:{...observations,
    resource:{...observations.resource,id:privateStock}}},400,'PUT');
  await req(`${path}/submit`,s,{version:result.lab.version,observations:{...observations,reading:undefined}},400);
  await req(`${path}/observations`,s,{version:result.lab.version,observations:{...observations,
    reading:{...observations.reading,id:hiddenReading.id}}},400,'PUT');
  await req(`${path}/submit`,s,{version:result.lab.version,observations:{...observations,monitoring:undefined}},400);
  await req(`${path}/observations`,s,{version:result.lab.version,observations:{...observations,monitoring:{...observations.monitoring,measurementId:pendingSample.id}}},400,'PUT');
  const incomplete = await req(`${path}/submit`, s, {version:result.lab.version,observations:{...observations, mapViewed:false}}, 400);
  assert.ok(incomplete.checks.some(item=>item.key==='map' && item.required && !item.ok));
  assert.ok(incomplete.checks.every(item=>!Object.hasOwn(item,'judgments')));
  const afterRejectedSubmit = (await req(path,s)).lab;
  assert.equal(afterRejectedSubmit.status,'draft');
  assert.equal(afterRejectedSubmit.version,result.lab.version);
  assert.deepEqual(afterRejectedSubmit.observations,result.lab.observations);
  await req(`${path}/observations`, s, {version:result.lab.version,observations:{...observations, landmarks:[{id:'made-up',state:'unavailable'}]}}, 400, 'PUT');
  const draft = await req(`${path}/observations`, s, {version:result.lab.version,observations}, 200, 'PUT');
  assert.equal(draft.lab.checks.find(c=>c.key==='landmarkMatch').ok,false);
  assert.equal(draft.lab.checks.find(c=>c.key==='windMatch').ok,false);
  assert.equal(draft.lab.checks.find(c=>c.key==='landmarkMatch').judgments,undefined);
  const submitted = await req(`${path}/submit`, s, {version:draft.lab.version,observations});
  assert.equal(submitted.lab.status,'submitted');
  await expectProgress({notStarted:1,submitted:1});
  await req(`${path}/observations`, s, {version:submitted.lab.version,observations}, 409, 'PUT');
  await req(`${labPath}/reviews${query}`, p, undefined, 403);
  const [review] = await req(`${labPath}/reviews${query}`,t);
  const teacherDetail = await req(`${labPath}/reviews/${review.id}`,t);
  assert.equal(teacherDetail.lab.checks.find(c=>c.key==='landmarkMatch').judgments[0].ok,false);
  assert.equal(teacherDetail.lab.checks.find(c=>c.key==='monitoring').ok,true);
  assert.deepEqual(teacherDetail.lab.observations.monitoring,observations.monitoring);
  assert.deepEqual(teacherDetail.lab.observations.reading,observations.reading);
  assert.equal(teacherDetail.lab.checks.find(c=>c.key==='reading').ok,true);
  assert.equal(teacherDetail.lab.checks.find(c=>c.key==='resource').ok,true);
  assert.deepEqual(teacherDetail.lab.observations.resource,observations.resource);
  assert.equal(teacherDetail.config.config.resources[0].available,3);
  const reviewPath = `${labPath}/${review.id}/review`;
  const reviews = `${labPath}/reviews${query}`;
  assert.deepEqual((await req(`${reviews}&status=submitted&phase=initial&student=Stud`,t)).map(item=>item.id),[review.id]);
  for (const filter of ['status=reviewed','phase=middle','student=peer','student=%25']) assert.deepEqual(await req(`${reviews}&${filter}`,t),[]);
  await req(`${reviews}&status=draft`,t,undefined,400);
  await req(reviewPath,t,{version:teacherDetail.lab.version,feedback:'补充地标判读依据。',returned:true,revisionTarget:'unknown'},400);
  await req(reviewPath,t,{version:teacherDetail.lab.version,feedback:'补充地标判读依据。',score:90,revisionTarget:'map'},400);
  await req(reviewPath,t,{version:teacherDetail.lab.version,feedback:'补充地标判读依据。',returned:true,revisionTarget:'map'});
  const returned = (await req(path,s)).lab;
  assert.equal(returned.status,'returned');
  assert.equal(returned.revisionTarget,'map');
  const availabilityFor = async (token,suffix='') => (await req(`${labPath}/available${suffix}`,token)).configs.find(item=>item.id===detail.config.id);
  for (const suffix of ['',query]) {
    const entry = await availabilityFor(s,suffix);
    assert.equal(entry.revisionTarget,'map');
    assert.equal(Object.hasOwn(entry,'feedback'),false);
    assert.equal(Object.hasOwn(await availabilityFor(p,suffix),'revisionTarget'),false);
  }
  assert.equal(Object.hasOwn(await availabilityFor(t,query),'revisionTarget'),false);
  assert.equal((await req(`${labPath}/reviews/${review.id}`,t)).lab.revisionTarget,'map');
  await expectProgress({notStarted:1,returned:1});
  assert.equal((await req(`${reviews}&status=returned`,t))[0].status,'returned');
  await req(reviewPath, t, {version:teacherDetail.lab.version,feedback:'过期操作。',score:99},409);
  const revised = {...publish, version:configRow.version, title:'更新后的设置',referencePointIds:[]};
  await req(publishPath,t,revised,409,'PUT');
  await req(publishPath,t,{...revised,demoCaseVersion:3},409,'PUT');
  const newReading = {...revised,demoCaseVersion:3,readings:[{id:reading.id,version:2}]};
  await req(publishPath,t,newReading,409,'PUT');
  await req(publishPath,t,{...newReading,resources:[{id:stockId,version:2,recordVersion:1}]},200,'PUT');
  assert.equal((await req(demoUrl,s)).definition.eventName,definition.eventName);
  assert.equal((await req(demoUrl,p)).definition.eventName,changedDefinition.eventName);
  assert.equal((await req(demoUrl,p)).version,0);
  const resubmitted = await req(`${path}/submit`,s,{version:returned.version,observations});
  assert.equal(Object.hasOwn(await availabilityFor(s),'revisionTarget'),false);
  await req(reviewPath,t,{version:resubmitted.lab.version,feedback:'已核对模型局限。',score:0});
  const graded = await req(path,s);
  assert.equal(graded.lab.score,0);
  assert.equal(graded.lab.revisionTarget,null);
  const configId = graded.config.id;
  assert.equal((await req(`${labPath}/available`,s)).configs.find(item=>item.id===configId).status,'reviewed');
  assert.equal((await req(`${labPath}/available`,p)).configs.find(item=>item.id===configId).status,null);
  await expectProgress({notStarted:1,reviewed:1});
  assert.equal(graded.config.config.title,publish.title);
  assert.deepEqual(graded.config.config.referencePoints,detail.config.config.referencePoints);
  const newStudentConfig = (await req(path,p)).config.config;
  assert.equal(newStudentConfig.title,'更新后的设置');
  assert.deepEqual(newStudentConfig.referencePoints,[]);
  assert.equal(newStudentConfig.readings[0].version,2);
  assert.equal(graded.config.config.readings[0].version,1);
  assert.equal((await req(resourceUrl,p)).resources[0].available,8);
  const exportPath = `${labPath}/reviews/export${query}`;
  await req(exportPath,p,undefined,403);
  await req(exportPath,accounts.colleague.token,undefined,403);
  const results = await fetch(`${base}${exportPath}&status=reviewed&student=STUDENT`,{headers:{authorization:`Bearer ${t}`}});
  assert.equal(results.status,200);
  assert.match(results.headers.get('content-type'),/spreadsheetml/);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(await results.arrayBuffer()));
  const worksheet = workbook.worksheets[0];
  assert.equal(worksheet.rowCount,2);
  const columns = worksheet.getRow(1).values;
  const cell = name => worksheet.getRow(2).getCell(columns.indexOf(name)).value;
  assert.equal(cell('学生账号'),'student');
  assert.equal(cell('实验名称'),publish.title);
  assert.equal(cell('配置版本'),1);
  assert.equal(cell('成绩'),0);
  assert.equal(cell('教师反馈'),'已核对模型局限。');
  assert.equal(cell('引用资料'),`${readingInput.title} · v1`);
  assert.equal(cell('资料用途说明'),observations.reading.explanation);
  assert.equal(cell('建议资源'),'课堂监测备件箱 · 库存 v1');
  assert.equal(cell('资源建议说明'),observations.resource.reason);
  assert.equal((await req('/ops/inventory',t)).find(item=>item.id===stockId).available,8);
  console.log('PASS 应急资源按事件和阶段授权、版本冻结、资源建议与库存隔离、评阅及导出');
  await req(`/ops/records/${reading.id}/archive`,t,{version:2,archived:true});
  await req(`/ops/records/${reading.id}`,s,undefined,403);
  assert.equal((await req(path,s)).config.config.readings[0].version,1);
  console.log('PASS 发布资料检索与权限、资料快照、引用检查、修订归档和成绩表追溯');
  const peer = await req(`${path}/run`,p,{configVersion:2,version:0,parameters:{level:1000000}});
  assert.equal(peer.lab.result.features.length,0);
  assert.match(peer.lab.result.resultNote,/不能解释为零风险/);
  await req(authoredPath+'/archive',t,{version:3,archived:true});
  assert.equal((await req('/ops/cases',s)).some(item=>item.eventId===authored.id),false);
  assert.equal((await req(demoUrl,s)).caseVersion,2);
  assert.equal((await imageResponse(oldImageUrl,s)).status,200);
  assert.equal((await req(demoUrl,p)).caseVersion,3);
  console.log('PASS 关联演示按实验配置保留案例及图片版本，自学进度按学生和实验隔离，普通案例列表与权限保持独立');
  await req(`${labPath}/config`,t,{...publish,version:2,published:false},200,'PUT');
  await expectProgress({draft:1,reviewed:1});
  assert.equal((await req(path,s)).lab.score,0);
  const closedOverview = (await req(`${labPath}/available`,s)).configs.find(item=>item.id===configId);
  assert.equal(closedOverview.published,false);
  assert.equal(closedOverview.status,'reviewed');
  await req(`${path}/run`,p,{configVersion:2,version:peer.lab.version,parameters:{}},409);
  const classSize = 24;
  const classmates = await Promise.all(Array.from({length:classSize},async (_,index) => {
    const username = `lab-student-${index+1}`;
    const account = await req('/users',admin,{username,password,role:'student',displayName:username},201);
    const login = await req('/login',null,{username,password});
    return {id:account.id,token:login.token};
  }));
  await req(`/ops/events/${target.id}/members`,t,{version:1,members:classmates.map(item=>({userId:item.id,role:'operator'}))},200,'PUT');
  const classPath = `${labPath}/${nextConfig.id}`;
  const started = await Promise.all(classmates.map((item,index)=>
    req(`${classPath}/run`,item.token,{configVersion:1,version:0,parameters:{windFrom:index}})));
  await Promise.all(classmates.map((item,index)=>
    req(`${classPath}/submit`,item.token,{version:started[index].lab.version,observations:{...observations,monitoring:undefined,reading:undefined,resource:undefined,windTo:180+index}})));
  const savedClass = await Promise.all(classmates.map(item=>req(classPath,item.token)));
  assert.equal(new Set(savedClass.map(item=>item.lab.id)).size,classSize);
  savedClass.forEach(({lab},index)=>{
    assert.equal(lab.studentId,classmates[index].id);
    assert.equal(lab.status,'submitted');
    assert.equal(lab.result.bearing,180+index);
  });
  assert.equal((await req(`${labPath}/reviews?eventId=${target.id}&status=submitted`,t)).length,classSize);
  console.log(`PASS ${classSize} 名临时学生并发运行、提交与隔离读取`);
  const alternateScenario = 'qingwan-river';
  const alternate = await req(publishPath,t,{eventId:target.id,scenarioId:alternateScenario,phase:'initial',
    title:'同阶段的另一份教学案例',published:true,required:[]},201,'PUT');
  const alternatePath = `${labPath}/${alternate.id}`;
  const [firstClassmate] = classmates;
  const alternateDetail = await req(alternatePath,firstClassmate.token);
  const alternateRun = (await req(`${alternatePath}/run`,firstClassmate.token,{version:0,configVersion:1,parameters:{}})).lab;
  const alternateLab = (await req(`${alternatePath}/submit`,firstClassmate.token,{version:alternateRun.version,observations:{
    mapViewed:true,landmarks:[{id:alternateDetail.landmarks[0].id,state:'unavailable'}],
    basis:observations.basis,conclusion:observations.conclusion
  }})).lab;
  const scopedQuery = `?eventId=${target.id}&phase=initial&status=submitted&classroomConfigId=${alternate.id}`;
  const scopedReviews = `${labPath}/reviews${scopedQuery}`;
  assert.deepEqual((await req(scopedReviews,t)).map(item=>item.id),[alternateLab.id]);
  assert.equal((await req(`${labPath}/reviews?eventId=${target.id}&phase=initial&status=submitted`,t)).length,classSize+1);
  assert.deepEqual(await req(`${labPath}/reviews?eventId=${event.id}&classroomConfigId=${alternate.id}`,t),[]);
  await req(scopedReviews,firstClassmate.token,undefined,403);
  await req(scopedReviews,accounts.colleague.token,undefined,403);
  await req(`${labPath}/reviews?eventId=${target.id}&classroomConfigId=`,t,undefined,400);
  const scopedExport = await fetch(`${base}${labPath}/reviews/export${scopedQuery}`,{headers:{authorization:`Bearer ${t}`}});
  assert.equal(scopedExport.status,200);
  const scopedWorkbook = new ExcelJS.Workbook();
  await scopedWorkbook.xlsx.load(Buffer.from(await scopedExport.arrayBuffer()));
  assert.equal(scopedWorkbook.worksheets[0].rowCount,2);
  assert.equal(scopedWorkbook.worksheets[0].getRow(2).getCell(2).value,'同阶段的另一份教学案例');
  const targetVersion = (await req(`/ops/events/${target.id}`,t)).version;
  await req(`/ops/events/${target.id}/members`,t,{version:targetVersion,
    members:classmates.slice(1).map(item=>({userId:item.id,role:'operator'}))},200,'PUT');
  assert.equal((await req(`${labPath}/setup?eventId=${target.id}&scenarioId=${alternateScenario}&phase=initial`,t)).progress.submitted,0);
  assert.deepEqual(await req(scopedReviews,t),[]);
  const history = await req(`${labPath}/reviews?eventId=${target.id}&phase=initial`,t);
  assert.ok(history.some(item=>item.id===alternateLab.id));
  console.log('PASS 课堂评阅按案例、阶段和现有名单筛选，导出一致，历史提交仍可查');
  console.log('PASS 学生独立运行、记录隔离、过程检查、提交锁定、退回重交、评分和配置快照');
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
  if(server) await new Promise(resolve=>server.close(resolve));
  if(pool) await pool.end();
  if(root){await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}
  if(mediaRoot) {
    for (const name of await fs.readdir(mediaRoot)) await fs.unlink(pathUtil.join(mediaRoot,name));
    await fs.rmdir(mediaRoot);
  }
});
