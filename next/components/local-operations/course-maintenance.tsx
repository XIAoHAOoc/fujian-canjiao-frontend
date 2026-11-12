import {useRef,useState} from 'react';
import {Alert,Button,Collapse,Modal,Space,Table,Typography,Upload} from 'antd';
import {download} from './common';
import {apiAllowed} from './subsystems';
export default function CourseMaintenance({api,user,filters,trash,onToggleTrash,onReload}:any){
 const [open,setOpen]=useState(false),[preview,setPreview]=useState<any>(null),[result,setResult]=useState<any>(null),[filename,setFilename]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');const lock=useRef(false);
 const teacher=user.role!=='student',allowed=(permission,method,path)=>apiAllowed(user,permission,method,path);
 const action=async fn=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e:any){setError(e.message);}finally{lock.current=false;setBusy(false);}};
 const exportList=()=>action(async()=>{const q=new URLSearchParams(Object.entries(filters).filter(([,v])=>!!v).map(([k,v])=>[k,String(v)]));if(trash)q.set('archived','1');if(filters.date){const start=new Date(filters.date+'T00:00:00'),end=new Date(start);end.setDate(end.getDate()+1);q.set('dateFromUTC',start.toISOString());q.set('dateToUTC',end.toISOString());}await download(api,'/courses/export.xlsx?'+q,'课程清单.xlsx');});
 const upload=async file=>{await action(async()=>{setPreview(null);setResult(null);setFilename(file.name);if(!/\.xlsx$/i.test(file.name)||file.size>2*1024*1024)throw Error('请选择不超过2MB的.xlsx建课清单');const data=new FormData();data.append('file',file);setPreview(await api('/courses/import/preview',{method:'POST',form:data}));});return false;};
 const commit=()=>action(async()=>{const r=await api(`/courses/import/${preview.previewId}/commit`,{method:'POST',body:{}});setResult(r);await onReload();});
 return <div style={{margin:'12px 0'}}><Space wrap>
  <Button loading={busy} disabled={!allowed('courses.read','GET','/courses/export.xlsx')} onClick={exportList}>导出当前筛选课程</Button>
  {teacher&&<><Button onClick={onToggleTrash}>{trash?'返回有效课程':'课程回收站'}</Button>{!trash&&<Button disabled={!allowed('courses.write','POST','/courses/import/preview')} onClick={()=>{setOpen(true);setPreview(null);setResult(null);setError('');setFilename('');}}>批量建课</Button>}</>}
 </Space>{error&&!open&&<Alert type="error" message={error} style={{marginTop:12}}/>}
 <Modal forceRender title="批量创建教学课程" open={open} width={1000} onCancel={()=>!busy&&setOpen(false)} footer={<Space><Button disabled={busy} onClick={()=>setOpen(false)}>{result?'完成':'关闭'}</Button><Button type="primary" loading={busy} disabled={!preview?.canImport||!!result||!allowed('courses.write','POST',`/courses/import/${preview?.previewId}/commit`)} onClick={commit}>按预览创建全部课程</Button></Space>}>
  <Typography.Paragraph>下载模板 → 填写课程、班级、案例编号/版本及确认方式 → 上传核对 → 创建待开课课程。后续仍须分组和开课。</Typography.Paragraph>
  <Space wrap><Button disabled={busy||!allowed('courses.read','GET','/courses/import-template.xlsx')} onClick={()=>action(()=>download(api,'/courses/import-template.xlsx','批量建课模板.xlsx'))}>下载批量建课模板</Button><Upload showUploadList={false} accept=".xlsx" beforeUpload={upload} disabled={busy||!allowed('courses.write','POST','/courses/import/preview')}><Button disabled={busy}>上传清单并预览</Button></Upload></Space>
  {filename&&<p>文件：{filename}</p>}
  {error&&<Alert type="error" showIcon message={error} style={{margin:'12px 0'}}/>}
  {preview&&<><Alert type={preview.canImport?'info':'warning'} showIcon style={{margin:'12px 0'}} message={preview.canImport?`已核对${preview.rows.length}行。确认后新建全部课程。`:'存在错误，尚未创建课程。请修改Excel后重新上传。'} description="预览15分钟有效。创建前再次核对案例版本；任一案例变化时整批不创建。同一预览重复提交返回原结果，不重复建课。"/>
   <Table<any> size="small" rowKey="row" pagination={{pageSize:10,showSizeChanger:false}} scroll={{x:850}} dataSource={preview.rows} columns={[{title:'Excel行',dataIndex:'row'},{title:'课程',dataIndex:'name'},{title:'班级',dataIndex:'className'},{title:'案例',dataIndex:'templateName'},{title:'版本',dataIndex:'templateVersion'},{title:'课前确认',render:(_,r)=>r.confirmationMode==='required'?'本人确认后开放':r.confirmationMode==='none'?'直接进入任务':'待修改'},{title:'核对',render:(_,r)=>r.errors.join('；')||'通过'}]}/>
   <Collapse items={[{key:'source',label:'来源文件复核',children:<p style={{overflowWrap:'anywhere'}}>原文件SHA-256：{preview.sourceSha256}</p>}]} />
  </>}
  {result&&<Alert style={{marginTop:16}} type="success" showIcon message={`已创建${result.courses.length}门待开课课程`} description="关闭窗口后可从课程列表进入分组。"/>}
 </Modal></div>;
}
