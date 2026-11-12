import { useState } from 'react';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import Link from 'next/link';
import { Audience, switchAudienceReturn } from './role-routes';
import s from '../../styles/local-teaching.module.css';

export default function RoleLogin({audience,context,onLogin,error}: {audience?:Audience;context:any;onLogin:any;error?:string}) {
 const [busy,setBusy]=useState(false),[failure,setFailure]=useState('');
 const student=audience==='student';
 const loginHref=(target:Audience)=>`/${target}/login?next=${encodeURIComponent(switchAudienceReturn(target,context))}`;
 return <div className={s.login}>
  <div className={s.loginIntro}><span className={s.eyebrow}>环境应急监测产教融合系统</span><h1>{!audience?<>选择身份<br/>进入教学空间。</>:student?<>亲手操作<br/>完成每一次实验。</>:<>准备一节课<br/>看见每一份成果。</>}</h1><p>{student?'学习案例 · 领取任务 · 模型实验 · 查看反馈':'案例准备 · 课程组织 · 实操指导 · 成果评阅'}</p><div className={s.loginLine}/><Typography.Text className={s.loginNote}>六个独立子系统 · 共享教学数据</Typography.Text></div>
  <Card className={s.loginCard}>
   {!audience?<><Typography.Title level={3}>选择登录入口</Typography.Title><Typography.Paragraph type="secondary">教师和学生使用各自账号，登录后显示对应的教学或学习内容。</Typography.Paragraph><div style={{display:'grid',gap:18}}><Link href={loginHref('teacher')}><Button block size="large" type="primary">教师端登录</Button></Link><Link href={loginHref('student')}><Button block size="large">学生端登录</Button></Link></div></>:<>
    <Typography.Title level={3}>{student?'学生端登录':'教师端登录'}</Typography.Title><Typography.Paragraph type="secondary">{student?'使用教师分配的学生账号，进入个人课程与实验。':'使用教师或管理员账号，准备课程并查看教学成果。'}</Typography.Paragraph>
    {(failure||error)&&<Alert style={{marginBottom:16}} type="error" showIcon message={failure||error}/>}
    <Form name={`${audience}-login`} layout="vertical" onFinish={async values=>{setBusy(true);setFailure('');try{await onLogin({...values,audience});}catch(e:any){setFailure(e.message||'登录失败');}finally{setBusy(false);}}}>
     <Form.Item name="username" label={student?'学生账号':'教师账号'} rules={[{required:true,message:'请填写账号'}]}><Input autoComplete="username" size="large"/></Form.Item>
     <Form.Item name="password" label="密码" rules={[{required:true,message:'请填写密码'}]}><Input.Password autoComplete="current-password" size="large"/></Form.Item>
     <Button htmlType="submit" block size="large" type="primary" loading={busy}>进入{student?'学生学习空间':'教师教学空间'}</Button>
    </Form>
    <Typography.Paragraph style={{marginTop:20}}><Link href={loginHref(student?'teacher':'student')}>切换到{student?'教师':'学生'}端登录</Link></Typography.Paragraph>
    <Typography.Paragraph type="secondary" className={s.initialHint}>{student?'没有账号或看不到课程时，请联系任课教师。':'学生账号由管理员创建，课程分组与任务由任课教师安排。'}</Typography.Paragraph>
   </>}
  </Card>
 </div>;
}
