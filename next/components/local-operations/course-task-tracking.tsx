import {useState} from 'react';
import {Alert,Button,Card,Col,Input,Row,Select,Space,Table,Tag,Typography} from 'antd';
const {tracking,stateNames}=require('../../../local/course-task-tracking.cjs');
const types={single:'单选题',multiple:'多选题',sort:'排序题',text:'开放题'};
const answerText=(q,answer)=>Array.isArray(answer)?answer.map(id=>q.options.find(o=>o.id===id)?.label||id).join(q.type==='sort'?' → ':'；'):answer;
export default function CourseTaskTracking({course,onGrade}:any){
 const [group,setGroup]=useState<string>(),[state,setState]=useState<string>(),[search,setSearch]=useState('');
 const {rows,groups}=tracking(course),needle=search.trim().toLocaleLowerCase();
 const visible=rows.filter(r=>(!group||r.groupId===group)&&(!state||r.state===state)&&(!needle||`${r.member.displayName} ${r.member.username}`.toLocaleLowerCase().includes(needle)));
 return <>
  {course.status!=='draft'&&<>
   <Typography.Paragraph type="secondary">组别人数表示“全部任务已评分人数 / 当前范围有任务人数”。待下达、待提交、待评分按任务计数；点击组名查看该组题目。</Typography.Paragraph>
   <Row gutter={[12,12]} style={{marginBottom:16}}>{groups.map(g=><Col xs={24} md={12} xl={8} key={g.id}><Card size="small">
    <Button type={group===g.id?'primary':'default'} onClick={()=>setGroup(group===g.id?undefined:g.id)}>{g.name}　{g.completed} / {g.students} 人完成</Button>
    <Typography.Paragraph style={{margin:'12px 0 0'}}>待下达 {g.counts.dispatch} 项 · 待提交 {g.counts.submit} 项 · 待评分 {g.counts.grade} 项 · 已完成 {g.counts.done} 项</Typography.Paragraph>
    {g.unassigned>0&&<Typography.Text type="secondary">另有 {g.unassigned} 人在此范围没有分配任务</Typography.Text>}
   </Card></Col>)}</Row>
  </>}
  <Space wrap style={{marginBottom:16}}>
   <Select aria-label="跟踪任务组别" allowClear placeholder="全部组别" value={group} onChange={setGroup} style={{width:190}} options={groups.map(g=>({value:g.id,label:g.name}))}/>
   <Select aria-label="跟踪任务状态" allowClear placeholder="全部任务状态" value={state} onChange={setState} style={{width:170}} options={Object.entries(stateNames).map(([value,label])=>({value,label}))}/>
   <Input aria-label="跟踪学生姓名或账号" allowClear placeholder="学生姓名或账号" value={search} onChange={e=>setSearch(e.target.value)} maxLength={200} style={{width:200}}/>
   <Button onClick={()=>{setGroup(undefined);setState(undefined);setSearch('');}}>重置任务筛选</Button>
  </Space>
  <Typography.Paragraph type="secondary">当前显示 {visible.length} / {rows.length} 项任务{course.status==='completed'?'（全部环节）':''}。{course.status==='running'?'进度每5秒自动更新。':''}</Typography.Paragraph>
  {course.status==='draft'&&<Alert type="info" message="开课前显示待执行任务清单，开始课程后跟踪实际进度。" style={{marginBottom:12}}/>}
  <Table<any> rowKey="key" dataSource={visible} pagination={{pageSize:20,hideOnSinglePage:true}} scroll={{x:1000}} columns={[
   {title:'小组',dataIndex:'group',width:110},
   {title:'学生',width:140,render:(_,r)=><>{r.member.displayName}<br/><Typography.Text type="secondary">{r.member.username}</Typography.Text></>},
   {title:'任务',render:(_,r)=><><Tag>{types[r.question.type]}</Tag>{r.question.prompt}<br/><Typography.Text type="secondary">{r.question.stageTitle} · {r.question.role||'全员任务'}</Typography.Text></>},
   {title:'状态',width:100,render:(_,r)=><Tag color={{dispatch:'default',submit:'blue',grade:'orange',done:'green'}[r.state]}>{stateNames[r.state]}</Tag>},
   {title:'作答',render:(_,r)=>r.submission?answerText(r.question,r.submission.answer):'未提交'},
   {title:'得分',width:100,render:(_,r)=>r.submission?.score!=null?`${r.submission.score} / ${r.question.maxScoreCents/100}`:'—'},
   {title:'操作',width:90,render:(_,r)=>r.question.type==='text'&&r.submission&&course.status==='running'?<Button size="small" onClick={()=>onGrade(r)}>评分</Button>:null}
  ]}/>
 </>;
}
