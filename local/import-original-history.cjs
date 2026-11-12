// Preserve unique source snapshots separately from local event measurements and QC.
const fs=require('fs'),mysql=require('mysql2/promise'),{createHash}=require('crypto');
const config=require('../.local/config.json'),capture=JSON.parse(fs.readFileSync('.local/reference/original-extra/history.json','utf8'));
const fields=['event','water','node','monitoringTime','cnName','enName','itemId','value','units','standard','limitValue','lv','lon','lat'];
function stableId(row){const hash=createHash('sha256').update('original-monitoring-history-v1:'+JSON.stringify(fields.map(key=>row[key]??null))).digest('hex');return `${hash.slice(0,8)}-${hash.slice(8,12)}-5${hash.slice(13,16)}-a${hash.slice(17,20)}-${hash.slice(20,32)}`;}
async function main(){
 if(!Array.isArray(capture.items)||capture.endpoint!=='findHistoryMonitoringPage')throw Error('原站历史快照格式不正确');
 const unique=new Map(capture.items.map(row=>[stableId(row),row]));
 const db=await mysql.createConnection({host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,database:config.database,charset:'utf8mb4'});
 try{
  const [[owner]]=await db.query("SELECT id FROM teaching_user WHERE role='admin' ORDER BY created_at,id LIMIT 1");if(!owner)throw Error('未找到管理员账号');
  let inserted=0;await db.beginTransaction();
  for(const [id,row] of unique){
   const data=Object.fromEntries(fields.map(key=>[key,row[key]??null]));
   data._provenance={source:'原站历史监测列表',origin:'https://dev.scet.com.cn/project/fjcj/japi/fuJianCanJiao/d-admin/monitoring/findHistoryMonitoringPage',retrievedAt:capture.capturedAt,
    note:`原站列表报告 ${capture.total} 条，但分页重复返回相同数据，本次仅保存可核对的 ${unique.size} 条不同快照。原站未返回数据质量审核依据；单位缺失保留为空，超标标记和限值仅为原站显示，不能作为本地已审核数据。`};
   const title=`原站历史快照 · ${row.event||'未命名事件'} · ${row.cnName||'未命名项目'} · ${row.monitoringTime||'时间未提供'}`.slice(0,300);
   const [result]=await db.execute('INSERT IGNORE INTO operation_record(id,kind,owner_id,title,data_json,published) VALUES(?,?,?,?,?,0)',[id,'original-monitoring-history',owner.id,title,JSON.stringify(data)]);inserted+=result.affectedRows;
  }
  let voyagesInserted=0,voyagesTotal=0;
  if(fs.existsSync('.local/reference/original-extra/voyages-complete.json')){
   const voyages=JSON.parse(fs.readFileSync('.local/reference/original-extra/voyages-complete.json','utf8'));
   if(!Array.isArray(voyages.items)||voyages.endpoint!=='shipEventPage'||voyages.total!==voyages.items.length)throw Error('原站走航事件快照不完整');
   const keys=['id','event','node','boatId','water','standard','startTime','endTime','createTime','item','startLon','startLat','endLon','endLat'];voyagesTotal=voyages.total;
   for(const row of voyages.items){
    if(row.id==null)throw Error('原站走航事件缺少编号');
    const digest=createHash('sha256').update(`original-voyage-history-v1:${row.id}`).digest('hex'),id=`${digest.slice(0,8)}-${digest.slice(8,12)}-5${digest.slice(13,16)}-a${digest.slice(17,20)}-${digest.slice(20,32)}`;
    const data=Object.fromEntries(keys.map(key=>[key,row[key]??null]));data._provenance={source:'原站走航事件列表',origin:'https://dev.scet.com.cn/project/fjcj/japi/fuJianCanJiao/d-admin/monitoring/shipEventPage',retrievedAt:voyages.capturedAt,note:'原站历史事件快照，仅保存列表返回的起止位置、时间和项目；不代表本地事件、船次、已审核监测结果或实时设备。'};
    const title=`原站走航快照 · ${row.event||'未命名事件'} · ${row.node||'未命名船舶'}`.slice(0,300);
    const [result]=await db.execute('INSERT IGNORE INTO operation_record(id,kind,owner_id,title,data_json,published) VALUES(?,?,?,?,?,0)',[id,'original-voyage-history',owner.id,title,JSON.stringify(data)]);voyagesInserted+=result.affectedRows;
   }
  }
  await db.commit();console.log(JSON.stringify({sourceTotal:capture.total,received:capture.items.length,unique:unique.size,inserted,voyagesTotal,voyagesInserted,visibility:'管理员私有'}));
 }catch(e){await db.rollback();throw e;}finally{await db.end();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
