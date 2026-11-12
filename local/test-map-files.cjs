const assert=require('assert/strict'),fs=require('fs'),mysql=require('mysql2/promise'),JSZip=require('jszip');
const {geometry,feature,readFile,parseKml,toKml}=require('./map-files.cjs');
const {createApp,initializeSchema}=require('./server.cjs');
const config=JSON.parse(fs.readFileSync('.local/config.json','utf8')),database=`fjcj_map_test_${Date.now()}_${process.pid}`,options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,timezone:'Z',charset:'utf8mb4'};
const password='Map-Only-Test-2026!',point=(name='甲')=>({type:'Feature',geometry:{type:'Point',coordinates:[119.3,26.08,12]},properties:{name,folder:['近海','监测'],binding:'sensitive',category:'point',description:'测试 & <script>非执行文本</script>',data:{origin:'教学资料'}}});
let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const form=body instanceof FormData,r=await fetch(base+url,{method,headers:{authorization:`Bearer ${token}`,...(body&&!form?{'content-type':'application/json'}:{})},...(body?{body:form?body:JSON.stringify(body)}:{})});const data=binary?Buffer.from(await r.arrayBuffer()):await r.json();assert.equal(r.status,status,`${url}: ${JSON.stringify(data).slice(0,400)}`);return data;}
async function main(){
 const p=feature(point()),line=feature({geometry:{type:'LineString',coordinates:[[119,26],[120,27]]},properties:{name:'路线'}}),poly=feature({geometry:{type:'Polygon',coordinates:[[[0,0],[2,0],[2,2],[0,0]],[[.3,.3],[.7,.3],[.7,.7],[.3,.3]]]},properties:{name:'有内环'}});
 const kml=toKml([p,line,poly],'带中文的文档'),out=parseKml(kml);assert.equal(out.features.length,3);assert.deepEqual(out.features.find(f=>f.properties.name==='甲'),p);assert.equal(out.features.find(f=>f.properties.name==='有内环').geometry.coordinates.length,2);assert.deepEqual(parseKml(toKml(out.features)).features,out.features);assert.ok(kml.includes('&lt;script&gt;'));
 const prefixed='<k:kml xmlns:k="http://www.opengis.net/kml/2.2"><k:Document><k:Folder><k:name>目录</k:name><k:Placemark><k:name>多几何</k:name><k:ExtendedData><k:Data name="local_binding"><k:value>park</k:value></k:Data></k:ExtendedData><k:MultiGeometry><k:Point><k:coordinates>0,0</k:coordinates></k:Point><k:Point><k:coordinates>1,1</k:coordinates></k:Point></k:MultiGeometry></k:Placemark></k:Folder></k:Document></k:kml>';
 const multi=parseKml(prefixed);assert.equal(multi.features.length,2);assert.ok(multi.features.every(f=>f.properties.binding==='park'));assert.deepEqual(multi.features[0].properties.folder,['目录']);
 console.log('PASS KML中文、命名空间、目录、多几何、内环、高度、扩展属性、文本转义及往返不增目录');
 const zip=new JSZip();zip.file('doc.kml',kml);zip.file('icons/test.png','not-a-real-image');const kmz=await readFile(await zip.generateAsync({type:'nodebuffer'}),'地图.kmz');assert.equal(kmz.features.length,3);assert.ok(kmz.warnings.some(x=>x.includes('资源未导入')));assert.equal((await readFile(Buffer.from(JSON.stringify({type:'FeatureCollection',features:[point()]})),'a.geojson')).features.length,1);
 assert.throws(()=>parseKml('<!DOCTYPE kml [<!ENTITY x SYSTEM "file:///etc/passwd">]><kml/>'));
 for(const tag of ['NetworkLink','GroundOverlay','Model','Track'])assert.throws(()=>parseKml(`<kml><${tag}/></kml>`));
 assert.throws(()=>geometry({type:'Point',coordinates:[181,0]}));assert.throws(()=>geometry({type:'Polygon',coordinates:[[[0,0],[1,0],[1,1],[0,1]]]}));assert.throws(()=>geometry({type:'LineString',coordinates:[[0,0],[0,0]]}));assert.throws(()=>parseKml('<kml><Placemark><Point><coordinates>,0</coordinates></Point></Placemark></kml>'));await assert.rejects(()=>readFile(Buffer.alloc(2*1024*1024+1),'x.kml'));await assert.rejects(()=>readFile(Buffer.from('{"type":"FeatureCollection","crs":{},"features":[]}'),'x.json'));
 console.log('PASS KMZ/GeoJSON解析，外部链接/实体声明/不支持几何与无效坐标/文件上限校验');
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const login=async username=>(await req('/login','',{username,password})).token,admin=await login('admin'),users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['student2','student'],['observer','student'],['stranger','teacher']]){const u=await req('/users',admin,{username,role,displayName:username,password},201);users[username]={id:u.id,token:await login(username)};}
 const t=users.teacher,s=users.student,s2=users.student2,o=users.observer,other=users.stranger,e=await req('/ops/events',t.token,{name:'地图验收',category:'测试',description:'临时软件验收',location:'教学场景',occurredAt:'2026-11-02T08:00:00Z',lon:119.3,lat:26},201);
 let ev=await req(`/ops/events/${e.id}`,t.token);await req(`/ops/events/${e.id}/members`,t.token,{version:ev.version,members:[{userId:s.id,role:'operator'},{userId:s2.id,role:'operator'},{userId:o.id,role:'observer'}]},200,'PUT');
 const upload=()=>{const f=new FormData();f.append('file',new Blob([kml]),'test.kml');return f;};const preview=await req(`/ops/events/${e.id}/features/preview`,s.token,upload());assert.equal((await req(`/ops/events/${e.id}/features`,s.token)).length,0);await req(`/ops/events/${e.id}/features/preview`,o.token,upload(),403);
 const original=require('./original-region-map.json');
 const allOriginal=await req('/ops/features/original-regions',s.token);
 assert.deepEqual(allOriginal.features,original.features);
 assert.equal(allOriginal.features.length,657);
 for(const [region,count]of [['福江区',201],['近海区',456]]){
  const selected=await req('/ops/features/original-regions?region='+encodeURIComponent(region),s.token);
  assert.equal(selected.features.length,count);
  const kml=await req('/ops/features/original-regions/export.kml?region='+encodeURIComponent(region),s.token,undefined,200,'GET',true);
  const parsed=parseKml(kml.toString('utf8')).features;
  assert.equal(parsed.length,count);
  const byId=new Map(parsed.map(f=>[f.properties.data['原站标注编号'],f]));
  for(const expected of selected.features){
   const actual=byId.get(expected.id);
   assert.ok(actual,expected.id);
   assert.deepEqual(actual.geometry,expected.geometry);
   assert.equal(actual.properties.name,expected.properties.name);
   assert.deepEqual(actual.properties.folder,expected.properties.folder);
  }
 }
 const filtered=await req('/ops/features/original-regions/export.kml?region='+encodeURIComponent('福江区')+'&query='+encodeURIComponent('事故地点'),s.token,undefined,200,'GET',true);
 assert.ok(parseKml(filtered.toString('utf8')).features.every(f=>f.properties.folder.includes('事故地点')));
 await req('/ops/features/original-regions?region=invalid',s.token,undefined,400);
 await req('/ops/features/original-regions/export.kml?region='+encodeURIComponent('福江区')+'&query=no-match-902831',s.token,undefined,400);
 assert.equal(require('./access.cjs').scope('GET','/local-api/ops/features/original-regions'),'map.read');
 console.log('PASS 两区域657项原图层、目录筛选、KML完整坐标与出处、地图读取权限归属');
 const payload={requestId:preview.requestId,features:preview.features},saved=await req(`/ops/events/${e.id}/features/import`,s.token,payload,201);assert.equal(saved.count,3);assert.equal((await req(`/ops/events/${e.id}/features/import`,s.token,payload,201)).repeated,true);assert.equal((await req(`/ops/events/${e.id}/features`,s.token)).length,3);
 await req(`/ops/events/${e.id}/features/import`,s.token,{...payload,features:[point('变更')]},409);await req(`/ops/events/${e.id}/features/import`,o.token,{...payload,requestId:require('crypto').randomUUID()},403);await req(`/ops/events/${e.id}/features`,other.token,undefined,403);
 const before=await req(`/ops/events/${e.id}/features`,s.token);await req(`/ops/events/${e.id}/features/import`,s.token,{requestId:require('crypto').randomUUID(),features:[point(),{...point(),geometry:{type:'Point',coordinates:[200,0]}}]},400);assert.equal((await req(`/ops/events/${e.id}/features`,s.token)).length,before.length);
 console.log('PASS 导入先预览不落库、事务校验、重复请求幂等、观察成员/跨事件权限隔离');
 let f=before.find(f=>f.properties.name==='甲'),edited={...f,properties:{...f.properties,name:'改名',folder:['福江','新目录'],binding:'enterprise'}};
 await req(`/ops/features/${f.id}`,s2.token,edited,403,'PUT');await req(`/ops/features/${f.id}`,s.token,edited,200,'PUT');await req(`/ops/features/${f.id}`,s.token,edited,409,'PUT');f=(await req(`/ops/events/${e.id}/features`,s.token)).find(x=>x.id===f.id);assert.equal(f.properties.binding,'enterprise');assert.equal(f.geometry.coordinates[2],12);
 await req(`/ops/features/${f.id}/archive`,t.token,{version:f.version,archived:true,reason:'软件验收归档'});assert.ok(!(await req(`/ops/geojson?eventId=${e.id}`,o.token)).features.some(x=>x.id===f.id));f=(await req(`/ops/events/${e.id}/features`,s.token)).find(x=>x.id===f.id);await req(`/ops/features/${f.id}`,s.token,{...edited,version:f.version},409,'PUT');await req(`/ops/features/${f.id}/archive`,s.token,{version:f.version,archived:false,reason:'软件验收恢复'});assert.ok((await req(`/ops/geojson?eventId=${e.id}`,o.token)).features.some(x=>x.id===f.id));
 const download=await req(`/ops/events/${e.id}/features/export.kml`,o.token,undefined,200,'GET',true),roundtrip=parseKml(download.toString());assert.equal(roundtrip.features.length,3);assert.ok(roundtrip.features.some(x=>x.properties.name==='改名'&&x.properties.binding==='enterprise'));await req(`/ops/events/${e.id}/features/export.kml`,other.token,undefined,403);
 const audits=(await pool.query("SELECT action FROM teaching_audit WHERE subject_id=?",[e.id]))[0];for(const a of ['map.import','map.edit','map.archive','map.restore'])assert.ok(audits.some(x=>x.action===a));
 await pool.execute("UPDATE operation_event SET stage='closed' WHERE id=?",[e.id]);await req(`/ops/features/${f.id}/archive`,t.token,{version:f.version,archived:true,reason:'结案禁止'},409);await req(`/ops/events/${e.id}/features/import`,t.token,{requestId:require('crypto').randomUUID(),features:[point()]},409);
 console.log('PASS 改名/目录/绑定/坐标保留、版本冲突、本人/负责人权限、归档恢复、KML导出审计及结案写保护');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
