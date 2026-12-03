import { useEffect, useState } from 'react';
import { Alert, Button, Card, Select, Space, Statistic, Tabs, Tag, Typography } from 'antd';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { ActionDialog, f, Grid, Loaded, names, NeedEvent, opts, stamp, useLoad } from './common';
import s from '../../styles/local-operations.module.css';
import w from '../../styles/original-workflows.module.css';
import {apiAllowed,pageAllowed} from './subsystems';
import { returnToStudentLab } from './role-routes';
const loading = ({ error, retry }: any) => error ? <Alert type="error" message="业务模块加载失败" action={<Button onClick={retry}>重试</Button>} /> : <div role="status" style={{ padding: 20 }}>正在加载业务模块…</div>;
const ManualWorkspace = dynamic(() => import('./manual-workspace'), { loading });
const IsolationLookup = dynamic(() => import('./isolation-lookup'), { loading });
const Records = dynamic(() => import('./records'), { loading });
const Events = dynamic(() => import('./events'), { loading });
const Monitoring = dynamic(() => import('./monitoring'), { loading });
const ShipTracks = dynamic(() => import('./ship-tracks'), { loading });
const Resources = dynamic(() => import('./resources'), { loading });
const LabResourceReference = dynamic(() => import('./lab-resource-reference'), { loading });
const LabMonitoringReference = dynamic(() => import('./lab-monitoring-reference'), { loading });
const SpatialMap = dynamic(() => import('./satellite-map'), { loading });
const Models = dynamic(() => import('./models'), { loading });
const RiskTools = dynamic(() => import('./risk-tools'), { loading });
const Reports = dynamic(() => import('./reports'), { loading });
const VideoMeeting = dynamic(() => import('./video'), { loading });
function Overview({ api, revision, selectEvent }: any) {
  const state = useLoad(api, '/ops/dashboard', revision);
  return <Loaded state={state}>{d => <div className={s.stack}><Typography.Title level={2}>本地业务工作台</Typography.Title><div className={s.stats}>{[['全部事件', d.events], ['进行中事件', d.activeEvents], ['待完成任务', d.taskCount ?? d.tasks.length], ['未关闭预警', d.alertCount ?? d.alerts.length]].map(([label, value]) => <Card key={label}><Statistic title={label} value={value} /></Card>)}</div><Card title="事件阶段分布"><Space wrap>{d.byStage.map(x => <Tag key={x.stage}>{x.name} {x.count}</Tag>)}</Space></Card><Card title="待办任务"><Grid data={d.tasks} columns={[{ title: '事件', dataIndex: 'eventName' }, { title: '任务', dataIndex: 'title' }, { title: '状态', render: (_, t) => names[t.status] }, { title: '截止', render: (_, t) => stamp(t.due_at) }, { title: '操作', render: (_, t) => <Button type="link" onClick={() => selectEvent(t.event_id)}>查看事件</Button> }]} /></Card><Card title="待处置预警"><Grid data={d.alerts} columns={[{ title: '事件', dataIndex: 'eventName' }, { title: '点位', dataIndex: 'pointName' }, { title: '原因', dataIndex: 'reason' }, { title: '状态', render: (_, a) => names[a.status] }, { title: '操作', render: (_, a) => <Button type="link" onClick={() => selectEvent(a.event_id, 'monitoring')}>进入处置</Button> }]} /></Card></div>}</Loaded>;
}
const System = dynamic(() => import('./system'), { loading });
function IsolationWorkspace(props: any) {
  const router = useRouter();
  const formId = typeof router.query.form === 'string' ? router.query.form : '';
  const [tab, setTab] = useState(formId ? 'manual' : 'lookup');
  useEffect(() => { if (formId) setTab('manual'); }, [formId]);
  return <Tabs activeKey={tab} onChange={setTab} items={[
    { key: 'lookup', label: '原站距离查询', children: <IsolationLookup {...props} /> },
    { key: 'manual', label: '隔离疏散方案实训', children: <ManualWorkspace {...props} module="isolation" /> }
  ]} />;
}
export default function Operations({ api, user, active, view = active, onChange }: any) {
  const router=useRouter();
  const eventModules = ['events', 'monitoring', 'resources', 'map', 'models', 'risk-tools', 'reports', 'video', 'manual'];
  const labEvent=typeof router.query.returnLab==='string'?router.query.returnLab:'';
  const planTab=router.query.planTab==='points'?'points':'manual';
  const labParams = {
    event:labEvent,
    experiment:typeof router.query.experiment==='string'?router.query.experiment:'',
    labPhase:typeof router.query.labPhase==='string'?router.query.labPhase:'',
    labScenario:typeof router.query.labScenario==='string'?router.query.labScenario:''
  };
  const goBackToLab = () => {
    if (user.role!=='student') {
      onChange('student-diffusion',labParams);
      return;
    }
    const section = active==='resources'?'resource':active==='records'?'reading':'monitoring';
    returnToStudentLab(labParams,()=>onChange('student-diffusion',{...labParams,labSection:section}),section);
  };
  const labResourceView = active==='resources' && user.role==='student' && !!labEvent && !!labParams.experiment;
  const labMonitoringView = active==='monitoring' && ['history','plans'].includes(view) && user.role==='student' && !!labEvent && !!labParams.experiment;
  const needsEvent = eventModules.includes(active) && !labResourceView && !labMonitoringView;
  const requestedEvent=needsEvent&&typeof router.query.event==='string'?router.query.event:'';
  const requestedChat=active==='events'&&typeof router.query.chat==='string'?router.query.chat:'';
  const chatRequest=typeof router.query.chatOpen==='string'?router.query.chatOpen:'';
  const [revision, setRevision] = useState(0), [eventId, setEventId] = useState<string>(''), [dialog, setDialog] = useState<any>(null);
  const refresh = () => setRevision(r => r + 1), act = (title, fields, save, initial = {}) => setDialog({ title, fields, save, initial });
  const eventList = useLoad(api, needsEvent ? '/ops/events' : null, revision), catalog = useLoad(api, !labResourceView && ['records', 'resources'].includes(active) ? '/ops/catalog' : null), people = useLoad(api, active === 'events' && user.role !== 'student' ? '/ops/people' : null, revision), eventState = useLoad(api, needsEvent && eventId ? `/ops/events/${eventId}` : null, revision);
  useEffect(() => { const saved = sessionStorage.getItem(`fjcj.event.${user.id}`); setEventId(requestedEvent||saved||''); }, [user.id,requestedEvent]);
  useEffect(() => { if (eventId) sessionStorage.setItem(`fjcj.event.${user.id}`, eventId); }, [eventId, user.id]);
  useEffect(() => { if (eventId && ['事件不存在', '未获分配此事件'].includes(eventState.error)) { setEventId(''); sessionStorage.removeItem(`fjcj.event.${user.id}`); } }, [eventId, eventState.error, user.id]);
  const shared = { api, user, revision, refresh, act, eventId, setEventId:(id)=>{setEventId(id||'');if(!id)sessionStorage.removeItem(`fjcj.event.${user.id}`);}, onChange, e: eventState.error ? null : eventState.data, catalog: (catalog.data || []).map(d => ({ ...d, label: d.name })) };
  const selectEvent = (id, module = 'events') => { setEventId(id); onChange(module); };
  const withEvent = child => eventId ? <Loaded state={eventState}>{() => child}</Loaded> : child;
  const fullDiffusion=active==='models'&&(!router.query.modelTab||router.query.modelTab==='scenario');
  const floating = !fullDiffusion&&!['records', 'system', 'map', 'manual', 'reports','risk-tools'].includes(active)&&view!=='plans'&&view!=='event-flow' && !['history', 'tracks'].includes(view);
  return <div className={`${s.work} ${active === 'map' ? s.mapWork : ''} ${fullDiffusion?s.diffusionWork:''} ${floating ? w.panel : ''} ${!fullDiffusion&&(active === 'models' || view === 'monitoring') ? w.leftPanel : ''} ${active === 'resources' ? w.rightPanel : ''}`}><div className={s.bar}><Space wrap>{needsEvent && <><Typography.Text strong>当前事件</Typography.Text><Select aria-label="当前业务事件" allowClear placeholder="选择事件" loading={eventList.loading} value={eventId || undefined} onChange={v => { if (dialog) return; setEventId(v || ''); if (!v) sessionStorage.removeItem(`fjcj.event.${user.id}`); }} options={opts(eventList.data || [])} disabled={!!dialog} style={{ width: 340, maxWidth: '75vw' }} showSearch optionFilterProp="label" />{eventState.data && <Tag>{names[eventState.data.stage]}</Tag>}</>}</Space><Button onClick={refresh}>刷新数据</Button></div>{eventList.error && <Alert type="error" message={eventList.error} action={<Button onClick={eventList.reload}>重试</Button>} />}{eventState.error && needsEvent && active !== 'events' && <Alert type="error" message={eventState.error} action={<Button onClick={eventState.reload}>重试</Button>} />}
    {labEvent && pageAllowed(user,'student-diffusion') && <Button onClick={goBackToLab}>
      {user.role==='student'?'返回扩散实验':'返回扩散实验设置'}
    </Button>}
    {active === 'overview' && <Overview api={api} revision={revision} selectEvent={selectEvent} />}
    {active === 'records' && <Loaded state={catalog}>{() => <Records {...shared} />}</Loaded>}
    {active === 'manual' && (view === 'isolation' ? <IsolationWorkspace {...shared} /> : <ManualWorkspace {...shared} module={view} />)}
    {active === 'reports' && <Tabs defaultActiveKey={apiAllowed(user,'manual.read')?'manual':'existing'} items={[
      ...(apiAllowed(user,'manual.read')?[{key:'manual',label:'按手册模板填报',children:<ManualWorkspace {...shared} module={view}/>}]:[]),
      ...(apiAllowed(user,'reports.read')?[{key:'existing',label:'已有报告与审核',children:eventId?<Loaded state={eventState}>{()=> <Reports key={eventId} {...shared} view={view}/>}</Loaded>:<NeedEvent/>}]:[])
    ]}/>}
    {active === 'events' && <Events view={view} key={eventId} {...shared} chatGroupId={requestedChat} chatRequest={chatRequest} events={eventList.data || []} eventState={eventState} setEventId={setEventId} people={people.data || []} />}
    {labMonitoringView
      ? <LabMonitoringReference key={labParams.experiment} api={api} eventId={labEvent} experiment={labParams.experiment}
          revision={revision} view={view==='plans'?'plans':'history'}/>
      : active === 'monitoring' && view==='plans' ? <Tabs key={planTab} defaultActiveKey={planTab} items={[{key:'manual',label:'五步方案编制',children:<ManualWorkspace {...shared} module={view}/>},{key:'points',label:'业务点位与数据',children:eventId?<Loaded state={eventState}>{()=> <Monitoring key={eventId} {...shared} view={view}/>}</Loaded>:<NeedEvent/>}]}/> : active === 'monitoring' && (eventId ? <Loaded state={eventState}>{() => view === 'tracks' ? <ShipTracks key={eventId} {...shared} /> : <Monitoring key={eventId} {...shared} view={view} />}</Loaded> : <div className={s.stack}><Typography.Title level={3}>{active === 'reports' ? '事故列表' : '选择监测事件'}</Typography.Title><Loaded state={eventList}>{list => <Grid data={list} columns={[{title:'序号',render:(_,__,i)=>i+1},{title:'事故类型',dataIndex:'category'},{title:'事故名称',dataIndex:'name'},{title:'事故时间',render:(_,r)=>stamp(r.occurred_at)},{title:'操作',render:(_,r)=><Button onClick={()=>setEventId(r.id)}>查看</Button>}]} />}</Loaded><Button onClick={()=>onChange('events')}>接报立案</Button></div>)}
    {active === 'resources' && (labResourceView
      ? <LabResourceReference key={labParams.experiment} api={api} eventId={labEvent} experiment={labParams.experiment} revision={revision}/>
      : <Loaded state={catalog}>{() => withEvent(<Resources key={eventId} {...shared}/>)}</Loaded>)}
    {active === 'map' && withEvent(<SpatialMap key={eventId} {...shared} />)}
    {active === 'models' && withEvent(<Models key={eventId} {...shared} />)}
    {active === 'risk-tools' && withEvent(<RiskTools key={eventId} {...shared} />)}
    {active === 'video' && withEvent(<VideoMeeting key={eventId} {...shared} />)}
    {active === 'system' && user.role === 'admin' && <System {...shared} />}
    {active === 'system' && user.role !== 'admin' && <Alert type="info" message="账号管理和操作审计仅对管理员开放。" />}
    <ActionDialog dialog={dialog} close={() => setDialog(null)} completed={refresh} />
  </div>;
}

