import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Modal, Progress } from 'antd';
import { CompassOutlined, ExperimentOutlined, ReadOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import CaseChallenge from './case-challenge';
import CaseExploration from './case-exploration';
import { useLoad } from './common';
import { apiAllowed, pageAllowed } from './subsystems';
import s from '../../styles/student-growth.module.css';

const engine=require('../../../local/student-study.cjs');
type Action={kind:'challenge'|'map';caseId:number};
type Metric={count:number;total:number};
type CatalogItem={id:number;version:number;name:string;definition:any;challenge:boolean;sites:any[];deck:any[]};
type CaseRow={id:number;version:number;name:string;complete:boolean;started:boolean;challenge:{available:boolean;complete:boolean;best:{total:number;firstTry:number}|null};map:{count:number;total:number;landmarks:{id:string;title:string}[]}};
type Study={cases:CaseRow[];metrics:{challenge:Metric;map:Metric;cases:Metric}};
const modes=[{id:'challenge',title:'案例研判练习',unit:'个案例',icon:SearchOutlined},{id:'map',title:'地理参照核对',unit:'个地理参照',icon:CompassOutlined},{id:'cases',title:'已完成专业练习',unit:'个案例',icon:ReadOutlined}] as const;
const percent=(count:number,total:number)=>total?Math.round(count*100/total):0;

export function GrowthBoard({data,studentName,openGame,onRefresh,goCases,goDiffusion}:{data:Study;studentName:string;openGame:(action:Action)=>void;onRefresh:()=>void;goCases:()=>void;goDiffusion?:()=>void}){
  const [filter,setFilter]=useState<'all'|'active'|'missing'|'complete'>('all');
  const visible=data.cases.filter(row=>filter==='all'||filter==='active'&&row.started&&!row.complete||filter==='missing'&&!row.complete&&(row.challenge.available||row.map.total>0)||filter==='complete'&&row.complete);
  return <div className={s.growth} aria-label="专业学习档案">
    <header className={s.hero}><div className={s.profile}>
      <div className={s.avatar} aria-hidden="true"><ReadOutlined/></div><div className={s.identity}>
        <span>环境应急虚拟仿真实训</span><h1>{studentName||'同学'}的专业学习档案</h1>
        <p>回看案例研判和地理参照核对记录，继续进入专业实验。</p></div></div>
      <div className={s.levelCard}><strong>自主练习进度</strong><span>{data.metrics.cases.count}/{data.metrics.cases.total} 个可练习案例已完成</span>
        <Progress percent={percent(data.metrics.cases.count,data.metrics.cases.total)} showInfo={false} strokeColor="#9de6c9" trailColor="#416d7a"/>
        <small>只记录自主练习，不替代正式成绩。</small></div>
    </header>
    <section className={s.studyMetrics} aria-label="专业练习进度">{modes.map(mode=>{
      const Icon=mode.icon,metric=data.metrics[mode.id];
      return <article key={mode.id} className={s.metric} data-kind={mode.id}>
        <div className={s.metricTop}><div className={s.metricIcon}><Icon/></div><strong>{mode.title}</strong></div>
        <div className={s.metricValue}><strong>{metric.count}</strong><span> / {metric.total} {mode.unit}</span></div>
        <div className={s.meter} role="progressbar" aria-label={mode.title} aria-valuemin={0} aria-valuemax={Math.max(1,metric.total)} aria-valuenow={metric.count}><i style={{width:percent(metric.count,metric.total)+'%'}}/></div>
      </article>;
    })}</section>
    <section className={s.panel} aria-label="专业工具">
      <div className={s.panelHead}><div><h2>继续专业学习</h2><p>案例演示与教师已开放的污染物扩散实验保持原有权限和记录。</p></div></div>
      <div className={s.studyActions}><Button icon={<ReadOutlined/>} onClick={goCases}>案例演示</Button>
        {goDiffusion&&<Button type="primary" icon={<ExperimentOutlined/>} onClick={goDiffusion}>污染物扩散与监测实验</Button>}</div>
    </section>
    <section className={s.panel} aria-label="案例练习记录">
      <div className={s.panelHead}><div><h2>案例练习记录</h2><p>核对资料依据与地图参照，不推断真实采样点或实际影响范围。</p></div><Button icon={<ReloadOutlined/>} onClick={onRefresh}>刷新记录</Button></div>
      <div className={s.filters} role="group" aria-label="筛选练习记录">{([['all','全部案例'],['active','进行中'],['missing','待完成'],['complete','已完成']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
      <div className={s.caseList}>{visible.map(row=><details key={row.id} className={s.caseRow}>
        <summary><span><strong>{row.name}</strong><small>当前案例版本 v{row.version}</small></span><span className={s.casePills}>
          {row.challenge.available&&<span data-done={row.challenge.complete}><SearchOutlined/> {row.challenge.complete?'已研判':'待研判'}</span>}
          {row.map.total>0&&<span data-done={row.map.count===row.map.total}><CompassOutlined/> {row.map.count}/{row.map.total}</span>}
        </span></summary>
        <div className={s.caseDetails}>
          {row.challenge.available&&<div><strong>案例资料与证据研判</strong><p>{row.challenge.best?`最佳首次答对 ${row.challenge.best.firstTry}/${row.challenge.best.total}`:'尚未完成研判练习'}</p><Button size="small" onClick={()=>openGame({kind:'challenge',caseId:row.id})}>{row.challenge.complete?'复习研判':'开始研判'}</Button></div>}
          {row.map.total>0&&<div><strong>地理参照核对</strong><p>{row.map.landmarks.map(m=>m.title).join(' · ')||'尚未核对地理参照'}{row.map.count<row.map.total?` · ${row.map.total-row.map.count} 条待核对`:''}</p><Button size="small" onClick={()=>openGame({kind:'map',caseId:row.id})}>打开地图核对</Button></div>}
          {!row.challenge.available&&row.map.total===0&&<p>当前版本暂无自主练习材料，仍可在案例演示中学习。</p>}
        </div>
      </details>)}{!visible.length&&<p className={s.empty}>此筛选下暂无案例。</p>}</div>
    </section>
    <footer className={s.note}>仅显示当前账号、本机浏览器、当前可访问案例版本的自主研判与参照核对进度。此前非专业玩法的本机存档不会被删除，也不计入本页专业进度。</footer>
  </div>;
}

export default function StudentGrowth({api,user,onChange}:{api:any;user:any;onChange:(target:string,query?:Record<string,string>)=>void}){
  const allowed=pageAllowed(user,'student-growth');
  const library=useLoad(api,allowed?'/ops/cases':null,0,{keepPreviousData:false});
  const catalog:CatalogItem[]=useMemo(()=>engine.catalog(library.data),[library.data]);
  const [snapshot,setSnapshot]=useState<{catalog:CatalogItem[];student:string;data:Study|null}|null>(null);
  const [game,setGame]=useState<Action|null>(null);
  const refresh=useCallback(()=>{
    if(!allowed||!Array.isArray(library.data))return;
    setSnapshot({catalog,student:user.id,data:engine.read(catalog,user.id,(key:string)=>window.localStorage.getItem(key))});
  },[allowed,library.data,catalog,user.id]);
  useEffect(()=>{refresh();if(!allowed)return;window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);return ()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh);};},[allowed,refresh]);
  useEffect(()=>setGame(null),[catalog,user.id,allowed]);
  const ready=snapshot?.catalog===catalog&&snapshot.student===user.id,data=ready?snapshot.data:null;
  const openGame=(action:Action)=>{
    if(!allowed||!data)return;
    const row=catalog.find(item=>item.id===action.caseId);
    if(row&&(action.kind==='challenge'&&row.challenge||action.kind==='map'&&row.deck.length))setGame(action);
  };
  const current=game&&catalog.find(item=>item.id===game.caseId);
  const canDiffusion=pageAllowed(user,'student-diffusion')&&apiAllowed(user,'teaching-diffusion.read','GET','/ops/teaching/diffusion/available');
  if(!allowed)return <Alert type="info" message="专业学习档案仅对具有案例学习权限的学生开放。"/>;
  if(library.error)return <Alert type="error" message="无法加载当前案例库" description={library.error} action={<Button onClick={library.reload}>重试</Button>}/>;
  if(!library.loading&&library.data!==null&&!Array.isArray(library.data))return <Alert type="error" message="案例库返回格式异常" action={<Button onClick={library.reload}>重试</Button>}/>;
  if(library.loading||!library.data||!ready)return <p className={s.loading} role="status">正在读取专业学习记录…</p>;
  if(!data)return <Alert type="warning" message="本机学习记录无法读取" description="请允许浏览器本地存储后重试，或继续使用案例演示、正式实验。" action={<Button onClick={refresh}>重试</Button>}/>;
  return <>
    <GrowthBoard data={data} studentName={user.displayName} openGame={openGame} onRefresh={refresh} goCases={()=>onChange('cases')} goDiffusion={canDiffusion?()=>onChange('student-diffusion'):undefined}/>
    <Modal open={!!game} title={game?.kind==='challenge'?'案例研判练习':'地理参照核对'} width={game?.kind==='map'?980:720} footer={null} maskClosable={false} destroyOnClose onCancel={()=>{setGame(null);refresh();}}>
      {game?.kind==='challenge'&&current?.challenge&&<CaseChallenge key={current.id+':'+current.version} definition={current.definition} caseId={current.id} caseVersion={current.version} userId={user.id}/>}
      {game?.kind==='map'&&current&&current.deck.length>0&&<CaseExploration key={current.id+':'+current.version} sites={current.sites} caseName={current.name} caseId={current.id} caseVersion={current.version} userId={user.id} mapReady={false}/>}
    </Modal>
  </>;
}
