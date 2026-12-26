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
  <div className={s.loginIntro}><span className={s.eyebrow}>化工安全环保与HSE</span><h1>{!audience?<>选择身份<br/>进入教学空间</>:student?<>学习事故案例<br/>练习应急处置</>:<>组织课堂演示<br/>查看学习成果</>}</h1><p>{student?'案例学习 · 地图判读 · 扩散推演 · 自主实训':'案例演示 · 扩散推演 · 应急演练 · 学习进度'}</p></div>
  <Card className={s.loginCard}>
   {!audience?<><Typography.Title level={3}>选择登录入口</Typography.Title><Typography.Paragraph type="secondary">教师和学生使用各自账号，登录后显示对应的教学或学习内容。</Typography.Paragraph><div style={{display:'grid',gap:18}}><Link className={s.loginEntry} href={loginHref('teacher')}>教师端登录</Link><Link className={s.loginEntry} href={loginHref('student')}>学生端登录</Link></div></>:<>
    <Typography.Title level={3}>{student?'学生端登录':'教师端登录'}</Typography.Title><Typography.Paragraph type="secondary">{student?'登录后可继续上次的案例学习。':'使用教师或管理员账号登录。'}</Typography.Paragraph>
    {(failure||error)&&<Alert style={{marginBottom:16}} type="error" showIcon message={failure||error}/>}
    <Form name={`${audience}-login`} layout="vertical" onFinish={async values=>{setBusy(true);setFailure('');try{await onLogin({...values,audience});}catch(e:any){setFailure(e.message||'登录失败');}finally{setBusy(false);}}}>
     <Form.Item name="username" label={student?'学生账号':'教师账号'} rules={[{required:true,message:'请填写账号'}]}><Input autoComplete="username" size="large"/></Form.Item>
     <Form.Item name="password" label="密码" rules={[{required:true,message:'请填写密码'}]}><Input.Password autoComplete="current-password" size="large"/></Form.Item>
     <Button htmlType="submit" block size="large" type="primary" loading={busy}>进入{student?'学生学习空间':'教师教学空间'}</Button>
    </Form>
    <Typography.Paragraph style={{marginTop:20}}><Link href={loginHref(student?'teacher':'student')}>切换到{student?'教师':'学生'}端登录</Link></Typography.Paragraph>
    <Typography.Paragraph type="secondary" className={s.initialHint}>{student?'没有账号或缺少学习权限时，请联系任课教师。':'账号与访问权限由管理员在“教学管理”中设置。'}</Typography.Paragraph>
   </>}
  </Card>
 </div>;
}
