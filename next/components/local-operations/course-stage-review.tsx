import {useState} from 'react';
import {Alert,Button,Select,Space,Tag,Typography} from 'antd';
export default function CourseStageReview({course,renderQuestion}:any){
 const [picked,setPicked]=useState<number|null>(null);
 const [pickedRole,setPickedRole]=useState<string|null>(null);
 if(course.status==='draft')return null;
 const last=course.status==='completed'?course.definition.stages.length-1:course.stageIndex;
 const index=picked===null?course.stageIndex:Math.min(picked,last);
 const stage=course.definition.stages[index],review=course.status==='completed'||index<course.stageIndex;
 const packages=stage.taskPackages||[];
 const activePackage=packages.find(p=>p.role===pickedRole);
 const visibleQuestions=stage.questions.filter(q=>!activePackage||(q.role||'')===activePackage.role);
 const visibleIds=new Set(visibleQuestions.map(q=>q.id));
 const notes=[...new Set<string>((course.instructions||[]).filter(i=>i.stageIndex===index&&visibleIds.has(i.questionId)).map(i=>i.note))];
 const submitted=visibleQuestions.filter(q=>course.submissions.some(s=>s.questionId===q.id));
 const waiting=(activePackage?[activePackage]:packages).reduce((total,p)=>total+p.expected-p.opened,0);
 const choose=(value:number)=>setPicked(value===course.stageIndex?null:value);
 return <>
  <Space wrap style={{marginBottom:16}}>
   <Select aria-label="查看课程环节" value={index} style={{width:280,maxWidth:'100%'}}
    options={course.definition.stages.map((s,i)=>({value:i,label:`${i+1}. ${s.title}${i>last?'（未开放）':course.status==='running'&&i===course.stageIndex?'（当前环节）':''}`,disabled:i>last}))}
    onChange={choose}/>
   <Button disabled={index===0} onClick={()=>choose(index-1)}>上一环节</Button>
   <Button disabled={index>=last} onClick={()=>choose(index+1)}>下一环节</Button>
   {index!==course.stageIndex&&course.status==='running'&&<Button type="primary" onClick={()=>setPicked(null)}>返回当前环节</Button>}
  </Space>
  <Typography.Title level={4}>{stage.title}</Typography.Title>
  <Typography.Paragraph style={{whiteSpace:'pre-wrap'}}>{stage.description}</Typography.Paragraph>
  {packages.length>0&&<div style={{marginBottom:16}}>
   <Typography.Paragraph strong>职责分包</Typography.Paragraph>
   <Space wrap>
    <Button aria-pressed={!activePackage} type={!activePackage?'primary':'default'} onClick={()=>setPickedRole(null)}>全部任务</Button>
    {packages.map(p=><Button key={p.role} aria-pressed={activePackage===p} type={activePackage===p?'primary':'default'} onClick={()=>setPickedRole(p.role)}>
     {p.role||'全员任务'} · 已提交 {p.submitted}/{p.expected}
    </Button>)}
   </Space>
  </div>}
  <Typography.Paragraph aria-live="polite"><Tag color={review?'default':'blue'}>{review?'只读复习':'当前任务'}</Tag>{activePackage?'本任务包':'本环节'}已提交 {submitted.length} / {visibleQuestions.length} 项已开放任务{waiting>0?`，另有 ${waiting} 项待下达`:''}</Typography.Paragraph>
  {review&&<Alert showIcon type="info" style={{marginBottom:16}} message="正在复习已结束环节，作答与评分保持原记录。"/>}
  {notes.map(note=><Typography.Paragraph key={note} style={{whiteSpace:'pre-wrap'}}><Tag>教师指令</Tag>{note}</Typography.Paragraph>)}
  {!visibleQuestions.length&&<Alert showIcon type="info" message={waiting>0?'等待教师下达任务':'本环节没有分配给你的任务'} description={waiting>0?'任务开放后会自动显示。':undefined}/>}
  {course.definition.stages.slice(0,last+1).map((s,i)=><div key={s.id} hidden={i!==index}>
   {s.questions.map(q=><div key={q.id} hidden={i===index&&!visibleIds.has(q.id)}>{renderQuestion(q,course.status==='completed'||i<course.stageIndex)}</div>)}
  </div>)}
 </>;
}
