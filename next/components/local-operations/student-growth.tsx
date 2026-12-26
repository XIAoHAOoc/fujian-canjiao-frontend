import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Modal, Progress, Select } from 'antd';
import { ApartmentOutlined, ArrowRightOutlined, CheckCircleFilled, CompassOutlined, ExperimentOutlined, FolderOpenOutlined, LockOutlined, ReloadOutlined, SearchOutlined, StarFilled, TrophyOutlined } from '@ant-design/icons';
import StudentArcade,{type ArcadeView,type ArcadeAction,type ArcadeResult} from './student-arcade';
import StudentRoom,{RoomAvatar,type RoomView,type RoomAction,type RoomResult} from './student-room';
import StudentExpedition,{type ExpeditionView,type ExpeditionAction,type ExpeditionResult} from './student-expedition';
import CaseChallenge from './case-challenge';
import CaseExploration from './case-exploration';
import CaseStory from './case-story';
import { StudentSandbox } from './student-sandbox';
import { useLoad } from './common';
import { pageAllowed } from './subsystems';
import s from '../../styles/student-growth.module.css';

const engine=require('../../../local/student-growth.cjs');
const expedition=require('../../../local/student-expedition.cjs');
const room=require('../../../local/student-room.cjs');
const arcade=require('../../../local/student-arcade.cjs');
type Kind='challenge'|'map'|'story'|'sandbox';
type Action={kind:Kind;caseId:number|null};
type Metric={count:number;total:number};
type CatalogItem={id:number;version:number;name:string;definition:any;challenge:boolean;sites:any[];deck:any[];story:any};
type CaseRow={id:number;version:number;name:string;challenge:{available:boolean;complete:boolean;best:{total:number;firstTry:number;bestStreak:number}|null};
  map:{count:number;total:number;landmarks:{id:string;title:string|null;found:boolean}[]};
  story:{count:number;total:number;endings:{id:string;title:string}[];inProgress:boolean}};
type Badge={id:string;title:string;description:string;current:number;target:number;available:boolean;unlocked:boolean};
type Mission={id:string;title:string;description:string;kind:Kind;count:number;target:number;state:'unavailable'|'complete'|'ready'|'locked';action:Action|null};
type Growth={arcade:ArcadeView;room:RoomView;expedition:ExpeditionView;cases:CaseRow[];discoveries:{id:string;title:string;found:boolean}[];metrics:Record<Kind,Metric>;level:{number:number;title:string;xp:number;min:number;next:number|null;progress:number;remaining:number};
  xp:number;title:string;chosenTitle:string|null;badges:Badge[];missions:Mission[]};
const modes:{id:Kind;title:string;unit:string}[]=engine.MODES;
const icons={challenge:SearchOutlined,map:CompassOutlined,story:ApartmentOutlined,sandbox:ExperimentOutlined};
const labels={challenge:'案例侦探挑战',map:'地图线索探索',story:'剧情调查室',sandbox:'自由实验沙盒'};
const badgeIcons={detective:SearchOutlined,perfect:StarFilled,atlas:CompassOutlined,'map-master':CompassOutlined,story:ApartmentOutlined,
  'story-master':FolderOpenOutlined,lab:ExperimentOutlined,'lab-master':ExperimentOutlined,'all-round':TrophyOutlined,'case-master':FolderOpenOutlined,curator:TrophyOutlined};
const missionStatus={unavailable:'暂无题源',complete:'已完成',ready:'可挑战',locked:'待解锁'};
const percent=(count:number,total:number)=>total?Math.round(count*100/total):0;
const noop=()=>{};

function caseComplete(row:CaseRow){
  return (!row.challenge.available||row.challenge.complete)&&(!row.map.total||row.map.count===row.map.total)&&(!row.story.total||row.story.count===row.story.total);
}
function caseStarted(row:CaseRow){
  return row.challenge.complete||row.map.count>0||row.story.count>0||row.story.inProgress;
}

export function GrowthBoard({data,studentName,openGame,onTitle,onRefresh,goCases,onExpedition,onRoom,onArcade}:{
  data:Growth;studentName:string;openGame:(action:Action)=>void;onTitle:(id:string)=>void;onRefresh:()=>void;goCases:()=>void;onExpedition:(action:ExpeditionAction)=>ExpeditionResult;onRoom:(action:RoomAction)=>RoomResult;onArcade:(action:ArcadeAction)=>ArcadeResult;
}){
  const [filter,setFilter]=useState<'all'|'active'|'missing'|'complete'>('all');
  const badges=data.badges.filter(item=>item.unlocked);
  const visible=data.cases.filter(row=>filter==='all'||filter==='active'&&caseStarted(row)&&!caseComplete(row)||
    filter==='missing'&&!caseComplete(row)||filter==='complete'&&caseComplete(row));
  const firstReady=data.missions.find(task=>task.state==='ready'&&task.action);
  const completedTasks=data.missions.filter(task=>task.state==='complete').length;
  const allTasks=data.missions.filter(task=>task.state!=='unavailable').length;
  return <div className={s.growth} aria-label="个人探索成长中心">
    <header className={s.hero}>
      <div className={s.profile}>
        <RoomAvatar id={data.room.equipped.avatar} large/>
        <div className={s.identity}>
          <span>我的探索空间</span><h1>{studentName||'同学'}，继续探索</h1>
          <div className={s.titleControl}><label>当前称号</label><Select size="small" aria-label="选择个人称号"
            value={data.chosenTitle??'auto'} onChange={onTitle}
            options={[{value:'auto',label:`随等级 · ${data.level.title}`},...badges.map(badge=>({value:badge.id,label:badge.title}))]}/></div>
        </div>
      </div>
      <div className={s.levelCard}>
        <div><span>等级</span><strong>Lv. {data.level.number}</strong><span>{data.title}</span></div>
        <div className={s.xpLabel}><strong>{data.xp} XP</strong><span>{data.level.next===null?'已达最高等级':`距下一级 ${data.level.remaining} XP`}</span></div>
        <Progress percent={data.level.progress} showInfo={false} strokeColor="#9de6c9" trailColor="#416d7a" aria-label="等级经验进度"/>
        <small>个人收藏经验，不计入正式成绩</small>
      </div>
    </header>

    <section className={s.metrics} aria-label="四类玩法收藏">
      {modes.map(mode=>{
        const Icon=icons[mode.id],metric=data.metrics[mode.id];
        return <article key={mode.id} className={s.metric} data-kind={mode.id}>
          <div className={s.metricTop}><div className={s.metricIcon}><Icon/></div><strong>{mode.title}</strong></div>
          <div className={s.metricValue}><strong>{metric.count}</strong><span> / {metric.total} {mode.unit}</span></div>
          <div className={s.meter} role="progressbar" aria-label={mode.title} aria-valuenow={metric.count} aria-valuemin={0} aria-valuemax={Math.max(1,metric.total)}><i style={{width:percent(metric.count,metric.total)+'%'}}/></div>
          <small>每个新成果 +{engine.POINTS[mode.id]} XP{!metric.total?' · 暂无题源':''}</small>
        </article>;
      })}
    </section>

    <StudentArcade view={data.arcade} dispatch={onArcade}/>

    <StudentRoom view={data.room} name={studentName} dispatch={onRoom}/>

    <StudentExpedition view={data.expedition} dispatch={onExpedition} openGame={openGame}/>

    <div className={s.columns}>
      <section className={s.panel} aria-label="成长任务">
        <div className={s.panelHead}><div><h2>成长任务</h2><p>逐步解锁；也可以直接去挑战喜欢的玩法。</p></div><span>{completedTasks}/{allTasks} 完成</span></div>
        {firstReady?.action&&<div className={s.next}><div><small>下一项推荐</small><strong>{firstReady.title}</strong><p>{firstReady.description}</p></div>
          <Button type="primary" onClick={()=>openGame(firstReady.action!)}>开始 <ArrowRightOutlined/></Button></div>}
        <div className={s.missions}>{data.missions.map(task=>{
          const Icon=icons[task.kind];
          return <div className={s.mission} data-state={task.state} key={task.id}>
            <div className={s.missionIcon}>{task.state==='complete'?<CheckCircleFilled/>:task.state==='locked'||task.state==='unavailable'?<LockOutlined/>:<Icon/>}</div>
            <div><strong>{task.title}</strong><p>{task.description}</p><small>{task.count}/{task.target} · {missionStatus[task.state]}</small></div>
            {task.action&&<Button size="small" type="default" onClick={()=>openGame(task.action!)}>挑战</Button>}
          </div>;
        })}</div>
      </section>
      <section className={s.panel} aria-label="个人成就徽章">
        <div className={s.panelHead}><div><h2>成就徽章</h2><p>已解锁的徽章可以设为个人称号。</p></div><span>{badges.length}/{data.badges.filter(item=>item.available).length} 解锁</span></div>
        <div className={s.badges}>
          {data.badges.map(badge=>{
            const Icon=(badgeIcons as Record<string,typeof TrophyOutlined>)[badge.id]||TrophyOutlined;
            return <article key={badge.id} className={s.badge} data-unlocked={badge.unlocked}>
              <div className={s.badgeIcon}>{badge.unlocked?<Icon/>:<LockOutlined/>}</div>
              <strong>{badge.title}</strong><small>{badge.description}</small>
              <span>{badge.unlocked?'已解锁':badge.available?`${badge.current}/${badge.target}`:'暂无题源'}</span>
              {badge.unlocked&&<Button size="small" type="text" disabled={data.chosenTitle===badge.id}
                onClick={()=>onTitle(badge.id)}>{data.chosenTitle===badge.id?'已佩戴':'佩戴称号'}</Button>}
            </article>;
          })}
        </div>
      </section>
    </div>

    <section className={s.panel} aria-label="实验发现图鉴">
      <div className={s.panelHead}><div><h2>实验发现图鉴</h2><p>从沙盒返回后自动更新收藏。</p></div><Button icon={<ExperimentOutlined/>} onClick={()=>openGame({kind:'sandbox',caseId:null})}>去实验沙盒</Button></div>
      <div className={s.labCards}>{data.discoveries.map(item=><article key={item.id} data-found={item.found}>
        {item.found?<CheckCircleFilled/>:<LockOutlined/>}<strong>{item.title}</strong><span>{item.found?'已收录':'待发现'}</span>
      </article>)}</div>
    </section>

    <section className={s.panel} aria-label="案例收藏图鉴">
      <div className={s.panelHead}><div><h2>案例收藏图鉴</h2><p>查看各案例当前库版本的收藏，直接开启探索。</p></div><Button onClick={goCases}>案例演示</Button></div>
      <div className={s.filters} role="group" aria-label="筛选案例收藏">
        {([['all','全部案例'],['active','进行中'],['missing','未集齐'],['complete','已集齐']] as const).map(([key,name])=>
          <button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{name}</button>)}
      </div>
      <div className={s.caseList}>{visible.map(row=><details className={s.caseRow} key={row.id}>
        <summary><span><strong>{row.name}</strong><small>当前库版本 v{row.version}</small></span><span className={s.casePills}>
          {row.challenge.available&&<span data-done={row.challenge.complete}><SearchOutlined/> {row.challenge.complete?'1':'0'}/1</span>}
          {row.map.total>0&&<span data-done={row.map.count===row.map.total}><CompassOutlined/> {row.map.count}/{row.map.total}</span>}
          {row.story.total>0&&<span data-done={row.story.count===row.story.total}><ApartmentOutlined/> {row.story.count}/{row.story.total}</span>}
        </span></summary>
        <div className={s.caseDetails}>
          {row.challenge.available&&<div><strong>侦探挑战</strong><p>{row.challenge.best?`最佳表现：首次答对 ${row.challenge.best.firstTry}/${row.challenge.best.total} · 最长连击 ${row.challenge.best.bestStreak}`:'尚未完成挑战'}</p>
            <Button size="small" onClick={()=>openGame({kind:'challenge',caseId:row.id})}>{row.challenge.complete?'再次挑战':'挑战侦探'}</Button></div>}
          {row.map.total>0&&<div><strong>地理档案</strong><p>{row.map.landmarks.filter(item=>item.found).map(item=>item.title).join(' · ')||'尚未找到地标'}{row.map.count<row.map.total?` · ${row.map.total-row.map.count} 条待发现`:''}</p>
            <Button size="small" onClick={()=>openGame({kind:'map',caseId:row.id})}>{row.map.count?'继续探索':'地图探索'}</Button></div>}
          {row.story.total>0&&<div><strong>剧情结局</strong><p>{row.story.endings.map(item=>item.title).join(' · ')||'尚未解锁结局'}{row.story.count<row.story.total?` · ${row.story.total-row.story.count} 个待发现`:''}</p>
            <Button size="small" onClick={()=>openGame({kind:'story',caseId:row.id})}>{row.story.inProgress?'继续剧情':'打开剧情'}</Button></div>}
        </div>
      </details>)}
      {!visible.length&&<p className={s.empty}>该筛选下暂无案例。</p>}</div>
    </section>
    <footer className={s.note}><span>仅汇总当前账号、本机浏览器及当前案例库版本的探索记录。重复重玩不会增加同一收藏的经验；清理浏览器数据、换设备或案例升级可能改变记录。成长任务与徽章不计入正式成绩。</span>
      <Button size="small" type="text" icon={<ReloadOutlined/>} onClick={onRefresh}>刷新收藏</Button></footer>
  </div>;
}

export default function StudentGrowth({api,user,onChange}:{api:any;user:any;onChange:(target:string,query?:Record<string,string>)=>void}){
  const allowed=pageAllowed(user,'student-growth');
  const library=useLoad(api,allowed?'/ops/cases':null,0,{keepPreviousData:false});
  const catalog:CatalogItem[]=useMemo(()=>engine.buildCatalog(library.data),[library.data]);
  const [snapshot,setSnapshot]=useState<{catalog:CatalogItem[];student:string;data:Growth|null}|null>(null);
  const [game,setGame]=useState<Action|null>(null);
  const [saveError,setSaveError]=useState('');
  const refresh=useCallback(()=>{
    if(!allowed||!Array.isArray(library.data))return;
    const progress=engine.readProgress(catalog,user.id,(key:string)=>window.localStorage.getItem(key));
    setSnapshot({catalog,student:user.id,data:engine.summarize(progress)});
  },[allowed,library.data,catalog,user.id]);
  useEffect(()=>{
    refresh();
    if(!allowed)return;
    window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);
    return ()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh);};
  },[allowed,refresh]);
  useEffect(()=>{setGame(null);setSaveError('');},[catalog,user.id,allowed]);
  const ready=snapshot?.catalog===catalog&&snapshot.student===user.id;
  const data=ready?snapshot.data:null;
  const openGame=(action:Action)=>{
    if(!allowed||!data)return;
    const item=catalog.find(entry=>entry.id===action.caseId);
    if(action.kind==='sandbox'||item&&(action.kind==='challenge'&&item.challenge||action.kind==='map'&&item.deck.length>0||action.kind==='story'&&item.story))setGame(action);
  };
  const applyExpedition=(action:ExpeditionAction):ExpeditionResult=>{
    if(!allowed||!data)return {ok:false,message:'当前没有可操作的成长档案。'};
    const key=expedition.recordKey(user.id);
    if(!key)return {ok:false,message:'当前账号无法保存档案。'};
    try{
      const fresh=engine.readProgress(catalog,user.id,(key:string)=>window.localStorage.getItem(key));
      if(!fresh)return {ok:false,message:'无法重新读取本机收藏。'};
      const result=expedition.transition(fresh.expeditionRecord,fresh,action);
      if(result.ok){
        if(result.record)window.localStorage.setItem(key,JSON.stringify(result.record));
        else window.localStorage.removeItem(key);
      }
      refresh();
      return {ok:result.ok,message:result.message};
    }catch{return {ok:false,message:'本机存储不可写，阶段未保存。'};}
  };
  const applyRoom=(action:RoomAction):RoomResult=>{
    if(!allowed||!data)return {ok:false,message:'当前没有可操作的探索小屋。'};
    const key=room.recordKey(user.id);
    if(!key)return {ok:false,message:'当前账号无法保存布置。'};
    try{
      const fresh=engine.readProgress(catalog,user.id,(key:string)=>window.localStorage.getItem(key));
      if(!fresh)return {ok:false,message:'无法重新读取本机收藏。'};
      const current=engine.summarize(fresh);
      const result=room.transition(fresh.roomRecord,current,action);
      if(result.ok)window.localStorage.setItem(key,JSON.stringify(result.record));
      refresh();
      return {ok:result.ok,message:result.message};
    }catch{return {ok:false,message:'本机存储不可写，布置未保存。'};}
  };
  const applyArcade=(action:ArcadeAction):ArcadeResult=>{
    if(!allowed||!data)return {ok:false,message:'当前没有可操作的益智馆。'};
    const key=arcade.recordKey(user.id);
    if(!key)return {ok:false,message:'当前账号无法保存游戏。'};
    try{
      // Read only this account's game journal again; reject stale moves
      // from another browser tab against its latest round and action count.
      const current=arcade.readRecord(window.localStorage.getItem(key));
      const result=arcade.transition(current,action);
      if(result.ok)window.localStorage.setItem(key,JSON.stringify(result.record));
      refresh();
      return {ok:result.ok,message:result.message};
    }catch{return {ok:false,message:'本机存储不可写，本次操作未保存。'};}
  };
  const setTitle=(id:string)=>{
    if(!data||!allowed||id!=='auto'&&!data.badges.some(item=>item.id===id&&item.unlocked))return;
    const key=engine.titleKey(user.id);
    if(!key)return;
    try{
      if(id==='auto')window.localStorage.removeItem(key);
      else window.localStorage.setItem(key,JSON.stringify({schema:1,title:id}));
      setSaveError('');refresh();
    }catch{setSaveError('本机存储不可写，称号未保存。');}
  };
  const current=game&&catalog.find(entry=>entry.id===game.caseId);
  if(!allowed)return <Alert type="info" message="个人成长中心仅对具有案例学习权限的学生开放。"/>;
  if(library.error)return <Alert type="error" message="无法加载当前案例库" description={library.error} action={<Button onClick={library.reload}>重试</Button>}/>;
  if(!library.loading&&library.data!==null&&!Array.isArray(library.data))return <Alert type="error" message="案例库返回格式异常，暂无法统计成长档案" action={<Button onClick={library.reload}>重试</Button>}/>;
  if(library.loading||!library.data||!ready)return <p className={s.loading} role="status">正在读取我的探索档案…</p>;
  if(!data)return <Alert type="warning" message="本机探索记录无法读取" description="不显示可能不准确的等级和收藏，请允许浏览器本地存储或返回案例继续探索。" action={<Button onClick={refresh}>重试</Button>}/>;
  return <>
    {saveError&&<Alert type="warning" message={saveError} showIcon closable onClose={()=>setSaveError('')}/>}
    <GrowthBoard data={data} studentName={user.displayName} openGame={openGame} onTitle={setTitle} onRefresh={refresh} onExpedition={applyExpedition} onRoom={applyRoom} onArcade={applyArcade} goCases={()=>onChange('cases')}/>
    <Modal open={!!game} title={game?labels[game.kind]:''} width={game?.kind==='sandbox'?1080:game?.kind==='map'?980:game?.kind==='story'?920:720}
      footer={null} maskClosable={false} destroyOnClose onCancel={()=>{setGame(null);refresh();}}>
      {game?.kind==='sandbox'&&<StudentSandbox key={user.id} userId={user.id} onCount={noop}/>}
      {game?.kind==='challenge'&&current?.challenge&&<CaseChallenge key={`challenge:${current.id}:${current.version}`}
        definition={current.definition} caseId={current.id} caseVersion={current.version} userId={user.id}/>}
      {game?.kind==='map'&&current&&current.deck.length>0&&<CaseExploration key={`map:${current.id}:${current.version}`}
        sites={current.sites} caseName={current.name} caseId={current.id} caseVersion={current.version} userId={user.id} mapReady={false}/>}
      {game?.kind==='story'&&current?.story&&<CaseStory key={`story:${current.id}:${current.version}`}
        definition={current.definition} caseId={current.id} caseVersion={current.version} userId={user.id}/>}
    </Modal>
  </>;
}
