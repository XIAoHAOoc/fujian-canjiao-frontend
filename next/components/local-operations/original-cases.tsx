import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Empty, Image, Input, Modal, Select, Space, Spin, Tag, Typography, Popconfirm, message } from 'antd';
import { SearchOutlined, LeftOutlined, RightOutlined, CheckCircleOutlined, ReloadOutlined, ReadOutlined } from '@ant-design/icons';
import Script from 'next/script';
import { classroomBasePath } from './classroom-config';
import { returnToStudentLab } from './role-routes';
import { useRouter } from 'next/router';
import { useLoad, stamp } from './common';
import {TeachingImage} from './media-input';
import MapPhotoPlayer,{casePhotoSource} from './map-photo-player';
import {placeCasePhotoCards,separateCasePhotoMarkers,PhotoCardPlacement,PhotoMarkerPlacement} from './case-photo-layout';
import {CaseIntro,CaseMapLegend,CaseResponseExercise,CaseStepNarration,CaseSupplyPicker,drawCaseGeometry,sceneActionGeometry} from './case-playback';
import original from '../mo-ni-fang-zhen/jiao-xue/index.module.css';
import s from '../../styles/original-cases.module.css';
const {sceneMapPoints,sceneSupplies}=require('../../../local/case-photo-points.cjs');
const {caseMapViewport,rangesFollowNarration}=require('../../../local/case-map-geometry.cjs');
type PhotoPoint={key:string;coordinate:[number,number];actions:any[];photos:{path:string;caption:string}[]};

function CaseGallery({api,photos,label}:any){
  if(!photos.length)return null;
  return <section aria-label={label}><Typography.Text type="secondary">{photos.length} 张图片，点击可放大查看</Typography.Text>
    <div className={s.actionImages}><Image.PreviewGroup>{photos.map(({path,caption})=><TeachingImage key={path} api={api}
      src={casePhotoSource(path)} alt={caption} loading="lazy" zoom/>)}</Image.PreviewGroup></div>
  </section>;
}

function actionPhotos(item:any){
  if(!item)return [];
  const paths=[item.effectImage,...['actionImageA','actionImageB','actionImageC','actionImageD'].flatMap(key=>item[key]||[])];
  return [...new Set<string>(paths.filter(path=>typeof path==='string'&&path.startsWith('/')))].map((path,index)=>({
    path,caption:`${item.eventAction} · ${index===0&&item.effectImage?'主图':`图片 ${index+1}`}`
  }));
}

function stageImageCandidates(stage:any){
  const attached=['actionImageA','actionImageB','actionImageC','actionImageD'].flatMap(key=>stage.actions.flatMap(action=>Array.isArray(action?.[key])?action[key]:[]));
  const effect=stage.actions.map(action=>action?.effectImage).filter(Boolean);
  return [...new Set([...attached,...effect].filter(path=>typeof path==='string'&&path.startsWith('/')))];
}

function sceneMapView(map,m,host,panel,points:PhotoPoint[],extents:any[]){
  const extent=new m.Extent();
  for(const {coordinate:[x,y]} of points)extent._combine(new m.Extent(x,y,x,y));
  for(const bounds of extents)if(bounds)extent._combine(bounds);
  if(!extent.isValid())return;
  const area=host.getBoundingClientRect(),overlay=panel?.getBoundingClientRect();
  const {left,top,right,bottom}=caseMapViewport(area.width,area.height,overlay&&{left:overlay.left-area.left,top:overlay.top-area.top});
  const single=extent.getWidth()===0&&extent.getHeight()===0;
  const sw=new m.Coordinate(extent.xmin,extent.ymin),ne=new m.Coordinate(extent.xmax,extent.ymax);
  const baseZoom=single?17:Math.max(8,Math.min(17,map.getFitZoom(extent,true)));
  const a=map.coordToPoint(sw,baseZoom),b=map.coordToPoint(ne,baseZoom);
  const scale=Math.min(1,(right-left)*.84/Math.max(1,Math.abs(b.x-a.x)),(bottom-top)*.84/Math.max(1,Math.abs(b.y-a.y)));
  const zoom=single||scale===1?baseZoom:Math.max(8,map.getZoomForScale(scale,baseZoom,true));
  const first=map.coordToPoint(sw,zoom),last=map.coordToPoint(ne,zoom);
  const center=map.pointToCoord(new m.Point((first.x+last.x+area.width-right-left)/2,(first.y+last.y+area.height-bottom-top)/2),zoom);
  return {center:center.toArray(),zoom,pitch:0,bearing:0};
}

export default function OriginalCases(props: any) {
  const {query} = useRouter();
  const linked = props.active==='cases' && props.user?.role==='student' && typeof query.demo==='string' &&
    typeof query.event==='string' && typeof query.experiment==='string'
    ? {event:query.event,experiment:query.experiment} : undefined;
  return <CasePlayer {...props} key={linked ? `${linked.event}:${linked.experiment}` : 'library'} linked={linked}/>;
}

function CasePlayer({ api: request, active, onChange, user, linked }: any) {
  const fromExperiment = !!linked;
  const demoPath = linked ? `/ops/teaching/diffusion/${encodeURIComponent(linked.experiment)}/demo` : '';
  const context = linked ? `?eventId=${encodeURIComponent(linked.event)}` : '';
  const api = useCallback((url:string,options?:any)=>demoPath && url.startsWith('/ops/media/')
    ? request(`${demoPath}/media/${url.slice('/ops/media/'.length)}${context}`,options) : request(url,options),[request,demoPath,context]);
  const returnToLab = () => returnToStudentLab(linked,()=>onChange('student-diffusion',{...linked,labSection:'case'}),'case');
  const [notice, noticeHolder] = message.useMessage();
  const base = classroomBasePath, [libraryId, setSelectedId] = useState(1), [search, setSearch] = useState(''), [mode, setMode] = useState(fromExperiment ? 'detail' : 'list'), [action, setAction] = useState<any>(null);
  const [revision, refresh] = useState(0), library = useLoad(api, fromExperiment ? null : '/ops/cases', revision), settings = useLoad(api, '/ops/presentation', revision);
  const cases = library.data || [], latestSelected = cases.find(c => c.eventId === libraryId);
  const progressUrl = fromExperiment ? demoPath+context : latestSelected ? `/ops/cases/${libraryId}/progress` : null;
  const progressState = useLoad(api,progressUrl,revision);
  const [progress, setProgress] = useState<any>(null), [saving, setSaving] = useState(false), [saveError, setSaveError] = useState('');
  const [step,setStep]=useState(0),[replay,setReplay]=useState(0),stepHeading=useRef<HTMLHeadingElement>(null);
  const saveLock=useRef(false);
  const selectedId = fromExperiment ? progress?.caseId : libraryId;
  const selected = fromExperiment ? progress?.definition : latestSelected &&
    (progress?.caseId===selectedId&&progress.definition ? {...latestSelected,...progress.definition} : latestSelected);
  useEffect(()=>{if(library.data&&!cases.some(c=>c.eventId===libraryId)){setSelectedId(cases[0]?.eventId||0);setMode('list');}},[library.data]);
  const [stageFilter, setStageFilter] = useState<string>('all'), [cardSearch, setCardSearch] = useState(''), [card, setCard] = useState<any>(null);
  const extraCards = useLoad(api, active === 'info' ? '/ops/records?kind=fzjx-teaching-information-card' : null, revision);
  const [mappedActions, setMappedActions] = useState<any[]>([]);
  const [photoKey,setPhotoKey]=useState('');
  const [closedPhotos,setClosedPhotos]=useState<{scene:string;keys:Set<string>}|null>(null);
  const [photoPauses,setPhotoPauses]=useState<{scene:string;points:Map<string,boolean>}|null>(null);
  const [reduceMotion,setReduceMotion]=useState(false);
  const locateStep=useRef<((animate:boolean)=>void)|null>(null);
  const rangePlayer=useRef<{scene:string;reveal:()=>void}|null>(null);
  const revealedScene=useRef('');
  const [photoLayout,setPhotoLayout]=useState<{scene:string;cards:PhotoCardPlacement[];markers:PhotoMarkerPlacement[]}|null>(null);
  const photoButtons=useRef(new Map<string,HTMLButtonElement>());
  const [mapReady, setMapReady] = useState(false), [mapState, setMapState] = useState('loading'), [retry, setRetry] = useState(0), mapRef = useRef<any>(null), host = useRef<HTMLDivElement>(null), layerRef = useRef<any>(null);
  const progressMatches = !!progress && progress.caseId === selectedId;
  const progressReady = progressMatches && !progressState.loading && !progressState.error;
  const stage = progressMatches ? progress.stage : 0, completed: string[] = progressMatches ? progress.completedActions : [];
  useEffect(() => { setProgress(progressState.data); setSaveError(''); }, [progressState.data]);
  useEffect(() => { if ((window as any).maptalks) setMapReady(true); }, []);
  useEffect(()=>{
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion=()=>setReduceMotion(motion.matches);
    syncMotion();
    motion.addEventListener('change',syncMotion);
    return ()=>motion.removeEventListener('change',syncMotion);
  },[]);
  useEffect(() => {
    if (!mapReady || !settings.data || !host.current) return;
    const m = (window as any).maptalks; let live = true, loaded = false;
    const tileUrl = settings.data.mapTileUrl;
    const imagery = tileUrl ? new m.TileLayer('imagery', { urlTemplate: tileUrl, crossOrigin: 'Anonymous', attribution: false }) : null;
    const map = new m.Map(host.current, { center: [119.30845466, 26.02760201], zoom: 16, minZoom: 8, maxZoom: 18, baseLayer: imagery, attribution: false });
    mapRef.current = map; layerRef.current = new m.VectorLayer('case-actions').addTo(map); setMapState(imagery ? 'loading' : 'unavailable');
    imagery?.on('tileload', () => { loaded = true; if (live) setMapState('loaded'); });
    const timer = imagery ? setTimeout(() => { if (live && !loaded) setMapState('unavailable'); }, 10000) : undefined;
    const observer = new ResizeObserver(() => map.checkSize()); observer.observe(host.current);
    return () => { live = false; observer.disconnect(); clearTimeout(timer); layerRef.current = null; mapRef.current = null; map.remove(); };
  }, [mapReady, settings.data, retry]);
  const scene = selected?.stages[stage], actions = scene?.actions || [];
  const stageImages=useMemo(()=>{
    const candidates=(selected?.stages||[]).map(stageImageCandidates),used=new Set<string>(),chosen:string[] = [];
    candidates.forEach(list=>{const image=list.find(path=>!used.has(path));if(image){chosen.push(image);used.add(image);}else chosen.push('');});
    const all=candidates.flat();
    return chosen.map((image,index)=>{
      if(image)return image;
      const fallback=all.find(path=>!used.has(path));
      if(fallback){used.add(fallback);return fallback;}
      return `${base}/jiao-xue/6幕/${selected?.stages[index]?.name}.jpg`;
    });
  },[selected,base]);
  const introImage=stageImages[stage]||`${base}/jiao-xue/6幕/${scene?.name}.jpg`;
  const currentAction=actions[step];
  const supplies=useMemo<{path:string;label:string}[]>(()=>sceneSupplies(currentAction),[currentAction]);
  const stepPhotos=useMemo(()=>actionPhotos(currentAction).filter(({path})=>!supplies.some(item=>item.path===path)),[currentAction,supplies]);
  const mapPoints=useMemo<PhotoPoint[]>(()=>sceneMapPoints(currentAction?[currentAction]:[]),[currentAction]);
  const geometry=useMemo(()=>sceneActionGeometry(currentAction),[currentAction]);
  const photoPoints=useMemo(()=>mapPoints.filter(point=>point.photos.length>0),[mapPoints]);
  const sceneKey=`${selectedId}:${stage}:${step}:${replay}:${progress?.caseVersion||latestSelected?.definitionVersion||0}`;
  const waitForRanges=geometry.circles.length>0&&rangesFollowNarration(currentAction?.eventAction);
  const hasMapTarget=mapPoints.length>0||geometry.circles.length>0||geometry.routes.length>0||geometry.points.length>0;
  const onNarrationRevealed=useCallback(()=>{
    revealedScene.current=sceneKey;
    if(rangePlayer.current?.scene===sceneKey)rangePlayer.current.reveal();
  },[sceneKey]);
  const shownPhoto=mode==='scene'?photoPoints.find(point=>point.key===photoKey):null;
  const isPhotoOpen=(key:string)=>closedPhotos?.scene!==sceneKey||!closedPhotos.keys.has(key);
  const togglePhoto=(key:string)=>setClosedPhotos(previous=>{
    const keys=new Set(previous?.scene===sceneKey?previous.keys:[]);
    if(keys.has(key))keys.delete(key);else keys.add(key);
    return {scene:sceneKey,keys};
  });
  const layout=mode==='scene'&&photoLayout?.scene===sceneKey?photoLayout:null;
  const placements=layout?.cards||[];
  const placedKeys=new Set(placements.map(card=>card.key));
  useEffect(()=>{setPhotoKey('');setMappedActions([]);setClosedPhotos(null);setPhotoPauses(null);},[sceneKey,mode]);
  useEffect(()=>{
    if(mode!=='scene')return;
    const heading=stepHeading.current;
    heading?.closest('section')?.scrollTo({top:0});
    heading?.focus({preventScroll:true});
  },[mode,sceneKey]);
  useEffect(() => {
    const map=mapRef.current,layer=layerRef.current,container=host.current;
    if(!map||!layer||!container)return;
    layer.clear();
    if (mode !== 'scene' || active !== 'cases') {
      setPhotoLayout(null);
      map.setCenterAndZoom([119.30845466, 26.02760201],16);
      return;
    }
    const m=(window as any).maptalks,photoMarkers=[],buttons=new Map<string,HTMLButtonElement>();
    const delayRanges=waitForRanges&&!reduceMotion&&revealedScene.current!==sceneKey;
    const {extents,play,revealRanges,stop}=drawCaseGeometry(m,layer,geometry,base,currentAction?.eventAction||'',delayRanges);
    const rangeController={scene:sceneKey,reveal:()=>revealRanges(!reduceMotion)};
    rangePlayer.current=rangeController;
    for(const point of mapPoints){
      if(point.photos.length){
        const number=photoMarkers.length+1,anchor=document.createElement('div'),button=document.createElement('button');
        button.type='button';
        button.className=s.photoMarker;
        button.textContent=`图 ${number}`;
        button.title=`轮播照片点 ${number} · ${point.photos.length} 张`;
        button.setAttribute('aria-pressed','true');
        button.addEventListener('click',()=>togglePhoto(point.key));
        buttons.set(point.key,button);
        anchor.className=s.photoMarkerAnchor;
        anchor.append(button);
        photoMarkers.push(new m.ui.UIMarker(point.coordinate,{content:anchor,eventsPropagation:false,autoPan:false,verticalAlignment:'middle',horizontalAlignment:'middle'}).addTo(map));
        continue;
      }
      const group=point.actions;
      const marker=new m.Marker(point.coordinate,{symbol:{markerType:'ellipse',markerFill:'#00c8e7',markerLineColor:'#efffff',markerLineWidth:2,markerWidth:34,markerHeight:34,textName:group.length>1?`${group.length}项`:'1',textFill:'#001c28',textSize:12,textWeight:'bold'}});
      marker.on('click',()=>group.length===1?setAction(group[0]):setMappedActions(group));
      marker.addTo(layer);
    }
    photoButtons.current=buttons;
    const panel=stepHeading.current?.closest('section');
    let layoutFrame=0;
    const layoutPhotos=()=>{
      layoutFrame=0;
      const area=container.getBoundingClientRect(),overlay=panel?.getBoundingClientRect();
      const width=overlay?overlay.left-area.left-18:0;
      const photoPixels=photoPoints.map(({key,coordinate})=>{
        const point=map.coordToContainerPoint(new m.Coordinate(coordinate));
        return {key,x:point.x,y:point.y};
      });
      const markers=separateCasePhotoMarkers(photoPixels);
      for(const marker of markers){
        const button=buttons.get(marker.key);
        if(button)button.style.transform=`translate(${marker.dx}px, ${marker.dy}px)`;
      }
      const cards=placeCasePhotoCards(markers,{x:12,y:106,width:width-12,height:area.height-142});
      const next={scene:sceneKey,cards,markers};
      setPhotoLayout(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
    };
    const scheduleLayout=()=>{if(photoPoints.length&&!layoutFrame)layoutFrame=window.requestAnimationFrame(layoutPhotos);};
    let camera;
    const stopCamera=()=>{
      if(camera?.playState==='running'&&!map.isRemoved())map._stopAnim(camera);
      camera=null;
    };
    const frame=(animate:boolean)=>{
      stopCamera();
      const view=sceneMapView(map,m,container,panel,mapPoints,extents);
      if(view){
        if(animate&&!reduceMotion)camera=map.animateTo(view,{duration:geometry.routes.length?2000:1000,easing:'out'});
        else map.setView(view);
      }
      scheduleLayout();
    };
    locateStep.current=frame;
    const mapEvents='moving zooming moveend zoomend animating resize';
    map.on(mapEvents,scheduleLayout);
    frame(true);
    if(!reduceMotion)play();
    let size=`${container.clientWidth}:${container.clientHeight}`;
    const sizeObserver=new ResizeObserver(()=>{
      const nextSize=`${container.clientWidth}:${container.clientHeight}`;
      if(nextSize===size)return;
      size=nextSize;
      frame(false);
    });
    sizeObserver.observe(container);
    return ()=>{
      sizeObserver.disconnect();
      map.off(mapEvents,scheduleLayout);
      if(layoutFrame)window.cancelAnimationFrame(layoutFrame);
      stopCamera();
      stop();
      if(locateStep.current===frame)locateStep.current=null;
      if(rangePlayer.current===rangeController)rangePlayer.current=null;
      photoMarkers.forEach(marker=>marker.remove());
      photoButtons.current.clear();
    };
  }, [mapPoints,photoPoints,geometry,currentAction,active,mode,mapReady,settings.data,retry,sceneKey,base,reduceMotion,waitForRanges]);
  useEffect(()=>{
    for(const [key,button] of photoButtons.current)button.setAttribute('aria-pressed',String(isPhotoOpen(key)));
  },[closedPhotos,sceneKey,photoLayout]);
  const saveProgress = async (nextStage: number, completedActions = completed, resumeActionId?: string | null) => {
    if (!progressReady || saveLock.current) return;
    saveLock.current=true;
    setSaving(true); setSaveError('');
    try {
      const saved = await api(progressUrl,{method:'PUT',body:{
        stage:nextStage,completedActions,resumeActionId,version:progress.version,caseId:progress.caseId,caseVersion:progress.caseVersion
      }});
      setProgress({...saved,definition:saved.caseId===progress.caseId && saved.caseVersion===progress.caseVersion ? progress.definition : saved.definition});
      return true;
    }
    catch (e: any) { setSaveError(e.message); return false; } finally { saveLock.current=false; setSaving(false); }
  };
  const openStage=async (index:number)=>{
    if(!progressReady||saveLock.current)return;
    if((stage!==index||!progress.version)&&!await saveProgress(index))return;
    setStep(0);setAction(null);setCard(null);setMode('intro');
  };
  const backToOverview=()=>{setAction(null);setCard(null);setMode('overview');};
  const finishStage=async()=>{
    if(!progressReady||saving)return;
    const lastStage=stage>=selected.stages.length-1;
    const nextStage=lastStage?stage:stage+1;
    const finishedActions=[...new Set([...completed,...actions.map(item=>item.id)])];
    const saved=await saveProgress(nextStage,finishedActions,lastStage?null:undefined);
    if(!saved)return;
    setStep(0);setAction(null);setCard(null);setReplay(value=>value+1);
    if(lastStage){
      setMode('overview');
      notice.success('全部幕次演示完成！');
    }else{
      setMode('intro');
      notice.success(`第${stage+1}幕已完成，进入第${nextStage+1}幕`);
    }
  };
  const goToStep=async(index:number)=>{
    const id=actions[index]?.id;
    if(!progressReady||saveLock.current||!id)return;
    if(progress.resumeActionId!==id&&!await saveProgress(stage,completed,id))return;
    setAction(null);setCard(null);setStep(index);setReplay(value=>value+1);setMode('scene');
  };
  const resumeIndex=actions.findIndex(item=>item.id===progress?.resumeActionId);
  const sourceError = fromExperiment ? progressState.error : library.error;
  const startPlayback = () => {
    if (resumeIndex>=0) void goToStep(resumeIndex);
    else setMode(fromExperiment && progress?.updatedAt ? 'intro' : 'overview');
  };
  const choose = item => { setSelectedId(item.eventId); setAction(null); setCard(null); setMode('detail'); setSaveError(''); };
  const list = cases.filter(c => c.eventName.includes(search.trim()));
  const builtInCards = (selected?.stages || []).flatMap((st, index) => st.actions.filter(a => a.infoName && a.infoContent).map(a => ({ ...a, stage: index, stageName: st.name, source: '原项目内置案例资料' })));
  const localCards = (extraCards.data || []).filter(r => !r.archived && r.data.cardValue && (r.data._provenance?.importedOriginalCatalog ? r.data.eventId === selectedId : (r.data.eventId == null || r.data.eventId === selectedId))).map(r => { const index = selected?.stages.findIndex(st => st.name === r.data.eventLink) ?? -1; return { id: `record:${r.id}`, infoName: r.data.cardTitle || r.title, infoContent: r.data.cardValue, stage: index, stageName: index >= 0 ? selected.stages[index].name : '补充资料', eventAction: r.data.eventAction || '教学信息', readOnly: true, source: r.published ? '本地发布资料' : '我的未发布资料' }; });
  const cards = [...builtInCards, ...localCards].filter(a => (stageFilter === 'all' || String(a.stage) === stageFilter) && `${a.infoName} ${a.infoContent}`.includes(cardSearch.trim())).filter((a,i,all)=>all.findIndex(x=>x.stage===a.stage&&x.infoName===a.infoName&&String(x.infoContent).replace(/\s/g,'')===String(a.infoContent).replace(/\s/g,''))===i);
  const totalActions = selected?.stages.reduce((n, st) => n + st.actions.length, 0) || 0;
  const playbackMode=['overview','intro','scene'].includes(mode);
  const renderPlayer=(point:PhotoPoint,index:number)=><MapPhotoPlayer key={`${sceneKey}:${point.key}`} api={api} number={index+1}
    photos={point.photos} paused={(photoPauses?.scene===sceneKey?photoPauses.points.get(point.key):undefined)??reduceMotion}
    obscured={!!(shownPhoto||action||card||mappedActions.length)} onPause={paused=>setPhotoPauses(previous=>{
      const points=new Map(previous?.scene===sceneKey?previous.points:[]);
      points.set(point.key,paused);
      return {scene:sceneKey,points};
    })} onClose={()=>togglePhoto(point.key)} onGallery={()=>setPhotoKey(point.key)}/>;
  return <div className={s.viewport}>
    {noticeHolder}
    {fromExperiment && <Button className={s.returnToLab} onClick={returnToLab}>返回扩散实验</Button>}
    <Script src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive" onLoad={() => setMapReady(true)} onError={() => setMapState('unavailable')} />
    <div className={s.map} ref={host} aria-label="卫星地图底图" />
    {layout&&<div className={s.photoOverlay} aria-label="地图上的照片轮播">
      <svg aria-hidden="true">
        {layout.markers.filter(({dx,dy})=>dx||dy).map(({key,x,y,dx,dy})=><g key={key}>
          <line x1={x-dx} y1={y-dy} x2={x} y2={y}/><circle cx={x-dx} cy={y-dy} r={2} fill="#ffdb7c"/>
        </g>)}
        {placements.filter(card=>isPhotoOpen(card.key)).map(({key,x,y,width,height,anchorX,anchorY})=><line key={key}
          x1={anchorX} y1={anchorY} x2={Math.max(x,Math.min(x+width,anchorX))} y2={Math.max(y,Math.min(y+height,anchorY))}/>)}
      </svg>
      {photoPoints.map((point,index)=>{
        const placement=placements.find(card=>card.key===point.key);
        if(!placement||!isPhotoOpen(point.key))return null;
        return <div key={point.key} className={s.mapPhotoCard} style={{left:placement.x,top:placement.y,width:placement.width,height:placement.height}}>
          {renderPlayer(point,index)}
        </div>;
      })}
    </div>}
    {mapState !== 'loaded' && <div className={s.mapNotice} role="status">{mapState === 'loading' && !settings.error ? <><Spin size="small" /> 正在加载原项目卫星底图…</> : <><span>卫星底图服务暂不可用。案例内容可离线查看。</span><Button size="small" onClick={() => { setRetry(r => r + 1); refresh(r => r + 1); }}>重试底图</Button></>}</div>}
    <div className={s.attribution}>底图：{settings.data?.mapAttribution || '原项目天地图影像服务'} · 原始案例坐标仅供教学</div>
    {sourceError ? <div className={s.infoPanel}><Alert type="error" message={sourceError} /><Button onClick={() => refresh(r => r + 1)}>重新加载案例</Button></div> : !selected ? <div className={s.infoPanel}>{fromExperiment||library.loading?<Spin/>:<Empty description="暂无可学习的已发布案例"/>}{user?.role!=='student'&&<Button onClick={()=>onChange('info')}>创建或维护案例</Button>}</div> : active === 'info' ? <section className={s.cardsPanel} aria-label="教学信息卡资料">
      <div className={s.cardsHeader}><div><h2>教学信息卡</h2><span>内置与本地资料 · 当前筛选 {cards.length} 张</span></div><Button onClick={() => onChange('records', { kind: 'fzjx-teaching-information-card' })}>维护教学资料</Button></div>
      <div className={s.cardFilters}><Select aria-label="信息卡案例" value={selectedId} disabled={saving} onChange={value => { setSelectedId(value); setCard(null); }} options={cases.map(c => ({ value: c.eventId, label: c.eventName }))} /><Select aria-label="信息卡环节" value={stageFilter} onChange={setStageFilter} options={[{ value: 'all', label: '全部环节' }, ...selected.stages.map((st, i) => ({ value: String(i), label: st.name }))]} /><Input aria-label="信息卡关键词" prefix={<SearchOutlined />} placeholder="搜索标题或正文" allowClear value={cardSearch} onChange={e => setCardSearch(e.target.value)} /></div>
      {extraCards.error && <Alert type="error" message={`补充信息卡加载失败：${extraCards.error}`} action={<Button onClick={() => refresh(r => r + 1)}>重试</Button>} />}<div className={s.cardsGrid}>{cards.length ? cards.map(c => <button key={c.id} className={s.knowledgeCard} onClick={() => setCard(c)}><span>{c.stageName} / {c.eventAction}</span><h3>{c.infoName}</h3><p>{c.infoContent}</p><em>查看完整信息卡 <RightOutlined /></em></button>) : <Empty description="当前条件下没有内置信息卡" />}</div>
      <p className={s.sourceNote}>内置信息卡取自原文件；补充资料由本地账号维护，详情中标明来源。自学阅读记录与课程成绩分别保存。</p>
    </section> : <>
      {!fromExperiment&&progressReady&&progress.caseVersion!==progress.latestVersion&&<Alert style={{position:'absolute',left:24,top:60,zIndex:5,maxWidth:700}} type="info" message={`正在使用学习版本v${progress.caseVersion}，已有新版v${progress.latestVersion}。`} action={<Popconfirm title="切换最新版会重置本案例的自学记录，确认切换？" onConfirm={async()=>{try{const p=await api(`/ops/cases/${selectedId}/progress/latest`,{method:'POST',body:{version:progress.version}});setProgress(p);setStep(0);setAction(null);setCard(null);if(playbackMode)setMode('overview');}catch(e:any){setSaveError(e.message);}}}><Button disabled={saving}>切换最新版</Button></Popconfirm>}/>}
      <div className={s.caseHeading}>{selected.eventName}</div>
      {mode === 'list' && <section className={`${original['event-list']} ${s.eventList}`} aria-label="案例事件列表"><h2 className={s.panelTitle}>事件列表</h2>{user?.role!=='student'&&<Button onClick={()=>onChange('info')}>案例与信息卡管理</Button>}<Input aria-label="事件关键词" placeholder="请输入事件关键词" prefix={<SearchOutlined />} value={search} onChange={e => setSearch(e.target.value)} allowClear className={s.search} /><div className={original['event-list-items']}>{list.length ? list.map(item => <button key={item.eventId} className={`${original[item.eventId === selectedId ? 'event-list-item-active' : 'event-list-item']} ${s.caseItem}`} onClick={() => choose(item)}><span>{String(cases.indexOf(item) + 1).padStart(2, '0')}</span>{item.eventName}</button>) : <Empty description="没有匹配的本地案例" />}</div></section>}
      {mode === 'detail' && <section className={`${original['event-detail']} ${s.detail}`} aria-label="案例事件信息"><h2 className={s.panelTitle}>事件信息</h2><dl>{[['时间', selected.eventTime], ['事故位置', selected.eventLocation], ['事件背景', selected.eventBackground], ['造成后果', selected.consequence]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{selected.sourceNote && <p className={s.sourceNote}>{selected.sourceNote}</p>}<p>{progressReady ? <>自学进度：已读 {completed.length} / {totalActions} 个动作{progress?.updatedAt && ` · 上次保存 ${stamp(progress.updatedAt)}`}</> : '正在加载学习记录…'}</p>
        {fromExperiment&&<p>教师发布的演示版本 v{progress.caseVersion}</p>}
        {progressReady&&(resumeIndex>=0 || fromExperiment&&progress.updatedAt)&&<p>上次停留在第 {stage+1} 幕 {scene.name}{resumeIndex>=0&&` · ${actions[resumeIndex].eventAction}`}</p>}
        {progressState.error && <Alert type="error" message={progressState.error} action={<Button onClick={() => refresh(r => r + 1)}>重试</Button>} />}
        <Space wrap className={s.actions}>{!fromExperiment&&<Button onClick={() => setMode('list')}>返回</Button>}{progressReady&&(resumeIndex>=0||fromExperiment&&progress.updatedAt)&&<Button onClick={()=>setMode('overview')}>查看六幕目录</Button>}<Button type="primary" disabled={!progressReady} onClick={startPlayback}>{progress?.updatedAt ? '继续演示' : '开始演示'}</Button></Space></section>}
      {playbackMode && <div className={`${s.demonstration} ${mode==='scene'?s.stepMode:s.overviewMode}`}>
        <div className={s.sceneTools}><Space wrap>{mode==='overview'?<Button icon={<LeftOutlined />} onClick={()=>setMode(fromExperiment?'detail':'list')} disabled={saving}>{fromExperiment?'返回案例信息':'退出事件'}</Button>:mode==='scene'?<Button icon={<LeftOutlined />} onClick={backToOverview} disabled={saving}>返回六幕目录</Button>:null}</Space><span>自学已读 {completed.length}/{totalActions} · {saving ? '正在保存…' : progress?.updatedAt ? '记录已保存' : '尚无学习记录'}</span></div>
        {(saveError || progressState.error) && <Alert type="error" message={saveError || progressState.error} action={<Button onClick={() => refresh(r => r + 1)}>刷新记录</Button>} />}
        {mode==='overview'&&<section className={s.overviewPanel} aria-label="案例六幕目录">
          <h2 className={s.panelTitle}>选择一幕开始演示</h2><p>先读情景说明，再跟随动作逐步查看。可重复播放任意一幕。</p>
          <nav className={s.sceneNav} aria-label="案例六幕">{selected.stages.map((st,i)=>{
            const read=st.actions.filter(a=>completed.includes(a.id)).length;
            return <button key={st.key} disabled={!progressReady||saving} className={progress?.updatedAt&&stage===i?s.stageActive:''} onClick={()=>void openStage(i)}>
              <TeachingImage api={api} src={casePhotoSource(stageImages[i]||`${base}/jiao-xue/6幕/${st.name}.jpg`)} alt=""/><strong>{i+1}. {st.name}</strong><small>{st.actions.length?`已读 ${read}/${st.actions.length} 步`:'仅情景说明'}{progress?.updatedAt&&stage===i?' · 上次学习':''}</small>
            </button>;
          })}</nav>
        </section>}
        {mode==='intro'&&<CaseIntro key={scene.key} api={api} title={`第 ${stage+1} 幕 · ${scene.name}`} description={scene.description||'原始文件未提供这一幕的说明。'} image={casePhotoSource(introImage)} hasActions={actions.length>0} reduceMotion={reduceMotion} busy={saving} onBack={backToOverview} onEnter={()=>actions.length?void goToStep(0):finishStage()}/>}
        {mode==='scene'&&currentAction&&<section className={s.scenePanel} aria-label="逐步演示">
          <header className={s.stepHeader}>
          <div className={s.stepMeta}><span className={s.playbackEyebrow}>第 {stage+1} 幕 · {scene.name}</span><span>动作 {step+1}/{actions.length}</span></div>
          <h2 className={s.panelTitle} tabIndex={-1} ref={stepHeading}>{currentAction.eventAction}</h2>
          <div className={s.stepControls}>
            <Space wrap>
              <Button icon={<LeftOutlined/>} disabled={saving} onClick={()=>step===0?backToOverview():goToStep(step-1)}>上一步</Button>
              <Button icon={<ReloadOutlined/>} disabled={saving} onClick={()=>setReplay(r=>r+1)}>重播</Button>
              <Button type="primary" disabled={saving} onClick={()=>step+1<actions.length?goToStep(step+1):void finishStage()}>{step+1<actions.length?'下一步':stage<selected.stages.length-1?'完成本幕，进入下一幕':'完成全部演示'}</Button>
            </Space>
            <Space wrap>
              <Button icon={<ReadOutlined/>} onClick={()=>setCard({...currentAction,stage,stageName:scene.name,source:selected.source})}>教学信息卡</Button>
              {hasMapTarget&&<Button disabled={!mapReady||!settings.data} onClick={()=>locateStep.current?.(true)}>定位本步地图</Button>}
              <Button disabled={!progressReady||saving||completed.includes(currentAction.id)} loading={saving} onClick={async()=>{if(await saveProgress(stage,[...completed,currentAction.id]))notice.success('已保存阅读记录');}}>{completed.includes(currentAction.id)?'已阅读':'标记为已阅读'}</Button>
            </Space>
          </div>
          </header>
          <CaseStepNarration key={sceneKey} text={currentAction.actionValue} reduceMotion={reduceMotion} waitForRanges={waitForRanges} onRevealed={onNarrationRevealed}/>
          {supplies.length>0&&<CaseSupplyPicker key={sceneKey} api={api} items={supplies} equipment={currentAction.eventAction.includes('设备')}/>}
          <CaseResponseExercise key={`response:${sceneKey}`} action={currentAction}/>
          <CaseMapLegend geometry={geometry}/>
          {photoPoints.map((point,index)=>!placedKeys.has(point.key)&&isPhotoOpen(point.key)?renderPlayer(point,index):null)}
          {photoPoints.length>0&&<details className={s.scenePhotos}>
            <summary>本步地图照片 · {photoPoints.length} 处</summary>
            {photoPoints.map((point,i)=><div key={point.key} className={s.photoListItem}>
              <button type="button" onClick={()=>setPhotoKey(point.key)}>
                <strong>照片点 {i+1} · {point.photos.length} 张</strong><span>{point.actions.map(a=>a.eventAction).join('、')}</span>
              </button>
              <button type="button" aria-label={`${isPhotoOpen(point.key)?'收起':'展开'}照片点 ${i+1}`} aria-pressed={isPhotoOpen(point.key)} onClick={()=>togglePhoto(point.key)}>
                {isPhotoOpen(point.key)?'收起轮播':'展开轮播'}
              </button>
            </div>)}
          </details>}
          {stepPhotos.length>0&&<details key={`${currentAction.id}:images`} className={s.stepDetails} open={!photoPoints.length&&!supplies.length}><summary>本步演示图片 · {stepPhotos.length} 张</summary><CaseGallery api={api} photos={stepPhotos} label="本步演示图片"/></details>}
          <details key={`${stage}:actions`} className={s.stepDetails}><summary>本幕动作目录</summary><div className={s.actionList}>{actions.map((a,i)=><button key={a.id} disabled={saving} aria-current={i===step?'step':undefined} onClick={()=>goToStep(i)}><span>{i+1}. {a.eventAction}</span>{completed.includes(a.id)?<CheckCircleOutlined aria-label="已阅读"/>:<RightOutlined/>}</button>)}</div></details>
          <Button type="link" onClick={()=>void openStage(stage)} disabled={saving}>重看幕前说明</Button>
        </section>}
      </div>}
    </>}
    <Modal open={mappedActions.length > 0} title="该位置的演示动作" footer={null} onCancel={() => setMappedActions([])}><Space direction="vertical" style={{ width: '100%' }}>{mappedActions.map(a => <Button block key={a.id} onClick={() => { setMappedActions([]); setAction(a); }}>{a.eventAction}</Button>)}</Space></Modal>
    <Modal open={!!shownPhoto} width={900} title={`地图照片点 ${photoPoints.indexOf(shownPhoto)+1}`} footer={null} onCancel={()=>setPhotoKey('')}>
      {shownPhoto&&<>
        <Typography.Paragraph>经度 {shownPhoto.coordinate[0]}，纬度 {shownPhoto.coordinate[1]}</Typography.Paragraph>
        <CaseGallery api={api} photos={shownPhoto.photos.map((photo,i)=>({...photo,caption:`${photo.caption} · 照片 ${i+1}`}))} label="地图点位照片"/>
        <Space wrap>关联动作：{shownPhoto.actions.map(a=><Button key={a.id} onClick={()=>{setPhotoKey('');setAction(a);}}>{a.eventAction}</Button>)}</Space>
      </>}
    </Modal>
    <Modal open={!!action} width={980} title={action?.eventAction} footer={<Space>{saveError && <Typography.Text type="danger">{saveError}</Typography.Text>}<Button onClick={() => setAction(null)}>关闭</Button><Button type="primary" loading={saving} disabled={!progressReady || completed.includes(action?.id)} onClick={async () => { if (await saveProgress(stage, [...completed, action.id])) notice.success('已保存阅读记录'); }}>{completed.includes(action?.id) ? '已阅读' : '标记为已阅读'}</Button></Space>} onCancel={() => setAction(null)}><Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>{action?.actionValue}</Typography.Paragraph><CaseGallery api={api} photos={actionPhotos(action)} label="案例动作图片"/>{action?.infoName && <Typography.Title level={5}>{action.infoName}</Typography.Title>}<Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>{action?.infoContent}</Typography.Paragraph></Modal>
    <Modal open={!!card} width={900} title={card?.infoName||'教学信息卡'} onCancel={() => setCard(null)} footer={<Space><Button onClick={() => setCard(null)}>关闭</Button>{card?.infoContent&&!card.readOnly&&<Button type="primary" disabled={!progressReady||saving||completed.includes(card.id)} loading={saving} onClick={async()=>{if(await saveProgress(stage,[...completed,card.id]))notice.success('已保存阅读记录');}}>{completed.includes(card.id)?'已阅读':'标记为已阅读'}</Button>}</Space>}><Tag color="cyan">{card?.stageName} / {card?.eventAction}</Tag>{card?.infoContent?<><Typography.Paragraph style={{whiteSpace:'pre-wrap',lineHeight:2,marginTop:20}}>{card.infoContent}</Typography.Paragraph><CaseGallery api={api} photos={actionPhotos(card)} label="案例动作图片"/><Typography.Text type="secondary">来源：{card.source}</Typography.Text></>:<Alert style={{marginTop:16}} type="info" message="本步暂无独立教学信息卡，可继续阅读演示说明。"/>}{saveError&&<Alert type="error" message={saveError} action={<Button onClick={()=>refresh(r=>r+1)}>刷新记录</Button>}/>}</Modal>
  </div>;
}
