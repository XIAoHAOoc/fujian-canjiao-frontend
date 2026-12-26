import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Empty, Input } from 'antd';
import { CheckCircleFilled, PlayCircleOutlined, RightOutlined, SearchOutlined, TrophyOutlined, EnvironmentOutlined, ApartmentOutlined } from '@ant-design/icons';
import s from '../../styles/case-library.module.css';
import SandboxEntry from './student-sandbox';

const challenge=require('../../../local/case-challenge.cjs');
const exploration=require('../../../local/case-exploration.cjs');
const storyEngine=require('../../../local/case-story.cjs');
const filters = {all:'全部', learning:'学习中', complete:'已完成', unstarted:'未开始'};
type Filter = keyof typeof filters;
type Item = {
  eventId:number; eventName:string; pollutantName:string; eventType:string; eventTime:string;
  eventLocation:string; cas?:string; sourceUrl?:string; learningComplete?:boolean; definitionVersion?:number; stages?:unknown[];
  learning?:{read:number;total:number;status:Exclude<Filter,'all'>;stage:number|null;position:string};
};

type Collection={studentId:string;records:Record<number,{best:{total:number;firstTry:number}}> ;mapRecords:Record<number,number>;storyRecords:Record<number,{count:number;inProgress:boolean}>;available:boolean;};
export default function CaseLibrary({cases,selectedId,choose,show,filmSource,studentId,onGrowth}:{
  cases:Item[];selectedId:number;choose:(item:Item)=>void;show:boolean;filmSource:string;studentId?:string;onGrowth?:()=>void;
}) {
  const [search,setSearch] = useState('');
  const [filter,setFilter] = useState<Filter>('all');
  const [onlyUnplayed,setOnlyUnplayed]=useState(false);
  const [collection,setCollection]=useState<Collection|null>(null);
  const challengeCases=useMemo(()=>studentId?cases.filter(item=>Number.isSafeInteger(item.definitionVersion)&&
    challenge.buildDeck(item,0).length>0):[],[cases,studentId]);
  const mapCases=useMemo(()=>studentId?cases.filter(item=>Number.isSafeInteger(item.definitionVersion)).map(item=>({
    item,deck:exploration.missionDeck(exploration.explorationSites(item))
  })).filter(entry=>entry.deck.length>0):[],[cases,studentId]);
  const storyCases=useMemo(()=>studentId?cases.filter(item=>Number.isSafeInteger(item.definitionVersion)&&item.definitionVersion>0).map(item=>({
    item,story:storyEngine.buildStory(item)
  })).filter(entry=>!!entry.story):[],[cases,studentId]);
  const storyIds=useMemo(()=>new Set(storyCases.map(entry=>entry.item.eventId)),[storyCases]);
  const mapTotals=useMemo(()=>new Map<number,number>(mapCases.map(({item,deck})=>[item.eventId,deck.length])),[mapCases]);
  const availableIds=useMemo(()=>new Set(challengeCases.map(item=>item.eventId)),[challengeCases]);
  useEffect(()=>{
    if(!show||!studentId)return;
    const refresh=()=>{
      const records:Collection['records']={};
      const mapRecords:Collection['mapRecords']={};
      const storyRecords:Collection['storyRecords']={};
      try{
        for(const item of challengeCases){
          const key=challenge.recordKey(studentId,item.eventId,item.definitionVersion);
          const record=key&&challenge.readRecord(window.localStorage.getItem(key));
          if(record)records[item.eventId]=record;
        }
        for(const {item,deck} of mapCases){
          const key=exploration.recordKey(studentId,item.eventId,item.definitionVersion);
          const record=key&&exploration.readRecord(window.localStorage.getItem(key),deck);
          if(record)mapRecords[item.eventId]=record.completed;
        }
        for(const {item,story} of storyCases){
          const key=storyEngine.recordKey(studentId,item.eventId,item.definitionVersion);
          const record=key&&storyEngine.readRecord(window.localStorage.getItem(key),story);
          if(record)storyRecords[item.eventId]={count:Object.keys(record.routes).length,
            inProgress:record.path.length>0&&!storyEngine.replay(story,record.path)?.ending};
        }
        setCollection({studentId,records,mapRecords,storyRecords,available:true});
      }catch{setCollection({studentId,records:{},mapRecords:{},storyRecords:{},available:false});}
    };
    refresh();
    window.addEventListener('storage',refresh);
    return ()=>window.removeEventListener('storage',refresh);
  },[show,studentId,challengeCases,mapCases,storyCases]);
  useEffect(()=>{setOnlyUnplayed(false);},[studentId]);
  const currentCollection=studentId&&collection?.studentId===studentId?collection:null;
  const collected=currentCollection?.records??{};
  const mapCollected=currentCollection?.mapRecords??{};
  const stories=currentCollection?.storyRecords??{};
  const totalEndings=storyCases.length*storyEngine.ENDINGS.length;
  const collectedEndings=storyCases.reduce((sum,entry)=>sum+(stories[entry.item.eventId]?.count??0),0);
  const totalMaps=mapCases.reduce((sum,entry)=>sum+entry.deck.length,0);
  const completedMaps=mapCases.reduce((sum,entry)=>sum+(mapCollected[entry.item.eventId]??0),0);
  const canFilter=!!currentCollection?.available&&challengeCases.length>0;
  const completedChallenges=challengeCases.filter(item=>!!collected[item.eventId]).length;
  const list = useRef<HTMLDivElement>(null);
  const keyword = search.trim().toUpperCase();
  const results = cases.filter(item=>[item.eventName,item.eventType,item.pollutantName,item.eventLocation,item.eventTime,item.cas]
    .some(value=>String(value||'').toUpperCase().includes(keyword)));
  const state = (item:Item) => item.learning?.status || (item.learningComplete?'complete':'unstarted');
  const visible=results.filter(item=>!canFilter||!onlyUnplayed||availableIds.has(item.eventId)&&!collected[item.eventId]);
  const matches = visible.filter(item=>filter==='all'||state(item)===filter);
  useEffect(()=>{list.current?.scrollTo({top:0});},[filter,keyword,onlyUnplayed]);
  if (!show) return null;
  return <section className={s.library} aria-label="案例事件列表">
    <header className={s.heading}>
      <h1>案例演示 <small aria-live="polite">{matches.length} / {cases.length} 个案例</small></h1>
      <Input aria-label="事件关键词" placeholder="搜索案例、污染物或年份" prefix={<SearchOutlined/>}
        value={search} onChange={e=>setSearch(e.target.value)} allowClear className={s.search} />
    </header>
    {(challengeCases.length>0||mapCases.length>0||storyCases.length>0)&&<section className={s.collection} aria-label="我的案例探索档案">
      <TrophyOutlined className={s.collectionIcon}/>
      <div>
        <strong>我的案例探索档案</strong>
        {challengeCases.length>0&&<span>{currentCollection?.available?`已完成 ${completedChallenges}/${challengeCases.length} 个案例挑战 · 本机当前案例版本`:
          `${challengeCases.length} 个案例可挑战 · 点开案例后开始收集线索`}</span>}
        {totalMaps>0&&<span><EnvironmentOutlined/> {currentCollection?.available?`地图档案已收集 ${completedMaps}/${totalMaps} 个地标`:`地图探索 · ${totalMaps} 个地标待调查`}</span>}
        {totalEndings>0&&<span><ApartmentOutlined/> {currentCollection?.available?`剧情结局已发现 ${collectedEndings}/${totalEndings} 个`:`剧情调查室 · ${storyCases.length} 个案例可体验`}</span>}
      </div>
      {studentId&&onGrowth&&<button type="button" onClick={onGrowth}><TrophyOutlined/> 成长中心</button>}
      {studentId&&<SandboxEntry userId={studentId} compact/>}
      {canFilter&&<button type="button" aria-pressed={onlyUnplayed} onClick={()=>setOnlyUnplayed(value=>!value)}>只看未完成侦探挑战</button>}
    </section>}
    {studentId&&challengeCases.length===0&&mapCases.length===0&&storyCases.length===0&&<div className={s.collection}>
      {onGrowth&&<button type="button" onClick={onGrowth}><TrophyOutlined/> 成长中心</button>}
      <SandboxEntry userId={studentId} compact/>
    </div>}
    <div className={s.filters} role="group" aria-label="我的学习状态">
      {(Object.keys(filters) as Filter[]).map(key=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>
        {filters[key]} <span>{key==='all'?visible.length:visible.filter(item=>state(item)===key).length}</span>
      </button>)}
    </div>
    <div className={s.list} ref={list}>
      {matches.map(item=>{
        const status=state(item);
        const progress=item.learning;
        return <button type="button" key={item.eventId} data-current={item.eventId===selectedId}
          className={s.item} onClick={()=>choose(item)}>
          <span className={s.number}>{String(cases.indexOf(item)+1).padStart(2,'0')}</span>
          <span className={s.name}>{item.eventName}</span>
          <RightOutlined className={s.arrow} aria-hidden/>
          <span className={s.meta}>
            <span>{item.eventTime?.match(/\d{4}年/)?.[0]}</span>
            <span>{item.eventType}</span>
            {item.sourceUrl===filmSource&&<span className={s.film}><PlayCircleOutlined/> 3D 视频</span>}
            {availableIds.has(item.eventId)&&<span className={s.challengeBadge} data-complete={!!collected[item.eventId]}>
              <TrophyOutlined/> {collected[item.eventId]?`档案已收集 · ${collected[item.eventId].best.firstTry}/${collected[item.eventId].best.total}`:'线索挑战'}
            </span>}
            {mapTotals.has(item.eventId)&&<span className={s.challengeBadge} data-complete={mapCollected[item.eventId]===mapTotals.get(item.eventId)}>
              <EnvironmentOutlined/> 地图档案 {mapCollected[item.eventId]??0}/{mapTotals.get(item.eventId)}
            </span>}
            {storyIds.has(item.eventId)&&<span className={s.challengeBadge} data-complete={stories[item.eventId]?.count===storyEngine.ENDINGS.length}>
              <ApartmentOutlined/> {stories[item.eventId]?.inProgress?'剧情续玩':'剧情结局'} {stories[item.eventId]?.count??0}/{storyEngine.ENDINGS.length}
            </span>}
            <span className={s.state} data-state={status}>
              {status==='complete'?<><CheckCircleFilled aria-label="已完成学习"/> 已完成</>:status==='learning'&&progress?
                <>第{progress.stage+1}幕 · 已读 {progress.read}/{progress.total}</>:'未开始'}
            </span>
          </span>
        </button>;
      })}
    </div>
    {!matches.length&&<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有符合条件的案例">
      <Button onClick={()=>{setSearch('');setFilter('all');setOnlyUnplayed(false);}}>清除筛选</Button>
    </Empty>}
  </section>;
}
