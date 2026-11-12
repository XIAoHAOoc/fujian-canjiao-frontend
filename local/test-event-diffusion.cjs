const assert=require('assert/strict'),fs=require('fs'),mysql=require('mysql2/promise'),JSZip=require('jszip');
const work=require('./event-diffusion.cjs'),{runModel}=require('./models.cjs'),{parseKml}=require('./map-files.cjs'),{createApp,initializeSchema}=require('./server.cjs');
const config=require('../.local/config.json'),database=`fjcj_diffusion_ui_test_${Date.now()}_${process.pid}`,password='Diffusion-Flow-Test-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};let root,pool,server,base;
const preset=id=>({scenario:work.preset(id),parameters:work.parameterPreset(id),model:id==='ach-hcn'?'AFTOX':'SLAB',phase:'initial',mode:'reference'});
const gasInput={rate:10,wind:2,horizontalDiffusion:10,verticalDiffusion:5,height:0,background:0,decayRate:0,range:5000,crossRange:1000,lon:117.62064546,lat:23.78396298,bearing:90};
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const r=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),d=binary?Buffer.from(await r.arrayBuffer()):await r.json();assert.equal(r.status,status,`${url}: ${binary?'binary':JSON.stringify(d).slice(0,500)}`);return d;}
async function main(){
 const original=require('./diffusion-scenario-maps.json');
 for(const id of ['ach-hcn','trichloroethylene']){
  const r=await work.run(preset(id));await work.verify(JSON.parse(JSON.stringify(r)));assert.deepEqual(r.features.map(f=>f.geometry),original.items.find(m=>m.id===id).features.map(f=>f.geometry));
  assert.equal(r.features.find(f=>f.geometry.type==='Polygon').properties.style.fillColor,'#ff0000');assert.ok(r.scope.includes('不是用本页参数重新求解'));assert.ok(r.features.some(f=>f.properties.name.includes('PAC')));
 }
 const p=preset('ach-hcn');for(const change of [{model:'SLAB'},{scenario:{...p.scenario,lon:p.scenario.lon+.01}},{parameters:{...p.parameters,release:'修改后的泄漏参数'}},{modelId:'some-id'}])await assert.rejects(()=>work.run({...p,...change}),{status:400});
 const corrupted=await work.run(p);corrupted.features[0].geometry.coordinates[0]=0;await assert.rejects(()=>work.verify(corrupted),{status:409});
 console.log('PASS 原版两事故范围原坐标/PAC/红色样式保留，改变模型/事故/参数不能套图及快照异常拦截');
 const output=runModel('gas',gasInput),model={id:'00000000-0000-4000-8000-000000000001',name:'虚构源项',model:'gas',version:output.version,output};
 const calculated={...p,mode:'calculation',model:'本地高斯烟羽',modelId:model.id,mapping:{level:1,basis:'虚构课堂阈值1mg每立方米，源点采用事故位置，核对地面网格。'}};
 const r=await work.run(calculated,async()=>model);await work.verify(JSON.parse(JSON.stringify(r)));assert.ok(r.features.length>0);assert.ok(r.features.every(f=>f.properties.data['范围类别']==='本次模型输出'));
 const changed={...model,output:runModel('gas',{...gasInput,rate:20})};const second=await work.run(calculated,async()=>changed);assert.notDeepEqual(r.features.map(f=>f.geometry),second.features.map(f=>f.geometry));
 const none=await work.run({...calculated,mapping:{...calculated.mapping,level:1e8}},async()=>model);assert.equal(none.features.length,0);assert.ok(none.resultNote.includes('不能解释为零风险'));
 await assert.rejects(()=>work.run({...calculated,scenario:{...p.scenario,lon:118}},async()=>model),/源点/);await assert.rejects(()=>work.run({...calculated,model:'SLAB'},async()=>model),/不匹配/);
 console.log('PASS 实算高斯阈值边界、源强改变影响范围、无边界提示、模型/源点不匹配拦截');
 const directionalOutput=runModel('gas',{...gasInput,height:50}),directionalSource={...model,output:directionalOutput};
 const directional=await work.run({...calculated,mapping:{...calculated.mapping,level:.3}},async()=>directionalSource);
 assert.equal(directional.features.length,1);const line=directional.features[0].geometry.coordinates;
 assert.deepEqual(line[0],line.at(-1));
 const xs=line.map(p=>p[0]),ys=line.map(p=>p[1]),aspect=(Math.max(...xs)-Math.min(...xs))*Math.cos(gasInput.lat*Math.PI/180)/(Math.max(...ys)-Math.min(...ys));
 assert.ok(aspect>5,'本算例有风连续释放的下风向范围应显著长于横风范围，不能替换成圆');
 assert.ok(Math.min(...xs)>gasInput.lon,'本算例等值线位于源点下风向，不能以源点为圆心');
 console.log('PASS 有风连续释放的实算闭合等值线位于下风，长宽比大于5，不按最大距离画圆');
 const slab=require('./slab.cjs'),slabCat=await slab.getCatalog(),slabOut=await slab.runSlab(slabCat.examples[0].input),slabSource={...model,id:'00000000-0000-4000-8000-000000000002',model:'slab',version:slabOut.version,output:slabOut};
 const sr=await work.run({...p,mode:'calculation',model:'SLAB',modelId:slabSource.id,mapping:{weatherIndex:0,planeIndex:0,windFrom:270,unit:'ppmv',levels:[1,10],basis:'EPA程序校验算例，虚构阈值和事故坐标，用于课堂联动核验。'}},async()=>slabSource);await work.verify(sr);assert.ok(sr.sourceSha256);assert.ok(sr.features.length>0);assert.ok(sr.scope.includes('同一时刻')||sr.scope.includes('包络'));
 const aftox=require('./aftox-native.cjs'),ao=await aftox.runModel({...require('./aftox-native-example.json'),output:'contours',contourUnit:'mgM3',levels:[1,5],thresholdBasis:'虚构课堂阈值，1分钟平均，用于程序校验'}),as={...model,id:'00000000-0000-4000-8000-000000000003',model:'aftox-native',version:ao.version,output:ao};
 const ar=await work.run({...p,mode:'calculation',modelId:as.id,mapping:{basis:'源点采用本事故资料坐标，输入为虚构程序校验参数。'}},async()=>as);await work.verify(ar);assert.ok(ar.features.length>0);assert.ok(ar.features[0].properties.data['报告SHA-256']);
 console.log('PASS SLAB官方及AFTOX原程序求解到案例范围联动，来源哈希及绘图范围保留');
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login',null,{username:'admin',password}),users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['observer','student'],['other','student']]){const u=await req('/users',admin.token,{username,role,displayName:username,password},201);users[username]={id:u.id,...await req('/login',null,{username,password})};}
 const {teacher:t,student:s,observer:o,other:x}=users;
 assert.equal((await req('/ops/models/diffusion/catalog',s.token)).items.length,2);
 const event=await req('/ops/events',t.token,{name:'虚构事故扩散课堂',category:'课堂',description:'软件验收',location:'虚构',occurredAt:'2026-11-08T12:00:00Z',lon:p.scenario.lon,lat:p.scenario.lat},201);
 await req(`/ops/events/${event.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'},{userId:o.id,role:'observer'}]},200,'PUT');
 const save=(input,eventId,token=s.token,status=201)=>req('/ops/models',token,{name:input.scenario.name+'阶段范围',model:'event-diffusion',input,...(eventId?{eventId}:{})},status);
 const saved=await save(p,event.id);const loaded=await req(`/ops/models/${saved.id}/diffusion`,o.token);assert.equal(loaded.sha256,saved.sha256);assert.ok((await req(`/ops/models?eventId=${event.id}`,o.token)).some(r=>r.id===saved.id));
 await save(p,event.id,o.token,403);await req(`/ops/models/${saved.id}/diffusion`,x.token,undefined,403);
 const kml=parseKml((await req(`/ops/models/${saved.id}/diffusion?format=kml`,o.token,undefined,200,'GET',true)).toString());assert.equal(kml.features.length,saved.features.length);assert.deepEqual(kml.features.map(f=>f.geometry),saved.features.map(f=>f.geometry));
 const doc=await JSZip.loadAsync(await req(`/ops/models/${saved.id}/export.docx`,t.token,undefined,200,'GET',true)),docXml=await doc.file('word/document.xml').async('string');for(const value of [saved.sha256,'原版内置演示','630m','事故初期'])assert.ok(docXml.includes(value),value);
 console.log('PASS HTTP事件进入后保存/刷新读取/历史列表、只读与跨事件隔离，KML原值及Word来源');
 const actual=await req('/ops/models',s.token,{name:'虚构高斯计算',model:'gas',eventId:event.id,input:gasInput},201),cp={...calculated,modelId:actual.id};
 const cs=await save(cp,event.id);assert.ok(cs.features.length>0);await save(cp,undefined,s.token,403);
 const personal=await save(p);await req(`/ops/models/${personal.id}/diffusion`,x.token,undefined,403);
 const altered=structuredClone(cs);delete altered.id;delete altered.modelName;altered.scope+='changed';await pool.execute('UPDATE operation_model SET output_json=? WHERE id=?',[JSON.stringify(altered),cs.id]);
 await req(`/ops/models/${cs.id}/diffusion`,t.token,undefined,409);await req(`/ops/models/${cs.id}/export.docx`,t.token,undefined,409);
 await pool.execute("UPDATE operation_event SET stage='closed' WHERE id=?",[event.id]);await save(p,event.id,s.token,409);
 console.log('PASS 实算来源同范围、个人隐私、损坏结果与结案写入保护');
 fs.writeFileSync('.local/event-diffusion-proof.json',JSON.stringify({at:new Date().toISOString(),groups:6,directionalAspect:aspect,referenceFeatureCounts:original.items.map(i=>[i.id,i.features.length]),gasFeatures:r.features.length,slabFeatures:sr.features.length,aftoxFeatures:ar.features.length},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_diffusion_ui_test_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
