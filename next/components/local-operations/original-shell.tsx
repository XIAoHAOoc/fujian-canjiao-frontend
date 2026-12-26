import { useEffect, useRef, useState } from 'react';
import { Dropdown } from 'antd';
import { CaretLeftOutlined, CaretRightOutlined, DownOutlined, UserOutlined } from '@ant-design/icons';
import { classroomBasePath } from './classroom-config';
import {useRouter} from 'next/router';
import OriginalMapBackdrop from './original-map-backdrop';
import ChatNotifications from './chat-notifications';
import { sections, lightModules, resolveSubsystem, visibleItems, pageAllowed, subsystemAllowed, apiAllowed } from './subsystems';
import s from '../../styles/original-shell.module.css';
export { sections, lightModules, moduleAliases } from './subsystems';
// Encode each filename including @. The production static server indexes these
// files by their percent-encoded names, unlike the development CSS loader.
function panelBackground(folder:'header'|'menu',name:string) {
 return {backgroundImage:'url("'+classroomBasePath+'/'+folder+'/'+encodeURIComponent(name)+'")'};
}
export function selectedSection(active:string) { return resolveSubsystem(active)||sections[0]; }
export default function OriginalShell({ api, user, active, subsystemId, pageKey, onChange, changePassword, logout, children }: any) {
 const router=useRouter();
 const [collapsed,setCollapsed]=useState(active==='portal');
 const bodyRef=useRef<HTMLDivElement>(null);
 const group=resolveSubsystem(active,subsystemId), current=group?.items.find(item=>item[0]===active),base=classroomBasePath;
 const modelMap=active==='models'&&(!router.query.modelTab||router.query.modelTab==='scenario');
 const light=lightModules.includes(active),spatial=active==='map'||modelMap,mapped=!light&&!spatial&&!['cases','case-organization'].includes(active);
 const isolation=active==='isolation';
 const groupItems=group?visibleItems(group,user.role,user.access):[];
 const shortcuts=[{key:'portal',label:'工作台'},...sections.flatMap(section=>
   visibleItems(section,user.role,user.access).map(([key,label])=>({key,label:key==='system'?section.shortTitle:label})))];
 const toggle=useRef<HTMLButtonElement>(null);
 const side=useRef<HTMLElement>(null);
 function closeSidebar() {
   setCollapsed(true);
   toggle.current?.focus();
 }
 function navigate(key:string) {
   if(window.innerWidth<=700)setCollapsed(true);
   onChange(key);
 }
 const eventFlowGroup=resolveSubsystem('event-flow');
 const canOpenEventChat=eventFlowGroup&&visibleItems(eventFlowGroup,user.role,user.access).some(([key])=>key==='event-flow')&&apiAllowed(user,'events.read');
 useEffect(()=>{setCollapsed(active==='portal'||active==='map'||window.innerWidth<=700);},[active,group?.id]);
 useEffect(()=>{
   const mobile=window.matchMedia('(max-width:700px)');
   const resize=()=>{if(mobile.matches)setCollapsed(true);};
   const escape=(event:KeyboardEvent)=>{
     if(event.key==='Escape'&&mobile.matches&&!collapsed)closeSidebar();
   };
   mobile.addEventListener('change',resize);
   window.addEventListener('keydown',escape);
   if(mobile.matches&&!collapsed)side.current?.querySelector('button')?.focus();
   return ()=>{mobile.removeEventListener('change',resize);window.removeEventListener('keydown',escape);};
 },[collapsed]);
 useEffect(()=>{if(bodyRef.current){bodyRef.current.scrollTop=0;bodyRef.current.scrollLeft=0;}},[pageKey]);
 return <div style={{'--sidebar-fixed':'280px','--workflow-panel-width':'1210px','--workflow-left-width':'640px','--workflow-right-width':'560px'} as any} className={`${s.shell} ${light?s.light:''} ${spatial?s.spatial:''} ${active==='portal'?s.portalShell:''}`}>
  <header className={s.header} style={panelBackground('header','背景@2x.png')}>
   <button className={s.brand} style={panelBackground('header','标题背景@2x.png')} onClick={()=>onChange('portal')} title="返回工作台">化工安全环保与HSE</button>
   <div className={s.workspaceHeading} aria-label="当前教学空间"><span>{user.role==='student'?'学生端':'教师端'}</span><strong>{group?.shortTitle||(user.role==='student'?'我的学习门户':'教师教学门户')}</strong></div>
   <div className={s.account}>
    {canOpenEventChat&&<ChatNotifications key={user.id} api={api} onChange={onChange}/>}
    <Dropdown trigger={['click']} placement="bottomRight" menu={{items:shortcuts,selectable:true,selectedKeys:[active],onClick:({key})=>navigate(key),style:{maxHeight:'75vh',overflowY:'auto'}}}><button aria-label="快捷导航" title="快捷导航"><img src={`${base}/header/app.png`} alt=""/></button></Dropdown>
    <Dropdown trigger={['click']} menu={{items:[{key:'password',label:'修改本地密码'},{key:'logout',label:'退出登录'}],onClick:({key})=>key==='password'?changePassword():logout()}}><button aria-label="用户菜单"><UserOutlined className={s.accountIcon} aria-hidden="true"/><span>{user.displayName} · {user.role==='admin'?'管理员':user.role==='student'?'学生':'教师'}</span><DownOutlined/></button></Dropdown>
   </div>
  </header>
  <div className={s.layout}>
   {!collapsed&&<button className={s.scrim} onClick={closeSidebar} aria-label="关闭侧栏" />}
   <aside id="workspace-sidebar" ref={side} style={panelBackground('menu','菜单栏-背景@2x.png')} className={`${s.sidebar} ${collapsed?s.collapsed:''}`} aria-label="工作区菜单">
    <button className={s.sideHome} onClick={()=>navigate('portal')} aria-label="返回工作台"><img src={`${base}/header/app.png`} alt=""/><span>工作台</span></button>
    {group?<>
     <div className={s.systemLabel}>{group.shortTitle}</div>
     {groupItems.map(([key,label,icon])=><button key={key} title={label} aria-label={label} aria-current={active===key?'page':undefined} className={active===key?s.sideSelected:''} onClick={()=>navigate(key)}><img src={`${base}/icon/${icon}.png`} alt=""/><span>{label}</span></button>)}
     {group.exercises.length>0&&pageAllowed(user,'workbook')&&<button className={active==='workbook'?s.sideSelected:''} onClick={()=>onChange('workbook',{subsystem:group.id,lesson:'',attempt:''})}><img src={`${base}/icon/jxxxk.png`} alt=""/><span>本系统练习与反馈</span></button>}
    </>:sections.filter(g=>subsystemAllowed(g,user)).map(g=><div key={g.id}>
     <div className={s.systemLabel}>{g.shortTitle}</div>
     {visibleItems(g,user.role,user.access).map(([key,label,icon])=><button key={key} onClick={()=>navigate(key)}><img src={`${base}/icon/${icon}.png`} alt=""/><span>{label}</span></button>)}
    </div>)}
   </aside>
  <section className={`${s.content} ${isolation?s.isolationContent:''}`}>
    {mapped&&!isolation&&<OriginalMapBackdrop api={api}/>}
    <button ref={toggle} className={s.collapse} onClick={()=>setCollapsed(!collapsed)} aria-expanded={!collapsed} aria-controls="workspace-sidebar" aria-label={collapsed?'展开侧栏':'收起侧栏'}>{collapsed?<CaretRightOutlined/>:<CaretLeftOutlined/>}</button>
    {active!=='portal'&&<div className={s.breadcrumb}><button className={s.crumbHome} onClick={()=>onChange('portal')}>工作台</button>{group&&<><b>/</b><em>{active==='workbook'?'练习与反馈':user.role==='student'&&active==='teaching'?'我的教学课程':current?.[1]||group.shortTitle||'教学工作区'}</em></>}</div>}
    <div ref={bodyRef} className={`${s.body} ${active==='cases'||spatial?s.sceneBody:''} ${mapped?s.mapBody:''} ${isolation?s.isolationBody:''}`}>{children}</div>
   </section>
  </div>
 </div>;
}

