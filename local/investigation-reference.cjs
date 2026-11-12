const reference=require('./investigation-reference.json');
const fields=require('./catalog.json').find(item=>item.key==='chemical').fields.map(({key,label})=>({key,label}));
const metadata={source:reference.source,origin:reference.origin,retrievedAt:reference.retrievedAt,version:reference.version,count:reference.chemicals.length,namedCount:reference.chemicals.filter(row=>row.name).length};
const present=value=>value!==null&&value!==undefined&&value!=='';
const title=row=>row.name||row.nameEn||row.synonymsEn||row.casNo||`原站条目 ${row.id}`;
const index=reference.chemicals.map(row=>({row,text:[row.id,row.name,row.nameEn,row.synonyms,row.synonymsEn,row.casNo].filter(present).join(' ').toLocaleLowerCase()}));
const fail=(message,status=400)=>{const e=new Error(message);e.status=status;throw e;};
function searchChemicals(query='',page=1){
 if(typeof query!=='string'||query.length>200)fail('查询文字最多200字');
 if(!Number.isSafeInteger(page)||page<1||page>10000)fail('查询页码无效');
 const q=query.trim().toLocaleLowerCase(),matches=index.filter(item=>!q||item.text.includes(q)),size=30;
 return {metadata,total:matches.length,page,size,list:matches.slice((page-1)*size,page*size).map(({row})=>({id:row.id,title:title(row),name:row.name,casNo:row.casNo}))};
}
function chemicalDetail(id){
 const row=reference.chemicals.find(row=>row.id===id);if(!row)fail('原站物质条目不存在',404);
 const values=fields.filter(field=>present(row[field.key])).map(field=>({...field,value:row[field.key]}));
 return {id,title:title(row),metadata,fields:values,missingFields:fields.length-values.length,
  excerpt:`${reference.source} · 物质条目 ${id} · 采集 ${reference.retrievedAt}\n资料摘录（不构成现场确认）：${title(row)}\n${values.map(field=>`${field.label}：${String(field.value)}`).join('\n')}`};
}
function register(app,{base,route,check}){
 app.get(`${base}/manual/reference/chemicals`,route(async(req,res)=>{
  check(Object.keys(req.query).every(key=>['q','page'].includes(key)),'查询参数无效');
  check(req.query.page===undefined||typeof req.query.page==='string'&&/^[1-9]\d*$/.test(req.query.page),'查询页码无效');
  res.json(searchChemicals(req.query.q??'',req.query.page===undefined?1:Number(req.query.page)));
 }));
 app.get(`${base}/manual/reference/chemicals/:id`,route(async(req,res)=>{
  check(/^\d+$/.test(req.params.id)&&Number.isSafeInteger(Number(req.params.id)),'物质条目编号无效');res.json(chemicalDetail(Number(req.params.id)));
 }));
 app.get(`${base}/manual/reference/traits`,route(async(req,res)=>res.json({metadata,colors:reference.colors,odors:reference.odors})));
}
module.exports={reference,metadata,fields,searchChemicals,chemicalDetail,register};
