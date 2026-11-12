const assert=require('assert/strict'),fs=require('fs/promises'),path=require('path'),{spawnSync}=require('child_process'),mysql=require('mysql2/promise'),JSZip=require('jszip'),ExcelJS=require('exceljs');
const slab=require('./slab.cjs'),clouds=require('./slab-cloud-parameters.cjs'),receptor=require('./slab-receptor.cjs'),{runtime}=require('./install-slab.cjs'),{createApp,initializeSchema}=require('./server.cjs');
const config=require('../.local/config.json'),database=`fjcj_receptor_test_${Date.now()}_${process.pid}`,password='Receptor-Test-only-2026!';
const options={host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,charset:'utf8mb4',timezone:'Z'};let root,pool,server,base;
async function req(url,token,body,status=200,method=body?'POST':'GET',binary=false){const r=await fetch(base+url,{method,headers:{...(token?{authorization:`Bearer ${token}`} :{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),d=binary?Buffer.from(await r.arrayBuffer()):await r.json();assert.equal(r.status,status,`${url}: ${binary?'binary':JSON.stringify(d).slice(0,500)}`);return d;}
function source(output,n){return{id:'source-'+n,name:'官方参考'+n,version:'epa-slab-2010-adapter-1.1',model:'slab',output};}
const input=(s,weatherIndex=0,patch={})=>({sourceId:s.id,weatherIndex,x:100,y:20,z:1,basis:'官方算例参数的课堂公式复核，固定关心点和原表时刻，不作为真实事故评价。',useCloudBx:s.output.input.idspl===4,...patch});
async function main(){
 const cases=[];
 for(let n=1;n<=4;n++){
  const raw=await fs.readFile(path.join(runtime,'INPR'+n),'ascii'),predict=await fs.readFile(path.join(runtime,'OUTPR'+n),'ascii'),p=slab.decode(raw),saved={engine:'slab',input:p,artifact:{input:raw,predict,inputSha256:slab.hash(raw),predictSha256:slab.hash(predict)}};
  const parsed=clouds.native(saved);assert.equal(parsed.runs.length,p.meteorology.length);for(const r of parsed.runs){assert.equal(r.cloud.length,61);assert.equal(r.contour.length,61);if(p.idspl===4)assert.equal(r.bxMismatch.length,60);}
  const src=source(saved,n);for(let w=0;w<p.meteorology.length;w++){const a=receptor.run(input(src,w),src),b=receptor.run(input(src,w,{y:-20}),src);assert.deepEqual(a.points.map(p=>p.concentration),b.points.map(p=>p.concentration));receptor.verify(a);cases.push({src,result:a});}
 }
 assert.equal(cases.length,5);assert.ok(cases[0].result.points.some(p=>p.segment===1));assert.equal(cases[2].result.points[0].concentration,null);assert.equal(cases[3].result.points[0].reportedBx,14.9);assert.equal(cases[3].result.points[0].parameters.bx,13.5);assert.equal(cases[4].result.sourceResult.input.idspl,3);
 console.log('PASS 四组官方文件五气象、两原表逐列61行、瞬时bx差异60行和垂直首行-1、时间回跳分段及零宽度缺失');
 // Separate implementation: Python regex tables, bisect interpolation and math.erfc.
 const python=String.raw`import json,sys,re,math,bisect
data=json.load(sys.stdin); out=[]
for case in data:
 raw=case['src']['output']['artifact']['predict']; p=case['result']['input']; blocks=re.split(r'^problem input\s*$',raw,flags=re.M)[1:]; block=blocks[p['weatherIndex']]
 cloudsec=block.split('instantaneous spatially averaged cloud parameters')[1].split('time averaged')[0]
 cloudlines=cloudsec.splitlines(); h=next(i for i,l in enumerate(cloudlines) if re.match(r'\s*x\s+zc\s+h\s+bb\s+b\s+bbx',l)); cloud=[list(map(float,l.split())) for l in cloudlines[h+1:h+62]]
 section=block.split('concentration contour parameters')[1]; lines=section.splitlines(); head=next(i for i,l in enumerate(lines) if re.match(r'\s*[xt]\s+cc\([xt]\)',l)); rows=[list(map(float,l.split())) for l in lines[head+1:head+62]]
 instant=len(rows[0])==9; x,y,z=p['x'],p['y'],p['z']; answer=[]
 if not instant:
  xx=[r[0] for r in rows]; j=bisect.bisect_left(xx,x)
  if xx[j]==x: spatial=rows[j][1:6]
  else:
   f=(x-xx[j-1])/(xx[j]-xx[j-1]); spatial=[a+f*(b-a) for a,b in zip(rows[j-1][1:6],rows[j][1:6])]
 for i,r in enumerate(rows):
  if instant: time,cc,b,bc,zc,sig,xc,bx,bxx=r; bx=cloud[i][6]
  else: cc,b,bc,zc,sig=spatial; time,xc,bx,bxx=r[6:10]
  if min(bxx,bc,sig)<=0: answer.append(None); continue
  a=(x-xc+bx)/(math.sqrt(2)*bxx); bb=(x-xc-bx)/(math.sqrt(2)*bxx)
  if a>=0 and bb>=0: fx=math.erfc(bb)-math.erfc(a)
  elif a<=0 and bb<=0: fx=math.erfc(-a)-math.erfc(-bb)
  else: fx=math.erf(a)-math.erf(bb)
  fy=math.erf((y+b)/(math.sqrt(2)*bc))-math.erf((y-b)/(math.sqrt(2)*bc))
  fz=math.exp(-.5*((z-zc)/sig)**2)+math.exp(-.5*((z+zc)/sig)**2)
  answer.append(min(1,cc*fx*fy*fz))
 out.append(answer)
json.dump(out,sys.stdout)`;
 const independent=spawnSync('python',['-c',python],{input:JSON.stringify(cases),encoding:'utf8',maxBuffer:1024*1024});assert.equal(independent.status,0,independent.stderr);const expected=JSON.parse(independent.stdout);
 expected.forEach((rows,i)=>rows.forEach((v,j)=>{const actual=cases[i].result.points[j].concentration;if(v===null)assert.equal(actual,null);else assert.ok(Math.abs(v-actual)<1e-12+Math.abs(v)*1e-10,`${i}/${j}: ${actual} vs ${v}`);}));
 assert.ok(Math.abs(receptor.erfc(1)-.15729920705028513)<1e-14);assert.ok(receptor.erfDifference(10,9)>0);assert.equal(receptor.erfDifference(0,0),0);
 console.log('PASS Python独立读取官方原表、空间插值和math.erf/erfc逐点复核305样本，横向对称与尾部精度');
 const src=cases[2].src,p=input(src);for(const change of [{x:-1},{x:100000},{y:Infinity},{z:-1},{basis:'短'},{weatherIndex:99},{useCloudBx:true},{unexpected:1}])assert.throws(()=>receptor.run({...p,...change},src));assert.throws(()=>receptor.run({...input(cases[3].src),useCloudBx:false},cases[3].src),/bx/);
 for(const mutate of [r=>r.points[3].concentration=99,r=>r.sourceResult.artifact.predict+='x',r=>r.sourcePredictSha256='bad',r=>r.peak.time=0,r=>r.input.x=101]){const broken=structuredClone(cases[2].result);mutate(broken);assert.throws(()=>receptor.verify(broken));}
 const short=src.output.artifact.predict.replace(/\n  1.02E\+00  3.84E-01[^\r\n]*\r?\n/,'\n');assert.throws(()=>clouds.parse(short,src.output.input),{status:422});
 console.log('PASS 超出原表范围、单位/数值/未知参数、瞬时bx未确认、缺行与原文件及复算记录损坏拦截');
 await fs.writeFile('.local/slab-receptor-proof.json',JSON.stringify({cases:cases.map(c=>c.result),independent:expected},null,2));
 root=await mysql.createConnection(options);await root.query(`CREATE DATABASE ${database}`);pool=mysql.createPool({...options,database});await initializeSchema(pool,{...config,adminPassword:password});server=await new Promise(resolve=>{const s=createApp(pool,{...config,database}).listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/local-api`;
 const admin=await req('/login',null,{username:'admin',password}),users={};for(const [username,role]of [['teacher','teacher'],['student','student'],['observer','student'],['other','student']]){const u=await req('/users',admin.token,{username,displayName:username,role,password},201);users[username]={id:u.id,...await req('/login',null,{username,password})};}const{teacher:t,student:s,observer:o,other:x}=users;
 const original=await req('/ops/models',s.token,{name:'官方水平源',model:'slab',input:src.output.input},201),sourceJson=JSON.stringify((await req('/ops/models',s.token)).find(m=>m.id===original.id)),saved=await req('/ops/models',s.token,{name:'虚构关心点公式复算',model:'slab-receptor',input:{...p,sourceId:original.id}},201);assert.equal(saved.points.length,61);assert.equal(saved.sourcePredictSha256,original.artifact.predictSha256);assert.equal(JSON.stringify((await req('/ops/models',s.token)).find(m=>m.id===original.id)),sourceJson);
 const word=await JSZip.loadAsync(await req(`/ops/models/${saved.id}/export.docx`,s.token,undefined,200,'GET',true)),xml=await word.file('word/document.xml').async('string');for(const str of ['原参数公式后处理',saved.sourcePredictSha256,original.id,'不是连续时间真峰值','未定义'])assert.ok(xml.includes(str),str);
 const book=new ExcelJS.Workbook();await book.xlsx.load(await req(`/ops/models/${saved.id}/export`,s.token,undefined,200,'GET',true));const sheet=book.getWorksheet('固定关心点61样本');assert.equal(sheet.rowCount,62);assert.equal(sheet.getCell('D2').value,null);assert.equal(sheet.getCell('D3').value,saved.points[1].concentration);assert.equal(sheet.getCell('N3').value,saved.points[1].parameters.bx);assert.equal(book.getWorksheet('原云团状态').rowCount,62);
 const zip=await JSZip.loadAsync(await req(`/ops/models/${saved.id}/artifacts.zip`,s.token,undefined,200,'GET',true));assert.equal(await zip.file('input').async('string'),original.artifact.input);assert.equal(await zip.file('predict').async('string'),original.artifact.predict);assert.equal(JSON.parse(await zip.file('receptor.json').async('string')).sourcePredictSha256,original.artifact.predictSha256);
 for(const ext of ['export','export.docx','artifacts.zip'])await req(`/ops/models/${saved.id}/${ext}`,x.token,undefined,403);
 await req('/ops/models',x.token,{name:'跨用户来源',model:'slab-receptor',input:{...p,sourceId:original.id}},403);
 console.log('PASS 实际HTTP复算保存和来源不变、61点Excel原值/缺失与参数、Word和ZIP来源哈希、原文件逐字节及个人隔离');
 const event=await req('/ops/events',t.token,{name:'虚构SLAB课堂',category:'大气泄漏',description:'测试',location:'虚构',occurredAt:'2026-11-08T12:00:00Z',lon:119.3,lat:26},201);await req(`/ops/events/${event.id}/members`,t.token,{version:1,members:[{userId:s.id,role:'operator'},{userId:o.id,role:'observer'}]},200,'PUT');const model=await req('/ops/models',s.token,{name:'事件SLAB',model:'slab',input:src.output.input,eventId:event.id},201);
 const ep={...p,sourceId:model.id};await req('/ops/models',o.token,{name:'观察员不能保存',model:'slab-receptor',input:ep,eventId:event.id},403);await req('/ops/models',s.token,{name:'事件与个人来源不混用',model:'slab-receptor',input:ep},403);
 const shared=await req('/ops/models',s.token,{name:'事件关心点',model:'slab-receptor',input:ep,eventId:event.id},201);await req(`/ops/models/${shared.id}/export`,o.token,undefined,200,'GET',true);await req(`/ops/models/${shared.id}/export`,x.token,undefined,403);
 const role=await req('/ops/admin/access/roles',admin.token,{name:'只读模型',pages:['models'],menus:['models'],apis:['models.read']},201);await req(`/ops/admin/access/users/${s.id}`,admin.token,{version:0,roleIds:[role.id]},200,'PUT');await req('/ops/models',s.token,{name:'只读不保存',model:'slab-receptor',input:ep,eventId:event.id},403);
 console.log('PASS 事件来源隔离、观察员读取与写限制、外部人员及模型只读权限');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();if(root){assert.match(database,/^fjcj_receptor_test_\d+_\d+$/);await root.query(`DROP DATABASE IF EXISTS ${database}`);await root.end();}});
