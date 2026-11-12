const assert=require('assert/strict'),fs=require('fs/promises'),mysql=require('mysql2/promise'),ExcelJS=require('exceljs'),JSZip=require('jszip'),crypto=require('crypto');
const {runMeteorology,HEADERS}=require('./meteorology.cjs'),{runModel}=require('./models.cjs'),sample=require('./meteorology-example.json'),{createApp,initializeSchema}=require('./server.cjs');
const config=require('../.local/config.json'),database=`fjcj_weather_test_${Date.now()}_${process.pid}`,password='Weather-Test-only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const r=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),d=binary?Buffer.from(await r.arrayBuffer()):await r.json();assert.equal(r.status,status,`${url}: ${binary?'binary':JSON.stringify(d).slice(0,500)}`);return d;}
async function main(){
 const r=runModel('meteorology-summary',sample),d=r.groups.find(g=>g.stability==='D');
 assert.deepEqual(r.dominant,['D']);assert.deepEqual([d.hours,d.nonCalmHours,d.calmHours,d.frequency,d.meanNonCalmWind,d.maxDailyMeanTemperature,d.meanHumidity],[5,3,2,62.5,3,22,60]);
 assert.equal(r.groups[0].meanNonCalmWind,null);assert.equal(r.coverage.missingHours,8752);assert.equal(r.coverage.completeDays,0);assert.equal(r.coverage.partialDays,2);assert.equal(r.daily.find(g=>g.date==='2025-01-02'&&g.stability==='D').hours,2);
 assert.equal(r.sourceSha256,crypto.createHash('sha256').update(sample.csv).digest('hex'));assert.equal(r.worstCase.wind,1.5);
 const reversed=runMeteorology({...sample,csv:[HEADERS,...sample.csv.split('\n').slice(1).reverse()].join('\n')});assert.deepEqual(reversed.groups,r.groups);assert.deepEqual(reversed.coverage,r.coverage);assert.notEqual(reversed.sourceSha256,r.sourceSha256);
 console.log('PASS 独立手算5/8=62.5%、非静风3m/s、最高日均温22℃、均湿60%，原文哈希与输入次序无关的统计');
 const tied=runMeteorology({...sample,csv:HEADERS+'\n2025-01-01 00:00,D,0.1,10,50\n2025-01-01 01:00,F,0,8,60'});assert.deepEqual(tied.dominant,['D','F']);assert.equal(tied.groups.find(g=>g.stability==='D').meanNonCalmWind,null);assert.ok(tied.warnings.some(w=>w.includes('并列')));assert.ok(tied.warnings.some(w=>w.includes('全部为静风')));
 const boundary=runMeteorology({...sample,csv:HEADERS+'\n2025-01-01 00:00,D,0.5,10,50\n2025-01-01 01:00,D,0,8,60'});assert.equal(boundary.groups.find(g=>g.stability==='D').meanNonCalmWind,.5);
 console.log('PASS 并列全部保留、全静风缺失不补零、静风阈值边界与未出现类别');
 const hours=[];for(let ms=Date.UTC(2024,0,1);ms<Date.UTC(2025,0,1);ms+=3600000){const t=new Date(ms).toISOString().slice(0,13).replace('T',' ')+':00';hours.push(`${t},D,2,20,50`);}
 const full=runMeteorology({...sample,year:2024,csv:HEADERS+'\n'+hours.join('\n')});assert.equal(full.coverage.actualHours,8784);assert.equal(full.coverage.expectedHours,8784);assert.equal(full.coverage.completeCalendarYear,true);assert.equal(full.coverage.completeDays,366);assert.equal(full.coverage.missingHours,0);assert.equal(full.daily.length,366);
 const gap=runMeteorology({...sample,year:2024,csv:HEADERS+'\n'+hours.filter((_,i)=>i!==500).join('\n')});assert.equal(gap.coverage.missingHours,1);assert.equal(gap.coverage.partialDays,1);assert.equal(gap.coverage.completeCalendarYear,false);
 console.log('PASS 闰年8784小时、366天完整性、逐日分组及单小时缺测检测，不插值补全');
 for(const bad of [
  {...sample,year:2024}, {...sample,calmThreshold:0}, {...sample,extra:1}, {...sample,station:''}, {...sample,timeBasis:''}, {...sample,parameterSource:''},
  {...sample,csv:sample.csv+'\n'+sample.csv.split('\n')[1]}, {...sample,csv:sample.csv.replace('2025-01-01 00:00','2025-02-29 00:00')},
  {...sample,csv:sample.csv.replace(',D,0.2,',',G,0.2,')}, {...sample,csv:sample.csv.replace(',0.2,10,',',-1,10,')},
  {...sample,csv:sample.csv.replace(',10,80',',298.15,80')}, {...sample,csv:sample.csv.replace(',10,80',',10,9999')},
  {...sample,csv:sample.csv.replace(',0.2,10,',',,10,')}, {...sample,csv:sample.csv.replace('00:00','24:00')}, {...sample,csv:'a'.repeat(800001)}
 ])assert.throws(()=>runMeteorology(bad),{status:400});
 console.log('PASS 重复/无效小时、错年、空值、K误填、缺测哨兵、未知稳定度、未知参数和文件上限拦截');
 await fs.writeFile('.local/meteorology-proof.json',JSON.stringify({sample:r,tie:tied,leapCoverage:full.coverage,gapCoverage:gap.coverage},null,2));
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login',null,{username:'admin',password}),users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['observer','student'],['outsider','student']]){const u=await req('/users',admin.token,{username,displayName:username,role,password},201);users[username]={id:u.id,...await req('/login',null,{username,password})};}
 const {student:s,teacher:t,observer:o,outsider:x}=users;
 const saved=await req('/ops/models',s.token,{name:'虚构气象核对',model:'meteorology-summary',input:sample},201);assert.equal(saved.sourceSha256,r.sourceSha256);assert.deepEqual((await req('/ops/models',s.token))[0].groups,r.groups);
 const zip=await JSZip.loadAsync(await req(`/ops/models/${saved.id}/artifacts.zip`,s.token,undefined,200,'GET',true));assert.equal(await zip.file('hourly.csv').async('string'),sample.csv);assert.equal(JSON.parse(await zip.file('summary.json').async('string')).sourceSha256,r.sourceSha256);
 const doc=await JSZip.loadAsync(await req(`/ops/models/${saved.id}/export.docx`,s.token,undefined,200,'GET',true)),xml=await doc.file('word/document.xml').async('string');for(const text of [r.sourceSha256,'8752','62.5','缺失','最不利条件','非静风'])assert.ok(xml.includes(text),text);
 const w=new ExcelJS.Workbook();await w.xlsx.load(await req(`/ops/models/${saved.id}/export`,s.token,undefined,200,'GET',true));assert.equal(w.getWorksheet('逐时输入').rowCount,9);assert.equal(w.getWorksheet('稳定度统计').getCell('F5').value,3);assert.equal(w.getWorksheet('稳定度统计').getCell('F2').value,null);assert.equal(w.getWorksheet('逐日分组').getCell('D4').value,22);
 const before=(await req('/ops/models',s.token)).length;await req('/ops/models',s.token,{name:'错误输入',model:'meteorology-summary',input:{...sample,year:2023}},400);assert.equal((await req('/ops/models',s.token)).length,before);
 for(const suffix of ['export','export.docx','artifacts.zip'])await req(`/ops/models/${saved.id}/${suffix}`,x.token,undefined,403);
 console.log('PASS HTTP真实保存和读取、原CSV逐字节与哈希、Word摘要和Excel原始小时/逐日原值、失败不写入与个人导出隔离');
 const event=await req('/ops/events',t.token,{name:'虚构气象事件',category:'大气泄漏',description:'测试',location:'虚构',occurredAt:'2026-11-08T12:00:00Z',lon:119.3,lat:26},201);await req(`/ops/events/${event.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'},{userId:o.id,role:'observer'}]},200,'PUT');
 await req('/ops/models',o.token,{name:'禁止观察员统计',eventId:event.id,model:'meteorology-summary',input:sample},403);const shared=await req('/ops/models',s.token,{name:'事件气象',eventId:event.id,model:'meteorology-summary',input:sample},201);await req(`/ops/models/${shared.id}/export`,o.token,undefined,200,'GET',true);await req(`/ops/models/${shared.id}/export`,x.token,undefined,403);
 const role=await req('/ops/admin/access/roles',admin.token,{name:'气象只读',pages:['models'],menus:['models'],apis:['models.read']},201);await req(`/ops/admin/access/users/${s.id}`,admin.token,{version:0,roleIds:[role.id]},200,'PUT');await req('/ops/models',s.token,{name:'只读不保存',model:'meteorology-summary',input:sample},403);
 console.log('PASS 事件授权共享、观察员写入限制、外部成员隔离与模型只读角色保护');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_weather_test_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
