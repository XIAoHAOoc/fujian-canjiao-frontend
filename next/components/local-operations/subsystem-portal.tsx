import { Button, Empty } from 'antd';
import {
  ArrowRightOutlined, PlaySquareOutlined, GlobalOutlined, RadarChartOutlined,
  EnvironmentOutlined, AlertOutlined, CompassOutlined, DatabaseOutlined,
  BarChartOutlined, SettingOutlined, AppstoreOutlined, TrophyOutlined,
} from '@ant-design/icons';
import { classroomBasePath } from './classroom-config';
import { sections, Subsystem, visibleItems, subsystemAllowed, apiAllowed } from './subsystems';
import { useLoad } from './common';
import { roleContent } from './role-content';
import s from '../../styles/subsystem-portal.module.css';

const cover = '/jiao-xue/F省G市TL公司芳烃PX项目联合装置区爆炸着火事件/02/2-3/二甲苯装置源头排查.jpg';
const tools: Record<string, {icon: typeof PlaySquareOutlined; title?: string; detail: string; color: string}> = {
  'student-growth': {icon:TrophyOutlined, detail:'查看案例研判与地理参照核对记录，继续专业实验', color:'teal'},
  cases: {icon:PlaySquareOutlined, title:'案例演示', detail:'按六幕回顾事故经过与处置', color:'teal'},
  map: {icon:GlobalOutlined, detail:'查看图层、标注点位与测距', color:'blue'},
  models: {icon:RadarChartOutlined, detail:'模拟气体与水体污染扩散', color:'violet'},
  isolation: {icon:EnvironmentOutlined, detail:'绘制隔离范围与疏散区域', color:'orange'},
  'response-start': {icon:AlertOutlined, detail:'研判预警等级，练习信息上报', color:'orange'},
  'boat-platform': {icon:CompassOutlined, detail:'进入无人船管理平台', color:'teal'},
  records: {icon:DatabaseOutlined, title:'教学数据库', detail:'查阅风险物质、预案与资源', color:'blue'},
  'case-learning-progress': {icon:BarChartOutlined, detail:'按案例查看学生的学习进度', color:'violet'},
};

type CaseSummary = {
  eventId:number; eventName:string;
  learning:{status:'complete'|'learning'|'unstarted';read:number;total:number;position:string;updatedAt:string|null};
};

function RecentCase({api,onChange,student}: {api:any;onChange:any;student:boolean}) {
  const state = useLoad(api,'/ops/cases?view=summary');
  const cases:CaseSummary[] = state.data || [];
  const recent = cases.filter(item=>item.learning?.status==='learning')
    .sort((a,b)=>Date.parse(b.learning.updatedAt)-Date.parse(a.learning.updatedAt))[0];
  if (!recent || state.error) return null;
  const {eventId,eventName,learning} = recent;
  return <button type="button" className={s.recent} onClick={()=>onChange('cases',{caseId:String(eventId),caseView:'resume'})}>
    <PlaySquareOutlined className={s.resumeIcon} aria-hidden />
    <span className={s.lastCase}>
      <strong>{eventName}</strong>
      <small>{learning.position}　已读 {learning.read}/{learning.total} 步</small>
    </span>
    <span className={s.continue}>{student?'继续学习':'继续演示'} <ArrowRightOutlined aria-hidden /></span>
  </button>;
}

export default function SubsystemPortal({user,group,onChange,api}: {user:any;group?:Subsystem;onChange:any;api:any}) {
  const student = user.role === 'student';
  const available = sections.filter(item => (!group || item.id === group.id) && subsystemAllowed(item,user));
  const teaching = available.find(item => item.id === 'simulation');
  const management = available.find(item => item.id === 'system');
  const items = teaching ? visibleItems(teaching,user.role,user.access) : [];
  return <div className={s.portal}>
    <header className={s.hero}>
      <img src={encodeURI(classroomBasePath+cover)} alt="" />
      <h1>{student?'我的学习空间':'教师教学工作台'}</h1>
      <p>{roleContent.simulation[student?'student':'teacher']}</p>
    </header>
    {items.some(([id])=>id==='cases') && apiAllowed(user,'cases.read','GET','/ops/cases') &&
      <RecentCase key={user.id} student={student} api={api} onChange={onChange}/>}
    {items.length>0 && <section aria-labelledby="tools-title">
      <h2 id="tools-title">{student?'学习工具':'教学工具'}</h2>
      <div className={s.grid}>
        {items.map(([key,label])=>{
          const tool = tools[key];
          const Icon = tool?.icon || AppstoreOutlined;
          const title = tool?.title || label;
          return <button type="button" key={key} className={s.tool} aria-label={title}
            data-color={tool?.color} onClick={()=>onChange(key,{subsystem:teaching.id})}>
            <span className={s.icon}><Icon /></span>
            <ArrowRightOutlined className={s.arrow} />
            <strong>{title}</strong>
            <small>{tool?.detail}</small>
          </button>;
        })}
      </div>
    </section>}
    {management && <button type="button" className={s.management} onClick={()=>onChange('system')}>
      <SettingOutlined /><strong>教学管理</strong><small>本地账号、访问权限与操作审计</small><ArrowRightOutlined />
    </button>}
    {!available.length && <Empty description="当前账号暂无可用功能，请联系管理员。" />}
    {group && <Button onClick={()=>onChange('portal')}>返回首页</Button>}
  </div>;
}
