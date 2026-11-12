const {randomUUID}=require('crypto');
const {runModel}=require('./models.cjs');
const work=require('./event-diffusion.cjs');
const VERSION='diffusion-lesson-1.0';
const builtins=[
 {id:'ground',title:'近地面连续排放',question:'自主填写参数，计算地面浓度及影响范围。',height:0,rate:10,wind:2,windFrom:270,level:1,horizontalDiffusion:10,verticalDiffusion:5,range:2000,crossRange:500,lon:117.62064546,lat:23.78396298},
 {id:'elevated',title:'高架连续排放',question:'自主设置排放高度、气象与扩散参数，计算地面浓度及影响范围。',height:50,rate:10,wind:2,windFrom:270,level:.3,horizontalDiffusion:10,verticalDiffusion:5,range:2000,crossRange:300,lon:117.62064546,lat:23.78396298}
];
const fail=(ok,message,status=400)=>{if(!ok)throw Object.assign(new Error(message),{status});};
const copy=v=>JSON.parse(JSON.stringify(v));
function normalize(input){
 fail(input&&typeof input==='object'&&!Array.isArray(input),'请选择课堂课包');
 fail(Object.keys(input).every(k=>['id','title','question','height','rate','wind','windFrom','level','horizontalDiffusion','verticalDiffusion','range','crossRange','lon','lat','background','decayRate'].includes(k)),'课包含未知参数');
 const d={};
 for(const [k,max]of [['title',80],['question',1000]]){fail(typeof input[k]==='string'&&input[k].trim().length>0&&input[k].length<=max,`请填写${k==='title'?'课名':'观察问题'}`);d[k]=input[k].trim();}
 const raw={...input,bearing:((input.windFrom+180)%360),background:input.background??0,decayRate:input.decayRate??0};
 fail(typeof input.windFrom==='number'&&Number.isFinite(input.windFrom)&&input.windFrom>=0&&input.windFrom<360,'风向来向须为0至小于360度');
 // The classroom route requires complete inputs; do not silently substitute omitted values.
 for(const key of ['height','rate','wind','level','horizontalDiffusion','verticalDiffusion','range','crossRange','lon','lat'])fail(typeof input[key]==='number'&&Number.isFinite(input[key]),`课包缺少数值：${key}`);
 fail(input.level>0&&input.level<=1e9,'教学阈值须大于0');
 const result=runModel('gas',raw);
 for(const key of ['height','rate','wind','horizontalDiffusion','verticalDiffusion','range','crossRange','lon','lat'])d[key]=result.input[key];
 return {...d,windFrom:input.windFrom,level:input.level,background:result.input.background,decayRate:result.input.decayRate};
}
function inputs(lesson,changes){
 fail(changes&&typeof changes==='object'&&!Array.isArray(changes)&&Object.keys(changes).every(k=>['rate','wind','windFrom','height','level','horizontalDiffusion','verticalDiffusion','range','crossRange','lon','lat','background','decayRate'].includes(k)),'包含不支持的模型数值参数');
 fail(Object.values(changes).every(v=>typeof v==='number'&&Number.isFinite(v)),'模型参数须填写有限数值');
 const d=normalize({...lesson,...changes});
 const sourceInput={...d,bearing:(d.windFrom+180)%360};
 const scenario={id:'custom',name:`课堂实验：${d.title}`,pollutant:'虚构示踪物（教学假设）',lon:d.lon,lat:d.lat,occurredAt:'课堂假设：稳态连续排放',scale:`教学源Q=${d.rate} g/s，有效高度H=${d.height} m；不对应真实事故`};
 const basis=`课堂课包：${d.title}。阈值${d.level} mg/m³为教学假设；地面z=0，稳态恒风和平坦地形。本次采用Dy=${d.horizontalDiffusion}、Dz=${d.verticalDiffusion} m²/s。源点为教学地图位置，不作真实事故或安全限值。`;
 return {sourceInput,scenario,parameters:{source:basis,weather:`风速${d.wind} m/s，风从${d.windFrom}°来，烟羽向${sourceInput.bearing}°去。`,release:`学生自主填写模型数值参数。\n释放速率${d.rate} g/s，源高${d.height} m。`},mapping:{level:d.level,basis}};
}
function register(app,c){
 const {base,pool,route,tx,rows,one,parse,check,event,manage,teacher,audit}=c;
 app.get(`${base}/models/diffusion/classroom/history`,route(async(req,res)=>{
  if(req.query.eventId)await event(pool,req.query.eventId,req.localUser);
  const isStudent=req.localUser.role==='student';
  const list=await rows(pool,`SELECT m.*,u.display_name AS authorName FROM operation_model m JOIN teaching_user u ON u.id=m.author_id WHERE m.model='event-diffusion' AND ${req.query.eventId?'m.event_id=?':'m.event_id IS NULL'}${!req.query.eventId||isStudent?' AND m.author_id=?':''} ORDER BY m.created_at DESC LIMIT 100`,[...(req.query.eventId?[req.query.eventId]:[]),...(!req.query.eventId||isStudent?[req.localUser.id]:[])]);
  res.json(list.map(r=>({...parse(r.output_json),id:r.id,name:r.name,authorName:r.authorName})).filter(r=>r.input?.scenario?.name?.startsWith('课堂实验：')));
 }));
 const view=r=>({...parse(r.output_json).lesson,id:r.id,createdAt:r.created_at,teacherPreset:true});
 const latest=(db,id)=>one(db,"SELECT m.* FROM operation_diffusion_classroom c JOIN operation_model m ON m.id=c.preset_id WHERE c.event_id=?",[id]);
 app.get(`${base}/models/diffusion/classroom`,route(async(req,res)=>{
  let current=null;if(req.query.eventId){await event(pool,req.query.eventId,req.localUser);current=await latest(pool,req.query.eventId);}
  res.json({builtins:copy(builtins),current:current?view(current):null});
 }));
 app.post(`${base}/models/diffusion/classroom/preset`,route(async(req,res)=>{
  teacher(req.localUser);const input=req.body;check(input?.eventId,'先选择本节课事件，即可向该事件成员共享课包');
  const lesson=normalize(input.lesson),id=randomUUID();
  await tx(async db=>{
   const e=await event(db,input.eventId,req.localUser,true,true);manage(req.localUser,e);
   const old=await latest(db,e.id);check((old?.id||null)===(input.previousId||null),'课包已由其他窗口更新，请刷新后再开课',409);
   const output={version:VERSION,lesson};
   await rows(db,'INSERT INTO operation_model(id,event_id,author_id,name,model,model_version,input_json,output_json) VALUES(?,?,?,?,?,?,?,?)',[id,e.id,req.localUser.id,lesson.title,'diffusion-lesson',VERSION,JSON.stringify(lesson),JSON.stringify(output)]);
   await rows(db,'INSERT INTO operation_diffusion_classroom(event_id,preset_id) VALUES(?,?) ON DUPLICATE KEY UPDATE preset_id=VALUES(preset_id)',[e.id,id]);
   await audit(db,req.localUser,'diffusion.lesson.publish',e.id,{presetId:id,title:lesson.title});
  });res.status(201).json({...lesson,id,teacherPreset:true});
 }));
 app.post(`${base}/models/diffusion/classroom/run`,route(async(req,res)=>{
  const input=req.body;check(input&&typeof input==='object'&&Object.keys(input).every(k=>['eventId','presetId','changes'].includes(k)),'课堂实验参数不正确');
  const saved=await tx(async db=>{
   if(input.eventId)await event(db,input.eventId,req.localUser,true,true);
   let lesson=builtins.find(p=>p.id===input.presetId),presetId=input.presetId;
   if(!lesson){
    check(input.eventId,'共享课包须在对应事件中运行',403);
    const row=await one(db,"SELECT * FROM operation_model WHERE id=? AND model='diffusion-lesson'",[presetId]);
    check(row&&row.event_id===input.eventId,'课包不存在或不属于当前事件',403);lesson=parse(row.output_json).lesson;
   }
   const d=inputs(lesson,input.changes||{}),sourceId=randomUUID(),rangeId=randomUUID();
   const output=runModel('gas',d.sourceInput),source={id:sourceId,name:`教学求解：${lesson.title}`,model:'gas',version:output.version,output};
   const result=await work.run({scenario:d.scenario,parameters:d.parameters,model:'本地高斯烟羽',phase:'initial',mode:'calculation',modelId:sourceId,mapping:d.mapping},async()=>source);
   for(const [id,name,model,value]of [[sourceId,source.name,'gas',output],[rangeId,`课堂实验：${lesson.title}`,'event-diffusion',result]])await rows(db,'INSERT INTO operation_model(id,event_id,author_id,name,model,model_version,input_json,output_json) VALUES(?,?,?,?,?,?,?,?)',[id,input.eventId||null,req.localUser.id,name,model,value.version,JSON.stringify(value.input),JSON.stringify(value)]);
   await audit(db,req.localUser,'diffusion.lesson.run',input.eventId||rangeId,{presetId,sourceId,rangeId});
   const high=output.grid.filter(p=>p.concentration>=d.mapping.level);
   return {...result,id:rangeId,lessonSummary:{presetId,bearing:output.input.bearing,firstDistance:output.input.range/40,farthest:high.length?Math.max(...high.map(p=>p.x)):null,maximum:output.maximum}};
  });res.status(201).json(saved);
 }));
}
module.exports={register,builtins,normalize,inputs,VERSION};
