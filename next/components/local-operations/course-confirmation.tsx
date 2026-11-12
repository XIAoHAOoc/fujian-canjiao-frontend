import {useEffect,useState} from 'react';
import {Alert,Button,Card,Checkbox,Collapse,Descriptions,Radio,Space,Table,Tag,Typography} from 'antd';
import {apiAllowed} from './subsystems';
import {stamp} from './common';
export default function CourseConfirmation({course,user,api,refresh}:any){
 const teacher=user.role!=='student',state=course.confirmation;
 const [mode,setMode]=useState(state?.mode||'none'),[checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{setMode(state?.mode||'none');setChecked(false);setError('');},[course.id,state?.mode,course.organizationVersion]);
 if(!state||!teacher&&state.mode==='none')return null;
 const action=async fn=>{if(busy)return;setBusy(true);setError('');try{await fn();await refresh();}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 const can=(method,path)=>apiAllowed(user,'courses.write',method,`/courses/${course.id}/${path}`);
 const self=state.people.find(p=>p.userId===user.id),pending=state.mode==='required'&&!state.released,ready=state.total>0&&state.total===state.confirmed;
 const details=<Table<any> size="small" rowKey="userId" pagination={{pageSize:10,hideOnSinglePage:true}} scroll={{x:600}} dataSource={state.people} columns={[
  {title:'小组',dataIndex:'groupName'},{title:'学生',render:(_,p)=><>{p.name}<br/><Typography.Text type="secondary">{p.username}</Typography.Text></>},
  {title:'职责',render:(_,p)=>p.roles.join('、')||'全员任务'},{title:'确认状态',render:(_,p)=><Tag color={p.confirmed?'green':'orange'}>{p.confirmed?'已确认':'待本人确认'}</Tag>},
  {title:'确认时间',render:(_,p)=>p.confirmedAt?stamp(p.confirmedAt):'—'}
 ]}/>;
 return <Card size="small" title="课前职责与任务确认" style={{margin:'16px 0'}}>
  {teacher&&course.status==='draft'?<><Radio.Group aria-label="课前任务确认方式" disabled={busy||!can('PUT','confirmation-mode')} value={mode} onChange={e=>setMode(e.target.value)} options={[{value:'required',label:'学生确认后，由教师开放第一环节'},{value:'none',label:'开课后直接进入任务'}]}/><p>开课后确认方式锁定。启用后，学生先核对课程、小组和职责；各组全部确认后，教师再开放第一环节。</p><Button disabled={busy||mode===state.mode||!can('PUT','confirmation-mode')} onClick={()=>action(()=>api(`/courses/${course.id}/confirmation-mode`,{method:'PUT',body:{version:state.version,mode}}))}>保存任务确认设置</Button></>:
   teacher?state.mode==='none'?<Typography.Text type="secondary">本课程按原设置直接进入任务。</Typography.Text>:<>
    <Space wrap>{state.groups.map(g=><Tag key={g.id} color={g.confirmed===g.total?'green':'orange'}>{g.name}：已确认 {g.confirmed}/{g.total} 人</Tag>)}</Space>
    {pending?<><Alert style={{margin:'12px 0'}} type={ready?'success':'info'} showIcon message={ready?'全部学生已确认，教师可开放第一环节。':`等待学生确认职责与任务：${state.confirmed}/${state.total} 人`} description="确认记录由学生本人提交，不计分。开放前题目和作答接口均保持锁定。"/>{details}<Button type="primary" disabled={!ready||busy||!can('POST','confirmations/open')} loading={busy} onClick={()=>action(()=>api(`/courses/${course.id}/confirmations/open`,{method:'POST',body:{version:state.version}}))}>开放第一环节</Button></>:<Collapse items={[{key:'confirmed',label:`已完成课前确认 · ${state.confirmed}/${state.total} 人`,children:details}]}/>}</>:
   <>
    <Descriptions column={1} size="small"><Descriptions.Item label="课程与班级">{course.name} · {course.className}</Descriptions.Item><Descriptions.Item label="案例">{course.definition.name}</Descriptions.Item><Descriptions.Item label="我的小组">{self?.groupName}</Descriptions.Item><Descriptions.Item label="我的职责">{self?.roles.join('、')||'全员任务'}</Descriptions.Item></Descriptions>
    {course.definition.description&&<Typography.Paragraph style={{whiteSpace:'pre-wrap',marginTop:12}}>{course.definition.description}</Typography.Paragraph>}
    {self?.confirmed?<Alert type="success" showIcon message={`已确认职责与任务 · ${stamp(self.confirmedAt)}`} description={course.status==='completed'?'课程已结束，确认记录保留供复核。':pending?'确认已保存，等待教师开放第一环节。':'可按当前环节和教师指令开展任务。'}/>:course.status==='draft'?<Alert type="info" message="待教师开课后，再核对并确认本人的职责与任务。"/>:<>
     <Typography.Paragraph>核对本组职责和教师任务要求。确认后仍需等待教师开放第一环节；若采用指令方式，还需等待职责指令。</Typography.Paragraph>
     <Checkbox checked={checked} disabled={busy} onChange={e=>setChecked(e.target.checked)}>我已阅读课程背景，了解本组职责与本人任务</Checkbox>
     <Button type="primary" style={{marginLeft:12}} loading={busy} disabled={!checked||busy||!can('POST','confirmations')} onClick={()=>action(()=>api(`/courses/${course.id}/confirmations`,{method:'POST',body:{confirmed:true,organizationVersion:course.organizationVersion}}))}>确认职责与任务</Button>
    </>}
    {self?.snapshot&&<Collapse style={{marginTop:12}} items={[{key:'snapshot',label:'本人确认时的任务概要',children:<><p>确认时小组：{self.snapshot.groupName}；职责：{self.snapshot.roles.join('、')||'全员任务'}；组织版本：{self.snapshot.organizationVersion}</p><ul>{self.snapshot.stages.map((s,i)=><li key={i}>{s.title}：{s.tasks}项任务</li>)}</ul></>}]} />}
   </>}
  {error&&<Alert type="error" showIcon message={error} style={{marginTop:12}}/>}
 </Card>;
}
