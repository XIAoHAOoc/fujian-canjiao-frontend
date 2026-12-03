import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AutoComplete, Button, Card, Col, ConfigProvider, Form, Input, InputNumber, Modal, Row, Select, Space, Spin, Table, Typography, message, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import { classroomBasePath } from '../components/local-operations/classroom-config';
import MediaInput from '../components/local-operations/media-input';
import {dutyOptions,referenceFilter} from '../components/local-operations/duty-descriptions';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import style from '../styles/local-teaching.module.css';
import { requestLocalApi } from '../components/local-operations/request';
import OriginalShell from '../components/local-operations/original-shell';
import RoleLogin from '../components/local-operations/role-login';
import {parseRoleRoute,roleHref,safeReturnTo,audienceForRole,tokenKeyFor,legacyTokenKey} from '../components/local-operations/role-routes';
import { sections, moduleAliases, lightModules, resolveSubsystem, navigateSubsystem, visibleItems, pageAllowed, apiAllowed } from '../components/local-operations/subsystems';
import workflow from '../styles/original-workflows.module.css';
const moduleLoading = ({ error, retry }: any) => error ? <Alert type="error" message="模块加载失败，请重试" action={<Button onClick={retry}>重试</Button>} /> : <div role="status" style={{ padding: 28 }}><Spin /> 正在加载模块…</div>;
const SubsystemPortal = dynamic(() => import('../components/local-operations/subsystem-portal'), { loading: moduleLoading });
const Operations = dynamic(() => import('../components/local-operations'), { loading: moduleLoading });
const OriginalCases = dynamic(() => import('../components/local-operations/original-cases'), { loading: moduleLoading });
const OriginalTaskReference = dynamic(() => import('../components/local-operations/original-task-reference'), { loading: moduleLoading });
const {issues:templateIssues}=require('../../local/template-readiness.cjs');
const OriginalInformation = dynamic(() => import('../components/local-operations/original-information'), { loading: moduleLoading });
const StudentDiffusionLab = dynamic(() => import('../components/local-operations/student-diffusion-lab'), { ssr: false, loading: moduleLoading });

const { Title, Text, Paragraph } = Typography;
const typeNames = { single: '单选题', multiple: '多选题', sort: '排序题', text: '开放题' };
export function getServerSideProps() {
  return process.env.LOCAL_MODE === 'true' ? { props: {} } : { notFound: true };
}
const safeAction = async (action: () => Promise<any>) => {
  try { return await action(); } catch (error: any) { message.error(error.message || '操作失败'); }
};
const allQuestions = (definition: any) => definition.stages.flatMap((s, index) => s.questions.map(q => ({ ...q, stageIndex: index, stageTitle: s.title })));
function TemplateEditor({ open, item, onClose, onSave, onDraftChanged, api, user }: any) {
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  const draftVersion=useRef(0),[savedDraft,setSavedDraft]=useState('');
  const editorBody=useRef<HTMLDivElement>(null);
  const canSaveDraft=!item?.draft||apiAllowed(user,'templates.write','PUT',`/templates/drafts/${item.id}`);
  const canPublishDraft=!item?.draft||apiAllowed(user,'templates.write','POST',`/templates/drafts/${item.id}/publish`);
  useEffect(() => {
    if (!open) return;
    editorBody.current?.scrollTo({top:0});
    form.resetFields();
    draftVersion.current=item?.version||0;setSavedDraft('');
    if(item?.draft)form.setFieldsValue(item.definition);
    else if (item) form.setFieldsValue({ ...item.definition, stages: item.definition.stages.map(s => ({ ...s, questions: s.questions.map(q => ({ ...q,
      points: q.maxScoreCents / 100, optionsText: q.options.map(o => o.label).join('\n'),
      correctKeys: q.type === 'single' ? String(q.options.findIndex(o => o.id === q.correct[0]) + 1) : q.correct.map(id => String(q.options.findIndex(o => o.id === id) + 1)) })) })) });
    else form.setFieldsValue({ stages: [{ title: '第一环节', questions: [{ type: 'single', points: 10 }] }] });
  }, [open, item, form]);
  const persistDraft=async values=>{const r=await api(`/templates/drafts/${item.id}`,{method:'PUT',body:{version:draftVersion.current,definition:values}});draftVersion.current=r.version;setSavedDraft(`草稿已保存，版本${r.version}`);await onDraftChanged();return r;};
  const saveDraft=async()=>{if(busy)return;setBusy(true);try{await persistDraft(form.getFieldsValue(true));message.success('待核定内容已保存，稍后可继续。');}catch(e:any){message.error(e.message);}finally{setBusy(false);}};
  const save = async values => {
    if (busy) return;
    setBusy(true);
    try {
      if(item?.draft){const r=await persistDraft(values);await api(`/templates/drafts/${item.id}/publish`,{method:'POST',body:{version:r.version}});await onDraftChanged();message.success('案例已发布，可供教学资料使用。');onClose();return;}
      const definition = { ...values, version: item?.version, stages: values.stages.map(s => ({ ...s, questions: s.questions.map(q => ({ ...q,
        options: (q.optionsText || '').split('\n').map(s => s.trim()).filter(Boolean).map((label, i) => ({ id: String(i + 1), label })),
        correct: Array.isArray(q.correctKeys) ? q.correctKeys : q.correctKeys ? [q.correctKeys] : [] })) })) };
      await onSave(definition); onClose();
    } catch (e: any) { message.error(e.message); } finally { setBusy(false); }
  };
  return <Modal open={open} title={item?.draft?'核定原站案例草稿':item ? '编辑教学案例' : '新建教学案例'} width={1000} onCancel={()=>!busy&&onClose()} footer={<Space><Button disabled={busy} onClick={onClose}>关闭</Button>{item?.draft&&<Button loading={busy} disabled={!canSaveDraft} onClick={saveDraft}>保存待核定草稿</Button>}<Button type="primary" loading={busy} disabled={!canSaveDraft||!canPublishDraft} onClick={()=>form.submit()}>{item?.draft?'核定并发布案例':'保存案例'}</Button></Space>} forceRender>
    <div className={style.modalBody} ref={editorBody}>
      <Paragraph type="secondary">为每个环节配置任务、标准答案和分值。开放题由教师按评分标准评阅；选择题与排序题全部答对得满分，否则得零分。每名学生的成绩按其承担任务的总分换算为百分制。</Paragraph>
      <Form name="template-editor" form={form} layout="vertical" onFinish={save} disabled={busy||!canSaveDraft}>
        {item?.draft&&<><Alert type="info" showIcon message="可先保存草稿，核定后发布为教学资料" description={`原课程${item.source.courseId} · ${item.source.courseName}；${item.source.groups.length}个职责组；采集${item.source.retrievedAt.slice(0,10)}。原确认及职责文字在首环节说明中，标准答案和分值须由教师配置。${item.source.missing.length?'存在未返回环节，须补充核对。':''}`} style={{marginBottom:16}}/>{savedDraft&&<Alert type="success" message={savedDraft} style={{marginBottom:12}}/>}
        <Form.Item noStyle shouldUpdate>{()=>{const pending=templateIssues(form.getFieldsValue(true));return <Card size="small" className={style.draftReview} title={`待核定 ${pending.length} 项`} style={{marginBottom:16}}><div style={{maxHeight:180,overflowY:'auto'}}>{pending.length?pending.map((p,i)=><div key={i}><Button type="link" size="small" onClick={()=>form.scrollToField(p.stageIndex===undefined?[p.field]:p.questionIndex===undefined?['stages',p.stageIndex,p.field]:['stages',p.stageIndex,'questions',p.questionIndex,p.field],{block:'center'})}>{p.stageIndex===undefined?'案例':`环节${p.stageIndex+1}${p.questionIndex===undefined?'':` · 任务${p.questionIndex+1}`}`}：{p.message}</Button></div>):<Text>评分配置已齐备，发布时还会核对字段和素材权限。</Text>}</div></Card>;}}</Form.Item></>}
        <Form.Item name="name" label="案例名称" rules={[{ required: true, whitespace: true }]}><Input maxLength={200} /></Form.Item>
        <Form.Item name="description" label="案例背景"><Input.TextArea rows={3} maxLength={6000} /></Form.Item>
        <Form.List name="stages">{(stages, stageOps) => <>
          {stages.map((stage, stageIndex) => <Card key={stage.key} size="small" className={style.editorCard} title={`环节 ${stageIndex + 1}`} extra={stages.length > 1 && <Button danger type="text" onClick={() => stageOps.remove(stage.name)}>删除环节</Button>}>
            <Form.Item name={[stage.name, 'title']} label="环节名称" rules={[{ required: true }]}><Input maxLength={200} /></Form.Item>
            <Form.Item name={[stage.name, 'description']} label="环节说明"><Input.TextArea rows={2} maxLength={6000} /></Form.Item>
            <OriginalTaskReference target="stage" onPick={({text,source})=>{
              const field=['stages',stage.name,'description'];
              const current=(form.getFieldValue(field)||'').trim();
              const entry=`${text}\n${source}`;
              if(current.includes(entry)){message.info('该原站文字已在环节说明中。');return false;}
              const updated=[current,entry].filter(Boolean).join('\n\n');
              if(updated.length>6000){message.error('追加后会超过环节说明的6000字上限。');return false;}
              form.setFieldValue(field,updated);
            }}/>
            <Form.List name={[stage.name, 'questions']}>{(questions, qOps) => <>
              {questions.map((q, questionIndex) => <div key={q.key} className={style.questionEditor}>
                <Space className={style.fullWidth}><Text strong>任务 {questionIndex + 1}</Text>{questions.length > 1 && <Button type="text" danger size="small" onClick={() => qOps.remove(q.name)}>删除任务</Button>}</Space>
                <Row gutter={16}><Col xs={24} md={8}><Form.Item name={[q.name, 'type']} label="题型" rules={[{ required: true }]}><Select options={Object.entries(typeNames).map(([value, label]) => ({ value, label }))} onChange={() => form.setFieldValue(['stages', stage.name, 'questions', q.name, 'correctKeys'], undefined)} /></Form.Item></Col>
                  <Col xs={24} md={8}><Form.Item name={[q.name, 'role']} label="承担角色（留空为全员）" extra="可选原站职责，也可输入自定义名称；同名职责关联同一任务分工。"><AutoComplete aria-label="承担角色（留空为全员）" options={dutyOptions} filterOption={referenceFilter} maxLength={100} placeholder="选择原站职责或输入名称"/></Form.Item></Col>
                  <Col xs={24} md={8}><Form.Item name={[q.name, 'points']} label="满分" rules={[{ required: true }]}><InputNumber min={0.01} max={1000} precision={2} className={style.fullWidth} /></Form.Item></Col></Row>
                <Form.Item name={[q.name, 'prompt']} label="任务 / 题目" rules={[{ required: true, whitespace: true }]}><Input.TextArea rows={2} maxLength={4000} /></Form.Item>
                <OriginalTaskReference onPick={item=>{
                  const prefix=['stages',stage.name,'questions',q.name];
                  form.setFields(['correctKeys','rubric','explanation','image'].map(key=>({name:[...prefix,key],value:undefined})).concat([
                    {name:[...prefix,'prompt'],value:item.text},
                    {name:[...prefix,'source'],value:item.source},
                    {name:[...prefix,'optionsText'],value:item.options?.join('\n')},
                  ]));
                  if(item.type||item.options)form.setFieldValue([...prefix,'type'],item.type);
                  message.info(item.options?'已填入题干和候选选项，请核对并配置评分。':'已填入原站题干，请核对题型并补齐评分配置。');
                }}/>
                <Form.Item name={[q.name,'source']} label="题目来源与核对说明"><Input.TextArea rows={2} maxLength={1000}/></Form.Item>
                <Form.Item name={[q.name,'image']} label="题目图片 / 封面（可选）"><MediaInput api={api} disabled={busy||!canSaveDraft} onUploading={setBusy}/></Form.Item>
                <Form.Item noStyle shouldUpdate>{() => {
                  const type = form.getFieldValue(['stages', stage.name, 'questions', q.name, 'type']);
                  const options = (form.getFieldValue(['stages', stage.name, 'questions', q.name, 'optionsText']) || '').split('\n').map(s => s.trim()).filter(Boolean);
                  return <>{type !== 'text' && <>
                    <Form.Item name={[q.name, 'optionsText']} label="选项（每行一个，至少两项）" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item>
                    <Form.Item name={[q.name, 'correctKeys']} label={type === 'sort' ? '正确顺序（按顺序依次选择全部选项）' : '标准答案'} rules={[{ required: true }]}><Select mode={type === 'single' ? undefined : 'multiple'} options={options.map((label, i) => ({ label: `${i + 1}. ${label}`, value: String(i + 1) }))} /></Form.Item>
                  </>}
                    <Form.Item name={[q.name, 'rubric']} label={type === 'text' ? '评分标准（学生可见）' : '评分说明'} rules={type === 'text' ? [{ required: true, whitespace: true }] : []}><Input.TextArea rows={2} maxLength={4000} /></Form.Item>
                    <Form.Item name={[q.name,'explanation']} label="教学解析"><Input.TextArea rows={3} maxLength={6000} placeholder="说明判断依据、常见错误和操作要点；开放题可填写参考思路。"/></Form.Item>
                  </>;
                }}</Form.Item>
              </div>)}
              <Button type="dashed" block icon={<PlusOutlined />} onClick={() => qOps.add({ type: 'single', points: 10 })}>添加任务</Button>
            </>}</Form.List>
          </Card>)}
          <Button type="dashed" block icon={<PlusOutlined />} onClick={() => stageOps.add({ title: `环节 ${stages.length + 1}`, questions: [{ type: 'single', points: 10 }] })}>添加环节</Button>
        </>}</Form.List>
      </Form>
    </div>
  </Modal>;
}

function TeachingApp() {
  const [user, setUser] = useState<any>(null);
  const router = useRouter();
  const route=parseRoleRoute(router.pathname,router.query), audience=route.audience;
  const tokenKey=audience?tokenKeyFor(audience):legacyTokenKey;
  const [authError,setAuthError]=useState('');
  const module=route.module,workspaceModule=moduleAliases[module]||module;
  const subsystem=resolveSubsystem(module,route.subsystem);
  const context={...router.query,module,subsystem:route.subsystem};
  const experimentExitGuard = useRef<((leave:()=>void)=>void)|null>(null);
  const setExperimentExitGuard = useCallback((guard:typeof experimentExitGuard.current) => {
    experimentExitGuard.current = guard;
  }, []);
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
    if (experimentExitGuard.current) {
      experimentExitGuard.current(()=>{void router.push(href,undefined,{shallow:true});});
      return Promise.resolve(false);
    }
    return router.push(href,undefined,{shallow:true});
  };
  const [booting, setBooting] = useState(true);
  const [templates, setTemplates] = useState<any[]>([]);
  const [templateEditor, setTemplateEditor] = useState<any>({ open: false, item: null });
  const [draftRevision,setDraftRevision]=useState(0);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordForm] = Form.useForm();
  const api = useCallback(async (url: string, options: any = {}) => {
    const token = localStorage.getItem(tokenKey);
    return requestLocalApi(classroomBasePath, url, token, options, () => { if (localStorage.getItem(tokenKey) === token) { localStorage.removeItem(tokenKey); setUser(null); } });
  }, [tokenKey]);
  const load = useCallback(async (signal?: AbortSignal) => {
    if (!user) return;
    const available = apiAllowed(user,'templates.read') ? await api('/templates', { signal }) : [];
    setTemplates(available);
  }, [api, user]);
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
  },[booting,!!user,audience,route.login,route.error,router.asPath]);
  useEffect(()=>{
    if(!user||module!=='subsystem'||!router.isReady)return;
    const selected=subsystem||sections[0], first=visibleItems(selected,user.role,user.access)[0]?.[0];
    if(first)setModule(first,{subsystem:selected.id});
  },[user?.id,module,subsystem?.id,router.isReady]);
  useEffect(() => {
    if (module !== 'templates' || user?.role === 'student') return;
    const controller = new AbortController();
    load(controller.signal).catch(error => { if (error.name !== 'AbortError') message.error(error.message); });
    return () => controller.abort();
  }, [load, module, user?.role]);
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
  if(audience==='student'&&subsystem?.id==='system')return <div className={style.loading}><Alert type="warning" showIcon message="教学管理仅对教师和管理员开放" action={<Button onClick={()=>setModule('portal')}>返回学生门户</Button>}/></div>;
  const teacher = user.role !== 'student';
  return <OriginalShell api={api} user={user} active={module} pageKey={router.asPath} subsystemId={subsystem?.id} onChange={setModule} changePassword={() => { passwordForm.resetFields(); setPasswordOpen(true); }} logout={() => {
    const leave = ()=>{void safeAction(logout);};
    if (experimentExitGuard.current) experimentExitGuard.current(leave);
    else leave();
  }}>
    <main className={style.main}>
      {!pageAllowed(user,module)
        ? <Alert type="info" message="当前功能角色没有此页面的访问权限" description="请从子系统总览选择可用功能，或联系管理员调整。" action={<Button onClick={()=>setModule('portal')}>返回总览</Button>}/>
        : ['portal','subsystem'].includes(module)
          ? <SubsystemPortal user={user} group={module === 'subsystem' ? subsystem : undefined} onChange={setModule}/>
          : module === 'student-diffusion'
            ? <StudentDiffusionLab api={api} user={user} e={typeof router.query.event === 'string' ? {id:router.query.event} : undefined}
              experimentId={typeof router.query.experiment === 'string' ? router.query.experiment : undefined} revision={draftRevision}
              onChange={setModule} onExitGuardChange={setExperimentExitGuard}/>
            : <>
              {typeof router.query.returnForm === 'string' && typeof router.query.returnModule === 'string' &&
                <Alert style={{marginBottom:12}} type="info" message="已保存分步实训。完成工具操作后，返回原记录填写结果与依据。"
                  action={<Button onClick={()=>setModule(String(router.query.returnModule),{form:String(router.query.returnForm),returnForm:'',returnModule:''})}>返回分步实训</Button>}/>}
              {module === 'cases' && <OriginalCases user={user} api={api} active={module} onChange={setModule}/>}
              {module === 'info' && <OriginalInformation user={user} api={api} onChange={setModule}/>}
              {module === 'templates' && <section className={workflow.panel}>
                <Title level={2} className={workflow.title}>案例列表</Title>
                <div className={style.tableToolbar}><Text type="secondary">配置并保存供教师备课参考的教学资料。</Text>
                  <Button type="primary" icon={<PlusOutlined/>} onClick={()=>setTemplateEditor({open:true,item:null})}>新建案例</Button>
                </div>
                <Table rowKey="id" dataSource={templates} columns={[
                  {title:'案例名称',render:(_,item)=>item.definition.name},
                  {title:'版本',dataIndex:'version'},
                  {title:'环节',render:(_,item)=>item.definition.stages.length},
                  {title:'任务',render:(_,item)=>allQuestions(item.definition).length},
                  {title:'操作',render:(_,item)=><Button type="link" onClick={()=>setTemplateEditor({open:true,item})}>编辑</Button>}
                ]}/>
              </section>}
              {!['cases','info','templates'].includes(module) && <Operations api={api} user={user} active={workspaceModule} view={module} onChange={setModule}/>}
            </>}
    </main>
    <TemplateEditor api={api} user={user} onDraftChanged={async()=>{setDraftRevision(n=>n+1);await load();}} open={templateEditor.open} item={templateEditor.item} onClose={() => setTemplateEditor({ open: false, item: null })} onSave={async values => { await api(`/templates${templateEditor.item ? `/${templateEditor.item.id}` : ''}`, { method: templateEditor.item ? 'PUT' : 'POST', body: values }); await load(); message.success('教学案例已保存'); }} />
    <Modal forceRender title="修改密码" open={passwordOpen} onCancel={() => setPasswordOpen(false)} onOk={passwordForm.submit}><Form name="password-change" form={passwordForm} layout="vertical" onFinish={values => safeAction(async () => { await api('/password', { method: 'POST', body: values }); setPasswordOpen(false); localStorage.removeItem(tokenKey); setUser(null); message.success('密码已修改，请重新登录'); })}><Form.Item name="oldPassword" label="原密码" rules={[{ required: true }]}><Input.Password autoComplete="current-password" /></Form.Item><Form.Item name="newPassword" label="新密码" rules={[{ required: true }, { min: 10, max: 128, message: '密码须为10～128个字符' }]}><Input.Password autoComplete="new-password" /></Form.Item></Form></Modal>
  </OriginalShell>;
}
export default function LocalTeaching() {
  const router = useRouter(), route=parseRoleRoute(router.pathname,router.query), light = lightModules.includes(route.module);
  return <ConfigProvider locale={zhCN} theme={{ algorithm: light ? theme.defaultAlgorithm : theme.darkAlgorithm, token: { colorPrimary: '#15b6d6', colorBgContainer: light ? '#ffffff' : '#203b46', colorBgElevated: light ? '#ffffff' : '#203b46', colorText: light ? '#202020' : '#e6fbff', colorBorder: light ? '#d9d9d9' : '#6f838a', borderRadius: 2, fontFamily: "AlibabaPuHuiTiR, 'Microsoft YaHei', sans-serif" } }}><Head><title>环境应急监测产教融合系统</title></Head><TeachingApp key={route.audience||'legacy'} /></ConfigProvider>;
}
