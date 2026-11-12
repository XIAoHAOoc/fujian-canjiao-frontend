// Attach verified copies of downloaded original documents to the matching imported records.
const fs=require('fs'),path=require('path'),mysql=require('mysql2/promise'),{createHash}=require('crypto');
const config=require('../.local/config.json');
const sourceRoot=path.resolve('.local/reference/original-catalog-files');
const destinationRoot=path.resolve(config.attachmentDir||path.join('.local','uploads',config.database));
const manifest=JSON.parse(fs.readFileSync(path.join(sourceRoot,'manifest.json'),'utf8'));
const idFor=(prefix,value)=>{const h=createHash('sha256').update(prefix+value).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
const recordId=(kind,id)=>idFor('fjcj-original-catalog-v1:',`${kind}:${id}`);
const attachmentId=item=>idFor('fjcj-original-attachment-v1:',`${item.kind}:${item.id}:${item.file}`);
async function main(){
 const db=await mysql.createConnection({host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,database:config.database,charset:'utf8mb4'}),created=[];
 let attached=0,existing=0,missing=0;
 try{
  await db.beginTransaction();fs.mkdirSync(destinationRoot,{recursive:true});
  for(const item of manifest.items){
   if(item.status!=='ok'||!['environmental-law','emergency-plan'].includes(item.kind)||!/^[0-9a-f]{64}$/.test(item.key))continue;
   const rid=recordId(item.kind,item.id),aid=attachmentId(item),[[record]]=await db.execute('SELECT id,owner_id FROM operation_record WHERE id=? AND kind=?',[rid,item.kind]);
   if(!record){missing++;continue;}
   const [[old]]=await db.execute('SELECT id FROM operation_attachment WHERE id=?',[aid]);if(old){existing++;continue;}
   const input=fs.readFileSync(path.join(sourceRoot,item.key));
   if(input.length!==item.bytes||createHash('sha256').update(input).digest('hex')!==item.sha256)throw Error('原站资料文件校验失败');
   const output=path.join(destinationRoot,aid);fs.writeFileSync(output,input,{flag:'wx'});created.push(output);
   const name=path.basename(item.file.replace(/\\/g,'/')).slice(0,200);
   await db.execute('INSERT INTO operation_attachment(id,event_id,owner_id,filename,mime,bytes,sha256) VALUES(?,?,?,?,?,?,?)',[aid,null,record.owner_id,name,'application/octet-stream',input.length,item.sha256]);
   await db.execute('INSERT INTO operation_record_attachment(record_id,attachment_id) VALUES(?,?)',[rid,aid]);attached++;
  }
  await db.commit();console.log(JSON.stringify({attached,existing,missing}));
 }catch(e){await db.rollback();for(const file of created)if(fs.existsSync(file))fs.unlinkSync(file);throw e;}finally{await db.end();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
