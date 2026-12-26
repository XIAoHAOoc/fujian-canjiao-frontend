import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Progress } from 'antd';
import { ArrowRightOutlined, BulbOutlined, CheckCircleFilled, CompassOutlined, FireOutlined, FolderOpenOutlined, ReloadOutlined, TrophyOutlined } from '@ant-design/icons';
import s from '../../styles/case-challenge.module.css';

const engine = require('../../../local/case-challenge.cjs');
type Choice={id:string;label:string};
type Round={id:string;kind:'archive'|'evidence';prompt:string;clue:string;choices:Choice[];correct:string;hint:string;source:string;explanation:string};
type Attempt={wrong:string[];hintUsed:boolean;solved:boolean};
type Session={index:number;rounds:Attempt[]};
type Game={id:number;deck:Round[];session:Session};
type RecordBest={schema:1;plays:number;best:{total:number;firstTry:number;bestStreak:number}};
type Props={definition:any;caseVersion:number;userId?:string;caseId:number};

export default function CaseChallenge({definition,caseVersion,userId,caseId}:Props) {
  const preview:Round[]=useMemo(()=>engine.buildDeck(definition,0),[definition]);
  const storageKey:string|null=engine.recordKey(userId,caseId,caseVersion);
  const [game,setGame]=useState<Game|null>(null);
  const [record,setRecord]=useState<RecordBest|null>(null);
  const [persistent,setPersistent]=useState(!!storageKey);
  const recordRef=useRef<RecordBest|null>(null);
  const serial=useRef(0),savedRun=useRef(0),heading=useRef<HTMLHeadingElement>(null);
  const summary=game?engine.result(game.deck,game.session):null;
  const question=game?.deck[game.session.index];
  const attempt=game?.session.rounds[game.session.index];

  useEffect(()=>{
    let loaded:RecordBest|null=null;
    try {
      if(storageKey)loaded=engine.readRecord(window.localStorage.getItem(storageKey));
      setPersistent(!!storageKey);
    } catch {setPersistent(false);}
    recordRef.current=loaded;
    setRecord(loaded);
  },[storageKey]);
  useEffect(()=>{
    if(!game||!summary?.complete||savedRun.current===game.id)return;
    savedRun.current=game.id;
    let old=recordRef.current;
    try {if(storageKey)old=engine.readRecord(window.localStorage.getItem(storageKey))??old;}
    catch {setPersistent(false);}
    const next=engine.updateRecord(old,summary);
    recordRef.current=next;
    setRecord(next);
    try {if(storageKey&&next)window.localStorage.setItem(storageKey,JSON.stringify(next));}
    catch {setPersistent(false);}
  },[game,summary,storageKey]);
  useEffect(()=>{if(game)heading.current?.focus({preventScroll:true});},[game?.id,game?.session.index]);

  function start(){
    const deck:Round[]=engine.buildDeck(definition,Math.floor(Math.random()*4294967296));
    if(deck.length)setGame({id:++serial.current,deck,session:engine.newSession(deck)});
  }
  function answer(id:string){setGame(current=>current?{...current,session:engine.choose(current.deck,current.session,id)}:current);}
  function showHint(){setGame(current=>current?{...current,session:engine.hint(current.deck,current.session)}:current);}
  function next(){setGame(current=>current?{...current,session:engine.advance(current.deck,current.session)}:current);}
  const recordNote=persistent?'个人最佳纪录仅保存在当前浏览器。':'当前浏览器无法保存个人纪录，仅保留本次会话成绩。';

  if(!preview.length)return <div className={s.empty}>此案例暂无适合挑战的线索，仍可继续案例演示。</div>;
  return <section className={s.challenge} aria-label="案例侦探挑战">
    <div className={s.caseLine}><CompassOutlined/> <span>{definition.eventName}</span><span>v{caseVersion}</span></div>
    {!game ? <>
      <div className={s.cover}>
        <div className={s.coverIcon}><FolderOpenOutlined/></div>
        <div><h2>开启案情档案</h2><p>把散落的线索归入正确的案例环节，完成证据判读，收集属于你的调查档案。</p></div>
      </div>
      <div className={s.missions}>
        {preview.some(round=>round.kind==='archive')&&<div><FolderOpenOutlined/><strong>线索归档</strong><span>为课堂线索找到对应的案例幕次</span></div>}
        {preview.some(round=>round.kind==='evidence')&&<div><BulbOutlined/><strong>证据判读</strong><span>核对已有资料中的研判结论</span></div>}
        <div><TrophyOutlined/><strong>挑战纪录</strong><span>一次答对、连续命中与完美档案</span></div>
      </div>
      {record&&<div className={s.personal}><TrophyOutlined/><span>个人最佳 {record.best.firstTry}/{record.best.total} 一次答对 · 已完成 {record.plays} 局</span></div>}
      <Button type="primary" size="large" block icon={<ArrowRightOutlined/>} onClick={start}>开始挑战 · {preview.length} 条线索</Button>
      <p className={s.note}>不限时，可使用提示和重试。仅挑战案例展示内容，不计入正式实训或教师评分。{recordNote}</p>
    </> : summary.complete ? <>
      <div className={s.cover} data-complete="true">
        <div className={s.coverIcon}><TrophyOutlined/></div>
        <div><h2 ref={heading} tabIndex={-1}>{engine.achievement(summary)}</h2><p>档案已整理完成，{summary.total} 条线索全部收集。</p></div>
      </div>
      <div className={s.stats}>
        <div><span>一次答对</span><strong>{summary.firstTry}/{summary.total}</strong></div>
        <div><span>最长连击</span><strong>{summary.bestStreak}</strong></div>
        <div><span>线索收集</span><strong>{summary.solved}/{summary.total}</strong></div>
      </div>
      <Progress percent={100} strokeColor="#0d9488" status="success" showInfo={false}/>
      <section className={s.archive} aria-label="本局线索档案">
        <h3>本局线索档案</h3>
        {game.deck.map((round,index)=><div className={s.archiveRow} key={round.id}>
          <CheckCircleFilled className={s.successIcon}/><div><strong>{round.clue||round.prompt}</strong><span>{round.source}</span></div>
          <span>{game.session.rounds[index].wrong.length||game.session.rounds[index].hintUsed?'已复盘':'一次答对'}</span>
        </div>)}
      </section>
      {record&&<p className={s.personal}><TrophyOutlined/> 个人最佳 {record.best.firstTry}/{record.best.total} · 已完成 {record.plays} 局</p>}
      <Button type="primary" block size="large" icon={<ReloadOutlined/>} onClick={start}>再挑战一次</Button>
      <p className={s.note}>{recordNote}重新挑战会重新组合线索和选项顺序。</p>
    </> : question&&attempt ? <>
      <div className={s.status}>
        <div><strong>线索 {game.session.index+1} / {game.deck.length}</strong><span>已收集 {summary.solved} 条</span></div>
        <div><FireOutlined/> 连击 {summary.streak}</div>
      </div>
      <Progress percent={Math.round(summary.solved*100/game.deck.length)} showInfo={false} strokeColor="#0d9488"/>
      <div className={s.question}>
        <div className={s.kind}>{question.kind==='archive'?<FolderOpenOutlined/>:<BulbOutlined/>} {question.kind==='archive'?'线索归档':'证据判读'}</div>
        <h2 ref={heading} tabIndex={-1}>{question.prompt}</h2>
        {question.clue&&<div className={s.clue}><span>待归档线索</span><strong>{question.clue}</strong></div>}
        <div className={question.kind==='archive'?s.options:s.longOptions} role="group" aria-label="选择答案">
          {question.choices.map((choice,index)=>{
            const wrong=attempt.wrong.includes(choice.id),correct=attempt.solved&&choice.id===question.correct;
            return <button key={choice.id} type="button" data-result={correct?'correct':wrong?'wrong':'pending'} disabled={wrong||attempt.solved} onClick={()=>answer(choice.id)}>
              <span className={s.optionKey}>{String.fromCharCode(65+index)}</span><span>{choice.label}</span>
              {correct?<CheckCircleFilled aria-label="正确"/>:wrong?<small>再试</small>:null}
            </button>;
          })}
        </div>
        <div className={s.feedback} role="status" aria-live="polite">
          {attempt.solved?<div className={s.positive}><strong><CheckCircleFilled/> 线索已归档！</strong><p>{question.explanation}</p><span>资料位置：{question.source}</span></div>:
           attempt.wrong.length?<div className={s.retry}>还没找到匹配项，可以再试其他选项或查看提示。</div>:null}
          {attempt.hintUsed&&!attempt.solved&&<div className={s.hint}><BulbOutlined/> {question.hint}</div>}
        </div>
      </div>
      <div className={s.controls}>
        <Button icon={<BulbOutlined/>} disabled={attempt.hintUsed||attempt.solved} onClick={showHint}>查看提示</Button>
        <Button type="primary" icon={<ArrowRightOutlined/>} disabled={!attempt.solved} onClick={next}>{game.session.index===game.deck.length-1?'查看挑战结果':'下一条线索'}</Button>
      </div>
      <p className={s.note}>提示与重试不影响完成挑战，但本题不再计为一次答对。线索归档仅指案例展示目录。</p>
    </>:null}
  </section>;
}
