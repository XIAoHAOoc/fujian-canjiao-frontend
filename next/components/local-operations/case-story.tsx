import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Popconfirm, Progress } from 'antd';
import { ApartmentOutlined, CheckCircleFilled, FileSearchOutlined, FolderOpenOutlined, LockOutlined, ReloadOutlined } from '@ant-design/icons';
import s from '../../styles/case-story.module.css';

const engine=require('../../../local/case-story.cjs');
type CardId='provenance'|'comparison'|'scope';
type Ending={id:string;title:string;description:string;tip:string};
type Choice={id:string;label:string;description:string;feedback:string;grants:CardId[]};
type Entry={title:string;label:string;feedback:string;grants:CardId[]};
type Session={node:string;path:string[];cards:CardId[];journal:Entry[];ending:string|null};
type Story={revision:string;caseName:string;subject:string;nodes:Record<string,{title:string;story:string}>};
type StoryRecord={schema:1;revision:string;path:string[];routes:Record<string,string[]>};
type Props={definition:any;caseId:number;caseVersion:number;userId?:string};
const cards=Object.entries(engine.CARDS) as [CardId,{title:string;description:string}][];
const endings:Ending[]=engine.ENDINGS;

function Journal({entries}:{entries:Entry[]}){
  if(!entries.length)return <p className={s.muted}>你的选择和发现将记录在这里。</p>;
  return <ol className={s.journal}>{entries.map((entry,index)=><li key={index}>
    <span className={s.journalIndex}>{index+1}</span><div><small>{entry.title}</small>
      <strong>{entry.label}</strong><p>{entry.feedback}</p>
      {!!entry.grants.length&&<span className={s.grants}>{entry.grants.map(id=>engine.CARDS[id].title).join(' · ')}</span>}
    </div>
  </li>)}</ol>;
}

export default function CaseStory({definition,caseId,caseVersion,userId}:Props){
  const story:Story|null=useMemo(()=>engine.buildStory(definition),[definition]);
  const storageKey:string|null=engine.recordKey(userId,caseId,caseVersion);
  const scope=JSON.stringify([storageKey,story?.revision]);
  const [loadedScope,setLoadedScope]=useState<string|null>(null);
  const [record,setRecord]=useState<StoryRecord>(()=>engine.emptyRecord());
  const [persistent,setPersistent]=useState(!!storageKey);
  const [review,setReview]=useState<string|null>(null);
  const recordRef=useRef<StoryRecord>(record);
  const heading=useRef<HTMLHeadingElement>(null);
  const session:Session|null=story?engine.replay(story,record.path):null;
  const ready=loadedScope===scope;

  useEffect(()=>{
    let saved:StoryRecord=engine.emptyRecord();
    try{
      if(storageKey&&story)saved=engine.readRecord(window.localStorage.getItem(storageKey),story)??saved;
      setPersistent(!!storageKey);
    }catch{setPersistent(false);}
    recordRef.current=saved;setRecord(saved);setReview(null);setLoadedScope(scope);
  },[scope]);
  useEffect(()=>{if(ready)heading.current?.focus({preventScroll:true});},[ready,session?.node]);

  const save=(path:string[])=>{
    if(!story||!ready)return;
    let remote:StoryRecord|null=null;
    try{if(storageKey)remote=engine.readRecord(window.localStorage.getItem(storageKey),story);}
    catch{setPersistent(false);}
    const next:StoryRecord|null=engine.updateRecord(recordRef.current,story,path,remote);
    if(!next)return;
    recordRef.current=next;setRecord(next);setReview(null);
    try{if(storageKey)window.localStorage.setItem(storageKey,JSON.stringify(next));}
    catch{setPersistent(false);}
  };
  const pick=(id:string,expected:string,step:number)=>{
    if(!story||!ready)return;
    const current:Session|null=engine.replay(story,recordRef.current.path);
    if(!current||current.node!==expected||current.path.length!==step)return;
    const next:Session=engine.applyChoice(story,current,id);
    if(next!==current)save(next.path);
  };

  if(!story||!session)return <p>暂无可用的情景素材。</p>;
  if(!ready)return <p role="status" className={s.loading}>正在读取调查记录…</p>;
  return <StoryBoard story={story} session={session} record={record} caseVersion={caseVersion}
    persistent={persistent} heading={heading} pick={pick} restart={()=>save([])}
    review={review} setReview={setReview}/>;
}

export function StoryBoard({story,session,record,caseVersion,persistent,heading,pick,restart,review,setReview}:{
  story:Story;session:Session;record:StoryRecord;caseVersion:number;persistent:boolean;
  heading:React.RefObject<HTMLHeadingElement>;pick:(id:string,node:string,step:number)=>void;restart:()=>void;
  review:string|null;setReview:(value:string|null)=>void;
}){
  const ending=endings.find(item=>item.id===session.ending);
  const found=endings.filter(item=>!!record.routes[item.id]).length;
  const current=story.nodes[session.node];
  const choices:Choice[]=engine.optionsFor(story,session);
  const reviewSession:Session|null=review?engine.replay(story,record.routes[review]):null;
  const last=session.journal[session.journal.length-1];

  return <section className={s.story} aria-label="分支情景调查室">
    <header className={s.hero}>
      <div><span className={s.eyebrow}><ApartmentOutlined/> 虚构互动情景 · 不还原历史现场</span>
        <h2>档案调查室</h2><p>{story.caseName} · 案例版本 {caseVersion}</p></div>
      <div className={s.heroCount}><FolderOpenOutlined/><strong>{found}/{endings.length}</strong><span>结局已解锁</span></div>
    </header>
    <div className={s.progress}>
      <div>{['选定路线','材料审查','同伴交换','展稿归档'].map((label,index)=><span key={label}
        data-state={session.path.length>index?'done':session.path.length===index?'current':'upcoming'}
        aria-current={session.path.length===index?'step':undefined}>{session.path.length>index?<CheckCircleFilled/>:<span>{index+1}</span>} {label}</span>)}</div>
      <Progress percent={session.path.length*25} showInfo={false} strokeColor="#147d89" />
    </div>
    <div className={s.workspace}>
      <section className={s.scene} aria-label="当前剧情">
        {ending?<div className={s.ending} data-ending={ending.id}>
          <span className={s.endingLabel}><CheckCircleFilled/> 本轮剧情已结束</span>
          <h3 tabIndex={-1} ref={heading}>{ending.title}</h3><p>{ending.description}</p>
          <div className={s.tip}>{ending.tip}</div>
          <Button type="primary" icon={<ReloadOutlined/>} onClick={restart}>选择另一条路线</Button>
        </div>:<>
          {last&&<p className={s.feedback} role="status"><CheckCircleFilled/> {last.feedback}</p>}
          <h3 ref={heading} tabIndex={-1}>{current.title}</h3>
          <p className={s.sceneText}>{current.story}</p>
          <div className={s.options} role="group" aria-label="剧情选择">
            {choices.map((choice,index)=><button type="button" key={choice.id}
              onClick={()=>pick(choice.id,session.node,session.path.length)}>
              <span className={s.choiceIndex}>{String.fromCharCode(65+index)}</span>
              <span><strong>{choice.label}</strong><small>{choice.description}</small></span><span aria-hidden="true">›</span>
            </button>)}
          </div>
          {session.path.length>0&&<Popconfirm title="重新开始本轮剧情？" description="当前调查会重置，已经解锁的结局会保留。"
            okText="重新开始" cancelText="继续调查" onConfirm={restart}>
            <Button type="text" icon={<ReloadOutlined/>}>重新开始</Button>
          </Popconfirm>}
        </>}
      </section>
      <aside className={s.sidebar}>
        <section className={s.panel} aria-label="调查凭证">
          <div className={s.panelHeader}><strong><FileSearchOutlined/> 调查凭证</strong><span>{session.cards.length}/{cards.length}</span></div>
          {cards.map(([id,card])=><div key={id} className={s.evidence} data-collected={session.cards.includes(id)}>
            {session.cards.includes(id)?<CheckCircleFilled/>:<LockOutlined/>}
            <div><strong>{card.title}</strong><small>{session.cards.includes(id)?card.description:'尚未核对'}</small></div>
          </div>)}
        </section>
        <section className={s.panel} aria-label="结局收藏">
          <div className={s.panelHeader}><strong><FolderOpenOutlined/> 结局收藏</strong><span>{found}/{endings.length}</span></div>
          {endings.map(item=>{
            const unlocked=!!record.routes[item.id];
            return <button className={s.gallery} key={item.id} type="button" disabled={!unlocked}
              aria-pressed={review===item.id} onClick={()=>setReview(review===item.id?null:item.id)}>
              {unlocked?<CheckCircleFilled/>:<LockOutlined/>}<span>{unlocked?item.title:'未发现的结局'}</span><small>{unlocked?'复盘':'待解锁'}</small>
            </button>;
          })}
        </section>
      </aside>
    </div>
    <section className={s.panel} aria-label="决策复盘记录">
      <div className={s.panelHeader}><strong>{reviewSession?endings.find(item=>item.id===review)?.title+' · 收藏路线':'本轮决策记录'}</strong>
        {reviewSession&&<Button size="small" onClick={()=>setReview(null)}>返回本轮</Button>}</div>
      <Journal entries={(reviewSession??session).journal}/>
    </section>
    <p className={s.note}>情景人物、材料与结局均为虚构，不代表真实事故的结论、应急行动或正式实训成绩。{persistent?'本机自动保存每次选择和结局收藏，可以退出后继续。':'本机存储不可用或账号无有效记录键，关闭后可能无法保留进度。'}</p>
  </section>;
}
