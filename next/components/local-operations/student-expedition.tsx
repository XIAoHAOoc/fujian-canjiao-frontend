import { useEffect, useState } from 'react';
import { Alert, Button, Popconfirm, Progress, Select, Space } from 'antd';
import { ApartmentOutlined, ArrowRightOutlined, CheckCircleFilled, CompassOutlined, ExperimentOutlined, FlagOutlined, LockOutlined, ReloadOutlined, SearchOutlined, TrophyOutlined } from '@ant-design/icons';
import s from '../../styles/student-expedition.module.css';

type GameKind='challenge'|'map'|'story'|'sandbox';
type Kind=GameKind|'quiz'|'order';
type Choice={id:string;label:string};
type CaseChoice={id:number;version:number;name:string};
type GameAction={kind:GameKind;caseId:number|null};
type Stage={id:string;kind:Kind;title:string;brief:string;chapter:string;proof?:{count:number;target:number;ready:boolean};action?:GameAction;choices?:Choice[]};
type Chapter={id:string;title:string;description:string;seal:string;state:'ready'|'active'|'locked'|'complete';completed:number;total:number;
  steps:{id:string;title:string;kind:Kind;state:'active'|'locked'|'complete'}[]};
export type ExpeditionView={status:'ready'|'active'|'complete'|'stale'|'unavailable';choices:CaseChoice[];case:CaseChoice|null;
  cursor:number;total:number;completedChapters:number;chapters:Chapter[];repair:boolean;step:Stage|null;issue?:boolean};
export type ExpeditionAction={type:'start'|'claim'|'answer'|'order'|'reset';caseId:number;version:number;step?:string;answer?:string;order?:string[]};
export type ExpeditionResult={ok:boolean;message:string};
const serviceIcons={challenge:SearchOutlined,map:CompassOutlined,story:ApartmentOutlined,sandbox:ExperimentOutlined};
const games={challenge:'案例侦探',map:'地图探索',story:'剧情调查室',sandbox:'自由实验沙盒'};
const chapterStatus={ready:'待出发',active:'调查中',locked:'待解锁',complete:'已取得印章'};

export default function StudentExpedition({view,dispatch,openGame}:{
  view:ExpeditionView;dispatch:(action:ExpeditionAction)=>ExpeditionResult;openGame:(action:GameAction)=>void;
}){
  const [candidate,setCandidate]=useState<number|null>(null);
  const [selected,setSelected]=useState<string|null>(null);
  const [order,setOrder]=useState<string[]>([]);
  const [notice,setNotice]=useState<ExpeditionResult|null>(null);
  const item=view.case,step=view.step;
  const chosen=view.choices.find(row=>row.id===candidate)??view.choices[0];
  const chapter=view.chapters.find(ch=>ch.id===step?.chapter);
  useEffect(()=>{setSelected(null);setOrder([]);},[step?.id,item?.id,item?.version]);
  const run=(action:ExpeditionAction)=>{
    const result=dispatch(action);
    setNotice(result);
  };
  const bound=(type:ExpeditionAction['type'],extra:Partial<ExpeditionAction>={})=>{
    if(item)run({type,caseId:item.id,version:item.version,step:step?.id,...extra});
  };
  const ordered=order.map(id=>step?.choices?.find(choice=>choice.id===id)).filter(Boolean);
  const needsStart=['ready','stale','unavailable'].includes(view.status);
  return <section className={s.expedition} aria-label="校园档案馆远征">
    <header className={s.banner}>
      <div className={s.bannerCopy}><span><FlagOutlined/> 原创虚构探索关卡</span><h2>校园档案馆远征</h2>
        <p>从散开的案例索引出发，收集参照、核对虚构材料、复验沙盒发现，最后为模拟展馆完成一册可追溯档案。</p></div>
      <div className={s.sealCount}><TrophyOutlined/><strong>{view.completedChapters}/{view.chapters.length}</strong><span>远征印章</span></div>
    </header>
    <div className={s.route} aria-label="远征章节">
      {view.chapters.map((ch,index)=><article key={ch.id} className={s.chapter} data-state={ch.state}
        aria-current={ch.state==='active'?'step':undefined}>
        <div className={s.chapterHeading}><span className={s.seal}>{ch.state==='complete'?<CheckCircleFilled/>:ch.state==='locked'?<LockOutlined/>:<FlagOutlined/>}</span>
          <div><small>第 {index+1} 章 · {chapterStatus[ch.state]}</small><strong>{ch.title}</strong></div></div>
        <p>{ch.description}</p>
        <div className={s.chapterFoot}><span>{ch.completed}/{ch.total} 阶段</span><span>{ch.state==='complete'?'已收藏 · ':''}{ch.seal}</span></div>
        <Progress percent={Math.round(ch.completed*100/ch.total)} showInfo={false} size="small" strokeColor="#20906e" trailColor="#e1eaed"/>
      </article>)}
    </div>
    {notice&&<Alert className={s.notice} type={notice.ok?'success':'warning'} showIcon message={notice.message} closable onClose={()=>setNotice(null)}/>}
    {needsStart&&<div className={s.startPanel}>
      {view.status==='stale'&&<Alert type="warning" showIcon message="原远征的案例已升级或不可访问" description="请重新选择当前可用的案例版本。开启新远征会替换旧远征阶段记录；原四类收藏仍独立保存。"/>}
      {view.issue&&<Alert type="warning" message="本机远征记录格式异常，可重新建立远征；其他探索收藏不受影响。"/>}
      {chosen?<><h3>选择本次档案主题</h3><p>三章均围绕同一案例当前库版本展开，已有对应探索成果可直接用于阶段验收。</p>
        <div className={s.startControls}>
          <Select aria-label="选择远征案例" value={chosen.id} onChange={setCandidate} showSearch optionFilterProp="label"
            options={view.choices.map(row=>({value:row.id,label:`${row.name} · v${row.version}`}))}/>
          <Button type="primary" icon={<FlagOutlined/>} onClick={()=>run({type:'start',caseId:chosen.id,version:chosen.version})}>{view.status==='stale'?'开启新远征':'开始远征'}</Button>
        </div></>:<><h3>当前没有适合远征的案例</h3><p>远征需要同一案例同时具备侦探、地图和三个剧情结局题源。仍可使用下方独立玩法和自由实验。</p></>}
    </div>}
    {view.status==='active'&&item&&step&&chapter&&<div className={s.activePanel}>
      <div className={s.activeTop}>
        <div><small>当前档案 · v{item.version}</small><strong>{item.name}</strong></div>
        <div className={s.total}><strong>{view.cursor}/{view.total}</strong><span>已验收阶段</span></div>
      </div>
      <Progress percent={Math.round(view.cursor*100/view.total)} showInfo={false} strokeColor="#247e85" trailColor="#e6edef"/>
      <div className={s.scene}>
        <div className={s.stepList} aria-label="当前章节阶段">{chapter.steps.map(st=><div key={st.id} data-state={st.state}
          aria-current={st.state==='active'?'step':undefined}>
          {st.state==='complete'?<CheckCircleFilled/>:st.state==='locked'?<LockOutlined/>:<FlagOutlined/>}<span>{st.title}</span>
        </div>)}</div>
        <div className={s.current}>
          <span className={s.chapterLabel}>{chapter.title} · 当前任务</span><h3>{step.title}</h3><p>{step.brief}</p>
          {view.repair&&<Alert type="warning" message="已验收的基础收藏有缺失。补齐后会重新校验此前凭证，其余记录不会被清空。"/>}
          {step.proof&&step.action&&(()=>{
            const Icon=serviceIcons[step.action.kind];
            return <div className={s.proof}>
              <div className={s.proofHead}><span><Icon/> {games[step.action.kind]}凭证</span><strong>{step.proof.count}/{step.proof.target}</strong></div>
              <Progress percent={Math.round(step.proof.count*100/step.proof.target)} showInfo={false} size="small" strokeColor="#1c9478"/>
              <p>{step.proof.ready?'已有成果符合当前要求，请验收凭证后推进。':'打开玩法完成目标，关闭游戏后将自动重新读取成果。'}</p>
              <Space wrap><Button icon={<Icon/>} onClick={()=>openGame(step.action!)}>{step.proof.ready?'回看玩法':'打开玩法'}</Button>
                <Button type="primary" disabled={!step.proof.ready||view.repair} onClick={()=>bound('claim')}>验收凭证 <ArrowRightOutlined/></Button></Space>
            </div>;
          })()}
          {step.kind==='quiz'&&<div className={s.quiz}>
            <div className={s.options} role="group" aria-label="选择展签">{step.choices?.map(choice=><button type="button" key={choice.id}
              aria-pressed={selected===choice.id} onClick={()=>{setSelected(choice.id);setNotice(null);}}>{choice.label}</button>)}</div>
            <Button type="primary" disabled={!selected} onClick={()=>bound('answer',{answer:selected!})}>提交展签</Button>
          </div>}
          {step.kind==='order'&&<div className={s.quiz}>
            <div className={s.options} role="group" aria-label="依次添加凭证卡">{step.choices?.map(choice=><button type="button" key={choice.id}
              disabled={order.includes(choice.id)} onClick={()=>{setOrder(previous=>previous.includes(choice.id)?previous:[...previous,choice.id]);setNotice(null);}}>{choice.label}{order.includes(choice.id)?' · 已放入':''}</button>)}</div>
            <div className={s.orderArea}><strong>当前归档顺序</strong>
              {ordered.length?<ol>{ordered.map(choice=><li key={choice!.id}>{choice!.label}</li>)}</ol>:<p>按顺序点击上方凭证卡。</p>}</div>
            <Space wrap><Button size="small" disabled={!order.length} onClick={()=>setOrder(previous=>previous.slice(0,-1))}>撤回最后一张</Button>
              <Button size="small" disabled={!order.length} onClick={()=>setOrder([])}>清空排序</Button>
              <Button type="primary" disabled={order.length!==step.choices?.length} onClick={()=>bound('order',{order})}>验收排序</Button></Space>
          </div>}
        </div>
      </div>
      <div className={s.reset}><Popconfirm title="重置本次远征？" description="本轮已验收的阶段和印章将清除，原来的侦探、地图、剧情和实验收藏保持不变。"
        okText="重置远征" cancelText="继续调查" onConfirm={()=>bound('reset')}><Button size="small" type="text" icon={<ReloadOutlined/>}>重置远征</Button></Popconfirm></div>
    </div>}
    {view.status==='complete'&&item&&<div className={s.completed}>
      <div className={s.trophy}><TrophyOutlined/></div><div><h3>展馆开幕 · 远征全部完成</h3><p>{item.name} · v{item.version}</p>
        <p>三枚远征印章已收藏，解锁「档案馆策展人」徽章。可在成长中心佩戴这一称号。</p></div>
    </div>}
    <p className={s.note}>远征是虚构的教学档案游戏，不对应真实事故过程或应急处置。每章按阶段验收，重试不限次。本机存档，印章不额外增加经验或正式成绩。</p>
  </section>;
}
