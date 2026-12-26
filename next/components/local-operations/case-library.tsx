import { useEffect, useRef, useState } from 'react';
import { Button, Empty, Input } from 'antd';
import { CheckCircleFilled, PlayCircleOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons';
import s from '../../styles/case-library.module.css';

const filters = {all:'全部', learning:'学习中', complete:'已完成', unstarted:'未开始'};
type Filter = keyof typeof filters;
type Item = {
  eventId:number; eventName:string; pollutantName:string; eventType:string; eventTime:string;
  eventLocation:string; cas?:string; sourceUrl?:string; learningComplete?:boolean;
  learning?:{read:number;total:number;status:Exclude<Filter,'all'>;stage:number|null;position:string};
};

export default function CaseLibrary({cases,selectedId,choose,show,filmSource}:{
  cases:Item[];selectedId:number;choose:(item:Item)=>void;show:boolean;filmSource:string;
}) {
  const [search,setSearch] = useState('');
  const [filter,setFilter] = useState<Filter>('all');
  const list = useRef<HTMLDivElement>(null);
  const keyword = search.trim().toUpperCase();
  const results = cases.filter(item=>[item.eventName,item.eventType,item.pollutantName,item.eventLocation,item.eventTime,item.cas]
    .some(value=>String(value||'').toUpperCase().includes(keyword)));
  const state = (item:Item) => item.learning?.status || (item.learningComplete?'complete':'unstarted');
  const matches = results.filter(item=>filter==='all'||state(item)===filter);
  useEffect(()=>{list.current?.scrollTo({top:0});},[filter,keyword]);
  if (!show) return null;
  return <section className={s.library} aria-label="案例事件列表">
    <header className={s.heading}>
      <h1>案例演示 <small aria-live="polite">{matches.length} / {cases.length} 个案例</small></h1>
      <Input aria-label="事件关键词" placeholder="搜索案例、污染物或年份" prefix={<SearchOutlined/>}
        value={search} onChange={e=>setSearch(e.target.value)} allowClear className={s.search} />
    </header>
    <div className={s.filters} role="group" aria-label="我的学习状态">
      {(Object.keys(filters) as Filter[]).map(key=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>
        {filters[key]} <span>{key==='all'?results.length:results.filter(item=>state(item)===key).length}</span>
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
            <span className={s.state} data-state={status}>
              {status==='complete'?<><CheckCircleFilled aria-label="已完成学习"/> 已完成</>:status==='learning'&&progress?
                <>第{progress.stage+1}幕 · 已读 {progress.read}/{progress.total}</>:'未开始'}
            </span>
          </span>
        </button>;
      })}
    </div>
    {!matches.length&&<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有符合条件的案例">
      <Button onClick={()=>{setSearch('');setFilter('all');}}>清除筛选</Button>
    </Empty>}
  </section>;
}
