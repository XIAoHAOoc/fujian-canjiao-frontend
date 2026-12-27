import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Progress } from 'antd';
import { ArrowRightOutlined, BulbOutlined, CheckCircleFilled, CompassOutlined, EnvironmentOutlined, FileSearchOutlined, ReloadOutlined, TrophyOutlined } from '@ant-design/icons';
import s from '../../styles/case-exploration.module.css';

const engine=require('../../../local/case-exploration.cjs');
type Point=[number,number];
type Site={id:string;name:string;kind:string;coordinate:Point;source:string;evidenceSource:string;note:string};
type Choice={id:string;label:string};
type Mission={id:string;site:Site;prompt:string;hint:string;evidence:{prompt:string;choices:Choice[];correct:string;explanation:string}};
type Session={index:number;phase:'locate'|'evidence'|'collected'|'complete';wrongPins:string[];wrongEvidence:string[];hint:boolean};
type RecordState={schema:1;signature:string;completed:number};
type Props={sites:Site[];caseName:string;caseId:number;caseVersion:number;userId?:string;mapReady:boolean;imagery?:string;attribution?:string};
const formatCoordinate=(coordinate:Point)=>coordinate.map(value=>value.toFixed(6)).join('，');

export function AtlasMap({sites,collected,wrong,located,canLocate,onPick,mapReady,imagery,attribution}:{
  sites:Site[];collected:Set<string>;wrong:string[];located?:string;canLocate:boolean;onPick:(id:string)=>void;
  mapReady:boolean;imagery?:string;attribution?:string;
}){
  const plot=useMemo(()=>engine.plotSites(sites),[sites]);
  const [view,setView]=useState<'grid'|'imagery'>('grid');
  const [tileState,setTileState]=useState<'loading'|'ready'|'unavailable'>('loading');
  const host=useRef<HTMLDivElement>(null),map=useRef<any>(null),layer=useRef<any>(null);
  const pick=useRef(onPick),fit=useRef<(()=>void)|null>(null);
  useEffect(()=>{pick.current=onPick;},[onPick]);
  useEffect(()=>{
    if(view!=='imagery'||!mapReady||!imagery||!host.current||!plot.extent)return;
    const sdk=(window as any).maptalks;
    if(!sdk){setView('grid');return;}
    setTileState('loading');
    let instance:any,observer:ResizeObserver|undefined,timer:number|undefined,frame:number|undefined,live=true,loaded=false;
    try{
      const extent=new sdk.Extent(plot.extent.west,plot.extent.south,plot.extent.east,plot.extent.north);
      const tiles=new sdk.TileLayer('exploration-tiles',{urlTemplate:imagery,crossOrigin:'Anonymous'});
      tiles.on('tileload',()=>{if(live){loaded=true;setTileState('ready');}});
      instance=new sdk.Map(host.current,{center:extent.getCenter(),zoom:12,minZoom:3,maxZoom:18,
        bearing:0,pitch:0,dragRotate:false,dragPitch:false,baseLayer:tiles,attribution:false});
      map.current=instance;
      layer.current=new sdk.VectorLayer('exploration-markers').addTo(instance);
      fit.current=()=>{
        if(!live)return;
        instance.checkSize();
        const zoom=instance.getFitZoom(extent,true);
        instance.setCenterAndZoom(extent.getCenter(),Number.isFinite(zoom)?Math.min(16,Math.max(3,zoom-1)):12);
      };
      frame=window.requestAnimationFrame(()=>fit.current?.());
      if(typeof ResizeObserver!=='undefined'){
        observer=new ResizeObserver(()=>{if(live)instance.checkSize();});
        observer.observe(host.current);
      }
      timer=window.setTimeout(()=>{if(live&&!loaded)setTileState('unavailable');},8000);
    }catch{
      setView('grid');
    }
    return ()=>{
      live=false;
      if(timer!==undefined)window.clearTimeout(timer);
      if(frame!==undefined)window.cancelAnimationFrame(frame);
      observer?.disconnect();
      fit.current=null;layer.current=null;map.current=null;
      instance?.remove();
    };
  },[view,mapReady,imagery,plot]);
  useEffect(()=>{
    if(view!=='imagery'||!layer.current)return;
    const sdk=(window as any).maptalks;
    if(!sdk)return;
    const markers=sites.map((site,index)=>{
      const color=collected.has(site.id)?'#12866c':site.id===located?'#c98c21':wrong.includes(site.id)?'#a24b43':'#147f95';
      const marker=new sdk.Marker(site.coordinate,{symbol:{markerType:'ellipse',markerWidth:34,markerHeight:34,
        markerFill:color,markerLineColor:'#ffffff',markerLineWidth:2,textName:String(index+1),textFill:'#ffffff',textSize:14,textWeight:'bold'}});
      marker.on('click',()=>pick.current(site.id));
      return marker;
    });
    layer.current.clear();
    layer.current.addGeometry(markers);
  },[view,sites,collected,wrong,located,imagery,mapReady,plot]);
  useEffect(()=>{if(view==='imagery'&&(!mapReady||!imagery))setView('grid');},[view,mapReady,imagery]);
  const extent=plot.extent;
  if(!extent)return null;
  return <section className={s.atlas} aria-label="案例地理参照地图">
    <div className={s.mapToolbar}>
      <strong><CompassOutlined/> 地图调查台</strong>
      <div>
        {mapReady&&imagery&&<Button size="small" onClick={()=>setView(view==='grid'?'imagery':'grid')}>{view==='grid'?'切换影像底图':'离线经纬网'}</Button>}
        {view==='imagery'&&<Button size="small" onClick={()=>fit.current?.()}>定位全部</Button>}
      </div>
    </div>
    {view==='grid'?<div className={s.plot}>
      <div className={s.compass}>北 ↑</div>
      <div className={s.grid}>
        <span className={s.latNorth}>{extent.north.toFixed(4)}°</span>
        <span className={s.latSouth}>{extent.south.toFixed(4)}°</span>
        <span className={s.lonWest}>{extent.west.toFixed(4)}°</span>
        <span className={s.lonEast}>{extent.east.toFixed(4)}°</span>
        {plot.points.map((position:{id:string;x:number;y:number})=>{
          const index=sites.findIndex(site=>site.id===position.id);
          const site=sites[index],status=collected.has(site.id)?'collected':located===site.id?'located':wrong.includes(site.id)?'wrong':'unexplored';
          return <button key={site.id} type="button" className={s.pin} data-state={status}
            style={{left:position.x+'%',top:position.y+'%'}} aria-label={`地图标记 ${index+1}，经纬度 ${formatCoordinate(site.coordinate)}${status==='collected'?'，已收集':status==='wrong'?'，已排除':status==='located'?'，已定位':''}`}
            title={collected.has(site.id)?site.name:formatCoordinate(site.coordinate)} disabled={!canLocate&&!collected.has(site.id)} onClick={()=>onPick(site.id)}>
            {collected.has(site.id)?<CheckCircleFilled/>:index+1}
          </button>;
        })}
      </div>
      <span className={s.plotLegend}>经纬网示意 · 独立轴缩放，不是测量比例尺</span>
    </div>:<div className={s.imageryArea}>
      <div ref={host} className={s.imagery}/>
      <div className={s.attribution}>{tileState==='ready'?(attribution||'课堂配置影像服务'):tileState==='loading'?'影像加载中…':'影像暂不可用，可切回离线经纬网'}</div>
    </div>}
    <div className={s.markerList} role="group" aria-label="地图标记坐标列表">
      <div className={s.listHeading}>标记坐标 · 经度，纬度</div>
      {sites.map((site,index)=><button key={site.id} type="button"
        data-state={collected.has(site.id)?'collected':located===site.id?'located':wrong.includes(site.id)?'wrong':'unexplored'}
        disabled={!canLocate&&!collected.has(site.id)} onClick={()=>onPick(site.id)}>
        <span className={s.markerNumber}>{collected.has(site.id)?<CheckCircleFilled/>:index+1}</span>
        <span><strong>{collected.has(site.id)||located===site.id?site.name:`标记 ${index+1}`}</strong><small>{formatCoordinate(site.coordinate)}{wrong.includes(site.id)&&!collected.has(site.id)&&located!==site.id?' · 已排除':''}</small></span>
      </button>)}
    </div>
  </section>;
}

export default function CaseExploration({sites,caseName,caseId,caseVersion,userId,mapReady,imagery,attribution}:Props){
  const deck:Mission[]=useMemo(()=>engine.missionDeck(sites),[sites]);
  const storageKey:string|null=engine.recordKey(userId,caseId,caseVersion);
  const deckSignature:string=engine.signature(deck);
  const [session,setSession]=useState<Session>(()=>engine.newSession(deck));
  const scope=JSON.stringify([storageKey,deckSignature]);
  const [loadedScope,setLoadedScope]=useState<string|null>(null),[persistent,setPersistent]=useState(!!storageKey);
  const hydrated=loadedScope===scope;
  const [reviewId,setReviewId]=useState<string>();
  const written=useRef(0);
  const heading=useRef<HTMLHeadingElement>(null);
  const total:number=engine.totalCollected(session);
  const mission=deck[session.index];
  const collected=useMemo(()=>new Set<string>(deck.slice(0,total).map(item=>item.id)),[deck,total]);

  useEffect(()=>{
    let record:RecordState|null=null;
    try{
      if(storageKey)record=engine.readRecord(window.localStorage.getItem(storageKey),deck);
      setPersistent(!!storageKey);
    }catch{setPersistent(false);}
    written.current=record?.completed??0;
    setSession(engine.newSession(deck,written.current));
    setReviewId(undefined);
    setLoadedScope(scope);
  },[scope]);
  useEffect(()=>{
    if(!hydrated||total<=written.current)return;
    written.current=total;
    try{
      if(storageKey){
        const old=engine.readRecord(window.localStorage.getItem(storageKey),deck);
        window.localStorage.setItem(storageKey,JSON.stringify(engine.updateRecord(old,deck,session)));
      }
    }catch{setPersistent(false);}
  },[hydrated,total,storageKey,deckSignature]);
  useEffect(()=>{if(hydrated)heading.current?.focus({preventScroll:true});},[hydrated,session.index]);

  function pick(id:string){
    if(collected.has(id)){setReviewId(id);return;}
    if(session.phase!=='locate')return;
    setReviewId(undefined);
    setSession(previous=>engine.selectPin(deck,previous,id));
  }
  const reviewed=reviewId?sites.find(site=>site.id===reviewId):undefined;
  const activeSite=mission&&(session.phase==='evidence'||session.phase==='collected')?mission.site:undefined;
  const card=reviewed??activeSite;
  if(!deck.length)return <p>此案例暂无适合收集的地理参照，仍可在案例演示中查看课堂地图。</p>;
  if(!hydrated)return <div role="status" className={s.loading}>正在读取本机探索档案…</div>;
  return <section className={s.exploration} aria-label="地理参照核对">
    <header className={s.header}>
      <div><span>{caseName} · v{caseVersion}</span><h2 ref={heading} tabIndex={-1}>{session.phase==='complete'?'地理参照已核对':'地理参照核对'}</h2></div>
      <span className={s.count}><TrophyOutlined/> {total}/{deck.length} 档案</span>
    </header>
    <Progress percent={Math.round(total*100/deck.length)} showInfo={false} strokeColor="#158f76"/>
    <div className={s.workspace}>
      <AtlasMap sites={sites} collected={collected} wrong={session.wrongPins}
        located={session.phase==='evidence'?mission?.id:undefined} canLocate={session.phase==='locate'} onPick={pick} mapReady={mapReady} imagery={imagery} attribution={attribution}/>
      <section className={s.task} aria-label="当前探索任务">
        {session.phase==='complete'?<>
          <div className={s.complete}><TrophyOutlined/><strong>地理参照核对完成</strong><span>已核对全部课堂地图参照。</span></div>
          <Button type="primary" icon={<ReloadOutlined/>} onClick={()=>{setReviewId(undefined);setSession(engine.newSession(deck));}}>再次核对</Button>
        </>:mission&&<>
          <span className={s.taskLabel}><EnvironmentOutlined/> 地标任务 {session.index+1}/{deck.length}</span>
          {session.phase==='locate'?<>
            <h3>{mission.prompt}</h3>
            <p>点击地图编号，或使用下方坐标列表定位。</p>
            {session.wrongPins.length>0&&<p className={s.feedback} role="status">这个标记不符合当前方位条件，试试其他地标。</p>}
            <Button icon={<BulbOutlined/>} disabled={session.hint} onClick={()=>setSession(previous=>engine.showHint(previous))}>地理提示</Button>
            {session.hint&&<p className={s.hint} role="status">{mission.hint}</p>}
          </>:<>
            <h3><CheckCircleFilled/> 已定位 {mission.site.name}</h3>
            <p>{mission.evidence.prompt}</p>
            <div className={s.choices} role="group" aria-label="证据核对选项">
              {mission.evidence.choices.map(choice=><button key={choice.id} type="button"
                disabled={session.phase==='collected'||session.wrongEvidence.includes(choice.id)}
                data-state={session.phase==='collected'&&choice.id===mission.evidence.correct?'correct':session.wrongEvidence.includes(choice.id)?'wrong':'pending'}
                onClick={()=>setSession(previous=>engine.answerEvidence(deck,previous,choice.id))}>{choice.label}</button>)}
            </div>
            {session.phase==='evidence'&&session.wrongEvidence.length>0&&<p className={s.feedback} role="status">尚不能依据这项资料得出该结论，再核对一下。</p>}
            {session.phase==='collected'&&<>
              <div className={s.success} role="status"><strong><CheckCircleFilled/> 参照已核对</strong><span>{mission.evidence.explanation}</span></div>
              <Button type="primary" icon={<ArrowRightOutlined/>} onClick={()=>{setReviewId(undefined);setSession(previous=>engine.advance(deck,previous));}}>
                {session.index===deck.length-1?'完成核对':'下一条地理参照'}</Button>
            </>}
          </>}
        </>}
      </section>
    </div>
    {card&&<section className={s.evidenceCard} aria-label="地理参照档案">
      <div><FileSearchOutlined/><strong>{card.name}</strong><span>{card.kind}</span>
        {reviewed&&<Button size="small" type="text" onClick={()=>setReviewId(undefined)}>关闭回看</Button>}</div>
      <p>{formatCoordinate(card.coordinate)} · {card.note}</p>
      <div><a href={card.source} target="_blank" rel="noreferrer">地理参照来源</a><a href={card.evidenceSource} target="_blank" rel="noreferrer">案例资料</a></div>
    </section>}
    <p className={s.note}>地理参照不代表实际事故源点、采样点、污染范围或历史路线。探索不计入正式实训成绩。{persistent?'已收集档案保存在本机，关闭后可继续。':'本机存储不可用，仅保留本次探索。'}</p>
  </section>;
}
