// Import the complete original event list as read-only snapshots.
// The local teaching cases are kept separate because the original list also
// contains an unnamed historical row that is not suitable as a runnable case.
const fs=require('fs'),path=require('path'),mysql=require('mysql2/promise'),{createHash}=require('crypto');
const config=require('../.local/config.json');
const source=path.resolve('.local/reference/original-catalog/event.json');
const kind='original-event-list';
const stable=id=>{const h=createHash('sha256').update(`fjcj-original-event-list-v1:${id}`).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
async function main(){
  if(!fs.existsSync(source))throw Error('缺少原站事件列表快照');
  const capture=JSON.parse(fs.readFileSync(source,'utf8')),data=capture.response?.data,list=data?.list;
  if(!Array.isArray(list)||Number(data.total)!==list.length)throw Error('原站事件列表快照不完整');
  const db=await mysql.createConnection({host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,database:config.database,charset:'utf8mb4'});
  try{
    const [[owner]]=await db.query("SELECT id FROM teaching_user WHERE role='admin' ORDER BY created_at,id LIMIT 1");
    if(!owner)throw Error('未找到管理员');
    let inserted=0;
    await db.beginTransaction();
    for(const row of list){
      const originalId=String(row.eventId??row.id??'unknown');
      const title=`原站事件列表快照 · ${String(row.eventName||'未命名事件')}`.slice(0,300);
      const payload={originalId,raw:row,sourceUrl:capture.url,capturedAt:capture.capturedAt,_provenance:{source:'SCET 原站事件列表',origin:capture.url,retrievedAt:capture.capturedAt,originalId,importedOriginalCatalog:true,note:'完整原站事件列表只读快照；本地可运行教学案例单独维护，未命名或缺少演示动作的记录不会自动发布为课程。'}};
      const [result]=await db.execute('INSERT IGNORE INTO operation_record(id,kind,owner_id,title,data_json,published) VALUES(?,?,?,?,?,0)',[stable(originalId),kind,owner.id,title,JSON.stringify(payload)]);
      inserted+=result.affectedRows;
    }
    await db.commit();
    console.log(JSON.stringify({prepared:list.length,inserted,visibility:'管理员私有',source:capture.url},null,2));
  }catch(e){await db.rollback();throw e;}finally{await db.end();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
