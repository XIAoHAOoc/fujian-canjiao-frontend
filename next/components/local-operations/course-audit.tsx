import {useState} from 'react';
import {Alert,Button,Descriptions,Modal,Table,Typography} from 'antd';
const {actionNames,auditFields}=require('../../../local/course-audit.cjs');
export default function CourseAudit({course,rows}:any){
 const [selected,setSelected]=useState<any>(null);
 return <>
  <Typography.Paragraph type="secondary">点击详情查看本次操作关联的任务、作答或指令。评分记录显示当次保存的分数和评语。</Typography.Paragraph>
  <Table<any> rowKey="id" dataSource={rows} scroll={{x:650}} columns={[
   {title:'时间',dataIndex:'created_at',render:date=>new Date(date).toLocaleString()},
   {title:'操作人',render:(_,row)=><>{row.actor}<br/><Typography.Text type="secondary">{row.actorUsername}</Typography.Text></>},
   {title:'操作',dataIndex:'action',render:action=>actionNames[action]||action},
   {title:'操作记录',render:(_,row)=><Button size="small" onClick={()=>setSelected(row)}>详情</Button>}
  ]}/>
  <Modal title="任务操作记录详情" open={!!selected} onCancel={()=>setSelected(null)} footer={<Button onClick={()=>setSelected(null)}>关闭</Button>} width={760} bodyStyle={{maxHeight:'65vh',overflowY:'auto'}}>
   {selected&&<>
    <Descriptions bordered size="small" column={1} items={[
     {key:'course',label:'课程',children:course.name},
     {key:'time',label:'操作时间',children:new Date(selected.created_at).toLocaleString()},
     {key:'actor',label:'操作人',children:`${selected.actor}（${selected.actorUsername}）`},
     {key:'action',label:'操作',children:actionNames[selected.action]||selected.action},
     ...auditFields(selected,course).map((f,index)=>({key:`field-${index}`,label:f.label,children:<span style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{f.value}</span>}))
    ]}/>
    {!auditFields(selected,course).length&&<Alert style={{marginTop:12}} type="info" message="本次操作未记录附加内容。"/>}
   </>}
  </Modal>
 </>;
}
