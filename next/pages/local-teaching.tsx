import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, ConfigProvider, Form, Input, Modal, Spin, message, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { classroomBasePath } from '../components/local-operations/classroom-config';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import style from '../styles/local-teaching.module.css';
import { requestLocalApi } from '../components/local-operations/request';
import OriginalShell from '../components/local-operations/original-shell';
import RoleLogin from '../components/local-operations/role-login';
import {parseRoleRoute,roleHref,safeReturnTo,audienceForRole,tokenKeyFor,legacyTokenKey} from '../components/local-operations/role-routes';
import { sections, moduleAliases, lightModules, resolveSubsystem, navigateSubsystem, visibleItems, pageAllowed } from '../components/local-operations/subsystems';
const moduleLoading = ({ error, retry }: any) => error ? <Alert type="error" message="模块加载失败，请重试" action={<Button onClick={retry}>重试</Button>} /> : <div role="status" style={{ padding: 28 }}><Spin /> 正在加载模块…</div>;
const SubsystemPortal = dynamic(() => import('../components/local-operations/subsystem-portal'), { loading: moduleLoading });
const Operations = dynamic(() => import('../components/local-operations'), { loading: moduleLoading });
const OriginalCases = dynamic(() => import('../components/local-operations/original-cases'), { loading: moduleLoading });
const StudentGrowth = dynamic(() => import('../components/local-operations/student-growth'), { loading: moduleLoading });
const CaseOrganization = dynamic(() => import('../components/local-operations/case-organization'), { loading: moduleLoading });
const CaseLearningProgress = dynamic(() => import('../components/local-operations/case-learning-progress'), { loading: moduleLoading });
const ResponseStart = dynamic(() => import('../components/local-operations/response-start'), { loading: moduleLoading });
const OriginalInformation = dynamic(() => import('../components/local-operations/original-information'), { loading: moduleLoading });
const BuiltInLessons = dynamic(() => import('../components/local-operations/built-in-lessons'), { loading: moduleLoading });
const boatPlatformUrl = 'https://xscboat.cn:8890/#/';

export function getServerSideProps() {
  return process.env.LOCAL_MODE === 'true' ? { props: {} } : { notFound: true };
}
const safeAction = async (action: () => Promise<any>) => {
  try { return await action(); } catch (error: any) { message.error(error.message || '操作失败'); }
};
function TeachingApp() {
  const [user, setUser] = useState<any>(null);
  const router = useRouter();
  const route=parseRoleRoute(router.pathname,router.query), audience=route.audience;
  const tokenKey=audience?tokenKeyFor(audience):legacyTokenKey;
  const [authError,setAuthError]=useState('');
  const module=route.module,workspaceModule=moduleAliases[module]||module;
  const subsystem=resolveSubsystem(module,route.subsystem);
  const context={...router.query,module,subsystem:route.subsystem};
  const setModule = (value: string, query: Record<string, string> = {}) => {
    let target=value, targetQuery=query;
    if(value==='subsystem'&&user){
      const selected=sections.find(item=>item.id===(query.subsystem||route.subsystem));
      const first=selected&&visibleItems(selected,user.role,user.access)[0]?.[0];
      if(first){target=first;targetQuery={...query,subsystem:selected.id};}
    }
    const next=navigateSubsystem(context,target,targetQuery);
    const href=roleHref(audience||audienceForRole(user?.role),next);
    if (href===router.asPath) return Promise.resolve(false);
    return router.push(href,undefined,{shallow:true});
  };
  const [booting, setBooting] = useState(true);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordForm] = Form.useForm();
  const api = useCallback(async (url: string, options: any = {}) => {
    const token = localStorage.getItem(tokenKey);
    return requestLocalApi(classroomBasePath, url, token, options, () => { if (localStorage.getItem(tokenKey) === token) { localStorage.removeItem(tokenKey); setUser(null); } });
  }, [tokenKey]);
  useEffect(()=>{
    if(!router.isReady)return;
    let alive=true;setBooting(true);
    const restore=async()=>{
      const base=classroomBasePath;
      // Migrate the old shared token only after the server has verified identity.
      const legacy=localStorage.getItem(legacyTokenKey);
      if(legacy){
        try{const me=await requestLocalApi(base,'/me',legacy);const key=tokenKeyFor(audienceForRole(me.role));if(!localStorage.getItem(key))localStorage.setItem(key,legacy);if(localStorage.getItem(legacyTokenKey)===legacy)localStorage.removeItem(legacyTokenKey);}
        catch(e:any){if(e.status===401&&localStorage.getItem(legacyTokenKey)===legacy)localStorage.removeItem(legacyTokenKey);}
      }
      if(!alive)return;
      if(!audience){
        for(const candidate of ['teacher','student'] as const){const token=localStorage.getItem(tokenKeyFor(candidate));if(!token)continue;try{const me=await requestLocalApi(base,'/me',token);if(alive){await router.replace(roleHref(audienceForRole(me.role),context));}return;}catch(e:any){if(e.status===401&&localStorage.getItem(tokenKeyFor(candidate))===token)localStorage.removeItem(tokenKeyFor(candidate));}}
        return;
      }
      if(!localStorage.getItem(tokenKey))return;
      try{const me=await api('/me');if(!alive)return;if(audienceForRole(me.role)!==audience){localStorage.removeItem(tokenKey);setAuthError('账号身份与当前入口不符，请使用对应入口登录。');return;}setUser(me);}
      catch(e:any){if(alive&&e.status!==401)setAuthError(e.message);}
    };
    restore().finally(()=>{if(alive)setBooting(false);});
    return()=>{alive=false;};
  },[api,audience,router.isReady]);
  useEffect(()=>{
    if(booting||!router.isReady||!audience||route.error)return;
    if(!user&&!route.login){const target=roleHref(audience,context);router.replace('/'+audience+'/login?next='+encodeURIComponent(target));}
    else if(user&&route.login)router.replace(safeReturnTo(audience,router.query.next));
    else if(user&&route.moved&&module!=='subsystem')router.replace(roleHref(audience,context),undefined,{shallow:true});
  },[booting,!!user,audience,route.login,route.error,route.moved,router.asPath]);
  useEffect(()=>{
    if(!user||module!=='subsystem'||!router.isReady)return;
    const selected=subsystem||sections[0], first=visibleItems(selected,user.role,user.access)[0]?.[0];
    if(first)void router.replace(roleHref(audience||audienceForRole(user.role),{...context,module:first,subsystem:selected.id}),undefined,{shallow:true});
  },[user?.id,module,subsystem?.id,router.isReady]);
  useEffect(()=>{if(!user)return;const update=()=>api('/me').then(next=>setUser(current=>JSON.stringify(current)===JSON.stringify(next)?current:next)).catch(()=>{});const timer=setInterval(update,15000);window.addEventListener('focus',update);return()=>{clearInterval(timer);window.removeEventListener('focus',update);};},[api,!!user]);
  const logout = async () => {
    try { await api('/logout', { method: 'POST' }); }
    finally { localStorage.removeItem(tokenKey); setUser(null); }
  };
  if (booting) return <div className={style.loading}><Spin size="large" /></div>;
  if(route.error)return <div className={style.loading}><Alert type="error" showIcon message={route.error} description="请使用有效的子系统或功能地址。" action={<Button onClick={()=>router.push(audience?'/'+audience:'/local-teaching')}>返回门户</Button>}/></div>;
  if(!user)return <RoleLogin audience={audience} context={context} error={authError} onLogin={async values=>{
    const data=await api('/login',{method:'POST',body:values});
    if(audienceForRole(data.user.role)!==audience)throw new Error('账号身份与登录入口不符');
    localStorage.setItem(tokenKey,data.token);setUser(data.user);setAuthError('');
    await router.replace(route.login?safeReturnTo(audience,router.query.next):roleHref(audience,context));
  }}/>;
  if(!audience||audienceForRole(user.role)!==audience||route.login)return <div className={style.loading}><Spin/></div>;
  if(audience==='student'&&subsystem?.id==='system')return <div className={style.loading}><Alert type="warning" showIcon message="教学管理仅对管理员开放" action={<Button onClick={()=>setModule('portal')}>返回学生门户</Button>}/></div>;
  return <OriginalShell api={api} user={user} active={module} pageKey={router.asPath} subsystemId={subsystem?.id} onChange={setModule} changePassword={() => { passwordForm.resetFields(); setPasswordOpen(true); }} logout={() => { void safeAction(logout); }}>
    <main className={style.main}>
      {!pageAllowed(user,module)
        ? <Alert type="info" message="当前功能角色没有此页面的访问权限" description="请从工作台选择可用功能，或联系管理员调整。" action={<Button onClick={()=>setModule('portal')}>返回总览</Button>}/>
        : ['portal','subsystem'].includes(module)
          ? <SubsystemPortal api={api} user={user} group={module === 'subsystem' ? subsystem : undefined} onChange={setModule}/>
          : <>
              {typeof router.query.returnForm === 'string' && typeof router.query.returnModule === 'string' &&
                <Alert style={{marginBottom:12}} type="info" message="已保存分步实训。完成工具操作后，返回原记录填写结果与依据。"
                  action={<Button onClick={()=>setModule(String(router.query.returnModule),{form:String(router.query.returnForm),returnForm:'',returnModule:''})}>返回分步实训</Button>}/>}
              {module === 'cases' && <OriginalCases user={user} api={api} active={module} onChange={setModule}/>}
              {module === 'student-growth' && <StudentGrowth key={user.id} user={user} api={api} onChange={setModule}/>}
              {module === 'case-organization' && <CaseOrganization api={api} onChange={setModule}/>}
              {module === 'case-learning-progress' && <CaseLearningProgress api={api} user={user} onChange={setModule}/>}
              {module === 'response-start' && <ResponseStart key={user.id} userId={user.id} isStudent={user.role === 'student'}/>}
              {module === 'info' && <OriginalInformation user={user} api={api} onChange={setModule}/>}
              {module === 'lessons' && <BuiltInLessons user={user} onChange={setModule}/>}
              {module === 'boat-platform' && <section className={style.boatPlatform} aria-labelledby="boat-platform-title">
                <div className={style.boatPlatformHeader}>
                  <h1 id="boat-platform-title">欣思创无人船管理平台</h1>
                  <a href={boatPlatformUrl} target="_blank" rel="noopener noreferrer">在新标签页打开</a>
                </div>
                <iframe src={boatPlatformUrl} title="欣思创无人船管理平台" referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-downloads" />
              </section>}
              {!['cases','case-organization','info','lessons','case-learning-progress','response-start','boat-platform','student-growth'].includes(module) && <Operations api={api} user={user} active={workspaceModule} view={module} onChange={setModule}/>}
            </>}
    </main>
    <Modal forceRender title="修改密码" open={passwordOpen} onCancel={() => setPasswordOpen(false)} onOk={passwordForm.submit}><Form name="password-change" form={passwordForm} layout="vertical" onFinish={values => safeAction(async () => { await api('/password', { method: 'POST', body: values }); setPasswordOpen(false); localStorage.removeItem(tokenKey); setUser(null); message.success('密码已修改，请重新登录'); })}><Form.Item name="oldPassword" label="原密码" rules={[{ required: true }]}><Input.Password autoComplete="current-password" /></Form.Item><Form.Item name="newPassword" label="新密码" rules={[{ required: true }, { min: 10, max: 128, message: '密码须为10～128个字符' }]}><Input.Password autoComplete="new-password" /></Form.Item></Form></Modal>
  </OriginalShell>;
}
export default function LocalTeaching() {
  const router = useRouter(), route=parseRoleRoute(router.pathname,router.query), light = lightModules.includes(route.module);
  const title=(route.audience==='student'?'学生端 · ':route.audience==='teacher'?'教师端 · ':'')+'化工安全环保与HSE';
  return <ConfigProvider locale={zhCN} theme={{ algorithm: light ? theme.defaultAlgorithm : theme.darkAlgorithm, token: { colorPrimary: '#15b6d6', colorBgContainer: light ? '#ffffff' : '#203b46', colorBgElevated: light ? '#ffffff' : '#203b46', colorText: light ? '#202020' : '#e6fbff', colorBorder: light ? '#d9d9d9' : '#6f838a', borderRadius: 2, fontFamily: "AlibabaPuHuiTiR, 'Microsoft YaHei', sans-serif" } }}><Head><title>{title}</title></Head><TeachingApp key={route.audience||'legacy'} /></ConfigProvider>;
}
