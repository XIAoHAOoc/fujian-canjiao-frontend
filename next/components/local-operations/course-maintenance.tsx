import {useRef,useState} from 'react';
import {Alert,Button,Space} from 'antd';
import {download} from './common';
import {apiAllowed} from './subsystems';

// Course creation is intentionally disabled in the teacher UI. Existing courses
// remain readable and can still be archived or restored by their owner.
export default function CourseMaintenance({api,user,filters,trash,onToggleTrash}:any){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),teacher=user.role!=='student';
 const action=async fn=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e:any){setError(e.message);}finally{lock.current=false;setBusy(false);}};
 const exportList=()=>action(async()=>{const q=new URLSearchParams(Object.entries(filters).filter(([,v])=>!!v).map(([k,v])=>[k,String(v)]));if(trash)q.set('archived','1');if(filters.date){const start=new Date(filters.date+'T00:00:00'),end=new Date(start);end.setDate(end.getDate()+1);q.set('dateFromUTC',start.toISOString());q.set('dateToUTC',end.toISOString());}await download(api,'/courses/export.xlsx?'+q,'课程清单.xlsx');});
 return <div style={{margin:'12px 0'}}><Space wrap>
  <Button loading={busy} disabled={!apiAllowed(user,'courses.read','GET','/courses/export.xlsx')} onClick={exportList}>导出当前筛选课程</Button>
  {teacher&&<Button onClick={onToggleTrash}>{trash?'返回有效课程':'课程回收站'}</Button>}
 </Space>{error&&<Alert type="error" message={error} style={{marginTop:12}}/>}</div>;
}
