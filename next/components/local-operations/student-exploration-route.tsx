import {useState} from 'react';
import {Button} from 'antd';
import type {NavigationLink} from './student-experiment-navigation';
import s from '../../styles/student-exploration-route.module.css';

export type RouteAction='parameters'|'replay'|'controlled'|'map'|'sample'|'monitoring'|'reader'|'placement'|'plan'|'resource'|'resource-run'|'recap'|'board'|'pair';
export type ExplorationView={groups:{id:string;label:string;detail:string;actions:{id:RouteAction;label:string;ready:boolean}[]}[];
  selected:{id:string;version:number;measuredAt:string;source:string;ref:{key:string;token:string;position:string}}|null;current:{id:string}|null};

export default function StudentExplorationRoute({id,view,recent,onAction}:{id:string;view:ExplorationView;recent:NavigationLink[];onAction:(action:RouteAction)=>void}){
  const [expanded,setExpanded]=useState(true),[category,setCategory]=useState('model');
  const selected=category==='all'?'all':view.groups.some(group=>group.id===category)?category:view.groups[0]?.id;
  return <section id={id} tabIndex={-1} className={s.panel} aria-label="自主实验探索路线">
    <header className={s.head}><div><h3>自主实验探索路线</h3>{expanded&&<p>按兴趣查看原计算、监测、布点、资源与证据；不是必做任务或完成度。</p>}</div>
      <Button size="small" aria-expanded={expanded} aria-controls={id+'-paths'} onClick={()=>setExpanded(value=>!value)}>{expanded?'收起路线':'展开路线'}</Button></header>
    {expanded&&<><div className={s.filterBar} role="group" aria-label="探索分类">
      {[...view.groups.map(group=>({id:group.id,label:group.label})),{id:'all',label:'全部'}].map(group=>
        <Button key={group.id} size="small" type={selected===group.id?'primary':'default'} aria-pressed={selected===group.id} aria-controls={id+'-paths'} onClick={()=>setCategory(group.id)}>{group.label}</Button>)}
    </div>
    {recent.length>0&&<div className={s.recent}><span>最近查看</span>{recent.filter(link=>link.id!=='route').map(link=><Button key={link.id} size="small" onClick={()=>onAction(link.id as RouteAction)}>{link.label}</Button>)}</div>}</>}
    <div id={id+'-paths'} hidden={!expanded} className={s.paths}>
      {view.groups.filter(group=>selected==='all'||group.id===selected).map(group=><article key={group.id} className={s.path}>
        <h4>{group.label}</h4><p>{group.detail}</p>
        {group.id==='sample'&&view.selected&&<small>原记录 {view.selected.id} · v{view.selected.version} · {view.selected.measuredAt} · {view.selected.source}</small>}
        <div className={s.actions}>{group.actions.map(action=><Button key={action.id} size="small" type={action.id==='pair'&&action.ready?'primary':'default'}
          disabled={!action.ready} onClick={()=>onAction(action.id)}>{action.label}</Button>)}</div>
      </article>)}
    </div>
    {expanded&&<p className={s.note}>跳转仅浏览或打开原工具；只有明确点击加入证据板才增加个人证据卡，不代填正式作答。未保存参数、失效位置或记录不会当作本次已核对结果。</p>}
  </section>;
}
