import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AutoComplete, Button, Card, Checkbox, Col, ConfigProvider, DatePicker, Descriptions, Empty, Form, Input, InputNumber, Modal, Popconfirm, Radio, Row, Select, Space, Spin, Statistic, Steps, Table, Tabs, Tag, Typography, message, theme } from 'antd';
import { ArrowLeftOutlined, CheckCircleOutlined, PlusOutlined, ReloadOutlined, TeamOutlined } from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import getConfig from 'next/config';
import dayjs from 'dayjs';
import MediaInput,{TeachingImage} from '../components/local-operations/media-input';
import DutyDescriptions,{dutyOptions,groupOptions,referenceFilter} from '../components/local-operations/duty-descriptions';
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
const TeachingPortal = dynamic(() => import('../components/local-operations/teaching-portal'), { loading: moduleLoading });
const Operations = dynamic(() => import('../components/local-operations'), { loading: moduleLoading });
const OriginalCases = dynamic(() => import('../components/local-operations/original-cases'), { loading: moduleLoading });
const OriginalOrganization = dynamic(() => import('../components/local-operations/original-organization'), { ssr: false, loading: moduleLoading });
const CourseInstructions = dynamic(() => import('../components/local-operations/course-instructions'), { loading: moduleLoading });
const CourseConfirmation = dynamic(() => import('../components/local-operations/course-confirmation'), { loading: moduleLoading });
const CourseMaintenance = dynamic(() => import('../components/local-operations/course-maintenance'), { loading: moduleLoading });
const CourseFeedback = dynamic(() => import('../components/local-operations/course-feedback'), { loading: moduleLoading });
const OriginalTaskReference = dynamic(() => import('../components/local-operations/original-task-reference'), { loading: moduleLoading });
const TemplateDrafts = dynamic(() => import('../components/local-operations/template-drafts'), { loading: moduleLoading });
const {issues:templateIssues}=require('../../local/template-readiness.cjs');
const CourseAudit = dynamic(() => import('../components/local-operations/course-audit'), { loading: moduleLoading });
const CourseTaskTracking = dynamic(() => import('../components/local-operations/course-task-tracking'), { loading: moduleLoading });
const CourseStageReview = dynamic(() => import('../components/local-operations/course-stage-review'), { loading: moduleLoading });
const CourseReport = dynamic(() => import('../components/local-operations/course-report'), { loading: moduleLoading });
const OriginalInformation = dynamic(() => import('../components/local-operations/original-information'), { loading: moduleLoading });

const { Title, Text, Paragraph } = Typography;
const statusNames = { draft: '待开课', running: '进行中', completed: '已完成' };
const typeNames = { single: '单选题', multiple: '多选题', sort: '排序题', text: '开放题' };
export function getServerSideProps() {
  return process.env.LOCAL_MODE === 'true' ? { props: {} } : { notFound: true };
}
const safeAction = async (action: () => Promise<any>) => {
  try { return await action(); } catch (error: any) { message.error(error.message || '操作失败'); }
};
const allQuestions = (definition: any) => definition.stages.flatMap((s, index) => s.questions.map(q => ({ ...q, stageIndex: index, stageTitle: s.title })));
const renderAnswer = (question: any, answer: any) => Array.isArray(answer)
  ? answer.map(id => question.options.find(o => o.id === id)?.label || id).join(question.type === 'sort' ? ' → ' : '；') : answer;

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
      if(item?.draft){const r=await persistDraft(values);await api(`/templates/drafts/${item.id}/publish`,{method:'POST',body:{version:r.version}});await onDraftChanged();message.success('案例已发布，可以用于新建课程。');onClose();return;}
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
        {item?.draft&&<><Alert type="info" showIcon message="可先保存未完成的草稿，核定发布后才能建课" description={`原课程${item.source.courseId} · ${item.source.courseName}；${item.source.groups.length}个职责组；采集${item.source.retrievedAt.slice(0,10)}。原确认及职责文字在首环节说明中，标准答案和分值须由教师配置。${item.source.missing.length?'存在未返回环节，须补充核对。':''}`} style={{marginBottom:16}}/>{savedDraft&&<Alert type="success" message={savedDraft} style={{marginBottom:12}}/>}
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
                    <Form.Item name={[q.name,'explanation']} label="提交后教学解析（按课程开放方式显示）"><Input.TextArea rows={3} maxLength={6000} placeholder="说明判断依据、常见错误和操作要点；开放题可填写参考思路。"/></Form.Item>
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

function GroupEditor({ open, course, users, onClose, onSave }: any) {
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  const version=useRef(0);
  useEffect(() => { if (open) { version.current=course.organizationVersion;form.resetFields(); form.setFieldsValue({ groups: course.groups.length ? course.groups : [{ name: '第一组', members: [{}] }] }); } }, [open, form]);
  return <Modal title="分组与角色分配" open={open} width={850} onCancel={onClose} onOk={form.submit} confirmLoading={busy} okText="保存分组" forceRender>
    <Paragraph type="secondary">每名学生在一门课程中属于一个小组，可承担多个角色。每个小组须覆盖案例所需的全部角色，开课后分组锁定。</Paragraph>
    {course.organizationMode==='collaborative'&&<Alert type="warning" message="保存此配置将切换为各组重复实训，并取消独立专家组位置；每组须覆盖全部职责。组织协作方式请返回组织图编辑。"/>}
    <Form name="group-editor" form={form} layout="vertical" onFinish={async values => { setBusy(true); try { await onSave({...values,version:version.current,switchToParallel:true}); onClose(); } catch (e: any) { message.error(e.message); } finally { setBusy(false); } }}>
      <Form.List name="groups">{(groups, ops) => <>{groups.map(g => <Card className={style.editorCard} key={g.key} size="small" title={`小组 ${g.name + 1}`} extra={groups.length > 1 && <Button danger type="text" onClick={() => ops.remove(g.name)}>移除小组</Button>}>
        <Form.Item name={[g.name, 'name']} label="组名" rules={[{ required: true }]}><AutoComplete aria-label="组名" options={groupOptions} filterOption={referenceFilter} maxLength={100} placeholder="选择原站组别或输入名称"/></Form.Item>
        <Form.List name={[g.name, 'members']}>{(members, mOps) => <>{members.map(m => <Row gutter={12} key={m.key} align="top">
          <Col span={11}><Form.Item name={[m.name, 'userId']} label="学生" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" options={users.filter(u => u.role === 'student' && u.active).map(u => ({ value: u.id, label: `${u.displayName}（${u.username}）` }))} /></Form.Item></Col>
          <Col span={10}><Form.Item name={[m.name, 'roles']} label="承担角色" initialValue={[]}><Select mode="multiple" options={course.requiredRoles.map(r => ({ value: r, label: r }))} placeholder={course.requiredRoles.length ? '选择角色' : '全员任务，无需角色'} /></Form.Item></Col>
          <Col span={3}><Button danger type="text" className={style.removeMember} onClick={() => mOps.remove(m.name)}>移除</Button></Col>
        </Row>)}<Button type="dashed" onClick={() => mOps.add({ roles: [] })}>添加学生</Button></>}</Form.List>
      </Card>)}<Button block type="dashed" onClick={() => ops.add({ name: `小组 ${groups.length + 1}`, members: [{ roles: [] }] })}>添加小组</Button></>}</Form.List>
    </Form>
  </Modal>;
}

function AnswerCard({ question, submission, api, courseId, refresh, readOnly=false }: any) {
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  return <Card className={style.editorCard} title={<Space wrap><Tag>{typeNames[question.type]}</Tag><Text strong>{question.prompt}</Text><Text type="secondary">{question.maxScoreCents / 100} 分</Text></Space>}>
    {question.image&&<TeachingImage api={api} src={question.image} alt="题目图片" style={{maxWidth:'100%',maxHeight:360}}/>}
    {question.rubric && <Paragraph type="secondary">评分标准：{question.rubric}</Paragraph>}
    {question.source&&<Paragraph type="secondary">题目来源：{question.source}</Paragraph>}
    {submission ? <>
      <Paragraph>你的作答：{renderAnswer(question, submission.answer)}</Paragraph>
      <Tag color={submission.score === null ? 'orange' : 'green'}>{submission.score === null ? '等待教师评分' : `${submission.score} / ${question.maxScoreCents / 100} 分`}</Tag>
      {submission.feedback && <Paragraph className={style.feedback}>{submission.feedback}</Paragraph>}
    </> : readOnly ? <Alert type="info" message="此环节已结束，没有可显示的提交记录。"/> : <Form name={`answer-${question.id}`} form={form} layout="vertical" onFinish={async values => {
      setBusy(true);
      try { await api(`/courses/${courseId}/answers`, { method: 'POST', body: { questionId: question.id, answer: question.type === 'single' ? [values.answer] : values.answer } }); message.success('作答已提交'); await refresh(); }
      catch (e: any) { message.error(e.message); } finally { setBusy(false); }
    }}>
      <Form.Item name="answer" rules={[{ required: true, message: '请完成作答' }]}>
        {question.type === 'text' ? <Input.TextArea aria-label={question.prompt} rows={5} maxLength={10000} showCount /> : question.type === 'single' ? <Radio.Group aria-label={question.prompt} className={style.verticalOptions}>{question.options.map(o => <Radio key={o.id} value={o.id}>{o.label}</Radio>)}</Radio.Group>
          : question.type === 'multiple' ? <Checkbox.Group aria-label={question.prompt} className={style.verticalOptions} options={question.options.map(o => ({ label: o.label, value: o.id }))} />
            : <Select aria-label={question.prompt} mode="multiple" placeholder="按顺序依次选择全部选项" options={question.options.map(o => ({ label: o.label, value: o.id }))} />}
      </Form.Item>
      <Popconfirm title="确认提交？提交后不能修改答案。" onConfirm={form.submit}><Button type="primary" loading={busy}>提交作答</Button></Popconfirm>
    </Form>}
    {submission&&Array.isArray(question.correct)&&question.type!=='text'&&<Alert style={{marginTop:12}} type="info" message="标准答案" description={renderAnswer(question,question.correct)}/>}
    {submission&&question.explanation&&<Alert style={{marginTop:12,whiteSpace:'pre-wrap'}} type="info" message="教学解析" description={question.explanation}/>}
  </Card>;
}

function CourseWorkspace({ id, user, users, api, onBack, onNext, view }: any) {
  const [course, setCourse] = useState<any>(null);
  const [report, setReport] = useState([]);
  const [audit, setAudit] = useState([]);
  const [error, setError] = useState('');
  const [groupOpen, setGroupOpen] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState(view === 'roles' ? 'groups' : view === 'tasks' ? 'audit' : 'tasks');
  useEffect(() => { setWorkspaceTab(view === 'roles' ? 'groups' : view === 'tasks' ? 'audit' : 'tasks'); }, [view]);
  const [grading, setGrading] = useState<any>(null);
  const [gradeForm] = Form.useForm();
  const isTeacher = user.role !== 'student';
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    try {
      const [c, r, a] = await Promise.all([api(`/courses/${id}`), api(`/courses/${id}/report`), isTeacher ? api(`/courses/${id}/audit`) : Promise.resolve([])]);
      if (alive.current) { setCourse(c); setReport(r); setAudit(a); setError(''); }
    } catch (e: any) { if (alive.current) {setError(e.message);if(e.status===409)setCourse(null);} }
  }, [id, api, isTeacher]);
  useEffect(() => { alive.current = true; refresh(); const timer = setInterval(refresh, 5000); return () => { alive.current = false; clearInterval(timer); }; }, [refresh]);
  if (!course) return error ? <Alert type="error" message={error} action={<Button onClick={onBack}>返回</Button>} /> : <Spin />;
  const stage = course.definition.stages[course.stageIndex];
  const questions = allQuestions(course.definition);
  const confirmationRequired=course.confirmation?.mode==='required',confirmationHeld=confirmationRequired&&!course.confirmation.released;
  return <>
    {view === 'roles' ? <OriginalOrganization course={course} api={api} users={users} refresh={refresh} canEdit={isTeacher && course.status === 'draft'} edit={() => setGroupOpen(true)} back={onBack} next={onNext} /> : <>
    <div className={style.workspaceHeader}><Space><Button icon={<ArrowLeftOutlined />} onClick={onBack}>课程列表</Button><Title level={3} className={style.noMargin}>{course.name}</Title><Tag color={course.status === 'completed' ? 'green' : course.status === 'running' ? 'blue' : 'default'}>{statusNames[course.status]}</Tag></Space><Button icon={<ReloadOutlined />} onClick={() => safeAction(refresh)}>刷新</Button></div>
    {error && <Alert message={error} type="error" closable onClose={() => setError('')} />}
    <Card className={style.editorCard}>
      <Descriptions size="small" items={[{ key: 'class', label: '班级', children: course.className }, { key: 'case', label: '教学案例', children: course.definition.name }, { key: 'group', label: '小组数量', children: course.groups.length }]} />
      {!isTeacher&&<><Paragraph><Text strong>我的小组与职责</Text>：{course.groups.filter(g=>g.members.some(m=>m.userId===user.id)).map(g=>g.name).join('、')}</Paragraph><DutyDescriptions roles={course.groups.flatMap(g=>g.members.filter(m=>m.userId===user.id).flatMap(m=>m.roles))}/></>}
      <Steps size="small" className={style.stageSteps} current={course.status === 'completed' ? course.definition.stages.length+(confirmationRequired?1:0) : confirmationHeld?0:course.stageIndex+(confirmationRequired?1:0)} items={[...(confirmationRequired?[{title:'课前任务确认'}]:[]),...course.definition.stages.map(s => ({ title: s.title }))]} />
      <CourseConfirmation course={course} user={user} api={api} refresh={refresh}/>
      {(!confirmationHeld||course.status==='draft')&&<CourseInstructions course={course} user={user} api={api} refresh={refresh}/>}
      <CourseFeedback course={course} user={user} api={api} refresh={refresh}/>
      {course.status === 'draft' && isTeacher && <Space wrap><Button icon={<TeamOutlined />} onClick={() => setGroupOpen(true)}>分组与角色分配</Button><Popconfirm title="开课后将锁定案例版本与分组，确认开课？" onConfirm={() => safeAction(async () => { await api(`/courses/${id}/start`, { method: 'POST' }); await refresh(); })}><Button type="primary">开始课程</Button></Popconfirm></Space>}
      {course.status === 'draft' && !isTeacher && <Alert type="info" message="你已加入课程，等待教师开课。" />}
      {course.status === 'running' && isTeacher && !confirmationHeld && <Space wrap><Tag color="blue">已提交 {course.progress.submitted} / {course.progress.expected}</Tag><Tag color="green">已评分 {course.progress.graded} / {course.progress.expected}</Tag><Popconfirm title={course.stageIndex === course.definition.stages.length - 1 ? '确认结束课程并锁定成绩？' : '确认结束当前环节并开放下一环节？'} disabled={!course.progress.ready} onConfirm={() => safeAction(async () => { await api(`/courses/${id}/advance`, { method: 'POST', body: { stageIndex: course.stageIndex } }); await refresh(); })}><Button type="primary" disabled={!course.progress.ready}>{course.stageIndex === course.definition.stages.length - 1 ? '完成课程' : '进入下一环节'}</Button></Popconfirm>{!course.progress.ready && <Text type="secondary">全部任务提交并评分后可继续</Text>}</Space>}
      {course.status === 'completed' && <Alert type="success" showIcon message="课程已完成，答题记录与成绩已锁定。" />}
    </Card>
    <Tabs activeKey={workspaceTab} onChange={setWorkspaceTab} items={[
      { key: 'tasks', label: course.status === 'completed' ? '任务记录' : '当前环节', children: <>
        {isTeacher&&<><Title level={4}>{stage.title}</Title><Paragraph style={{whiteSpace:'pre-wrap'}}>{stage.description}</Paragraph></>}
        {confirmationHeld?<Alert type="info" message={isTeacher?'请先完成上方课前确认，再开放第一环节。':course.confirmation.people.some(p=>p.userId===user.id&&p.confirmed)?'本人确认已保存，等待教师开放第一环节。':'先在上方确认本人职责与任务，再等待教师开放。'}/>:isTeacher ? <CourseTaskTracking key={course.id} course={course} onGrade={r=>{setGrading(r);gradeForm.setFieldsValue({score:r.submission.score,feedback:r.submission.feedback});}}/> : <CourseStageReview key={course.id} course={course} renderQuestion={(q,readOnly)=><AnswerCard key={q.id} question={q} submission={course.submissions.find(s => s.questionId === q.id)} api={api} courseId={id} refresh={refresh} readOnly={readOnly}/>} />}
      </> },
      { key: 'groups', label: '分组与角色', children: <Row gutter={[16, 16]}>{course.groups.length === 0 ? <Col span={24}><Empty description="尚未分组" /></Col> : course.groups.map(g => <Col xs={24} md={12} key={g.id}><Card title={g.name}>{g.members.map(m => <Paragraph key={m.userId}><Text strong>{m.displayName}</Text> <Text type="secondary">{m.username}</Text> {m.roles.map(r => <Tag key={r}>{r}</Tag>)}</Paragraph>)}</Card></Col>)}</Row> },
      { key: 'report', label: '成绩报告', children: <CourseReport key={course.id} course={course} rows={report} api={api}/> },
      ...(isTeacher ? [{ key: 'audit', label: '操作记录', children: <CourseAudit key={course.id} course={course} rows={audit}/> }] : [])
    ]} />
    </>}
    <GroupEditor open={groupOpen} course={course} users={users} onClose={() => setGroupOpen(false)} onSave={async values => { await api(`/courses/${id}/groups`, { method: 'PUT', body: values }); await refresh(); message.success('分组已保存'); }} />
    <Modal title="评阅开放题" open={!!grading} onCancel={() => setGrading(null)} onOk={gradeForm.submit} okText="保存评分" forceRender>
      {grading && <><Paragraph strong>{grading.question.prompt}</Paragraph><Paragraph type="secondary">评分标准：{grading.question.rubric}</Paragraph><Card size="small"><Paragraph style={{ whiteSpace: 'pre-wrap' }}>{grading.submission.answer}</Paragraph></Card>
        </>}
        <Form name="grade-editor" form={gradeForm} layout="vertical" className={style.gradeForm} onFinish={values => safeAction(async () => { if (!grading) return; await api(`/courses/${id}/grades`, { method: 'POST', body: { submissionId: grading.submission.id, ...values } }); setGrading(null); await refresh(); message.success('评分已保存'); })}>
          <Form.Item name="score" label={`得分（满分 ${(grading?.question.maxScoreCents || 0) / 100} 分）`} rules={[{ required: true }]}><InputNumber min={0} max={(grading?.question.maxScoreCents || 0) / 100} precision={2} /></Form.Item>
          <Form.Item name="feedback" label="评分评语" rules={[{ required: true, whitespace: true }]}><Input.TextArea rows={3} maxLength={2000} /></Form.Item>
        </Form>
    </Modal>
  </>;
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
  const setModule = (value: string, query: Record<string, string> = {}) => {
    let target=value, targetQuery=query;
    if(value==='subsystem'&&user){
      const selected=sections.find(item=>item.id===(query.subsystem||route.subsystem));
      const first=selected&&visibleItems(selected,user.role,user.access)[0]?.[0];
      if(first){target=first;targetQuery={...query,subsystem:selected.id};}
    }
    const next=navigateSubsystem({...context,...(activeCourse?{course:activeCourse}: {})},target,targetQuery);
    if(!next.course)setActiveCourse(null);
    return router.push(roleHref(audience||audienceForRole(user?.role),next),undefined,{shallow:true});
  };
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [courses, setCourses] = useState<any[]>([]);
  const [courseTrash,setCourseTrash]=useState(false);
  const [courseFilters, setCourseFilters] = useState<any>({}), [courseQuery, setCourseQuery] = useState<any>({});
  const [templates, setTemplates] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [activeCourse, setActiveCourse] = useState<string>(null);
  useEffect(() => { if (router.isReady) setActiveCourse(typeof router.query.course === 'string' ? router.query.course : null); }, [router.isReady, router.query.course]);
  const [templateEditor, setTemplateEditor] = useState<any>({ open: false, item: null });
  const [draftRevision,setDraftRevision]=useState(0);
  const [courseOpen, setCourseOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [courseForm] = Form.useForm(), [userForm] = Form.useForm(), [passwordForm] = Form.useForm();
  const api = useCallback(async (url: string, options: any = {}) => {
    const { publicRuntimeConfig } = getConfig();
    const token = localStorage.getItem(tokenKey);
    return requestLocalApi(publicRuntimeConfig.basePath, url, token, options, () => { if (localStorage.getItem(tokenKey) === token) { localStorage.removeItem(tokenKey); setUser(null); setActiveCourse(null); } });
  }, [tokenKey]);
  const load = useCallback(async (signal?: AbortSignal) => {
    if (!user) return;
    const [cs, ts, us] = await Promise.all([apiAllowed(user,'courses.read')?api(user.role!=='student'&&courseTrash?'/courses?archived=1':'/courses', { signal }):[], user.role !== 'student' && apiAllowed(user,'templates.read') ? api('/templates', { signal }) : [], user.role !== 'student' ? api('/users', { signal }) : []]);
    setCourses(cs); setTemplates(ts); setUsers(us);
  }, [api, user,courseTrash]);
  useEffect(()=>{
    if(!router.isReady)return;
    let alive=true;setBooting(true);
    const restore=async()=>{
      const base=getConfig().publicRuntimeConfig.basePath;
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
    if (workspaceModule !== 'teaching') return;
    const controller = new AbortController();
    load(controller.signal).catch(error => { if (error.name !== 'AbortError') message.error(error.message); });
    return () => controller.abort();
  }, [load, workspaceModule]);
  useEffect(()=>{if(!user)return;const update=()=>api('/me').then(next=>setUser(current=>JSON.stringify(current)===JSON.stringify(next)?current:next)).catch(()=>{});const timer=setInterval(update,15000);window.addEventListener('focus',update);return()=>{clearInterval(timer);window.removeEventListener('focus',update);};},[api,!!user]);
  const logout = async () => { try { await api('/logout', { method: 'POST' }); } finally { localStorage.removeItem(tokenKey); setUser(null); setActiveCourse(null); } };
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
  return <OriginalShell api={api} user={user} active={module} pageKey={router.asPath} subsystemId={subsystem?.id} onChange={setModule} changePassword={() => { passwordForm.resetFields(); setPasswordOpen(true); }} logout={() => safeAction(logout)}>
    <main className={style.main}>{!pageAllowed(user,module)?<Alert type="info" message="当前功能角色没有此页面的访问权限" description="请从子系统总览选择可用功能，或联系管理员调整。" action={<Button onClick={()=>setModule('portal')}>返回总览</Button>}/>:['portal','subsystem'].includes(module) ? <SubsystemPortal user={user} group={module === 'subsystem' ? subsystem : undefined} onChange={setModule} /> : module === 'workbook' ? <TeachingPortal exerciseIds={subsystem?.exercises} subsystemTitle={subsystem?.shortTitle} key={subsystem?.id || 'workbook'} api={api} user={user} lessonId={typeof router.query.lesson === 'string' ? router.query.lesson : ''} attemptId={typeof router.query.attempt === 'string' ? router.query.attempt : ''} onOpen={(lesson, attempt) => setModule('workbook', { ...(subsystem ? {subsystem:subsystem.id} : {}), lesson, attempt:attempt||'' })} onHome={() => subsystem ? setModule('subsystem',{subsystem:subsystem.id}) : setModule('portal')} onTool={(target, lesson, attempt) => setModule(target, { ...(lesson ? { lesson } : {}), ...(attempt ? { attempt } : {}) })} /> : <>{typeof router.query.returnForm === 'string' && typeof router.query.returnModule === 'string' && <Alert style={{marginBottom:12}} type="info" message="已保存分步实训。完成工具操作后，返回原记录填写结果与依据。" action={<Button onClick={()=>setModule(String(router.query.returnModule),{form:String(router.query.returnForm),returnForm:'',returnModule:''})}>返回分步实训</Button>}/ >}{typeof router.query.lesson === 'string' && <Alert style={{marginBottom:12}} type="info" message="教学工具：按已有课程与事件权限操作；个人实验成果请返回对应练习保存。" action={<Button onClick={() => setModule('workbook', {lesson: String(router.query.lesson), ...(router.query.attempt ? {attempt:String(router.query.attempt)} : {})})}>返回本课练习</Button>} />}{module === 'templates' && !teacher ? <Alert type="info" message="教学案例配置仅对教师和管理员开放。" /> : module === 'cases' ? <OriginalCases user={user} api={api} active={module} onChange={setModule} /> : module === 'info' ? <OriginalInformation user={user} api={api} onChange={setModule} /> : workspaceModule !== 'teaching' ? <Operations api={api} user={user} active={workspaceModule} view={module} onChange={setModule} /> : activeCourse && module !== 'templates' ? <div className={module === 'roles' ? workflow.organization : workflow.panel}><CourseWorkspace onNext={() => setModule('process')} view={module} key={activeCourse} id={activeCourse} user={user} users={users} api={api} onBack={() => { setActiveCourse(null); setModule('teaching'); safeAction(load); }} /></div> : <section className={workflow.panel}>
      <Title level={2} className={workflow.title}>{module === 'templates' ? '案例列表' : teacher&&courseTrash?'课程回收站':teacher?'查询课程列表':'我的课程'}</Title>
      {module !== 'templates' && <div className={workflow.filters}><label>班级：<Select aria-label="课程班级筛选" allowClear placeholder="请选择班级" value={courseFilters.className} onChange={value => setCourseFilters(f => ({ ...f, className: value }))} options={[...new Set<string>(courses.map(c => c.className))].map(value => ({ value, label: value }))} /></label><label>时间：<DatePicker aria-label="课程日期筛选" placeholder="请选择日期" value={courseFilters.date ? dayjs(courseFilters.date) : null} onChange={(_, date) => setCourseFilters(f => ({ ...f, date }))} /></label><label>课程名称：<Select aria-label="课程名称筛选" allowClear placeholder="请选择课程" value={courseFilters.name} onChange={value => setCourseFilters(f => ({ ...f, name: value }))} options={[...new Set<string>(courses.map(c => c.name))].map(value => ({ value, label: value }))} /></label><Button type="primary" onClick={() => setCourseQuery(courseFilters)}>课程查询</Button><Button onClick={() => { setCourseFilters({}); setCourseQuery({}); }}>重置</Button>{teacher && !courseTrash && <Button disabled={!templates.length} onClick={() => { courseForm.resetFields(); courseForm.setFieldsValue({confirmationMode:'required'}); setCourseOpen(true); }}>新建课程</Button>}</div>}
      <div className={style.originalCourseTabs}><Tabs activeKey={module === 'templates' ? 'templates' : 'courses'} items={[
        { key: 'courses', label: '教学课程', children: <><CourseMaintenance api={api} user={user} filters={courseQuery} trash={teacher&&courseTrash} onToggleTrash={()=>{setCourseTrash(v=>!v);setCourseFilters({});setCourseQuery({});}} onReload={load}/>{teacher&&courseTrash&&<Alert type="info" style={{marginBottom:12}} message="课程内容与原进度仍保留。恢复后，教师和学生可继续访问。"/>}{teacher && !templates.length && <div className={workflow.notice}><Text type="secondary">开课前请先配置案例与评分标准。</Text><Button type="link" onClick={() => setModule('templates')}>配置教学案例</Button></div>}<Table size="middle" rowKey="id" className={workflow.courseList} scroll={{x:1200}} dataSource={courses.filter(c => c.archived===(teacher&&courseTrash) && (!courseQuery.className || c.className === courseQuery.className) && (!courseQuery.name || c.name === courseQuery.name) && (!courseQuery.date || new Date(c.createdAt).toLocaleDateString('sv-SE') === courseQuery.date))} columns={[
          { title: '序号', width: 65, render: (_, __, i) => i + 1 }, {title:'状态',width:100,render:(_,c)=><Tag>{statusNames[c.status]}</Tag>}, { title: '班级', width: 116, dataIndex: 'className', ellipsis: true }, { title: '课程名称', width: 184, dataIndex: 'name', ellipsis: true }, { title: '案例名称', width:220, dataIndex: 'templateName', ellipsis: true }, { title: '创建时间', width: 190, render: (_, c) => dayjs(c.createdAt).format('YYYY-MM-DD HH:mm:ss') },
          { title: '操作', width: 230, render: (_, c) => <Space wrap>{!courseTrash&&<Button onClick={() => { setActiveCourse(c.id); setModule(module === 'teaching' ? 'roles' : module, { course: c.id }); }}>进入</Button>}{teacher&&apiAllowed(user,'courses.write','POST',`/courses/${c.id}/archive`)&&(courseTrash?<Button onClick={()=>safeAction(async()=>{await api(`/courses/${c.id}/archive`,{method:'POST',body:{version:c.archiveVersion,archived:false}});await load();})}>恢复课程</Button>:<Popconfirm title="移入回收站后暂停课程访问，恢复后保留原进度，是否继续？" onConfirm={()=>safeAction(async()=>{await api(`/courses/${c.id}/archive`,{method:'POST',body:{version:c.archiveVersion,archived:true}});await load();})}><Button danger>移入回收站</Button></Popconfirm>)}</Space> }
        ]} /></> },
        ...(teacher ? [{ key: 'templates', label: '教学案例', children: <><div className={style.tableToolbar}><Text type="secondary">课程使用创建时的案例版本，案例后续修改不影响已有课程。</Text><Button type="primary" icon={<PlusOutlined />} onClick={() => setTemplateEditor({ open: true, item: null })}>新建案例</Button></div>{apiAllowed(user,'templates.read','GET','/templates/drafts')&&<TemplateDrafts api={api} user={user} revision={draftRevision} onEdit={item=>setTemplateEditor({open:true,item})}/>}<Table rowKey="id" dataSource={templates} columns={[{ title: '案例名称', render: (_, t) => t.definition.name }, { title: '版本', dataIndex: 'version' }, { title: '环节', render: (_, t) => t.definition.stages.length }, { title: '任务', render: (_, t) => allQuestions(t.definition).length }, { title: '操作', render: (_, t) => <Button type="link" onClick={() => setTemplateEditor({ open: true, item: t })}>编辑</Button> }]} /></> }] : []),
        ...(user.role === 'admin' ? [{ key: 'users', label: '账号管理', children: <><div className={style.tableToolbar}><Text type="secondary">为教师和学生分别创建账号。</Text><Button type="primary" icon={<PlusOutlined />} onClick={() => { userForm.resetFields(); setUserOpen(true); }}>新建账号</Button></div><Table rowKey="id" dataSource={users} columns={[{ title: '账号', dataIndex: 'username' }, { title: '姓名', dataIndex: 'displayName' }, { title: '身份', dataIndex: 'role', render: r => ({ admin: '管理员', teacher: '教师', student: '学生' }[r]) }]} /></> }] : [])
      ]} /></div>
    </section>}</>}</main>
    <TemplateEditor api={api} user={user} onDraftChanged={async()=>{setDraftRevision(n=>n+1);await load();}} open={templateEditor.open} item={templateEditor.item} onClose={() => setTemplateEditor({ open: false, item: null })} onSave={async values => { await api(`/templates${templateEditor.item ? `/${templateEditor.item.id}` : ''}`, { method: templateEditor.item ? 'PUT' : 'POST', body: values }); await load(); message.success('教学案例已保存'); }} />
    <Modal forceRender title="新建课程" open={courseOpen} onCancel={() => setCourseOpen(false)} onOk={courseForm.submit} okText="创建课程"><Form name="course-create" form={courseForm} layout="vertical" onFinish={values => safeAction(async () => { const result = await api('/courses', { method: 'POST', body: values }); setCourseOpen(false); await load(); setActiveCourse(result.id); setModule('roles', { course: result.id }); })}><Form.Item name="name" label="课程名称" rules={[{ required: true }]}><Input maxLength={200} /></Form.Item><Form.Item name="className" label="班级" rules={[{ required: true }]}><Input maxLength={100} /></Form.Item><Form.Item name="templateId" label="教学案例" rules={[{ required: true }]}><Select options={templates.map(t => ({ value: t.id, label: `${t.definition.name}（版本 ${t.version}）` }))} /></Form.Item><Form.Item name="confirmationMode" label="课前任务确认" rules={[{required:true}]}><Radio.Group options={[{value:'required',label:'学生确认后，由教师开放第一环节'},{value:'none',label:'开课后直接进入任务'}]}/></Form.Item></Form></Modal>
    <Modal forceRender title="新建账号" open={userOpen} onCancel={() => setUserOpen(false)} onOk={userForm.submit}><Form name="user-create" form={userForm} layout="vertical" onFinish={values => safeAction(async () => { await api('/users', { method: 'POST', body: values }); setUserOpen(false); await load(); message.success('账号已创建'); })}><Form.Item name="username" label="账号" rules={[{ required: true }, { pattern: /^[a-zA-Z0-9_.-]{3,64}$/, message: '3～64位字母、数字、点、横线或下划线' }]}><Input autoComplete="off" /></Form.Item><Form.Item name="displayName" label="姓名" rules={[{ required: true }]}><Input maxLength={100} /></Form.Item><Form.Item name="role" label="身份" initialValue="student" rules={[{ required: true }]}><Select options={[{ value: 'student', label: '学生' }, { value: 'teacher', label: '教师' }]} /></Form.Item><Form.Item name="password" label="初始密码" rules={[{ required: true }, { min: 10, max: 128, message: '密码须为10～128个字符' }]}><Input.Password autoComplete="new-password" /></Form.Item></Form></Modal>
    <Modal forceRender title="修改密码" open={passwordOpen} onCancel={() => setPasswordOpen(false)} onOk={passwordForm.submit}><Form name="password-change" form={passwordForm} layout="vertical" onFinish={values => safeAction(async () => { await api('/password', { method: 'POST', body: values }); setPasswordOpen(false); localStorage.removeItem(tokenKey); setUser(null); setActiveCourse(null); message.success('密码已修改，请重新登录'); })}><Form.Item name="oldPassword" label="原密码" rules={[{ required: true }]}><Input.Password autoComplete="current-password" /></Form.Item><Form.Item name="newPassword" label="新密码" rules={[{ required: true }, { min: 10, max: 128, message: '密码须为10～128个字符' }]}><Input.Password autoComplete="new-password" /></Form.Item></Form></Modal>
  </OriginalShell>;
}
export default function LocalTeaching() {
  const router = useRouter(), route=parseRoleRoute(router.pathname,router.query), light = lightModules.includes(route.module);
  return <ConfigProvider locale={zhCN} theme={{ algorithm: light ? theme.defaultAlgorithm : theme.darkAlgorithm, token: { colorPrimary: '#15b6d6', colorBgContainer: light ? '#ffffff' : '#203b46', colorBgElevated: light ? '#ffffff' : '#203b46', colorText: light ? '#202020' : '#e6fbff', colorBorder: light ? '#d9d9d9' : '#6f838a', borderRadius: 2, fontFamily: "AlibabaPuHuiTiR, 'Microsoft YaHei', sans-serif" } }}><Head><title>环境应急监测产教融合系统</title></Head><TeachingApp key={route.audience||'legacy'} /></ConfigProvider>;
}

