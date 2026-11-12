import { useEffect, useRef, useState } from 'react';
import { Button, Dropdown } from 'antd';
import { CaretLeftOutlined, CaretRightOutlined, DownOutlined } from '@ant-design/icons';
import getConfig from 'next/config';
import {useRouter} from 'next/router';
import OriginalMapBackdrop from './original-map-backdrop';
import ChatNotifications from './chat-notifications';
import { sections, lightModules, resolveSubsystem, visibleItems, pageAllowed, subsystemAllowed, apiAllowed } from './subsystems';
import originalNav from '../common/header/nav.module.scss';
import s from '../../styles/original-shell.module.css';
export { sections, lightModules, moduleAliases } from './subsystems';
export function selectedSection(active:string) { return resolveSubsystem(active)||sections[0]; }
const practicalGroups=[
 {id:'course',title:'课程与角色实操',keys:['teaching','roles','process','tasks']},
 {id:'start',title:'应急响应启动',keys:['warning','notification','grading']},
 {id:'response',title:'应急开展',keys:['emergency-monitoring','disposal','termination','response']},
 {id:'recovery',title:'后期处置与推演',keys:['recovery-training','models','diffusion-phases']}
];
function SectionItems({group,items,user,active,onChange,base}:any){
 const [opened,setOpened]=useState(practicalGroups.find(g=>g.keys.includes(active))?.id||'course');
 useEffect(()=>{const selected=practicalGroups.find(g=>g.keys.includes(active));if(selected)setOpened(selected.id);},[active]);
 const button=([key,label,icon],child=false)=>{const text=user.role==='student'&&key==='teaching'?'我的教学课程':label;return <button key={key} title={text} aria-label={text} className={`${child?s.sideChild:''} ${active===key?child?s.sideChildSelected:s.sideSelected:''}`} onClick={()=>onChange(key)}>{!child&&<img src={`${base}/icon/${icon}.png`} alt=""/>}<span>{text}</span></button>;};
 if(group.id!=='practical')return <>{items.map(item=>button(item))}</>;
 return <>{practicalGroups.filter(g=>items.some(i=>g.keys.includes(i[0]))).map(g=><div key={g.id}><button className={s.sideGroup} aria-expanded={opened===g.id} onClick={()=>setOpened(opened===g.id?'':g.id)}><img src={`${base}/icon/yjxybhgl.png`} alt=""/><span>{g.title}</span><DownOutlined rotate={opened===g.id?180:0}/></button>{opened===g.id&&items.filter(i=>g.keys.includes(i[0])).map(item=>button(item,true))}</div>)}{items.filter(i=>!practicalGroups.some(g=>g.keys.includes(i[0]))).map(item=>button(item))}</>;
}
export default function OriginalShell({ api, user, active, subsystemId, pageKey, onChange, changePassword, logout, children }: any) {
 const router=useRouter();
 const [collapsed,setCollapsed]=useState(false);
 const bodyRef=useRef<HTMLDivElement>(null);
 const group=resolveSubsystem(active,subsystemId), current=group?.items.find(item=>item[0]===active),base=getConfig().publicRuntimeConfig.basePath||'';
 const modelMap=active==='models'&&(!router.query.modelTab||router.query.modelTab==='scenario');
 const light=lightModules.includes(active),spatial=active==='map'||modelMap,mapped=!light&&!spatial&&active!=='cases';
 const groupItems=group?visibleItems(group,user.role,user.access):[];
 useEffect(()=>{setCollapsed(active==='map'||window.innerWidth<700);},[active,group?.id]);
 useEffect(()=>{if(bodyRef.current){bodyRef.current.scrollTop=0;bodyRef.current.scrollLeft=0;}},[pageKey]);
 return <div style={{'--sidebar-fixed':'280px','--workflow-panel-width':'1210px','--workflow-left-width':'640px','--workflow-right-width':'560px'} as any} className={`${s.shell} ${light?s.light:''} ${spatial?s.spatial:''}`}>
  <header className={s.header}>
   <button className={s.brand} onClick={()=>onChange('portal')} title="返回子系统总览">环境应急监测产教融合系统</button>
   <div className={s.workspaceHeading} aria-label="当前教学空间"><span>{user.role==='student'?'学生端':'教师端'}</span><strong>{group?.shortTitle||(user.role==='student'?'我的学习门户':'教师教学门户')}</strong></div>
   <div className={s.account}>
    {pageAllowed(user,'events')&&apiAllowed(user,'events.read')&&<ChatNotifications key={user.id} api={api} onChange={onChange}/>}
    <Dropdown trigger={['click']} menu={{items:sections.filter(g=>subsystemAllowed(g,user)).map(g=>({key:g.id,label:g.shortTitle})),onClick:({key})=>onChange('subsystem',{subsystem:key})}}><button aria-label="切换子系统"><img src={`${base}/header/app.png`} alt=""/></button></Dropdown>
    <Dropdown trigger={['click']} menu={{items:[{key:'password',label:'修改本地密码'},{key:'logout',label:'退出登录'}],onClick:({key})=>key==='password'?changePassword():logout()}}><button aria-label="用户菜单"><img src={`${base}/header/nav_用户_default@2x.png`} alt=""/><span>{user.displayName} · {user.role==='admin'?'管理员':user.role==='student'?'学生':'教师'}</span><DownOutlined/></button></Dropdown>
   </div>
  </header>
  <div className={s.layout}>
   <aside className={`${s.sidebar} ${collapsed?s.collapsed:''}`} aria-label="当前子系统菜单">
    <button className={s.sideHome} onClick={()=>onChange('portal')} aria-label="返回子系统总览"><img src={`${base}/header/app.png`} alt=""/><span>子系统总览</span></button>
    {group?<>
     <div className={s.systemLabel}>{group.shortTitle}</div>
     <SectionItems group={group} items={groupItems} user={user} active={active} onChange={onChange} base={base}/>
     {group.exercises.length>0&&pageAllowed(user,'workbook')&&<button className={active==='workbook'?s.sideSelected:''} onClick={()=>onChange('workbook',{subsystem:group.id,lesson:'',attempt:''})}><img src={`${base}/icon/jxxxk.png`} alt=""/><span>本系统练习与反馈</span></button>}
    </>:sections.filter(g=>subsystemAllowed(g,user)).map(g=><button key={g.id} onClick={()=>onChange('subsystem',{subsystem:g.id})} title={g.shortTitle}><img src={`${base}/icon/${g.icon}.png`} alt=""/><span>{g.shortTitle}</span></button>)}
    <div className={s.sideFooter}><button className={s.sideHome} onClick={()=>onChange('portal')} aria-label="返回首页"><img src={`${base}/header/app.png`} alt=""/><span>返回首页</span></button></div>
   </aside>
   <section className={s.content}>
    {mapped&&<OriginalMapBackdrop api={api}/>}
    <button className={s.collapse} onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?'展开侧栏':'收起侧栏'}>{collapsed?<CaretRightOutlined/>:<CaretLeftOutlined/>}</button>
    <div className={s.breadcrumb}><button className={s.crumbHome} onClick={()=>onChange('portal')}>子系统总览</button>{group&&<><b>/</b><em>{active==='workbook'?'练习与反馈':user.role==='student'&&active==='teaching'?'我的教学课程':current?.[1]||group.shortTitle||'教学工作区'}</em></>}</div>
    <div ref={bodyRef} className={`${s.body} ${active==='cases'||spatial?s.sceneBody:''} ${mapped?s.mapBody:''}`}>{children}</div>
   </section>
  </div>
 </div>;
}

