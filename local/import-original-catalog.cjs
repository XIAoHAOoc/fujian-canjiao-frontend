// Import captured original-site lists into the local catalog, without overwriting user records.
const fs=require('fs'),path=require('path'),mysql=require('mysql2/promise'),{createHash}=require('crypto');
const config=require('../.local/config.json'),catalog=require('./catalog.json');
const root=path.join(__dirname,'../.local/reference/original-catalog');
const excluded=new Set(['chemical','event','emulation','scjx-monitoring-substances-colour','scjx-monitoring-substances','scjx-monitoring-substances-sampling','scjx-monitoring-substances-smell','scjx-monitoring-substances-way','professional-model-result']);
const idFor=(kind,id)=>{const h=createHash('sha256').update(`fjcj-original-catalog-v1:${kind}:${id}`).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
const relationKeys={companyId:'company',expertResourcesId:'resources',emergencyWarehouseId:'warehouse'};
const standardKey=value=>String(value||'').toUpperCase().replace(/[\s—–－]/g,match=>match.trim()?'-':'');
const standards=new Set(require('./monitoring-standards.json').map(item=>standardKey(item.number)));
const records=[],links=[],skipped=[];
for(const def of catalog){
 if(excluded.has(def.key))continue;
 const filename=path.join(root,`${def.key}.json`);if(!fs.existsSync(filename)){skipped.push(`${def.key}: 未取得原站列表`);continue;}
 const capture=JSON.parse(fs.readFileSync(filename,'utf8')),res=capture.response,d=res?.data,list=Array.isArray(d)?d:d?.list;
 if(!Array.isArray(list)||!(res?.statusCode===200||res?.code===200)||(d?.total!=null&&Number(d.total)!==list.length)){skipped.push(`${def.key}: 列表不完整`);continue;}
 for(const row of list){
  const originalId=row.id??row.cardId;if(originalId==null){skipped.push(`${def.key}: 缺少原站编号`);continue;}
  const rawTitle=row.name||row.eventName||row.cardTitle;
  if(def.key==='environmental-law'){
   if(!rawTitle)continue;
   const key=standardKey(row.standardNum);
   if(key&&key!=='/'){
    if(standards.has(key))continue;
    standards.add(key);
   }
  }
  const title=String(rawTitle||`原站条目 ${originalId}（未提供名称）`).trim().slice(0,300);
  const data={},id=idFor(def.key,originalId),refs=[];
  for(const f of def.fields){
   let value=row[f.key];
   if(f.type==='reference'){
    const relation=row[relationKeys[f.key]],sourceId=relation&&typeof relation==='object'?relation.id:relation;
    value=sourceId!=null?idFor(f.target,sourceId):null;
    if(value)refs.push({id:value,target:f.target,sourceId});
   }else if(value===undefined||value===null||value==='')value=null;
   else if(f.type==='number'||f.type==='integer')value=Number.isFinite(Number(value))?Number(value):null;
   else if(f.type==='datetime')value=Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;
   else if(f.type!=='json')value=typeof value==='object'?JSON.stringify(value):String(value);
   data[f.key]=value;
  }
  data._provenance={source:'SCET 原站资料库',origin:capture.url,retrievedAt:capture.capturedAt,originalId,importedOriginalCatalog:true,
   note:'来自原站列表，可能为历史或教学演示资料；缺失字段保持为空。资源位置、联系方式及有效性需由负责人核对。'};
  const privateRecord=def.key.startsWith('yjzy-')||def.key==='emergency-plan'||!rawTitle||def.key==='fzjx-teaching-information-card'&&(row.eventId==null||!row.cardValue);
  records.push({id,kind:def.key,title,data,published:privateRecord?0:1,refs});
 }
}
// The generic original emulation list is empty, but the original case snapshots
// contain the 100 per-stage actions used by the case player.
const actionDef=catalog.find(item=>item.key==='emulation');
for(const item of require('./cases.cjs').library)for(const stage of item.stages)for(const action of stage.actions){
 const sourceId=`${item.builtinSourceKey||item.eventId}:${action.id}`,data={};
 for(const field of actionDef.fields){const value=action[field.key];data[field.key]=value==null||value===''?null:typeof value==='object'?JSON.stringify(value):String(value);}
 data._provenance={source:item.source||'原项目案例资料',origin:'https://dev.scet.com.cn/project/fjcj',retrievedAt:'未记录',originalId:sourceId,importedOriginalCatalog:true,note:'来自原项目案例演示动作；动作与当前案例版本关联请以案例演示页为准。'};
 records.push({id:idFor('emulation',sourceId),kind:'emulation',title:`${item.eventName} · ${stage.name} · ${action.eventAction}`.slice(0,300),data,published:1,refs:[]});
}
async function main(){
 const db=await mysql.createConnection({host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,database:config.database,charset:'utf8mb4'});
 try{
  const [[owner]]=await db.query("SELECT id FROM teaching_user WHERE role='admin' ORDER BY created_at,id LIMIT 1");if(!owner)throw Error('未找到管理员账号');
  const counts={},privateCounts={};await db.beginTransaction();
  for(const item of records){const [r]=await db.execute('INSERT IGNORE INTO operation_record(id,kind,owner_id,title,data_json,published) VALUES(?,?,?,?,?,?)',[item.id,item.kind,owner.id,item.title,JSON.stringify(item.data),item.published]);counts[item.kind]=(counts[item.kind]||0)+r.affectedRows;if(r.affectedRows&&!item.published)privateCounts[item.kind]=(privateCounts[item.kind]||0)+1;if(r.affectedRows)links.push(item);}
  let linked=0,unresolved=0,completedFields=0;
  for(const item of links)for(const ref of item.refs){const [[target]]=await db.execute('SELECT id FROM operation_record WHERE id=? AND kind=?',[ref.id,ref.target]);if(target){await db.execute('INSERT IGNORE INTO operation_reference(record_id,target_id) VALUES(?,?)',[item.id,ref.id]);linked++;}else unresolved++;}
  const monitoringFile=path.join(root,'scjx-monitoring-substances.json');
  if(fs.existsSync(monitoringFile)){
   const capture=JSON.parse(fs.readFileSync(monitoringFile,'utf8'));
   for(const row of capture.response?.data?.list||[]){
    if(!row.cas||row.id==null)continue;
    const h=createHash('sha256').update(`fjcj-reference-v1:scjx-monitoring-substances:${row.id}`).digest('hex');
    const id=`${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;
    const [result]=await db.execute("UPDATE operation_record SET data_json=JSON_SET(data_json,'$.cas',?) WHERE id=? AND kind='scjx-monitoring-substances' AND version=1 AND (JSON_UNQUOTE(JSON_EXTRACT(data_json,'$.cas')) IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(data_json,'$.cas'))='null')",[String(row.cas),id]);
    completedFields+=result.affectedRows;
   }
  }
  await db.commit();console.log(JSON.stringify({prepared:records.length,inserted:counts,private:privateCounts,linked,unresolved,completedFields,skipped},null,2));
 }catch(e){await db.rollback();throw e;}finally{await db.end();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
