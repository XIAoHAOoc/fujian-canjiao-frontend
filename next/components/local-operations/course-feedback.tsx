import {useState} from 'react';
import {Alert,Select,Space,Typography,message} from 'antd';
export default function CourseFeedback({course,user,api,refresh}:any){
 const [busy,setBusy]=useState(false),[toast,holder]=message.useMessage();
 const immediate=course.feedbackMode==='after_submit';
 return <div style={{margin:'12px 0'}}>{holder}
  {course.status==='draft'&&user.role!=='student'?<Space wrap>
   <Typography.Text>答案与教学解析</Typography.Text>
   <Select aria-label="解析开放方式" value={course.feedbackMode||'after_course'} disabled={busy} style={{width:290}} options={[
    {value:'after_course',label:'课程结束后开放（考核）'},
    {value:'after_submit',label:'本人提交后开放（讲解练习）'}
   ]} onChange={async mode=>{setBusy(true);try{await api(`/courses/${course.id}/feedback-mode`,{method:'PUT',body:{mode,version:course.feedbackVersion}});await refresh();toast.success('解析开放方式已保存');}catch(e:any){toast.error(e.message);}finally{setBusy(false);}}}/>
  </Space>:<Alert showIcon type="info" message={immediate?'讲解练习：本人提交后可查看本题标准答案和教师编写的解析。':'考核：课程结束后开放标准答案和教师编写的解析。'}/>}
  {course.status==='draft'&&<Typography.Paragraph type="secondary" style={{margin:'8px 0 0'}}>讲解练习会在学生交题后立即公开本题答案；开课后锁定此设置。解析内容在教学案例中编写。</Typography.Paragraph>}
 </div>;
}
