import { Alert, Button, Card, Empty, Tag } from 'antd';
import getConfig from 'next/config';
import { sections, Subsystem, visibleItems, pageAllowed, subsystemAllowed } from './subsystems';
import s from '../../styles/subsystem-portal.module.css';
import { roleContent } from './role-content';

const purposes:Record<string,string>={'event-flow':'配置事件六步办理人、启动真实任务并组织事件交流群','chemical-safety':'HAZOP、工艺变更、事故证据分析与风险模型论证','risk-tools':'液体/气体泄漏计算、Ri筛选与计算书导出',warning:'接收、研判、发布、行动、调整与解除的六步记录',notification:'接收、通知、初报、通报、续报与终报',grading:'初始响应等级与事故进展调整依据','emergency-monitoring':'初判、跟踪采样、实验室分析与监测终止',disposal:'个人防护、排查、控源、截流、消除与废物处置',termination:'终止条件、核实依据及后续行动','recovery-training':'恢复、评估总结和应急改进建议','diffusion-phases':'初期、中期、后期的模型参数、结果与建议',cases:'案例演示、环节学习与过程复盘',info:'查看教学知识、污染物和处置依据',teaching:'选择课程、查看任务与成绩',roles:'查看组织图、小组成员与角色',process:'按环节完成作答、评阅与推进',tasks:'查看课程操作与任务过程记录',events:'接报、研判与事件成员配置',response:'处置任务、过程记录与回放',models:'气体及河流解析模型计算与结果比较',records:'维护或查阅教学资料与资源字典',overview:'查看本地事件、任务和预警',map:'地图图层、空间测量与标注',monitoring:'查看质控通过的数据趋势',history:'按来源、项目和时间查询监测值','manual-data':'新增检测值、修订、撤回及Excel导入导出',tracks:'按采样坐标查看走航距离和趋势',video:'使用邀请码参与本地音视频会商',resources:'附近资源查询、库存与调度台账',isolation:'使用地图绘制隔离与疏散区域',plans:'准备与审核监测点位、方法和频次','monitor-data':'检测录入、导入、质控及预警','monitor-reports':'编制或查阅监测报告',reports:'事件报告、证据及附件',templates:'配置案例环节、题目和评分规则',system:'管理员创建账号、管理状态并查看审计'};
export default function SubsystemPortal({user,group,onChange}: {user:any;group?:Subsystem;onChange:any}){
 const base=getConfig().publicRuntimeConfig.basePath||'';
 const audience=user.role==='student'?'student':'teacher',available=sections.filter(system=>subsystemAllowed(system,user));
 if(group&&!subsystemAllowed(group,user))return <div className={s.portal}><Alert showIcon type="info" message="当前账号未开放此子系统" description="请返回总览选择可用功能，或联系管理员调整页面与菜单权限。"/><Button onClick={()=>onChange('portal')}>返回子系统总览</Button></div>;
 if(!group)return <div className={s.portal}><header className={s.hero}><div><p className={s.eyebrow}>{audience==='student'?'学生端 · 学习与实验':'教师端 · 备课与教学管理'}</p><h1>{audience==='student'?'我的学习空间':'教师教学工作台'}</h1><p>{audience==='student'?'选择教师指定的子系统，进入课程、亲手操作实验、查看反馈。':'各子系统拥有独立页面。准备案例与课程，组织实操，评阅学生成果。'}</p></div><Tag>{user.role==='student'?'学生账号':user.role==='admin'?'管理员账号':'教师账号'} · {user.displayName}</Tag></header>
  {!available.length&&<Empty description="当前账号尚未开放教学子系统，请联系管理员。"/>}
  <div className={s.systemGrid}>{available.map((system,i)=><Card key={system.id} className={s.systemCard}><div className={s.cardHeader}><img src={`${base}/icon/${system.icon}.png`} alt=""/><div><span>独立子系统 {String(i+1).padStart(2,'0')}</span><h2>{system.shortTitle}</h2></div></div><p className={s.fullTitle}>{system.title}</p><p className={s.goal}>{roleContent[system.id][audience]}</p><p className={s.result}>{audience==='student'?'我的学习成果':'教学成果'}：{system.result}</p><Button type="primary" onClick={()=>onChange('subsystem',{subsystem:system.id})}>进入{system.shortTitle}</Button></Card>)}</div>
  <div className={s.startNote}><h3>第一次使用</h3><p>{user.role==='student'?'从教师指定的子系统开始；先阅读学生操作顺序，再打开已分配的课程或事件。没有任务时联系教师分配。':'先在教学管理中准备案例与账号，再到应急实操中建课分组。讲解案例、一张图分析、监测会商和辅助实训，可分别从对应子系统开展。'}</p></div>
 </div>;
 const items=visibleItems(group,user.role,user.access);
 return <div className={s.portal}><header className={s.hero}><div><p className={s.eyebrow}>{audience==='student'?'学生学习页':'教师教学页'} / {group.title}</p><h1>{group.shortTitle}</h1><p>{roleContent[group.id][audience]}</p></div><Button onClick={()=>onChange('portal')}>返回{audience==='student'?'学习':'教学'}门户</Button></header>
  <section className={s.features}><div className={s.sectionHeading}><div><h2>本子系统功能</h2><p>选择需要进入的业务页面。</p></div></div><div className={s.featureGrid}>{items.map(([key,title,icon])=><button key={key} className={s.feature} onClick={()=>onChange(key)}><img src={`${base}/icon/${icon}.png`} alt=""/><div><h3>{user.role==='student'&&key==='teaching'?'我的教学课程':title}</h3><p>{purposes[key]}</p></div><span>进入</span></button>)}</div></section>
  {group.exercises.length>0&&pageAllowed(user,'workbook')&&<section className={s.assignment}><div><h2>本系统练习与反馈</h2><p>需要独立作业时，在这里领取教师课次、保存个人成果、提交并查看反馈；练习模板作为教学辅助使用。</p></div><Button onClick={()=>onChange('workbook',{subsystem:group.id})}>{user.role==='student'?'领取任务 / 查看反馈':'发布练习 / 评阅成果'}</Button></section>}
  <footer className={s.resultNote}><strong>本系统的教学成果</strong><p>{group.result}</p><p>操作入口按账号和已分配任务开放，权限和评分仍以实际业务记录为准。</p></footer>
 </div>;
}

