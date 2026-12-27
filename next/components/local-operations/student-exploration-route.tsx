import {useState} from 'react';
import {Button} from 'antd';
import s from '../../styles/student-exploration-route.module.css';

export type RouteAction='parameters'|'replay'|'controlled'|'map'|'sample'|'monitoring'|'placement'|'plan'|'resource'|'resource-run'|'recap'|'board'|'pair';
export type ExplorationView={groups:{id:string;label:string;detail:string;actions:{id:RouteAction;label:string;ready:boolean}[]}[];
  selected:{id:string;version:number;measuredAt:string;source:string;ref:{key:string;token:string;position:string}}|null;current:{id:string}|null};

export default function StudentExplorationRoute({id,view,onAction}:{id:string;view:ExplorationView;onAction:(action:RouteAction)=>void}){
  const [expanded,setExpanded]=useState(true);
  return <section id={id} tabIndex={-1} className={s.panel} aria-label="自主实验探索路线">
    <header className={s.head}><div><h3>自主实验探索路线</h3><p>按兴趣在原计算、监测、布点、资源与证据之间自由切换。下方是当前个人观察，不是必做任务或完成度。</p></div>
      <Button size="small" aria-expanded={expanded} aria-controls={id+'-paths'} onClick={()=>setExpanded(value=>!value)}>{expanded?'收起路线':'展开路线'}</Button></header>
    <div id={id+'-paths'} hidden={!expanded} className={s.paths}>
      {view.groups.map(group=><article key={group.id} className={s.path}>
        <h4>{group.label}</h4><p>{group.detail}</p>
        {group.id==='sample'&&view.selected&&<small>原记录 {view.selected.id} · v{view.selected.version} · {view.selected.measuredAt} · {view.selected.source}</small>}
        <div className={s.actions}>{group.actions.map(action=><Button key={action.id} size="small" type={action.id==='pair'&&action.ready?'primary':'default'}
          disabled={!action.ready} onClick={()=>onAction(action.id)}>{action.label}</Button>)}</div>
      </article>)}
    </div>
    <p className={s.note}>所有跳转仅浏览或打开原工具；只有明确点击加入证据板才增加个人证据卡，不代填正式作答。未保存参数、失效位置或记录不会被当作本次已核对结果。</p>
  </section>;
}
