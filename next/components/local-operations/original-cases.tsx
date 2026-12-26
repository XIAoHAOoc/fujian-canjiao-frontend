const {learningTime: stamp}=require('../../../local/case-learning.cjs');
const {caseDisplay} = require('../../../local/case-display.cjs');
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Empty, Image, Input, Modal, Select, Space, Spin, Tag, Typography, Popconfirm, message } from 'antd';
import { SearchOutlined, LeftOutlined, RightOutlined, ReloadOutlined, ReadOutlined, ApartmentOutlined, AlertOutlined, SafetyOutlined, TeamOutlined, CompassOutlined, ToolOutlined, LineChartOutlined, PlayCircleOutlined, BlockOutlined, TrophyOutlined } from '@ant-design/icons';
import Script from 'next/script';
import { classroomBasePath } from './classroom-config';
import { useRouter } from 'next/router';
import { useLoad } from './common';
import {TeachingImage} from './media-input';
import MapPhotoPlayer,{casePhotoSource} from './map-photo-player';
import CasePractice from './case-practice';
import CaseChallenge from './case-challenge';
import CaseExploration from './case-exploration';
import CaseStory from './case-story';
import SandboxEntry from './student-sandbox';
import { attachCoordinateGrid } from './case-coordinate-grid';
import { caseOrganizations } from './case-organization-data';
import {placeCasePhotoCards,separateCasePhotoMarkers,PhotoCardPlacement,PhotoMarkerPlacement} from './case-photo-layout';
import {CaseIntro,CaseMapLegend,CaseProtectionExercise,CaseResourceExercise,CaseResponseGuide,CaseResponseNote,CaseSourceControlExercise,CaseStepNarration,CaseSupplyGallery,CaseTextQuestion,MaskedCaseText,drawCaseGeometry,isProtectionExercise,portCaseQuestionFor,protectionAnswer,protectionChoicePhotos,resourceExerciseFor,sceneActionGeometry,sourceControlAnswer} from './case-playback';
import CaseLibrary from './case-library';
import CaseFilm from './case-film';
import { harborFilm } from './harbor-viewer';
import { apiAllowed, pageAllowed } from './subsystems';
import s from '../../styles/original-cases.module.css';
const {sceneMapPoints,sceneSupplies}=require('../../../local/case-photo-points.cjs');
const {classroomCaseQuestionFor}=require('../../../local/classroom-case-questions.cjs');
const {withCaseTextbookQuestion}=require('../../../local/case-textbook-questions.cjs');
const {withCaseTeachingReview}=require('../../../local/case-teaching-review.cjs');
const {caseMapViewport,rangesFollowNarration}=require('../../../local/case-map-geometry.cjs');
const {verifiedCaseMapPoints,quangangIncidentSource,quangangStageDescriptions,quangangActionText,quangangRoad,quangangRoadSource,caseEvacuationEvidence,isEvacuationRoadStep}=caseDisplay(require('../../../local/verified-case-map.cjs'));
const {hasPublicCaseSites}=require('../../../local/public-case-sites.cjs');
const {publicCaseMaterials}=require('../../../local/public-case-materials.cjs');
const {buildDeck:challengeDeck}=require('../../../local/case-challenge.cjs');
const {explorationSites}=require('../../../local/case-exploration.cjs');
const {buildStory}=require('../../../local/case-story.cjs');
const verifiedCaseIllustrations: Record<string, Record<string, string[]>> = require('../../../local/verified-case-illustrations.json');
const quangangMapNote='地图采用QG区本地地理参照。撤离题使用现状道路作课堂比选，公开事故通报未给出历史撤离线路与集合点。';
type PhotoPoint={key:string;coordinate:[number,number];actions:any[];photos:{path:string;caption:string}[];
  name?:string;kind?:string;source?:string;evidenceSource?:string;locationNote?:string;note?:string;maxZoom?:number};

const stageIcons = [AlertOutlined, SafetyOutlined, TeamOutlined, CompassOutlined, ToolOutlined, LineChartOutlined];

function StageIllustration({stage,index}:{stage:{key:string;actions:{eventAction:string}[]};index:number}){
  const Icon = stageIcons[index];
  return <div className={s.stageIllustration} data-stage={stage.key}>
    <Icon aria-hidden="true"/>
    <div>{stage.actions[0]?.eventAction}</div>
  </div>;
}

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
  const baseZoom=single?(points[0]?.maxZoom??17):Math.max(8,Math.min(17,map.getFitZoom(extent,true)));
  const a=map.coordToPoint(sw,baseZoom),b=map.coordToPoint(ne,baseZoom);
  const scale=Math.min(1,(right-left)*.84/Math.max(1,Math.abs(b.x-a.x)),(bottom-top)*.84/Math.max(1,Math.abs(b.y-a.y)));
  const zoom=single||scale===1?baseZoom:Math.max(8,map.getZoomForScale(scale,baseZoom,true));
  const first=map.coordToPoint(sw,zoom),last=map.coordToPoint(ne,zoom);
  const projectedNorth=map.coordToPoint(new m.Coordinate(sw.x,sw.y+0.01),zoom);
  const downDirection=Math.sign(first.y-projectedNorth.y);
  const center=map.pointToCoord(new m.Point(
    (first.x+last.x+area.width-right-left)/2,
    (first.y+last.y+downDirection*(area.height-bottom-top))/2,
  ),zoom);
  return {center:center.toArray(),zoom,pitch:0,bearing:0};
}

export default function OriginalCases(props: any) {
  const {query} = useRouter();
  const linked = props.active==='cases' && props.user?.role==='student' && typeof query.demo==='string' &&
    typeof query.event==='string' && typeof query.experiment==='string'
    ? {demo:query.demo,event:query.event,experiment:query.experiment} : undefined;
  const restoredCase = typeof query.caseId === 'string' && /^\d+$/.test(query.caseId) ? Number(query.caseId) : undefined;
  const restoreView = query.caseView === 'overview' || query.caseView === 'resume' ? query.caseView : 'detail';
  const key = `${linked ? `${linked.event}:${linked.experiment}` : 'library'}:${restoredCase ?? ''}:${restoreView}`;
  return <CasePlayer {...props} key={key} linked={linked} initialCase={restoredCase} initialView={restoredCase ? restoreView : undefined}/>;
}

function CasePlayer({ api: request, active, onChange, user, linked, initialCase, initialView }: any) {
  const fromExperiment = !!linked;
  const demoPath = linked ? `/ops/teaching/diffusion/${encodeURIComponent(linked.experiment)}/demo` : '';
  const context = linked ? `?eventId=${encodeURIComponent(linked.event)}` : '';
  const api = useCallback((url:string,options?:any)=>demoPath && url.startsWith('/ops/media/')
    ? request(`${demoPath}/media/${url.slice('/ops/media/'.length)}${context}`,options) : request(url,options),[request,demoPath,context]);
  const [notice, noticeHolder] = message.useMessage();
  const base = classroomBasePath, [libraryId, setSelectedId] = useState(initialCase ?? 1), [mode, setMode] = useState(initialView==='resume'?'overview':initialView ?? (fromExperiment ? 'detail' : 'list')), [action, setAction] = useState<any>(null);
  const [revision, refresh] = useState(0), library = useLoad(api, fromExperiment ? null : '/ops/cases', revision), settings = useLoad(api, '/ops/presentation', revision);
  const cases = useMemo(()=>caseDisplay(library.data || []),[library.data]), latestSelected = cases.find(c => c.eventId === libraryId);
  const progressUrl = fromExperiment ? demoPath+context : latestSelected ? `/ops/cases/${libraryId}/progress` : null;
  const progressState = useLoad(api,progressUrl,revision);
  const [progress, setProgress] = useState<any>(null), [saving, setSaving] = useState(false), [saveError, setSaveError] = useState('');
  const [step,setStep]=useState(0),[replay,setReplay]=useState(0),stepHeading=useRef<HTMLHeadingElement>(null);
  const [passedExercises,setPassedExercises]=useState<Set<string>>(()=>new Set());
  const saveLock=useRef(false);
  const selectedId = fromExperiment ? progress?.caseId : libraryId;
  const originalCase = library.data?.find(c => c.eventId === libraryId);
  const reviewed = useMemo(()=>withCaseTeachingReview(fromExperiment ? progress?.definition : originalCase &&
    (progress?.caseId===selectedId&&progress.definition ? progress.definition : originalCase)),[fromExperiment,originalCase,progress,selectedId]);
  const selected = useMemo(()=>caseDisplay(reviewed),[reviewed]);
  const detailCase = fromExperiment ? selected : latestSelected ?? selected;
  const organizationCase = mode === 'detail' ? detailCase : selected;
  const organizationSourceUrl = organizationCase?.sourceUrl ?? latestSelected?.sourceUrl;
  const organizationChart = Object.hasOwn(caseOrganizations, organizationSourceUrl) ? caseOrganizations[organizationSourceUrl] : undefined;
  const openOrganization = () => onChange('case-organization', {
    ...linked,
    caseId: String(organizationCase.eventId ?? selectedId),
    caseView: mode === 'overview' ? 'overview' : 'detail',
  });
  const canViewReport = !fromExperiment && pageAllowed(user,'case-learning-progress') && apiAllowed(user,'cases.read','GET','/ops/cases/learning-progress');
  const reportButton = canViewReport && <Button icon={<LineChartOutlined/>} onClick={()=>onChange('case-learning-progress',{caseId:String(selectedId)})}>学生进度</Button>;
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [challengeOpen,setChallengeOpen]=useState(false);
  const [explorationOpen,setExplorationOpen]=useState(false);
  const [storyOpen,setStoryOpen]=useState(false);
  const challengeVersion=progress&&progress.caseId===selectedId?progress.caseVersion:selected?.definitionVersion;
  const challengeCount=useMemo(()=>user?.role==='student'&&active==='cases'&&!fromExperiment&&
    selected&&Number.isSafeInteger(challengeVersion)&&challengeVersion>0
      ?challengeDeck(selected,0).length:0,[user?.role,active,fromExperiment,selected,challengeVersion]);
  const exploration=useMemo(()=>user?.role==='student'&&active==='cases'&&!fromExperiment&&
    selected&&Number.isSafeInteger(challengeVersion)&&challengeVersion>0
      ?explorationSites(selected):[],[user?.role,active,fromExperiment,selected,challengeVersion]);
  const story=useMemo(()=>user?.role==='student'&&active==='cases'&&!fromExperiment&&
    selected&&Number.isSafeInteger(challengeVersion)&&challengeVersion>0
      ?buildStory(selected):null,[user?.role,active,fromExperiment,selected,challengeVersion]);
  useEffect(()=>{setChallengeOpen(false);setExplorationOpen(false);setStoryOpen(false);},[selectedId,challengeVersion,user?.id]);
  const storyButton=story&&<Button type="dashed" icon={<ApartmentOutlined/>}
    onClick={()=>setStoryOpen(true)}>剧情调查室</Button>;
  const explorationButton=exploration.length>0&&<Button type="dashed" icon={<CompassOutlined/>}
    onClick={()=>setExplorationOpen(true)}>地图线索探索</Button>;
  const challengeButton=challengeCount>0&&<Button type="dashed" icon={<TrophyOutlined/>}
    onClick={()=>setChallengeOpen(true)}>案例侦探挑战</Button>;
  const [filmMode, setFilmMode] = useState<'film' | 'model' | null>(null);
  const film = detailCase?.sourceUrl === quangangIncidentSource ? harborFilm : '';
  const filmButton = film && <Space wrap>
    <Button icon={<PlayCircleOutlined />} onClick={() => setFilmMode('film')}>视频演示</Button>
    <Button icon={<BlockOutlined />} onClick={() => setFilmMode('model')}>三维勘察</Button>
  </Space>;
  const hasPractice = user?.role === 'student' && active === 'cases' && !fromExperiment && detailCase?.hasPractice && apiAllowed(user,'cases.read','GET',`/ops/cases/${selectedId}/practice`);
  const practiceState = useLoad(api, hasPractice && mode === 'detail' ? `/ops/cases/${detailCase.eventId}/practice` : null);
  const closePractice = () => { setPracticeOpen(false); practiceState.reload(); };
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
  const grid=useRef<HTMLCanvasElement>(null);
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
    if (!mapReady || (!settings.data && !settings.error) || !host.current) return;
    const m = (window as any).maptalks; let live = true, loaded = false;
    const tileUrl = settings.data?.mapTileUrl;
    const imagery = tileUrl ? new m.TileLayer('imagery', { urlTemplate: tileUrl, crossOrigin: 'Anonymous', attribution: false }) : null;
    const map = new m.Map(host.current, { center: [119.30845466, 26.02760201], zoom: 16, minZoom: 8, maxZoom: 18, baseLayer: imagery, attribution: false });
    mapRef.current = map; layerRef.current = new m.VectorLayer('case-actions').addTo(map); setMapState(imagery ? 'loading' : 'unavailable');
    imagery?.on('tileload', () => { loaded = true; if (live) setMapState('loaded'); });
    const timer = imagery ? setTimeout(() => { if (live && !loaded) setMapState('unavailable'); }, 10000) : undefined;
    const detachGrid = attachCoordinateGrid(map,grid.current,m);
    const observer = new ResizeObserver(() => map.checkSize()); observer.observe(host.current);
    return () => { live = false; observer.disconnect(); detachGrid(); clearTimeout(timer); layerRef.current = null; mapRef.current = null; map.remove(); };
  }, [mapReady, settings.data, settings.error, retry]);
  const scene = selected?.stages[stage], actions = scene?.actions || [];
  const reportMaterials: Record<string, [{path:string;caption:string;source?:string}, string]> | undefined = publicCaseMaterials[selected?.sourceUrl];
  const sceneMaterial = caseDisplay(reportMaterials?.[scene?.key]?.[0]);
  const illustrations = verifiedCaseIllustrations[selected?.sourceUrl];
  const stageImages=useMemo(()=>{
    if(illustrations)return selected.stages.map(st=>illustrations[st.key]?.[0]||`/jiao-xue/6幕/${st.name}.jpg`);
    const candidates=(selected?.stages||[]).map(stageImageCandidates),used=new Set<string>(),chosen:string[] = [];
    candidates.forEach(list=>{const image=list.find(path=>!used.has(path));if(image){chosen.push(image);used.add(image);}else chosen.push('');});
    const all=candidates.flat();
    return chosen.map((image,index)=>{
      if(image)return image;
      const fallback=all.find(path=>!used.has(path));
      if(fallback){used.add(fallback);return fallback;}
      return `/jiao-xue/6幕/${selected?.stages[index]?.name}.jpg`;
    });
  },[selected,illustrations]);
  const sceneIllustrations = (illustrations?.[scene?.key] || []).map((path,index) => ({
    path, caption: `${scene.name} · 教学示意图 ${index+1}`,
  }));
  const introImage=stageImages[stage]||`/jiao-xue/6幕/${scene?.name}.jpg`;
  const mapSource=selected?.sourceUrl||latestSelected?.sourceUrl;
  const quangangMap=mapSource===quangangIncidentSource;
  const publicMap=hasPublicCaseSites(mapSource);
  const evacuationEvidence=scene?.key==='evacuation'?caseEvacuationEvidence[mapSource]:undefined;
  const actionAtStep=actions[step];
  const correctedText=quangangMap?quangangActionText[actionAtStep?.id]:evacuationEvidence?.actionText?.[actionAtStep?.id];
  const currentAction=useMemo(()=>correctedText?{...actionAtStep,actionValue:correctedText}:actionAtStep,[actionAtStep,correctedText]);
  const reviewQuestion=currentAction?.reviewQuestion;
  const supplies=useMemo<{path:string;label:string}[]>(()=>sceneSupplies(currentAction),[currentAction]);
  const protectionExercise=user?.role==='student'&&isProtectionExercise(selectedId,currentAction,supplies);
  const sourceControlExercise=user?.role==='student'&&selectedId===1&&currentAction?.eventAction==='执行源头控制'&&currentAction.actionValue?.includes(sourceControlAnswer);
  const recordedQuestion=portCaseQuestionFor(selectedId,currentAction)??classroomCaseQuestionFor(reviewed,currentAction);
  const caseQuestion=caseDisplay(withCaseTextbookQuestion(selected,currentAction,recordedQuestion));
  const textQuestion=user?.role==='student'?caseQuestion:null;
  const resourceExercise=user?.role==='student'&&!textQuestion?resourceExerciseFor(currentAction):null;
  const choicePhotos=textQuestion&&currentAction?.eventAction==='选择物资'?protectionChoicePhotos(textQuestion,supplies):undefined;
  const showResponseNote=!!caseQuestion&&currentAction.eventAction==='确定响应级别';
  const exerciseAnswer=protectionExercise?protectionAnswer:sourceControlExercise?sourceControlAnswer:resourceExercise?.answer??textQuestion?.answer??'';
  const maskLabel=protectionExercise?'装备名称将在答对后显示':sourceControlExercise?'源头控制措施将在答对后显示':resourceExercise?'调动单位将在答对后显示':'这段说明将在答对后显示';
  const exerciseKey=`${selectedId}:${progress?.caseVersion}:${currentAction?.id}`;
  const exerciseLocked=!!exerciseAnswer&&!passedExercises.has(exerciseKey);
  const hideRouteAnswer=!!textQuestion&&exerciseLocked&&currentAction.eventAction==='确定隔离点和疏散路线';
  const lockedAction=exerciseLocked&&action?.id===currentAction?.id;
  const passExercise=()=>setPassedExercises(previous=>new Set([...previous,exerciseKey]));
  const referencePoints=useMemo<PhotoPoint[]>(()=>caseDisplay(verifiedCaseMapPoints(mapSource,scene,currentAction,hideRouteAnswer)),[mapSource,scene,currentAction,hideRouteAnswer]);
  const originalPoints=useMemo<PhotoPoint[]>(()=>sceneMapPoints(currentAction?[currentAction]:[]),[currentAction]);
  const originalGeometry=useMemo(()=>sceneActionGeometry(currentAction),[currentAction]);
  const mapPoints=quangangMap||referencePoints.length?referencePoints:originalPoints;
  const road=isEvacuationRoadStep(currentAction)&&!hideRouteAnswer
    ? quangangMap?quangangRoad:evacuationEvidence?.route
    : undefined;
  const geometry=useMemo(()=>{
    if(quangangMap||evacuationEvidence)return {circles:[],routes:road?[road]:[],points:[]};
    return hideRouteAnswer?sceneActionGeometry(undefined):originalGeometry;
  },[quangangMap,evacuationEvidence,road,hideRouteAnswer,originalGeometry]);
  const photoPoints=useMemo(()=>mapPoints.filter(point=>point.photos.length>0),[mapPoints]);
  const sceneKey=`${selectedId}:${stage}:${step}:${replay}:${progress?.caseVersion||latestSelected?.definitionVersion||0}`;
  const waitForRanges=geometry.circles.length>0&&rangesFollowNarration(currentAction?.eventAction);
  const hasMapTarget=mapPoints.length>0||geometry.circles.length>0||geometry.routes.length>0||geometry.points.length>0;
  const onNarrationRevealed=useCallback(()=>{
    revealedScene.current=sceneKey;
    if(rangePlayer.current?.scene===sceneKey)rangePlayer.current.reveal();
  },[sceneKey]);
  const shownPhoto=mode==='scene'?mapPoints.find(point=>point.key===photoKey):null;
  const isPhotoOpen=(key:string)=>closedPhotos?.scene!==sceneKey||!closedPhotos.keys.has(key);
  const togglePhoto=(key:string)=>setClosedPhotos(previous=>{
    const keys=new Set(previous?.scene===sceneKey?previous.keys:[]);
    if(keys.has(key))keys.delete(key);else keys.add(key);
    return {scene:sceneKey,keys};
  });
  const layout=mode==='scene'&&photoLayout?.scene===sceneKey?photoLayout:null;
  const placements=layout?.cards||[];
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
      const reference=active==='cases'&&mode!=='list'?referencePoints[0]:null;
      map.setCenterAndZoom(reference?.coordinate??[119.30845466, 26.02760201],reference?.maxZoom??16);
      return;
    }
    const m=(window as any).maptalks,photoMarkers=[],buttons=new Map<string,HTMLButtonElement>();
    const delayRanges=waitForRanges&&!reduceMotion&&revealedScene.current!==sceneKey;
    const {extents,play,revealRanges,stop}=drawCaseGeometry(m,layer,geometry,base,currentAction?.eventAction||'',delayRanges);
    const rangeController={scene:sceneKey,reveal:()=>revealRanges(!reduceMotion)};
    rangePlayer.current=rangeController;
    for(const point of mapPoints){
      if(point.name||point.photos.length){
        const number=photoPoints.indexOf(point)+1,anchor=document.createElement('div'),button=document.createElement('button');
        button.type='button';
        button.className=point.photos.length?s.photoMarker:`${s.photoMarker} ${s.referenceMarker}`;
        const pointLabel=point.kind?.replace(/^课堂路线(?=起点|终点)/,'');
        button.textContent=pointLabel==='起点'||pointLabel==='终点'?pointLabel:point.name??`图 ${number}`;
        button.title=point.name?`${point.name} · ${point.kind}`:`轮播照片点 ${number} · ${point.photos.length} 张`;
        if(point.name){
          button.setAttribute('aria-label',`查看地图点位 ${point.name}`);
          button.addEventListener('click',()=>setPhotoKey(point.key));
        }else{
          button.setAttribute('aria-pressed','true');
          button.addEventListener('click',()=>togglePhoto(point.key));
        }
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
      const photoPixels=mapPoints.filter(point=>buttons.has(point.key)).map(({key,coordinate})=>{
        const point=map.coordToContainerPoint(new m.Coordinate(coordinate));
        return {key,x:point.x,y:point.y,width:buttons.get(key)?.offsetWidth};
      });
      const markers=separateCasePhotoMarkers(photoPixels);
      for(const marker of markers){
        const button=buttons.get(marker.key);
        if(button)button.style.transform=`translate(${marker.dx}px, ${marker.dy}px)`;
      }
      const cards=placeCasePhotoCards(markers.filter(marker=>photoPoints.some(point=>point.key===marker.key)),{x:12,y:106,width:width-12,height:area.height-142},markers);
      const next={scene:sceneKey,cards,markers};
      setPhotoLayout(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
    };
    const scheduleLayout=()=>{if(buttons.size&&!layoutFrame)layoutFrame=window.requestAnimationFrame(layoutPhotos);};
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
    const viewSize=()=>`${container.clientWidth}:${container.clientHeight}:${panel?.offsetLeft}:${panel?.offsetTop}:${panel?.offsetWidth}:${panel?.offsetHeight}`;
    let size=viewSize();
    const sizeObserver=new ResizeObserver(()=>{
      const nextSize=viewSize();
      if(nextSize===size)return;
      size=nextSize;
      frame(false);
    });
    sizeObserver.observe(container);
    if(panel)sizeObserver.observe(panel);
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
  }, [mapPoints,photoPoints,referencePoints,geometry,currentAction,active,mode,mapReady,settings.data,settings.error,retry,sceneKey,base,reduceMotion,waitForRanges]);
  useEffect(()=>{
    for(const [key,button] of photoButtons.current)if(button.hasAttribute('aria-pressed'))button.setAttribute('aria-pressed',String(isPhotoOpen(key)));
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
  const unreadStage = (ids:string[]) => selected?.stages.findIndex(st=>st.actions.some(a=>!ids.includes(a.id))) ?? -1;
  const finishStage=async()=>{
    if(!progressReady||saving)return;
    const lastStage=stage>=selected.stages.length-1;
    const finishedActions=[...new Set([...completed,...actions.map(item=>item.id)])];
    const remaining = unreadStage(finishedActions);
    const nextStage=lastStage ? (remaining < 0 ? stage : remaining) : stage+1;
    const saved=await saveProgress(nextStage,finishedActions,lastStage?null:undefined);
    if(!saved)return;
    setStep(0);setAction(null);setCard(null);setReplay(value=>value+1);
    if(lastStage){
      setMode('overview');
      if(remaining<0)notice.success('全部幕次演示完成！');
      else notice.info(`本幕已读完，第 ${remaining+1} 幕还有未读内容。`);
    }else{
      setMode('intro');
      notice.success(`第${stage+1}幕已完成，进入第${nextStage+1}幕`);
    }
  };
  const goToStep=async(index:number,markPrevious=false)=>{
    const id=actions[index]?.id;
    if(!progressReady||saveLock.current||!id)return;
    const read=markPrevious && currentAction && !completed.includes(currentAction.id) ? [...completed,currentAction.id] : completed;
    if((progress.resumeActionId!==id||read!==completed)&&!await saveProgress(stage,read,id))return;
    setAction(null);setCard(null);setStep(index);setReplay(value=>value+1);setMode('scene');
  };
  const resumeIndex=actions.findIndex(item=>item.id===progress?.resumeActionId);
  const sourceError = fromExperiment ? progressState.error : library.error;
  const startPlayback = () => {
    if (resumeIndex>=0) void goToStep(resumeIndex);
    else setMode(progress?.updatedAt && (fromExperiment || unreadStage(completed)>=0) ? 'intro' : 'overview');
  };
  const autoResume = useRef(initialView==='resume'&&!fromExperiment);
  useEffect(()=>{
    if(!autoResume.current || !progressReady || selectedId!==initialCase) return;
    autoResume.current=false;
    if(progress.updatedAt && unreadStage(completed)>=0)startPlayback();
  },[progressReady,selectedId,initialCase]);
  const choose = item => { setSelectedId(item.eventId); setAction(null); setCard(null); setMode('detail'); setSaveError(''); };
  const returnToCases = () => {
    if (initialCase) {
      void onChange('cases');
      return;
    }
    library.reload();
    setMode('list');
  };
  const builtInCards = (selected?.stages || []).flatMap((st, index) => st.actions.filter(a => a.infoName && a.infoContent).map(a => ({ ...a, stage: index, stageName: st.name, source: publicMap ? selected.source : '原项目内置案例资料' })));
  const localCards = caseDisplay(extraCards.data || []).filter(r => !r.archived && r.data.cardValue && (r.data._provenance?.importedOriginalCatalog ? r.data.eventId === selectedId : (r.data.eventId == null || r.data.eventId === selectedId))).map(r => { const index = selected?.stages.findIndex(st => st.name === r.data.eventLink) ?? -1; return { id: `record:${r.id}`, infoName: r.data.cardTitle || r.title, infoContent: r.data.cardValue, stage: index, stageName: index >= 0 ? selected.stages[index].name : '补充资料', eventAction: r.data.eventAction || '教学信息', readOnly: true, source: r.published ? '本地发布资料' : '我的未发布资料' }; });
  const cards = [...builtInCards, ...localCards].filter(a => (stageFilter === 'all' || String(a.stage) === stageFilter) && `${a.infoName} ${a.infoContent}`.includes(cardSearch.trim())).filter((a,i,all)=>all.findIndex(x=>x.stage===a.stage&&x.infoName===a.infoName&&String(x.infoContent).replace(/\s/g,'')===String(a.infoContent).replace(/\s/g,''))===i);
  const totalActions = selected?.stages.reduce((n, st) => n + st.actions.length, 0) || 0;
  const playbackMode=['overview','intro','scene'].includes(mode);
  const renderPlayer=(point:PhotoPoint,index:number)=><MapPhotoPlayer key={`${sceneKey}:${point.key}`} api={api} number={index+1} title={point.name}
    photos={point.photos} paused={(photoPauses?.scene===sceneKey?photoPauses.points.get(point.key):undefined)??reduceMotion}
    obscured={!!(shownPhoto||action||card||mappedActions.length)} onPause={paused=>setPhotoPauses(previous=>{
      const points=new Map(previous?.scene===sceneKey?previous.points:[]);
      points.set(point.key,paused);
      return {scene:sceneKey,points};
    })} onClose={()=>togglePhoto(point.key)} onGallery={()=>setPhotoKey(point.key)}/>;
  return <div className={s.viewport}>
    {noticeHolder}
    {fromExperiment && <Button className={s.returnToLab} onClick={()=>onChange('cases')}>返回案例列表</Button>}
    <Script src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive" onLoad={() => setMapReady(true)} onError={() => setMapState('unavailable')} />
    <canvas className={s.coordinateGrid} ref={grid} aria-hidden="true" />
    <div className={s.map} ref={host} aria-label={mapState==='loaded'?'卫星地图底图':'案例坐标图'} />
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
    <div className={s.attribution} role="status">
      {mapState==='loaded' ? <span>{settings.data?.mapAttribution || '天地图影像服务'}</span> : <>
        <span>{mapState==='loading'?'卫星影像加载中':mapReady?'离线坐标图':'地图暂不可用'}</span>
        {mapState==='unavailable' && mapReady && <button onClick={()=>settings.error?settings.reload():setRetry(r=>r+1)}>重试底图</button>}
      </>}
      <span>{mode!=='list'&&referencePoints.length?publicMap?'地理参照 · 配图见来源标注':'地理参照 · 课堂示意图':'坐标仅供教学'}</span>
    </div>
    {sourceError ? <div className={s.infoPanel}><Alert type="error" message={sourceError} /><Button onClick={() => refresh(r => r + 1)}>重新加载案例</Button></div> : !selected ? <div className={s.infoPanel}>{fromExperiment||library.loading?<Spin/>:<Empty description="暂无可学习的已发布案例"/>}</div> : active === 'info' ? <section className={s.cardsPanel} aria-label="教学信息卡资料">
      <div className={s.cardsHeader}><div><h2>教学信息卡</h2><span>内置与本地资料 · 当前筛选 {cards.length} 张</span></div><Button onClick={() => onChange('records', { kind: 'fzjx-teaching-information-card' })}>维护教学资料</Button></div>
      <div className={s.cardFilters}><Select aria-label="信息卡案例" value={selectedId} disabled={saving} onChange={value => { setSelectedId(value); setCard(null); }} options={cases.map(c => ({ value: c.eventId, label: c.eventName }))} /><Select aria-label="信息卡环节" value={stageFilter} onChange={setStageFilter} options={[{ value: 'all', label: '全部环节' }, ...selected.stages.map((st, i) => ({ value: String(i), label: st.name }))]} /><Input aria-label="信息卡关键词" prefix={<SearchOutlined />} placeholder="搜索标题或正文" allowClear value={cardSearch} onChange={e => setCardSearch(e.target.value)} /></div>
      {extraCards.error && <Alert type="error" message={`补充信息卡加载失败：${extraCards.error}`} action={<Button onClick={() => refresh(r => r + 1)}>重试</Button>} />}<div className={s.cardsGrid}>{cards.length ? cards.map(c => <button key={c.id} className={s.knowledgeCard} onClick={() => setCard(c)}><span>{c.stageName} / {c.eventAction}</span><h3>{c.infoName}</h3><p>{c.infoContent}</p><em>查看完整信息卡 <RightOutlined /></em></button>) : <Empty description="当前条件下没有内置信息卡" />}</div>
      <p className={s.sourceNote}>内置信息卡取自原文件；补充资料由本地账号维护，详情中标明来源。自学阅读记录与课程成绩分别保存。</p>
    </section> : <>
      {playbackMode && <div className={s.caseHeading}>{selected.eventName}</div>}
      <CaseLibrary cases={cases} selectedId={selectedId} choose={choose} show={mode==='list'} filmSource={quangangIncidentSource} studentId={user?.role==='student'&&active==='cases'&&!fromExperiment?user.id:undefined}
        onGrowth={!fromExperiment&&pageAllowed(user,'student-growth')?()=>onChange('student-growth'):undefined}/>
      {mode === 'detail' && <div className={s.detailView}>
        <div className={s.caseHeading}>{detailCase.eventName}</div>
        <section className={s.detail} aria-label="案例事件信息">
        <h2 className={s.panelTitle}>{detailCase.sourceUrl ? '事件信息（地名已缩写）' : '事件信息'}</h2>
        <dl>
          {[['时间', detailCase.eventTime], ['事故位置', detailCase.eventLocation], ['事件背景', detailCase.eventBackground], ['造成后果', detailCase.consequence]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          {detailCase.sourceUrl && <div><dt>公开来源</dt><dd><a className={s.sourceLink} href={detailCase.sourceUrl} target="_blank" rel="noreferrer">{detailCase.source}</a>{detailCase.supportingSourceUrl && <> · <a className={s.sourceLink} href={detailCase.supportingSourceUrl} target="_blank" rel="noreferrer">查阅案情及数据</a></>}</dd></div>}
        </dl>
        {detailCase.sourceNote && <p className={s.sourceNote}>{quangangMap?quangangMapNote:detailCase.sourceNote}</p>}
        {!fromExperiment&&progressReady&&progress.caseVersion!==progress.latestVersion&&<Alert className={s.versionNotice} type="info" message="有原教学版本的学习记录，可继续观看或切换到新版。" action={<Popconfirm title="切换最新版会重置本案例的自学记录，确认切换？" onConfirm={async()=>{try{const p=await api(`/ops/cases/${selectedId}/progress/latest`,{method:'POST',body:{version:progress.version}});setProgress(p);setStep(0);setAction(null);setCard(null);}catch(e:any){setSaveError(e.message);}}}><Button disabled={saving}>切换最新版</Button></Popconfirm>}/>}
        <p>{progressReady ? <>自学进度：已读 {completed.length} / {totalActions} 个动作{progress?.updatedAt && ` · 上次保存 ${stamp(progress.updatedAt)}`}</> : '正在加载学习记录…'}</p>
        {fromExperiment&&<p>教师发布的演示版本 v{progress.caseVersion}</p>}
        {progressReady&&progress.updatedAt&&<p>上次停留在第 {stage+1} 幕 {scene.name}{resumeIndex>=0&&` · ${actions[resumeIndex].eventAction}`}</p>}
        {progressState.error && <Alert type="error" message={progressState.error} action={<Button onClick={() => refresh(r => r + 1)}>重试</Button>} />}
        {saveError&&<Alert type="error" message={saveError}/>}
        <Space wrap className={s.actions}>{!fromExperiment&&<Button onClick={returnToCases}>返回</Button>}{progressReady&&progress.updatedAt&&<Button onClick={()=>setMode('overview')}>查看六幕目录</Button>}<Button type={hasPractice ? 'default' : 'primary'} disabled={!progressReady} onClick={startPlayback}>{progress?.updatedAt ? progress.caseVersion!==progress.latestVersion&&!fromExperiment?'继续旧版演示':'继续演示' : '开始演示'}</Button>
          {filmButton}{challengeButton}{explorationButton}{storyButton}{user?.role==='student'&&active==='cases'&&!fromExperiment&&<SandboxEntry key={user.id} userId={user.id} compact/>}{reportButton}
          {organizationChart && <Button icon={<ApartmentOutlined aria-hidden="true" />} onClick={openOrganization}>应急组织架构图</Button>}
          {hasPractice && <Button type="primary" onClick={() => setPracticeOpen(true)}>
            {practiceState.data?.status==='returned' ? '修改并重交实训' : practiceState.data?.submittedAt ? '查看实训成果' : practiceState.data?.updatedAt ? '继续实训' : '开始实训'}
          </Button>}
        </Space>
        </section>
      </div>}
      {playbackMode && <div className={`${s.demonstration} ${mode==='scene'?s.stepMode:s.overviewMode}`}>
        <div className={s.sceneTools}><Space wrap>{mode==='overview'?<Button icon={<LeftOutlined />} onClick={fromExperiment?()=>setMode('detail'):returnToCases} disabled={saving}>{fromExperiment?'返回案例信息':'退出事件'}</Button>:mode==='scene'?<Button icon={<LeftOutlined />} onClick={backToOverview} disabled={saving}>返回六幕目录</Button>:null}{hasPractice && mode === 'overview' && <Button type="primary" onClick={() => setPracticeOpen(true)}>案例自主实训</Button>}{mode==='overview'&&challengeButton}{mode==='overview'&&explorationButton}{mode==='overview'&&storyButton}{mode==='overview'&&user?.role==='student'&&active==='cases'&&!fromExperiment&&<SandboxEntry key={user.id} userId={user.id} compact/>}</Space><span>自学已读 {completed.length}/{totalActions} · {saving ? '正在保存…' : progress?.updatedAt ? '记录已保存' : '尚无学习记录'}</span></div>
        {(saveError || progressState.error) && <Alert type="error" message={saveError || progressState.error} action={<Button onClick={() => refresh(r => r + 1)}>刷新记录</Button>} />}
        {mode==='overview'&&<section className={s.overviewPanel} aria-label="案例六幕目录">
          <h2 className={s.panelTitle}>选择一幕开始演示</h2>
          <Space wrap><span>先读情景说明，再跟随动作逐步查看。可重复播放任意一幕。</span>{filmButton}{reportButton}{organizationChart && <Button icon={<ApartmentOutlined aria-hidden="true" />} onClick={openOrganization}>应急组织架构图</Button>}</Space>
          {mapSource&&<p className={s.sourceNote}>{quangangMap?quangangMapNote:selected.sourceNote}</p>}
          <nav className={s.sceneNav} aria-label="案例六幕">{selected.stages.map((st,i)=>{
            const read=st.actions.filter(a=>completed.includes(a.id)).length;
            const cover=reportMaterials?.[st.key]?.[0];
            return <button key={st.key} disabled={!progressReady||saving} className={progress?.updatedAt&&stage===i?s.stageActive:''} onClick={()=>void openStage(i)}>
              {publicMap&&!cover?<StageIllustration stage={st} index={i}/>:<TeachingImage api={api} src={casePhotoSource(cover?.path||stageImages[i]||`/jiao-xue/6幕/${st.name}.jpg`)} alt=""/>}
              <strong>{i+1}. {st.name}</strong><small>{st.actions.length?`已读 ${read}/${st.actions.length} 步`:'仅情景说明'}{progress?.updatedAt&&stage===i?' · 上次学习':''}</small>
            </button>;
          })}</nav>
        </section>}
        {mode==='intro'&&<CaseIntro key={scene.key} api={api} title={`第 ${stage+1} 幕 · ${scene.name}`} description={(quangangMap&&quangangStageDescriptions[scene.key])||scene.description||'原始文件未提供这一幕的说明。'} image={casePhotoSource(sceneMaterial?.path||introImage)} imageCaption={sceneMaterial && (sceneMaterial.source ? <a className={s.sourceLink} href={sceneMaterial.source} target="_blank" rel="noreferrer">{sceneMaterial.caption}</a> : sceneMaterial.caption)} illustration={publicMap&&!sceneMaterial?<StageIllustration stage={scene} index={stage}/>:undefined} hasActions={actions.length>0} reduceMotion={reduceMotion} busy={saving} onBack={backToOverview} onEnter={()=>actions.length?void goToStep(0):finishStage()}/>}
        {mode==='scene'&&currentAction&&<section className={s.scenePanel} aria-label="逐步演示">
          <header className={s.stepHeader}>
          <div className={s.stepMeta}><span className={s.playbackEyebrow}>第 {stage+1} 幕 · {scene.name}</span><span>动作 {step+1}/{actions.length}</span></div>
          {mapSource&&!quangangMap&&<span className={s.sourceNote}>{publicMap?'公开资料复盘 · 地图点位为地理参照':hasMapTarget?'课堂演示 · 图层、点位及配图为示意':'公开资料复盘与课堂研判'}</span>}
          <h2 className={s.panelTitle} tabIndex={-1} ref={stepHeading}>{currentAction.eventAction}</h2>
          <div className={s.stepControls}>
            <Space wrap>
              <Button icon={<LeftOutlined/>} disabled={saving} onClick={()=>step===0?backToOverview():goToStep(step-1)}>上一步</Button>
              <Button icon={<ReloadOutlined/>} disabled={saving} onClick={()=>setReplay(r=>r+1)}>重播</Button>
              <Button type="primary" disabled={saving||exerciseLocked} onClick={()=>step+1<actions.length?goToStep(step+1,true):void finishStage()}>{step+1<actions.length?'下一步':stage<selected.stages.length-1?'完成本幕，进入下一幕':selected.stages.slice(0,stage).some(st=>st.actions.some(a=>!completed.includes(a.id)))?'完成本幕，返回目录':'完成全部演示'}</Button>
            </Space>
            <Space wrap>
              <Button icon={<ReadOutlined/>} disabled={exerciseLocked} onClick={()=>setCard({...currentAction,stage,stageName:scene.name,source:selected.source})}>教学信息卡</Button>
              {hasMapTarget&&<Button disabled={!mapReady||!mapRef.current} onClick={()=>locateStep.current?.(true)}>定位本步地图</Button>}
              <Button disabled={!progressReady||saving||exerciseLocked||completed.includes(currentAction.id)} loading={saving} onClick={async()=>{if(await saveProgress(stage,[...completed,currentAction.id]))notice.success('已保存阅读记录');}}>{completed.includes(currentAction.id)?'已阅读':'标记为已阅读'}</Button>
            </Space>
          </div>
          </header>
          {referencePoints.length>0&&<section className={s.lessonMapLocations} aria-label="本幕地图点位">
            <strong>本步地图点位（{referencePoints.length}）</strong>
            {referencePoints.map(point=><Button key={point.key} onClick={()=>setPhotoKey(point.key)}>
              {point.name} <small>{point.kind}</small>
            </Button>)}
          </section>}
          {quangangMap&&<p className={s.sourceNote}>{correctedText?'QG区实地参照 · 位置来源见地图点位':'QG区实地参照 · 原案例操作说明供课堂演练'}</p>}
          {exerciseAnswer ? <>
            <MaskedCaseText text={currentAction.actionValue} answer={exerciseAnswer} label={maskLabel} revealed={!exerciseLocked}/>
            {showResponseNote&&<CaseResponseGuide portCase={selectedId===1}/>}
            {protectionExercise && <CaseProtectionExercise key={sceneKey} api={api} items={supplies} passed={!exerciseLocked} onPass={passExercise}/>}
            {sourceControlExercise && <CaseSourceControlExercise key={sceneKey} passed={!exerciseLocked} onPass={passExercise}/>}
            {resourceExercise && <CaseResourceExercise key={sceneKey} exercise={resourceExercise} passed={!exerciseLocked} onPass={passExercise}/>}
            {textQuestion && <CaseTextQuestion key={sceneKey} api={api} question={textQuestion} photos={choicePhotos} passed={!exerciseLocked} onPass={passExercise}/>}
          </> : <>
            <CaseStepNarration key={sceneKey} text={currentAction.actionValue} reduceMotion={reduceMotion} waitForRanges={waitForRanges} onRevealed={onNarrationRevealed}/>
            {showResponseNote&&<CaseResponseGuide portCase={selectedId===1}/>}
          </>}
          {supplies.length>0&&!protectionExercise&&!choicePhotos&&!exerciseLocked&&<CaseSupplyGallery key={sceneKey} api={api} items={supplies} equipment={currentAction.eventAction.includes('设备')}/>}
          {(reviewQuestion||caseQuestion?.textbook)&&caseQuestion&&!exerciseLocked&&<aside className={s.lessonDebrief}>
            {user?.role!=='student'&&<>
              <strong>{caseQuestion.textbook?'教材研判题':'课堂判读题'}</strong>
              <p>{caseQuestion.prompt}</p>
              <ul>{caseQuestion.choices.map((choice:string)=><li key={choice}>{choice}{caseQuestion.expected.includes(choice)&&<Tag color="cyan">参考答案</Tag>}</li>)}</ul>
            </>}
            {caseQuestion.textbook ? <>
              <strong>答案解析</strong>
              <p>{caseQuestion.textbook.rationale}</p>
              <p className={s.textbookSource}>教材依据　《化工安全概论》第三版 · {caseQuestion.textbook.source}</p>
              <p><strong>课堂追问</strong>　{caseQuestion.textbook.followUp}</p>
            </> : <>
              <strong>{currentAction.infoName}</strong>
              <p>{currentAction.infoContent}</p>
            </>}
          </aside>}
          {sceneMaterial&&!exerciseLocked&&!reviewQuestion&&<figure className={`${s.stepIllustrations} ${s.reportMaterial}`}>
            <figcaption>{sceneMaterial.source ? <a className={s.sourceLink} href={sceneMaterial.source} target="_blank" rel="noreferrer">{sceneMaterial.caption}</a> : sceneMaterial.caption}</figcaption>
            <TeachingImage api={api} src={casePhotoSource(sceneMaterial.path)} alt={sceneMaterial.caption} zoom/>
          </figure>}
          {sceneIllustrations.length>0&&!exerciseLocked&&(!reviewQuestion)&&<figure className={s.stepIllustrations}>
            <figcaption>教学示意图 · 点击图片可放大</figcaption>
            <Image.PreviewGroup>{sceneIllustrations.map(({path,caption})=><TeachingImage key={path} api={api} src={path} alt={caption} zoom/>)}</Image.PreviewGroup>
          </figure>}
          {!exerciseLocked&&!showResponseNote&&<CaseResponseNote action={currentAction}/>}
          <CaseMapLegend geometry={geometry} roadSource={road?quangangRoadSource:undefined} roadNote={evacuationEvidence?.roadNote}/>
          {evacuationEvidence&&<section className={s.lessonDebrief} aria-label="疏散与管控资料">
            <strong>{evacuationEvidence.title}</strong>
            <p>{evacuationEvidence.summary}</p>
            {evacuationEvidence.diagram&&<ul className={s.evacuationDiagram} aria-label={evacuationEvidence.diagramLabel}>
              {(evacuationEvidence.diagram as string[]).map(label=><li key={label}>{label}</li>)}
            </ul>}
            <p><a href={evacuationEvidence.source} target="_blank" rel="noreferrer">{evacuationEvidence.sourceLabel}</a></p>
          </section>}
          {quangangMap&&hideRouteAnswer&&<p className={s.sourceNote}>答对后，地图将显示用于课堂比选的道路示例。</p>}
        </section>}
      </div>}
    </>}
    {filmMode && film && <CaseFilm src={film} initialModel={filmMode === 'model'} title={detailCase.eventName} onClose={()=>setFilmMode(null)}
      onPractice={hasPractice?()=>{setFilmMode(null);setPracticeOpen(true);}:undefined}/>}
    {story&&<Modal open={storyOpen} title="分支剧情 · 档案调查室" width={920} footer={null}
      onCancel={()=>setStoryOpen(false)} maskClosable={false} destroyOnClose>
      {storyOpen&&<CaseStory key={`${user.id}:${selectedId}:${challengeVersion}`} definition={selected}
        caseId={selectedId} caseVersion={challengeVersion} userId={user.id}/>}
    </Modal>}
    {exploration.length>0&&<Modal open={explorationOpen} title="地图线索探索" width={980} footer={null}
      onCancel={()=>setExplorationOpen(false)} maskClosable={false} destroyOnClose>
      {explorationOpen&&<CaseExploration key={`${user.id}:${selectedId}:${challengeVersion}`} sites={exploration} caseName={selected.eventName}
        caseId={selectedId} caseVersion={challengeVersion} userId={user.id} mapReady={mapReady}
        imagery={settings.data?.mapTileUrl||''} attribution={settings.data?.mapAttribution||''}/>}
    </Modal>}
    {challengeCount>0&&<Modal open={challengeOpen} title="案例侦探挑战" width={720}
      footer={null} onCancel={()=>setChallengeOpen(false)} maskClosable={false}>
      <CaseChallenge key={`${user.id}:${selectedId}:${challengeVersion}`} definition={selected}
        userId={user.id} caseId={selectedId} caseVersion={challengeVersion}/>
    </Modal>}
    <Modal open={practiceOpen && hasPractice} title={film ? "QG区案例自主实训" : "案例自主实训"}
      width={1240} destroyOnClose footer={null} closable={false} keyboard={false} maskClosable={false}>
      {practiceOpen && hasPractice && <CasePractice api={api} caseId={detailCase.eventId}
        imagery={settings.data?.mapTileUrl || ''} attribution={settings.data?.mapAttribution || ''} onExit={closePractice} />}
    </Modal>
    <Modal open={mappedActions.length > 0} title="该位置的演示动作" footer={null} onCancel={() => setMappedActions([])}><Space direction="vertical" style={{ width: '100%' }}>{mappedActions.map(a => <Button block key={a.id} onClick={() => { setMappedActions([]); setAction(a); }}>{a.eventAction}</Button>)}</Space></Modal>
    <Modal open={!!shownPhoto} width={900} title={shownPhoto?.name??`地图照片点 ${photoPoints.indexOf(shownPhoto)+1}`} footer={null} onCancel={()=>setPhotoKey('')}>
      {shownPhoto&&<>
        {shownPhoto.name?<><Tag color="cyan">{shownPhoto.kind}</Tag><Typography.Paragraph>{shownPhoto.locationNote}</Typography.Paragraph>
          <Typography.Paragraph>{shownPhoto.note}</Typography.Paragraph>
          <Typography.Paragraph>地图参考坐标 {shownPhoto.coordinate.join('，')} · <a href={shownPhoto.source} target="_blank" rel="noreferrer">查看位置来源</a></Typography.Paragraph>
          {shownPhoto.evidenceSource&&<Typography.Paragraph><a href={shownPhoto.evidenceSource} target="_blank" rel="noreferrer">查看案情资料</a></Typography.Paragraph>}
          {shownPhoto.photos.length>0&&<Typography.Paragraph type="secondary">配图用于课堂演示，拍摄位置未核实。</Typography.Paragraph>}
        </>:<Typography.Paragraph>经度 {shownPhoto.coordinate[0]}，纬度 {shownPhoto.coordinate[1]}</Typography.Paragraph>}
        <CaseGallery api={api} photos={shownPhoto.photos.map((photo,i)=>({...photo,caption:`${photo.caption} · 照片 ${i+1}`}))} label="地图点位照片"/>
        {shownPhoto.actions.length>0&&<Space wrap>关联动作：{shownPhoto.actions.map(a=><Button key={a.id} onClick={()=>{setPhotoKey('');setAction(a);}}>{a.eventAction}</Button>)}</Space>}
      </>}
    </Modal>
    <Modal open={!!action} width={980} title={action?.eventAction} footer={<Space>{saveError && <Typography.Text type="danger">{saveError}</Typography.Text>}<Button onClick={() => setAction(null)}>关闭</Button><Button type="primary" loading={saving} disabled={!progressReady || lockedAction || completed.includes(action?.id)} onClick={async () => { if (await saveProgress(stage, [...completed, action.id])) notice.success('已保存阅读记录'); }}>{completed.includes(action?.id) ? '已阅读' : '标记为已阅读'}</Button></Space>} onCancel={() => setAction(null)}>{lockedAction ? <MaskedCaseText text={action.actionValue} answer={exerciseAnswer} label={maskLabel} revealed={false}/> : <><Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>{action?.actionValue}</Typography.Paragraph><CaseGallery api={api} photos={actionPhotos(action)} label="案例动作图片"/>{action?.infoName && <Typography.Title level={5}>{action.infoName}</Typography.Title>}<Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>{action?.infoContent}</Typography.Paragraph></>}</Modal>
    <Modal open={!!card} width={900} title={card?.infoName||'教学信息卡'} onCancel={() => setCard(null)} footer={<Space><Button onClick={() => setCard(null)}>关闭</Button>{card?.infoContent&&!card.readOnly&&<Button type="primary" disabled={!progressReady||saving||completed.includes(card.id)} loading={saving} onClick={async()=>{if(await saveProgress(stage,[...completed,card.id]))notice.success('已保存阅读记录');}}>{completed.includes(card.id)?'已阅读':'标记为已阅读'}</Button>}</Space>}><Tag color="cyan">{card?.stageName} / {card?.eventAction}</Tag>{card?.infoContent?<><Typography.Paragraph style={{whiteSpace:'pre-wrap',lineHeight:2,marginTop:20}}>{card.infoContent}</Typography.Paragraph><CaseGallery api={api} photos={actionPhotos(card)} label="案例动作图片"/><Typography.Text type="secondary">来源：{card.source}</Typography.Text></>:<Alert style={{marginTop:16}} type="info" message="本步暂无独立教学信息卡，可继续阅读演示说明。"/>}{saveError&&<Alert type="error" message={saveError} action={<Button onClick={()=>refresh(r=>r+1)}>刷新记录</Button>}/>}</Modal>
  </div>;
}
