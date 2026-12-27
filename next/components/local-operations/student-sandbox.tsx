import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button, Modal, Space } from 'antd';
import { AimOutlined, AreaChartOutlined, CheckCircleFilled, ExperimentOutlined, PauseCircleOutlined, PlayCircleOutlined, ReloadOutlined, TrophyOutlined } from '@ant-design/icons';
import s from '../../styles/student-sandbox.module.css';

const engine=require('../../../local/student-sandbox.cjs');
type Direction='east'|'west'|'north'|'south';
type Trial={direction:Direction;drift:number;spread:number;frame:number;sensor:string};
type Frame={grid:number[];mx:number;my:number;radius:number;peak:number;mass:number;samples:Record<string,number>};
type Result={trial:Trial;frames:Frame[];current:Frame};
type Finding={baseline:Trial;current:Trial};
type RecordState={schema:1;current:Trial;baseline:Trial|null;findings:Record<string,Finding>};
type Task={id:string;title:string;description:string};
const tasks:Task[]=engine.TASKS;
const stations:{id:string;name:string;x:number;y:number}[]=engine.STATIONS;
const directions=Object.entries(engine.DIRECTIONS) as [Direction,{label:string}][];
const levels=[0,.005,.02,.05,.10,.20];
const colors=['#e4eef0','#b9d9dd','#7bbfc2','#3e9fa9','#197c91','#145276'];
const percent=(value:number)=>`${(value*100).toFixed(2)}%`;
const coordinate=(value:number)=>Math.abs(value)<.005?'0':value.toFixed(2);
const color=(value:number)=>colors.reduce((current,shade,index)=>value>=levels[index]?shade:current,colors[0]);

function TracerBoard({result,heading,onSensor}:{result:Result;heading:string;onSensor?:(id:string)=>void}){
  const data=result.current;
  return <section className={s.boardPanel} aria-label={heading}>
    <div className={s.boardHeader}><strong>{heading}</strong><span>第 {result.trial.frame} / {engine.MAX_FRAME} 步</span></div>
    <div className={s.board}>
      <div className={s.grid} style={{gridTemplateColumns:`repeat(${engine.SIZE}, minmax(0,1fr))`}} aria-hidden="true">
        {data.grid.map((value,index)=><span key={index} style={{backgroundColor:color(value)}}/>)}
      </div>
      <div className={s.stations}>
        {stations.map(station=>{
          const style={left:(station.x+.5)/engine.SIZE*100+'%',top:(station.y+.5)/engine.SIZE*100+'%'};
          const label=`${station.id} · ${station.name}，颜料份额 ${percent(data.samples[station.id])}`;
          return onSensor?<button type="button" key={station.id} style={style} className={s.station}
            aria-pressed={result.trial.sensor===station.id} aria-label={label} title={label}
            onClick={()=>onSensor(station.id)}>{station.id}</button>:<span key={station.id} style={style} className={s.station}
              data-selected={result.trial.sensor===station.id} aria-label={label}>{station.id}</span>;
        })}
      </div>
    </div>
    <div className={s.metrics}>
      <div><small>中心位移 (横 / 纵)</small><strong>{coordinate(data.mx)} / {coordinate(-data.my)}</strong></div>
      <div><small>分布半径 · 格</small><strong>{data.radius.toFixed(2)}</strong></div>
      <div><small>测点 {result.trial.sensor}</small><strong>{percent(data.samples[result.trial.sensor])}</strong></div>
    </div>
    <p className={s.axis}>横轴向右为正，纵轴向上为正。A–E 为虚拟测点。</p>
  </section>;
}

function Selector({label,value,items,onChange}:{label:string;value:number;items:string[];onChange:(value:number)=>void}){
  return <div className={s.control}><span>{label}</span><div className={s.segments} role="group" aria-label={label}>
    {items.map((name,index)=><button key={name} type="button" aria-pressed={value===index} onClick={()=>onChange(index)}>{name}</button>)}</div></div>;
}
type ViewProps={record:RecordState;playing:boolean;persistent:boolean;patch:(patch:Partial<Trial>)=>void;toggle:()=>void;saveBaseline:()=>void;clearBaseline:()=>void;collect:()=>void;reset:()=>void;loadFinding:(id:string)=>void;};
export function SandboxView({record,playing,persistent,patch,toggle,saveBaseline,clearBaseline,collect,reset,loadFinding}:ViewProps){
  const frameId=useId();
  const trial=record.current;
  const result:Result=useMemo(()=>engine.simulate(trial),[trial]);
  const compare:Result|null=useMemo(()=>record.baseline?engine.simulate(record.baseline):null,[record.baseline]);
  const checks:{id:string;complete:boolean;feedback:string}[]=useMemo(()=>engine.evaluate(record.baseline,trial),[record.baseline,trial]);
  const done=tasks.filter(task=>!!record.findings[task.id]).length;
  const ready=checks.some(check=>check.complete);
  const sensor=stations.find(point=>point.id===trial.sensor);
  return <div className={s.sandbox} aria-label="自由实验沙盒">
    <header className={s.hero}>
      <div><span><ExperimentOutlined/> 无量纲颜料实验</span><h2>自由实验沙盒</h2><p>改变流动、散开程度与步数，观察同一滴颜料的变化。</p></div>
      <div className={s.heroCount}><TrophyOutlined/><strong>{done}/{tasks.length}</strong><span>发现已收藏</span></div>
    </header>
    <div className={s.workbench}>
      <section className={s.controls} aria-label="实验参数">
        <h3>实验控制台</h3>
        <div className={s.control}><span>流动方向</span>
          <div className={s.segments} role="group" aria-label="流动方向">{directions.map(([id,dir])=>
            <button key={id} type="button" aria-pressed={trial.direction===id} onClick={()=>patch({direction:id})}>{dir.label}</button>)}</div>
        </div>
        <Selector label="流动强度" value={trial.drift} items={['静止','低','高']} onChange={drift=>patch({drift})}/>
        <Selector label="散开程度" value={trial.spread} items={['无','低','高']} onChange={spread=>patch({spread})}/>
        <div className={s.control}><label htmlFor={frameId}>观察步数 · {trial.frame}</label>
          <input type="range" id={frameId} min={0} max={engine.MAX_FRAME} step={1} value={trial.frame}
            onChange={event=>patch({frame:Number(event.target.value)})}/>
          <div className={s.stepLabels}><span>初始 0</span><span>{engine.MAX_FRAME} 步</span></div>
        </div>
        <Button block icon={playing?<PauseCircleOutlined/>:<PlayCircleOutlined/>} onClick={toggle}>{playing?'暂停播放':'播放变化'}</Button>
        <Button block icon={<ReloadOutlined/>} onClick={reset}>恢复初始参数</Button>
        <div className={s.baselineControls}><Button type="primary" block onClick={saveBaseline}>{compare?'替换对照组':'保存为对照组'}</Button>
          {compare&&<Button block onClick={clearBaseline}>清除对照</Button>}</div>
        {compare&&record.baseline&&<p className={s.baselineText}>对照已固定：{engine.DIRECTIONS[record.baseline.direction].label} · 流动 {['静止','低','高'][record.baseline.drift]} · 散开 {['无','低','高'][record.baseline.spread]} · 第 {record.baseline.frame} 步 · {record.baseline.sensor}</p>}
      </section>
      <section className={s.visuals} aria-label="颜料分布和测点">
        <div className={s.comparison}>
          {compare?<TracerBoard result={compare} heading="固定对照"/>:<div className={s.emptyCompare}><AreaChartOutlined/><strong>对照组</strong><p>保存当前参数后，再改变一个条件进行比较。</p></div>}
          <TracerBoard result={result} heading="当前实验" onSensor={id=>patch({sensor:id})}/>
        </div>
        <div className={s.legend} aria-label="颜色代表单格颜料份额">
          <span>单格份额</span>{colors.map((shade,index)=><span key={shade}><i style={{background:shade}}/>{index===0?'<0.5%':index===5?'≥20%':`${levels[index]*100}%+`}</span>)}
        </div>
        <div className={s.readout}>
          <div className={s.panelHeader}><strong><AimOutlined/> 测点 {trial.sensor} · {sensor?.name}</strong><span>{percent(result.current.samples[trial.sensor])}</span></div>
          <div className={s.sensorButtons} role="group" aria-label="选择测点">{stations.map(point=><button key={point.id} type="button" aria-pressed={trial.sensor===point.id} onClick={()=>patch({sensor:point.id})}>{point.id} {point.name}</button>)}</div>
          <div className={s.chart} role="group" aria-label="测点各步颜料份额，纵轴范围 0 到 100%">
            {result.frames.map((frame,index)=><button type="button" key={index} title={`第 ${index} 步：${percent(frame.samples[trial.sensor])}`}
              aria-label={`第 ${index} 步，${percent(frame.samples[trial.sensor])}`} aria-pressed={trial.frame===index}
              onClick={()=>patch({frame:index})}><span className={s.barTrack}><i style={{height:`${frame.samples[trial.sensor]*100}%`}}/></span>
              <small>{index}</small></button>)}
          </div>
          <div className={s.samples}>{result.frames.map((frame,index)=><span key={index}>{index}步 {percent(frame.samples[trial.sensor])}</span>)}</div>
        </div>
      </section>
    </div>
    <section className={s.tasks} aria-label="实验发现任务">
      <div className={s.panelHeader}><strong><TrophyOutlined/> 发现任务</strong><span>{done}/{tasks.length} 已收藏</span></div>
      <div className={s.taskGrid}>
        {tasks.map(task=>{
          const check=checks.find(item=>item.id===task.id);
          const found=!!record.findings[task.id];
          return <article key={task.id} className={s.task} data-found={found}>
            <div><strong>{task.title}</strong><span>{found?<><CheckCircleFilled/> 已收藏</>:check?.complete?'可收录':'待发现'}</span></div>
            <p>{task.description}</p><small data-ready={check?.complete}>{check?.feedback}</small>
            {found&&<Button type="link" size="small" onClick={()=>loadFinding(task.id)}>载入收藏的参数</Button>}
          </article>;
        })}
      </div>
      <div className={s.collect}><Button type="primary" icon={<TrophyOutlined/>} disabled={!ready} onClick={collect}>收录当前实验发现</Button>
        <span role="status">{ready?'已达到至少一项任务条件，可以收藏。':'完成对照实验后即可收录。'}</span></div>
    </section>
    <p className={s.note}>本沙盒只模拟无量纲颜料份额随离散步数变化，观测范围为虚拟网格。不是实际污染、剂量、浓度或危险范围预测，不替代正式扩散模型与监测实验，也不计入成绩。{persistent?'实验参数、对照及收藏保存在当前账号的本机浏览器。':'本机存储不可用，关闭可能丢失实验记录。'}</p>
  </div>;
}

export function StudentSandbox({userId,onCount}:{userId?:string;onCount:(count:number)=>void}){
  const key:string|null=engine.recordKey(userId);
  const [record,setRecord]=useState<RecordState>(()=>engine.emptyRecord());
  const [hydrated,setHydrated]=useState(false),[persistent,setPersistent]=useState(!!key),[playing,setPlaying]=useState(false);
  const recordRef=useRef(record);
  useEffect(()=>{
    let saved:RecordState=engine.emptyRecord();
    try{if(key)saved=engine.readRecord(window.localStorage.getItem(key))??saved;setPersistent(!!key);}catch{setPersistent(false);}
    recordRef.current=saved;setRecord(saved);setHydrated(true);setPlaying(false);onCount(Object.keys(saved.findings).length);
  },[key]);
  function save(current:Trial,baseline:Trial|null,collect=false){
    let remote:RecordState|null=null;
    try{if(key)remote=engine.readRecord(window.localStorage.getItem(key));}catch{setPersistent(false);}
    const updated:RecordState|null=engine.updateRecord(recordRef.current,current,baseline,collect,remote);
    if(!updated)return;
    recordRef.current=updated;setRecord(updated);onCount(Object.keys(updated.findings).length);
    try{if(key)window.localStorage.setItem(key,JSON.stringify(updated));}catch{setPersistent(false);}
  }
  useEffect(()=>{
    if(!playing||!hydrated)return;
    const timer=window.setInterval(()=>{
      const state=recordRef.current;
      if(state.current.frame>=engine.MAX_FRAME){setPlaying(false);return;}
      save({...state.current,frame:state.current.frame+1},state.baseline);
      if(state.current.frame+1>=engine.MAX_FRAME)setPlaying(false);
    },650);
    return ()=>window.clearInterval(timer);
  },[playing,hydrated,key]);
  if(!hydrated)return <p role="status">正在读取实验档案…</p>;
  const patch=(change:Partial<Trial>)=>{setPlaying(false);const old=recordRef.current;save({...old.current,...change},old.baseline);};
  const toggle=()=>{
    if(playing){setPlaying(false);return;}
    const old=recordRef.current;
    if(old.current.frame>=engine.MAX_FRAME)save({...old.current,frame:0},old.baseline);
    setPlaying(true);
  };
  const loadFinding=(id:string)=>{setPlaying(false);const finding=recordRef.current.findings[id];if(finding)save(finding.current,finding.baseline);};
  return <SandboxView record={record} playing={playing} persistent={persistent} patch={patch} toggle={toggle}
    saveBaseline={()=>{setPlaying(false);save(recordRef.current.current,{...recordRef.current.current});}}
    clearBaseline={()=>{setPlaying(false);save(recordRef.current.current,null);}}
    reset={()=>{setPlaying(false);save({...engine.DEFAULT},recordRef.current.baseline);}}
    collect={()=>{setPlaying(false);save(recordRef.current.current,recordRef.current.baseline,true);}}
    loadFinding={loadFinding}/>;
}

export default function SandboxEntry({userId,compact=false}:{userId?:string;compact?:boolean}){
  const [open,setOpen]=useState(false),[count,setCount]=useState(0);
  const key:string|null=engine.recordKey(userId);
  useEffect(()=>{
    setOpen(false);
    const refresh=()=>{try{setCount(key?Object.keys(engine.readRecord(window.localStorage.getItem(key))?.findings??{}).length:0);}catch{setCount(0);}};
    refresh();window.addEventListener('storage',refresh);
    return ()=>window.removeEventListener('storage',refresh);
  },[key]);
  return <>
    {compact?<Button type="dashed" icon={<ExperimentOutlined/>} onClick={()=>setOpen(true)}>实验沙盒 · {count}/{tasks.length}</Button>:
      <section className={s.launch} aria-label="自由实验沙盒入口">
        <ExperimentOutlined className={s.launchIcon}/><div><strong>自由实验沙盒</strong><span>无需开放任务 · 观察颜料变化、对照参数、收集发现</span></div>
        <Space wrap><span className={s.launchCount}>{count}/{tasks.length} 已收藏</span><Button type="primary" onClick={()=>setOpen(true)}>开始实验</Button></Space>
      </section>}
    <Modal open={open} onCancel={()=>setOpen(false)} title="自由实验沙盒" width={1080} footer={null} destroyOnClose maskClosable={false}>
      {open&&<StudentSandbox key={key??'guest'} userId={userId} onCount={setCount}/>}
    </Modal>
  </>;
}
