import {useState} from 'react';
import {Alert,Button,Card,Descriptions,Modal,Select,Space,Table,Tag,Typography} from 'antd';
import {Loaded,stamp,useLoad} from './common';
import {apiAllowed} from './subsystems';
const {issues}=require('../../../local/template-readiness.cjs');
export default function TemplateDrafts({api,user,onEdit,revision}:any){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<number>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[trash,setTrash]=useState(false);
 const catalog=useLoad(api,open?'/templates/drafts/original':null),drafts=useLoad(api,'/templates/drafts',revision);
 const course=catalog.data?.courses.find(c=>c.id===selected);
 const create=async()=>{if(busy||!selected)return;setBusy(true);setError('');try{const r=await api('/templates/drafts/original',{method:'POST',body:{courseId:selected}});drafts.reload();setOpen(false);onEdit({...r,draft:true});}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 const archive=async r=>{if(busy)return;setBusy(true);setError('');try{await api(`/templates/drafts/${r.id}/archive`,{method:'POST',body:{version:r.version,archived:!r.archived}});drafts.reload();}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 return <Card title="原站任务包与待核定草稿" size="small" style={{margin:'16px 0'}} extra={<Button type="primary" disabled={!apiAllowed(user,'templates.write','POST','/templates/drafts/original')} onClick={()=>{setError('');setOpen(true);}}>从原站课程生成案例草稿</Button>}>
  <Typography.Paragraph>按课程带入已采集职责组的题干、候选选项及确认/职责文字。先保存草稿，再逐项核定题型、分值、答案与评分标准；发布后作为已有课程的固定案例资料。</Typography.Paragraph>
  <Space wrap style={{marginBottom:12}}><Button onClick={()=>setTrash(v=>!v)}>{trash?'返回有效草稿':'查看草稿回收站'}</Button><Button onClick={drafts.reload}>刷新草稿</Button></Space>
  {error&&<Alert type="error" showIcon message={error} style={{marginBottom:12}}/>}
  <Loaded state={drafts}>{list=><Table<any> size="small" rowKey="id" scroll={{x:800}} dataSource={list.filter(r=>r.archived===trash)} columns={[
   {title:'草稿名称',render:(_,r)=><>{r.definition.name}<br/><Typography.Text type="secondary">来源课程 {r.source.courseId} · {r.source.courseName}</Typography.Text></>},
   {title:'核定进度',render:(_,r)=>r.publishedTemplateId?<Tag color="green">已发布</Tag>:<Tag color={issues(r.definition).length?'orange':'blue'}>{issues(r.definition).length?`${issues(r.definition).length}项待核定`:'可核定发布'}</Tag>},
   {title:'保存时间',render:(_,r)=>stamp(r.updatedAt)},
   {title:'操作',render:(_,r)=><Space wrap>{!r.archived&&!r.publishedTemplateId&&<Button size="small" disabled={busy} onClick={()=>onEdit({...r,draft:true})}>继续核定</Button>}<Button size="small" disabled={busy||!apiAllowed(user,'templates.write','POST',`/templates/drafts/${r.id}/archive`)} onClick={()=>archive(r)}>{r.archived?'恢复草稿':'移入回收站'}</Button></Space>}
  ]}/>}</Loaded>
  <Modal forceRender title="选择原站课程任务包" open={open} onCancel={()=>!busy&&setOpen(false)} onOk={create} okText="生成并核定草稿" okButtonProps={{disabled:!course}} confirmLoading={busy} width={800}>
   <Alert type="info" showIcon message="按已有采集资料恢复任务" description="原接口未提供标准答案和分值。部分流程文字没有题型标注，先作为待核定开放任务；教师可将其移到环节说明。确认及职责文字并入首环节说明，原任务环节编号保留。"/>
   <Loaded state={catalog}>{data=><><p>采集日期：{data.retrievedAt.slice(0,10)}。仅列出已返回职责组的课程。</p><Select aria-label="生成草稿的原站课程" showSearch optionFilterProp="label" value={selected} onChange={setSelected} style={{width:'100%'}} placeholder="选择课程及事件" options={data.courses.map(c=>({value:c.id,label:`${c.id} · ${c.name} / ${c.event}`}))}/>
    {course&&<Descriptions column={1} size="small" style={{marginTop:16}}><Descriptions.Item label="原事件">{course.event}</Descriptions.Item><Descriptions.Item label="职责组">{course.groups.join('、')}</Descriptions.Item><Descriptions.Item label="已返回任务文字">{course.tasks}条（各职责分别保留）</Descriptions.Item></Descriptions>}
    {course?.missing.length>0&&<Alert type="warning" showIcon message="存在未返回的职责环节" description={course.missing.map(m=>`组${m.groupId}原环节${m.index}，接口状态${m.status}`).join('；')}/>}
    {course?.tasks===0&&<Alert type="warning" showIcon message="此课程只返回确认和职责说明，任务须另行补充。"/>}
   </>}</Loaded>
   {error&&<Alert type="error" message={error} style={{marginTop:12}}/>}
  </Modal>
 </Card>;
}
