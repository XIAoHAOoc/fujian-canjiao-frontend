import {useEffect,useRef,type RefObject} from 'react';
import {Button,Dropdown,type MenuProps} from 'antd';
import {DownOutlined} from '@ant-design/icons';
import type {ExplorationView,RouteAction} from './student-exploration-route';
import s from '../../styles/student-diffusion-lab.module.css';

const engine=require('../../../local/student-exploration-navigation.cjs');
export type NavigationAction=Exclude<RouteAction,'pair'>|'route';
export type NavigationLink={id:NavigationAction;label:string;field:string;ready:boolean};
type Request={scope:string;sequence:number;id:NavigationAction;field:string;label:string;sampleSequence:number|null;detailSequence:number|null};
export type NavigationState={scope:string;sequence:number;recent:NavigationAction[];request:Request|null;notice:{kind:'success'|'failure';text:string}|null};
type Step=readonly [string,string|false|undefined|null];
type Props={steps:readonly Step[];progress:number;view:ExplorationView;recent:NavigationLink[];notice:NavigationState['notice'];
  navRef:RefObject<HTMLDivElement|null>;onStep:(field:string)=>void;onAction:(id:NavigationAction)=>void;onReturnNote?:()=>void};
export default function StudentExperimentNavigation({steps,progress,view,recent,notice,navRef,onStep,onAction,onReturnNote}:Props){
  const items:MenuProps['items']=[
    ...(onReturnNote?[{key:'return-note',label:'返回刚才的对照笔记'}]:[]),
    {key:'route',label:'打开探索路线'},
    ...(recent.length?[{type:'divider' as const},{type:'group' as const,label:'最近查看',children:recent.map(link=>({key:'recent:'+link.id,label:link.label}))}]:[]),
    ...engine.menuGroups(view).map((group:{id:string;label:string;actions:{id:NavigationAction;label:string;ready:boolean}[]})=>({type:'group' as const,
      label:group.label,children:group.actions.map(action=>({key:action.id,label:action.label,disabled:!action.ready}))}))
  ];
  const choose=({key}:{key:string})=>{
    if(key==='return-note'){onReturnNote?.();return;}
    const id=key.startsWith('recent:')?key.slice(7):key;
    if(engine.actionInfo(view,id))onAction(id as NavigationAction);
  };
  return <div ref={navRef} className={s.experimentNav}>
    <div className={s.navRow}>
      <nav className={s.steps} aria-label="实验步骤">
        {steps.map(([title,target],index)=><button key={title} type="button" aria-label={'跳到'+title} disabled={!target}
          aria-current={progress===index?'step':undefined} onClick={()=>{if(target)onStep(target);}}>{title}</button>)}
      </nav>
      <Dropdown menu={{items,onClick:choose}} trigger={['click']} placement="bottomRight" overlayClassName={s.exploreMenu}>
        <Button className={s.exploreTrigger} aria-label="快捷探索工具">探索工具 <DownOutlined/></Button>
      </Dropdown>
    </div>
    <div role="status" aria-live="polite" className={notice?.kind==='failure'?s.navNotice:s.srOnly}>{notice?.text??''}</div>
  </div>;
}

// Shared focus rule: real, visible, keyboard-focusable target only. Inactive
// or not-yet-mounted tabs must never claim a successful location.
export function focusExperimentTarget(target:HTMLElement|null){
  if(!target?.isConnected||!target.getClientRects().length||target.closest('[hidden],[inert],[aria-hidden="true"],.ant-tabs-tabpane-hidden'))return false;
  const style=getComputedStyle(target);
  if(style.visibility==='hidden'||style.visibility==='collapse')return false;
  target.focus({preventScroll:true});
  if(document.activeElement!==target&&!target.contains(document.activeElement))return false;
  target.scrollIntoView({block:'start',inline:'nearest'});return true;
}
export function useExperimentNavigationFocus({state,scope,view,fieldPrefix,onState}:{state:NavigationState;scope:string;view:ExplorationView;
  fieldPrefix:string;onState:(update:(previous:NavigationState)=>NavigationState)=>void}){
  const latestView=useRef(view);
  useEffect(()=>{latestView.current=view;},[view]);
  const request:Request|null=engine.current(state,scope).request;
  useEffect(()=>{
    if(!request)return;
    let handle=0,cancelled=false;
    const started=performance.now();
    const finish=(located:boolean)=>{
      if(cancelled)return;
      onState(previous=>engine.settle(previous,scope,request.sequence,located,latestView.current));
    };
    const attempt=()=>{
      if(cancelled)return;
      if(!engine.actionInfo(latestView.current,request.id)){finish(false);return;}
      // The exact record's own target tool owns selection, focus and acknowledgement.
      if(request.sampleSequence===null&&request.detailSequence==null&&focusExperimentTarget(document.getElementById(fieldPrefix+'-'+request.field))){finish(true);return;}
      if(performance.now()-started>=engine.MAX_WAIT_MS){finish(false);return;}
      handle=requestAnimationFrame(attempt);
    };
    handle=requestAnimationFrame(attempt);
    return ()=>{cancelled=true;cancelAnimationFrame(handle);};
  },[request,scope,fieldPrefix,onState]);
}
export function useExperimentNavOffset(experimentRef:RefObject<HTMLDivElement|null>,navRef:RefObject<HTMLDivElement|null>){
  useEffect(()=>{
    const wrapper=experimentRef.current,nav=navRef.current;
    if(!wrapper||!nav)return;
    const sync=()=>wrapper.style.setProperty('--experiment-nav-offset',Math.ceil(nav.getBoundingClientRect().height)+12+'px');
    sync();
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(sync):null;
    observer?.observe(nav);
    window.addEventListener('resize',sync);
    return ()=>{observer?.disconnect();window.removeEventListener('resize',sync);wrapper.style.removeProperty('--experiment-nav-offset');};
  },[experimentRef,navRef]);
}
