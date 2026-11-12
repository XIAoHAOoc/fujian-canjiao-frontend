const assert=require('assert/strict'),fs=require('fs'),mysql=require('mysql2/promise'),JSZip=require('jszip'),ts=require('typescript'),vm=require('vm');
const {normalize,decodeColor,encodeColor}=require('./map-styles.cjs'),{feature,parseKml,toKml,readFile}=require('./map-files.cjs'),{createApp,initializeSchema}=require('./server.cjs');
const config=require('../.local/config.json'),database=`fjcj_styles_test_${Date.now()}_${process.pid}`,password='Style-Test-only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};let root,pool,server,base;
const xml=fs.readFileSync('local/map-style-example.kml','utf8'),parsed=parseKml(xml),byName=(rows,s)=>rows.find(f=>f.properties.name.includes(s));
const line=byName(parsed.features,'路线'),area=byName(parsed.features,'区域'),point=byName(parsed.features,'监测点');
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const form=body instanceof FormData,r=await fetch(base+url,{method,headers:{authorization:`Bearer ${token}`,...(body&&!form?{'content-type':'application/json'}:{})},...(body?{body:form?body:JSON.stringify(body)}:{})}),d=binary?Buffer.from(await r.arrayBuffer()):await r.json();assert.equal(r.status,status,`${url}: ${binary?'binary':JSON.stringify(d).slice(0,500)}`);return d;}
async function main(){
 assert.deepEqual(decodeColor('7fff0000'),{color:'#0000ff',opacity:127/255});
 for(const hex of ['00000000','ffffffff','80c37a1f','ff003366']){const c=decodeColor(hex);assert.equal(encodeColor(c.color,c.opacity),hex);}
 assert.equal(line.properties.style.lineColor,'#ff0000');assert.equal(line.properties.style.lineOpacity,128/255);assert.equal(line.properties.highlightStyle.lineColor,'#ffff00');assert.equal(line.properties.highlightStyle.lineWidth,8);
 assert.equal(area.properties.style.fillColor,'#00ff00');assert.equal(area.properties.style.fillOpacity,.4);assert.equal(area.properties.style.outline,false);assert.equal(area.geometry.coordinates.length,2);
 assert.equal(point.properties.style.pointColor,'#ff00ff');assert.equal(point.properties.style.pointScale,1.5);assert.equal(point.properties.style.labelColor,'#663300');
 assert.deepEqual(parseKml(toKml(parsed.features)).features,parsed.features);
 console.log('PASS KML独立ABGR手算、透明字节、普通/高亮、线宽/填充/内环及点/名称样式往返');
 const pm='<Placemark><name>x</name><styleUrl>#s</styleUrl><Style><LineStyle><width>9</width></LineStyle></Style><LineString><coordinates>119,26 120,27</coordinates></LineString></Placemark>';
 const inherited=parseKml('<kml><Document><Style id="s"><LineStyle><color>ff332211</color><width>2</width></LineStyle></Style>'+pm+'</Document></kml>').features[0];
 assert.equal(inherited.properties.style.lineColor,'#112233');assert.equal(inherited.properties.style.lineWidth,9);
 const noRef=parseKml('<kml><Document><Style id="s"><LineStyle><color>ff332211</color></LineStyle></Style>'+pm.replace('<styleUrl>#s</styleUrl>','').replace('<Style><LineStyle><width>9</width></LineStyle></Style>','')+'</Document></kml>');assert.equal(noRef.features[0].properties.style,undefined);
 const empty=parseKml('<kml><Placemark><name>x</name><Style/><Point><coordinates>119,26</coordinates></Point></Placemark></kml>');assert.equal(empty.features[0].properties.style.pointColor,'#ffffff');
 assert.ok(parseKml('<kml>'+pm.replace('#s','https://example.invalid/styles.kml#s')+'</kml>').warnings.some(w=>w.includes('外部')));
 assert.ok(parseKml('<kml>'+pm+'</kml>').warnings.some(w=>w.includes('未找到')));
 console.log('PASS 共享与内联逐字段优先、不继承Document样式、空样式默认值及外部/缺失引用提示');
 for(const change of [xml.replace('800000ff','red'),xml.replace('<width>4</width>','<width>Infinity</width>'),xml.replace('<width>4</width>','<width>101</width>'),xml.replace('<fill>1</fill>','<fill>no</fill>'),xml.replace('<scale>1.5</scale>','<scale>-1</scale>'),xml.replace('id="route-highlight"','id="route-normal"'),xml.replace('#route-normal','#route')])assert.throws(()=>parseKml(change),{status:400});
 for(const invalid of [{lineColor:'url(https://invalid)'},{lineOpacity:NaN},{fill:'false'},{pointScale:Infinity},{markerFile:'https://invalid'},{lineWidth:-1}])assert.throws(()=>normalize(invalid),{status:400});
 const icons=parseKml(xml.replace('<scale>1.5</scale>','<scale>1.5</scale><Icon><href>https://invalid/icon.png</href></Icon>').replace('<color>800000ff</color>','<color>800000ff</color><colorMode>random</colorMode>'));
 assert.ok(icons.warnings.some(w=>w.includes('未加载')));assert.ok(icons.warnings.some(w=>w.includes('随机')));
 const zip=new JSZip();zip.file('doc.kml',xml);zip.file('icons/icon.png','test');const kmz=await readFile(await zip.generateAsync({type:'nodebuffer'}),'样式.kmz');assert.equal(byName(kmz.features,'路线').properties.highlightStyle.lineWidth,8);assert.ok(kmz.warnings.some(w=>w.includes('资源未导入')));
 console.log('PASS 循环/重复样式与非法颜色/数值/开关拦截，随机/外部图标提示及KMZ样式保留');
 const compiled=ts.transpileModule(fs.readFileSync('next/components/local-operations/map-feature-style.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,context={exports:{}};vm.runInNewContext(compiled,context);const {featureSymbol}=context.exports;
 assert.equal(featureSymbol('LineString',line.properties,'#000').lineOpacity,128/255);assert.equal(featureSymbol('LineString',line.properties,'#000',true).lineWidth,8);assert.equal(featureSymbol('Polygon',area.properties,'#000').lineOpacity,0);assert.equal(featureSymbol('Point',point.properties,'#000').markerWidth,18);assert.equal(featureSymbol('Point',point.properties,'#000').textFill,'#663300');
 console.log('PASS 卫星符号转换保留透明度/高亮宽度/隐藏边界和点名称，零值不被默认值覆盖');
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login','',{username:'admin',password}),users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['observer','student'],['outsider','teacher']]){const u=await req('/users',admin.token,{username,displayName:username,role,password},201);users[username]={id:u.id,...await req('/login','',{username,password})};}
 const {teacher:t,student:s,observer:o,outsider:x}=users,e=await req('/ops/events',t.token,{name:'虚构样式课堂',category:'课堂',description:'软件验收',location:'虚构',occurredAt:'2026-11-08T12:00:00Z',lon:119.3,lat:26},201);
 await req(`/ops/events/${e.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'},{userId:o.id,role:'observer'}]},200,'PUT');
 const fd=new FormData();fd.append('file',new Blob([xml]),'style.kml');const preview=await req(`/ops/events/${e.id}/features/preview`,s.token,fd);
 assert.equal((await req(`/ops/events/${e.id}/features`,s.token)).length,0);assert.deepEqual(byName(preview.features,'路线').properties.style,line.properties.style);
 const payload={requestId:preview.requestId,features:preview.features};await req(`/ops/events/${e.id}/features/import`,s.token,payload,201);assert.equal((await req(`/ops/events/${e.id}/features/import`,s.token,payload,201)).repeated,true);
 let rows=await req(`/ops/events/${e.id}/features`,o.token),saved=byName(rows,'路线');assert.deepEqual(saved.properties.highlightStyle,line.properties.highlightStyle);
 const collection=await req(`/ops/geojson?eventId=${e.id}`,o.token);assert.equal(byName(collection.features,'区域').properties.style.outline,false);
 await req(`/ops/features/${saved.id}`,o.token,{...saved,properties:{...saved.properties,name:'不准改'}},403,'PUT');await req(`/ops/events/${e.id}/features`,x.token,undefined,403);
 const changed={...saved,properties:{...saved.properties,style:{...saved.properties.style,lineWidth:6}}};await req(`/ops/features/${saved.id}`,s.token,changed,200,'PUT');await req(`/ops/features/${saved.id}`,s.token,changed,409,'PUT');
 rows=await req(`/ops/events/${e.id}/features`,s.token);saved=rows.find(f=>f.id===saved.id);assert.equal(saved.properties.style.lineWidth,6);assert.equal(saved.properties.highlightStyle.lineWidth,8);
 const exported=parseKml((await req(`/ops/events/${e.id}/features/export.kml`,o.token,undefined,200,'GET',true)).toString());assert.equal(byName(exported.features,'路线').properties.style.lineWidth,6);assert.deepEqual(byName(exported.features,'区域').properties.style,area.properties.style);
 await req(`/ops/features/${saved.id}/archive`,s.token,{version:saved.version,archived:true,reason:'课堂归档'});saved=(await req(`/ops/events/${e.id}/features`,s.token)).find(f=>f.id===saved.id);await req(`/ops/features/${saved.id}/archive`,s.token,{version:saved.version,archived:false,reason:'课堂恢复'});assert.equal((await req(`/ops/geojson?eventId=${e.id}`,s.token)).features.find(f=>f.id===saved.id).properties.style.lineWidth,6);
 console.log('PASS HTTP预览/幂等导入/重新读取/编辑冲突/归档恢复/GeoJSON和KML均保留样式，观察及外部权限隔离');
 fs.writeFileSync('.local/map-styles-proof.json',JSON.stringify({at:new Date().toISOString(),groups:5,features:parsed.features,warnings:icons.warnings},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_styles_test_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
