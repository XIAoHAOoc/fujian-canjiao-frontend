import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Select, Space } from 'antd';
import { AimOutlined, BorderOutlined, EditOutlined, EnvironmentOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons';
import Script from 'next/script';
import { classroomBasePath } from './classroom-config';
import { attachCoordinateGrid } from './case-coordinate-grid';
import { useMapDrawing, type MapShape } from './map-drawing';
import MapFeatureManager from './map-feature-manager';
import OriginalRegionMap from './original-region-map';
import {featureSymbol} from './map-feature-style';
import {diffusionMapViewport,type DiffusionMapCamera} from './diffusion-map-viewport';
import { attempt, f, names, useLoad } from './common';
import s from '../../styles/original-spatial.module.css';
const {landmarkAnchors,layoutLandmarks}=require('../../../local/landmark-layout.cjs');
const {landmarks:caseLandmarks}=require('../../../local/case-teaching-landmarks.cjs');
const {receptorStatus}=require('../../../local/teaching-receptor-analysis.cjs');
const palette: any = { event: '#ff6556', monitor: '#10d4f5', resource: '#33c99c', route: '#69c5ff', isolation: '#ffb94a', evacuation: '#dc87ff', area: '#b0a2ff', point: '#00d4ff' };
const diffusionColors=['#ff3b30','#ff8a00','#ffd60a','#20c997','#00b7ff','#7b61ff'];
const diffusionLevel=(feature:any,index:number)=>{const data=feature?.properties?.data||{};const raw=data['阈值序号']??data.thresholdIndex??feature?.properties?.thresholdIndex??index+1;const value=Number(raw);return Number.isFinite(value)&&value>0?Math.max(0,Math.floor(value)-1):index;};
const diffusionAnchor=(geometry:any)=>{if(geometry.type==='Point')return geometry.coordinates;const points=geometry.type==='LineString'?geometry.coordinates:geometry.coordinates?.[0]||[];if(!points.length)return null;const sum=points.reduce((a,p)=>[a[0]+p[0],a[1]+p[1]],[0,0]);return [sum[0]/points.length,sum[1]/points.length];};
const modelNumber=(value:number)=>new Intl.NumberFormat('zh-CN',{maximumSignificantDigits:4,notation:value>0&&(value<.001||value>=1e5)?'scientific':'standard'}).format(value);
export default function SatelliteMap(props: any) {
  const { api, e, user, revision, act, onChange,refresh,teachingEvent,diffusionMode=false,diffusionResult,diffusionScenario,diffusionPanelRef,diffusionToolbarRef,diffusionPanelOpen=true,labLandmarks,labFitFeatures,onLabLandmark,labSelectedLandmarkId,onBasemapUnavailable } = props, base = classroomBasePath;
  const labCamera:DiffusionMapCamera|undefined = props.labCamera;
  const labCameraActive = props.labCameraActive;
  const labMode = Array.isArray(labLandmarks);
  const classroomPlume=diffusionResult?.classroomPlume;
  const isSlab=diffusionResult?.source?.model==='slab';
  const diffusionSummary: {heading:string;note:string;className:string}|undefined=props.diffusionSummary;
  const data = useLoad(api, labMode ? null : `/ops/geojson${e ? `?eventId=${e.id}` : ''}`, revision), settings = useLoad(api, '/ops/presentation');
  // The original site displayed the regional landmarks as a persistent map layer.
  // Keep the captured source data separate from editable event features so students
  // can see the reference map without being able to alter it accidentally.
  const [originalRegion,setOriginalRegion]=useState('福江区');
  const originalRegions = useLoad(api, labMode ? null : `/ops/features/original-regions?region=${encodeURIComponent(originalRegion)}`);
  const host = useRef<HTMLDivElement>(null), mapRef = useRef<any>(null), layers = useRef<any>({});
  const grid=useRef<HTMLCanvasElement>(null);
  const previousRegion=useRef(originalRegion);
  const [panel,setPanel]=useState<'layers'|'drawing'|null>(null);
  const anchors=useMemo(()=>landmarkAnchors(originalRegions.data?.features || []),[originalRegions.data]);
  const [ready, setReady] = useState(false), [mapRevision, setMapRevision] = useState(0), [mode, setMode] = useState<MapShape>('Point'), [visible, setVisible] = useState(Object.keys(palette)), [tileError, setTileError] = useState(false);
  const drawing = useMapDrawing(mapRef, layers, mapRevision, String(e?.id ?? teachingEvent?.id ?? ''));
  const { sketch, drawing: isDrawing, readout } = drawing;
  const [editingFeature,setEditingFeature]=useState<any>(null),[hiddenIds,setHiddenIds]=useState<string[]>([]),[originalVisible,setOriginalVisible]=useState(true);
  const [selectedLandmark,setSelectedLandmark]=useState<any>(null);
  const [teachingVisible,setTeachingVisible]=useState(true),[selectedTeaching,setSelectedTeaching]=useState<any>(null);
  const teachingSource=diffusionMode?diffusionScenario:teachingEvent;
  const teachingId=teachingSource?.id;
  const teachingReceptors=useMemo(()=>(labLandmarks ?? caseLandmarks(teachingId,teachingSource)).map(f=>({...f,screening:diffusionMode&&!labMode?receptorStatus(f.geometry.coordinates,diffusionResult):{state:'unavailable',matched:0}})),[teachingId,teachingSource,diffusionMode,diffusionResult,labLandmarks,labMode]);
  const nameAnchors=useMemo(()=>{
    const all=originalVisible ? [...anchors] : [];
    if (!diffusionMode && teachingEvent) {
      if(teachingVisible)for(const site of landmarkAnchors(teachingReceptors))all.push({...site,priority:3,teaching:true});
      if(visible.includes('event'))all.push({
        feature:{id:teachingEvent.id,geometry:{type:'Point'}},name:teachingEvent.name,
        anchor:[teachingEvent.lon,teachingEvent.lat],priority:4,source:true
      });
    }
    return all;
  },[anchors,originalVisible,diffusionMode,teachingEvent,visible,teachingVisible,teachingReceptors]);
  const showLandmark=feature=>{setPanel(null);setSelectedTeaching(null);setSelectedLandmark(feature);};
  const showTeaching=feature=>{setPanel(null);setSelectedLandmark(null);setSelectedTeaching(feature);};
  useEffect(()=>{
    if(!panel)return;
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setPanel(null);};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[panel]);
  const [rangeVisible,setRangeVisible]=useState(true),[fitRevision,setFitRevision]=useState(0),[fitTarget,setFitTarget]=useState('extent');
  const requestedLabFit = useRef(false);
  useEffect(()=>{setEditingFeature(null);setHiddenIds([]);},[e?.id]);
  const editable = !!e && e.stage !== 'closed' && (e.canManage || e.members?.some(m => m.user_id === user.id && m.role === 'operator'));
  useEffect(() => { if ((window as any).maptalks) setReady(true); }, []);
  useEffect(() => {
    if (onBasemapUnavailable && (tileError || settings.error)) onBasemapUnavailable();
  }, [tileError,settings.error,onBasemapUnavailable]);
  useEffect(() => {
    if (!ready || !settings.data || !host.current) return;
    const m = (window as any).maptalks;
    if (!m?.TileLayer || !m.Map) { setTileError(true); return; }
    const tileUrl = settings.data.mapTileUrl;
    const imagery = tileUrl ? new m.TileLayer('imagery', { urlTemplate: tileUrl, attribution: false }) : null;
    const coast = originalRegion==='近海区';
    const map = new m.Map(host.current, { center: coast?[117.61,23.82]:[119.30845466, 26.02760201], zoom: coast?11:14, minZoom: 3, maxZoom: 18, attribution: false, baseLayer: imagery });
    setTileError(!imagery);
    let loaded = false; imagery?.on('tileload', () => { loaded = true; setTileError(false); }); const timer = imagery ? setTimeout(() => { if (!loaded) setTileError(true); }, 15000) : undefined;
    mapRef.current = map;
    layers.current = {
      originalRegions: new m.VectorLayer('original-regions').addTo(map),
      areaLabels: new m.VectorLayer('original-area-labels').addTo(map),
      regionNames: new m.VectorLayer('original-region-names').addTo(map),
      objects: new m.VectorLayer('objects').addTo(map),
      draft: new m.VectorLayer('draft').addTo(map),
      diffusion: new m.VectorLayer('diffusion-result').addTo(map),
      diffusionLabels: new m.VectorLayer('diffusion-labels').addTo(map),
      teachingLandmarks: new m.VectorLayer('teaching-landmarks').addTo(map)
    };
    setMapRevision(n => n + 1);
    const detachGrid = grid.current && attachCoordinateGrid(map,grid.current,m);
    const observer = new ResizeObserver(() => map.checkSize()); observer.observe(host.current);
    return () => { clearTimeout(timer); observer.disconnect(); detachGrid?.(); map.remove(); mapRef.current = null; layers.current = {}; };
  }, [ready, settings.data]);
  useEffect(() => {
    const layer = layers.current.objects; if (!layer || !data.data) return;
    const m = (window as any).maptalks; layer.clear();
    data.data.features.filter(feature => visible.includes(feature.properties.category)&&!hiddenIds.includes(feature.id)&&!diffusionMode).forEach(feature => {
      const g = feature.geometry, color = palette[feature.properties.category] || '#10d4f5', name = feature.properties.name || '';
      const geometry = g.type === 'Point' ? new m.Marker(g.coordinates, { symbol: { markerFile: `${base}/marker/paicha.png`, markerWidth: 24, markerHeight: 32, textName: name, textFill: '#fff', textHaloFill: '#17303b', textHaloRadius: 2, textDy: -36, textSize: 13 } }) : g.type === 'LineString' ? new m.LineString(g.coordinates, { symbol: { lineColor: color, lineWidth: 3 } }) : new m.Polygon(g.coordinates, { symbol: { lineColor: color, lineWidth: 2, polygonFill: color, polygonOpacity: .16 } });
      geometry.config('interactive', !isDrawing);
      geometry.setProperties(feature.properties); geometry.addTo(layer);
      if(feature.properties.style||feature.properties.highlightStyle){
        geometry.setSymbol(featureSymbol(g.type,feature.properties,color));
        if(feature.properties.highlightStyle){
          geometry.on('mouseover',()=>geometry.setSymbol(featureSymbol(g.type,feature.properties,color,true)));
          geometry.on('mouseout',()=>geometry.setSymbol(featureSymbol(g.type,feature.properties,color)));
        }
      }
    });
  }, [data.data, visible, mapRevision, base,hiddenIds,diffusionMode,isDrawing]);
  useEffect(() => {
    const layer = layers.current.originalRegions, areaLabels=layers.current.areaLabels;
    if (!layer) return;
    const m = (window as any).maptalks;
    layer.clear(); areaLabels?.clear();
    if (!originalVisible || !originalRegions.data?.features?.length) return;
    const semantic = (feature:any) => {
      const folder = (feature.properties?.folder || []).join(' ');
      if (/道路|公路|高速|铁路|航道/.test(folder)) return '#f4ad27';
      if (/河|江|湖|水系|海|岸线/.test(folder)) return '#24c87a';
      if (/行政区|边界|区域/.test(folder)) return '#00d4c8';
      if (/医院|卫生|医疗/.test(folder)) return '#bc8cff';
      if (/学校|教育/.test(folder)) return '#62a4ff';
      if (/公安|消防|应急/.test(folder)) return '#69d8d0';
      if (/企业|公司|装置|罐区|风险源|污染源/.test(folder)) return '#ff6bb1';
      if (/事故/.test(folder)) return '#ff6556';
      return '#35d5c3';
    };
    const makeSymbol = (feature:any, color:string) => {
      const folder = (feature.properties?.folder || []).join(' ');
      if (feature.geometry.type === 'Point') return {
        markerType: 'ellipse', markerFill: color, markerFillOpacity: .95,
        markerLineColor: '#fff', markerLineWidth: 1, markerWidth: /医院|学校|公安|消防/.test(folder) ? 14 : 11,
        markerHeight: /医院|学校|公安|消防/.test(folder) ? 14 : 11
      };
      const lineWidth = /边界|道路|河|江|水系/.test(folder) ? 2.5 : 1.5;
      const opacity = feature.geometry.type === 'Polygon' ? (/边界|行政区/.test(folder) ? .10 : .07) : 1;
      return feature.geometry.type === 'LineString'
        ? { lineColor: color, lineOpacity: .9, lineWidth }
        : { lineColor: color, lineOpacity: .9, lineWidth, polygonFill: color, polygonOpacity: opacity };
    };
    for (const { feature, anchor } of anchors) {
      const color = semantic(feature), geometry = feature.geometry, symbol = makeSymbol(feature, color);
      const shape = geometry.type === 'Point'
        ? new m.Marker(geometry.coordinates, { interactive: !diffusionMode && !isDrawing, symbol })
        : geometry.type === 'LineString'
          ? new m.LineString(geometry.coordinates, { interactive: !diffusionMode && !isDrawing, symbol })
          : new m.Polygon(geometry.coordinates, { interactive: !diffusionMode && !isDrawing, symbol });
      shape.setProperties({ ...feature.properties, originalRegion: true, originalId: feature.id }).addTo(layer);
      if(!diffusionMode&&!isDrawing){
        shape.on('click',()=>showLandmark(feature));
        shape.on('mouseover',()=>mapRef.current?.setCursor('pointer'));
        shape.on('mouseout',()=>mapRef.current?.resetCursor());
      }
      if(!diffusionMode&&geometry.type==='Polygon'&&feature.properties?.name&&areaLabels){
        const point=anchor;
        if(point){
          const marker=new m.Marker(point,{interactive:!isDrawing,symbol:{markerType:'ellipse',markerFill:color,markerLineColor:'#fff',markerLineWidth:1,markerWidth:8,markerHeight:8}}).addTo(areaLabels);
          if(!isDrawing)marker.on('click',()=>showLandmark({...feature,displayAnchor:point}));
        }
      }
    }
    const updateLabels=()=>{if(mapRef.current?.getZoom()>=15)areaLabels?.show();else areaLabels?.hide();};
    updateLabels();mapRef.current?.on('zoomend',updateLabels);
    return ()=>{mapRef.current?.off('zoomend',updateLabels);};
  }, [originalRegions.data, anchors, originalVisible, mapRevision, diffusionMode, isDrawing]);
  useEffect(() => {
    const map=mapRef.current, layer=layers.current.regionNames;
    if (!map || !layer) return;
    layer.clear();
    if (!nameAnchors.length) return;
    const m=(window as any).maptalks;
    const context=document.createElement('canvas').getContext('2d');
    const face='"Microsoft YaHei", sans-serif';
    if (context) context.font='13px '+face;
    const interactive=!diffusionMode && !isDrawing;
    const drawNames=()=>{
      const {width,height}=map.getSize();
      const visibleNames=layoutLandmarks(nameAnchors,{
        width, height, areas:!diffusionMode && map.getZoom()>=15,
        selectedId:selectedLandmark?.id ?? selectedTeaching?.id,
        measure:(name:string)=>context?.measureText(name).width || name.length*13,
        project:(point:number[])=>map.coordinateToContainerPoint(new m.Coordinate(point))
      });
      layer.clear();
      for(const {feature,anchor,name,selected,dx,dy,teaching,source} of visibleNames){
        const marker=new m.Marker(anchor,{interactive:interactive&&!source,symbol:{
          textName:name,textFaceName:face,textFill:selected?'#ffe672':source?'#ffb196':'#fff',
          textHaloFill:'#0c2937',textHaloRadius:2,textDx:dx,textDy:dy,textSize:13,
          ...(selected && {markerType:'ellipse',markerWidth:17,markerHeight:17,
            markerLineWidth:3,markerLineColor:'#ffe672',markerFill:'#12374b',markerFillOpacity:.25})
        }}).addTo(layer);
        if(interactive&&!source)marker.on('click',()=>teaching?showTeaching(feature):showLandmark(feature));
      }
    };
    const events='moveend zoomend rotateend pitchend resize';
    let frame=0;
    const queue=()=>{ cancelAnimationFrame(frame); frame=requestAnimationFrame(drawNames); };
    queue();
    map.on(events,queue);
    return ()=>{cancelAnimationFrame(frame);map.off(events,queue);};
  },[nameAnchors,mapRevision,diffusionMode,isDrawing,selectedLandmark?.id,selectedTeaching?.id]);
  useEffect(()=>{setSelectedLandmark(null);},[originalRegion]);
  useEffect(()=>{if(!originalVisible)setSelectedLandmark(null);},[originalVisible]);
  const fitCasePoints=!labMode&&!diffusionResult?.features?.length&&teachingReceptors.length>0;
  const receptorHits=teachingReceptors.filter(f=>f.screening.state==='inside');
  const canScreen=diffusionMode&&teachingReceptors.some(f=>f.screening.state!=='unavailable');
  useEffect(()=>{
    const layer=layers.current.teachingLandmarks;if(!layer)return;layer.clear();
    if(!teachingId)return;
    const m=(window as any).maptalks,colors={'居住区':'#ef89c0','学校':'#77aaff','医疗':'#bf8cff','应急资源':'#40dfce','交通':'#ffc35b','水环境':'#4ad9ff','监测点':'#9ce875','企业':'#f9a878'};
    if(!diffusionMode&&teachingEvent&&visible.includes('event')){
      new m.Marker([teachingEvent.lon,teachingEvent.lat],{interactive:false,symbol:{
        markerType:'ellipse',markerWidth:20,markerHeight:20,markerFill:'#fa684e',markerLineColor:'#fff',
        markerLineWidth:2
      }}).addTo(layer);
    }
    if(!teachingVisible)return;
    for(const f of teachingReceptors){
      const color=colors[f.properties.kind]||'#61e8e7';
      const hit=f.screening.state==='inside';
      const selected=labMode && f.id===labSelectedLandmarkId;
      const marker=new m.Marker(f.geometry.coordinates,{interactive:!isDrawing,symbol:{
        markerType:'ellipse',markerFill:color,markerWidth:hit||selected?18:13,markerHeight:hit||selected?18:13,
        markerLineColor:selected?'#fff39b':hit?'#ff4b28':'#fff',markerLineWidth:hit||selected?4:2,
        ...(diffusionMode && {textName:f.properties.name,textFill:'#fff',textHaloFill:'#102832',textHaloRadius:3,textDy:-21,textSize:12})
      }}).addTo(layer);
      if(!isDrawing)marker.on('click',()=>{if(labMode)onLabLandmark?.(f.id);else showTeaching(f);});
    }
  },[teachingReceptors,teachingVisible,mapRevision,isDrawing,labMode,onLabLandmark,labSelectedLandmarkId,teachingId,diffusionMode,teachingEvent,visible]);
  useEffect(()=>{setSelectedTeaching(null);},[teachingReceptors,teachingVisible]);
  const resetView=()=>{
    const map=mapRef.current;
    if(!map||diffusionMode)return;
    setPanel(null);
    setSelectedLandmark(null);
    setSelectedTeaching(null);
    if(teachingEvent){
      const points=[[teachingEvent.lon,teachingEvent.lat],...teachingReceptors.map(f=>f.geometry.coordinates)];
      const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
      const extent=new (window as any).maptalks.Extent(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys));
      const {width,height}=map.getSize();
      const right=width>900?245:0;
      const room=Math.max(.3,Math.min((width-right-136)/width,(height-(right?230:150))/height));
      const zoom=points.length>1 ? Math.min(18,map.getFitZoom(extent,true)+Math.log2(room)) : 16;
      map.setCenterAndZoom(extent.getCenter(),zoom);
      if(right)map.setCenter(map.containerPointToCoordinate({x:(width+right)/2,y:height/2}));
    }else if(e?.lon!=null&&e?.lat!=null){
      map.setCenterAndZoom([e.lon,e.lat],16);
    }else if(originalRegion==='近海区'){
      map.setCenterAndZoom([117.61,23.82],11);
    }else{
      map.setCenterAndZoom([119.308455,26.027602],14);
    }
  };
  useEffect(resetView,[diffusionMode,teachingEvent,e?.id,e?.lon,e?.lat,mapRevision]);
  useEffect(() => {
    // A map becoming ready must not override an explicitly opened case.
    if(previousRegion.current===originalRegion)return;
    previousRegion.current=originalRegion;
    const map=mapRef.current;if(!map||!originalRegion)return;
    const center=originalRegion==='近海区'?[117.61,23.82]:[119.308455,26.027602];
    map.setCenterAndZoom(center,originalRegion==='近海区'?11:14);
  }, [originalRegion,mapRevision]);
  useEffect(()=>{setRangeVisible(true);setFitTarget('extent');},[diffusionResult?.id,teachingId]);
  useEffect(()=>{
    if(!diffusionMode||!mapRef.current||!layers.current.diffusion||!diffusionScenario)return;
    const m=(window as any).maptalks,layer=layers.current.diffusion,labels=layers.current.diffusionLabels;layer.clear();labels?.clear();
    const scenario=diffusionScenario;
    if(rangeVisible&&diffusionResult?.input?.mode==='calculation')for(const [featureIndex,f] of (diffusionResult.features||[]).entries()){
      const g=f.geometry,isGas=['gas','gaussian-puff'].includes(diffusionResult.source?.model),index=diffusionLevel(f,featureIndex),color=isGas?'#ffd75a':diffusionColors[index%diffusionColors.length],name=f.properties?.name||f.properties?.data?.['阈值名称']||`阈值 ${index+1}`;
      // Gas polygons are individual grid triangles with a shared threshold.
      // Preserve their no-outline style; otherwise every internal grid edge
      // would look like a separate concentration boundary.
      const symbol=isGas&&f.properties?.style?featureSymbol(g.type,f.properties,color):g.type==='Point'?{markerType:'ellipse',markerFill:color,markerWidth:12,markerHeight:12,markerLineColor:'#fff',markerLineWidth:2}:{lineColor:color,lineOpacity:.98,lineWidth:3,polygonFill:color,polygonOpacity:.18};
      const shape=g.type==='Point'?new m.Marker(g.coordinates,{symbol}):g.type==='LineString'?new m.LineString(g.coordinates,{symbol}):g.type==='MultiPolygon'?new m.MultiPolygon(g.coordinates,{symbol}):new m.Polygon(g.coordinates,{symbol});
      shape.setProperties(f.properties).addTo(layer);
      const anchor=!isGas&&!isSlab?diffusionAnchor(g):null;if(anchor&&labels)new m.Marker(anchor,{interactive:false,symbol:{markerType:'ellipse',markerFill:color,markerFillOpacity:0,markerLineWidth:0,textName:name,textFill:'#fff',textHaloFill:'#17303b',textHaloRadius:3,textDy:0,textSize:12}}).addTo(labels);
    }
    if (rangeVisible && diffusionResult?.windLine) {
      const line=diffusionResult.windLine;
      if(!classroomPlume||Math.abs(line[0][0]-line[1][0])<=180){
        new m.LineString(line,{interactive:false,arrowStyle:'classic',arrowPlacement:'vertex-last',symbol:{lineColor:'#29e5fb',lineWidth:3,lineDasharray:[8,5]}}).addTo(labels);
        new m.Marker(line[1],{interactive:false,symbol:{markerType:'ellipse',markerFill:'#29e5fb',markerWidth:5,markerHeight:5,textName:classroomPlume?`下风 ${modelNumber(classroomPlume.bearing)}°`:'下风向',textFill:'#fff',textHaloFill:'#102832',textHaloRadius:3,textDy:-14}}).addTo(labels);
      }
    }
    if(rangeVisible&&classroomPlume){
      const {peak,farthest}=classroomPlume;
      const mark=(point:any,label:string,color:string,textDy:number)=>new m.Marker([point.lon,point.lat],{interactive:false,symbol:{markerType:'diamond',markerFill:color,markerWidth:11,markerHeight:11,markerLineColor:'#142f3a',markerLineWidth:2,textName:label,textFill:'#fff',textHaloFill:'#142f3a',textHaloRadius:3,textSize:12,textDy}}).addTo(labels);
      mark(peak,`采样峰值 ${modelNumber(peak.concentration)} mg/m³`,'#fff',17);
      if(farthest&&farthest!==peak)mark(farthest,`最远达阈值采样点 ${modelNumber(farthest.x)} m`,'#ffde84',36);
    }
    new m.Marker([scenario.lon,scenario.lat],{symbol:{markerType:'ellipse',markerFill:'#ff3b30',markerWidth:18,markerHeight:18,markerLineColor:'#fff',markerLineWidth:3,textName:classroomPlume?'模型源点':(scenario.sourceLabel||'事故点')+' · '+scenario.name,textFill:'#fff',textHaloFill:'#183743',textHaloRadius:3,textDy:-24,textSize:14}}).addTo(labels);
  },[diffusionMode,diffusionResult,diffusionScenario,mapRevision,rangeVisible,isSlab]);
  useEffect(()=>{
    const map=mapRef.current;if(!diffusionMode||!map||!host.current||!diffusionScenario||(labCamera&&!labCameraActive))return;
    let applyingCamera = false;
    const rememberCamera = () => {
      if (!labCamera || applyingCamera) return;
      const centre = map.getCenter();
      labCamera.current = {center:[centre.x,centre.y],zoom:map.getZoom()};
    };
    const fit=()=>{
      const box=host.current?.getBoundingClientRect();if(!box||box.width<1||box.height<1)return;
      applyingCamera=true;
      try {
        map.checkSize();
        if(labCamera?.current&&!requestedLabFit.current){
          map.setCenterAndZoom(labCamera.current.center,labCamera.current.zoom);
        } else {
          const panel=diffusionPanelOpen?diffusionPanelRef?.current?.getBoundingClientRect():null,toolbar=diffusionToolbarRef?.current?.getBoundingClientRect();
          const padding=diffusionMapViewport(box.width,box.height,panel?{width:panel.width,height:panel.height,top:panel.top-box.top,right:panel.right-box.left}:null,toolbar?toolbar.bottom-box.top:labMode?0:150);
          const features=fitTarget==='accident'?[]:[
            ...(diffusionResult?.features||[]),...(labFitFeatures||[]),...(labLandmarks||[]),
            ...(fitCasePoints?teachingReceptors:[]),
          ];
          const vertices=features.flatMap(f=>f.geometry.type==='Point'?[f.geometry.coordinates]:f.geometry.type==='LineString'?f.geometry.coordinates:f.geometry.coordinates.flat(f.geometry.type==='MultiPolygon'?2:1));
          if(fitTarget!=='accident'&&classroomPlume){
            const {peak,farthest,windLine}=classroomPlume;
            vertices.push([peak.lon,peak.lat],...(farthest?[[farthest.lon,farthest.lat]]:[]));
            if(Math.abs(windLine[0][0]-windLine[1][0])<=180)vertices.push(windLine[1]);
          }
          vertices.push([diffusionScenario.lon,diffusionScenario.lat]);
          const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1]),extent=new (window as any).maptalks.Extent(Math.min(...xs)-.0001,Math.min(...ys)-.0001,Math.max(...xs)+.0001,Math.max(...ys)+.0001);
          const zoom=vertices.length>1?Math.min(18,map.getFitZoom(extent,true)+padding.zoomAdjustment):16;
          map.setCenterAndZoom(extent.getCenter(),zoom);
          map.setCenter(map.containerPointToCoordinate({x:box.width/2-padding.offsetX,y:box.height/2-padding.offsetY}));
        }
      } finally { applyingCamera=false; }
      if (requestedLabFit.current) {
        requestedLabFit.current=false;
        rememberCamera();
      }
    };
    if(labCamera) map.on('moveend zoomend',rememberCamera);
    const frame=requestAnimationFrame(fit),observer=new ResizeObserver(fit);observer.observe(host.current);if(diffusionPanelRef?.current)observer.observe(diffusionPanelRef.current);if(diffusionToolbarRef?.current)observer.observe(diffusionToolbarRef.current);
    return()=>{if(labCamera) map.off('moveend zoomend',rememberCamera);cancelAnimationFrame(frame);observer.disconnect();};
  },[diffusionMode,diffusionResult,diffusionScenario,mapRevision,diffusionPanelOpen,fitRevision,fitTarget,labMode,labLandmarks,labFitFeatures,labCamera,labCameraActive,fitCasePoints,teachingReceptors]);
  const fitMap = (target:string) => {
    if (labCamera) requestedLabFit.current=true;
    setFitTarget(target);
    setFitRevision(value=>value+1);
  };
  const start = (tool: Parameters<typeof drawing.start>[0], shape: MapShape) => {
    setEditingFeature(null);
    setSelectedLandmark(null);
    setSelectedTeaching(null);
    drawing.start(tool, shape);
  };
  const clear = () => { setEditingFeature(null); drawing.clear(); };
  const save = () => {
    if (!editable || !drawing.payload || !sketch) return;
    const payload = drawing.payload;
    const defaultCategory = sketch.shape === 'LineString' ? 'route' : sketch.shape === 'Point' ? 'point' : 'area';
    const categories = ['point', 'route', 'area', 'isolation', 'evacuation'].map(value => ({ value, label: names[value] }));
    act(editingFeature ? '保存重绘标注' : '保存空间标注',
      [f('name', '标注名称'), f('category', '用途', 'select', categories)], async values => {
        if (editingFeature) {
          await api(`/ops/features/${editingFeature.id}`, { method:'PUT', body:{
            version:editingFeature.version, geometry:payload.geometry, properties:{ ...editingFeature.properties, ...values },
          } });
        } else {
          await api(`/ops/events/${e.id}/features`, { method:'POST', body:{ ...values, ...payload } });
        }
        clear();
      }, { name:editingFeature?.properties.name, category:editingFeature?.properties.category ?? defaultCategory });
  };
  const locate=f=>{const map=mapRef.current;if(!map)return;const g=f.geometry;if(g.type==='Point'){map.setCenter(g.coordinates.slice(0,2));map.setZoom(16);return;}const coords=g.type==='LineString'?g.coordinates:g.coordinates.flat(),xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]),m=(window as any).maptalks;map.fitExtent(new m.Extent(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)),0,{animation:false});};
  const landmarks=originalRegions.data?.features||[];
  const selectLandmark=(id:string)=>{const feature=landmarks.find(f=>f.id===id);if(!feature)return;setOriginalVisible(true);showLandmark(feature);locate(feature);};
  const redraw=f=>{start('annotation',f.geometry.type);setEditingFeature(f);setMode(f.geometry.type);locate(f);};
  const vertexCount = sketch?.points.length ?? 0;
  const instruction = sketch?.shape === 'Circle'
    ? ['点击地图选择圆心。', '点击地图选择圆边。', '核对半径后完成绘制。'][vertexCount]
    : sketch?.shape === 'Point' ? '在地图上点击标注位置。'
    : `依次点击地图落点，至少 ${drawing.minimum} 个。`;
  const isGas=['gas','gaussian-puff'].includes(diffusionResult?.source?.model);
  const diffusionLegend=isGas&&diffusionResult?.features?.length?[{level:0,label:`≥ ${diffusionResult.input.mapping?.level} mg/m³`,value:'',color:'#ff762f'}]:[...(diffusionResult?.features||[])].map((feature,index)=>{const level=diffusionLevel(feature,index),data=feature.properties?.data||{};return {level,label:`阈值 ${level+1}`,value:[data['核定阈值']??data['浓度阈值'],data['单位']??data['浓度单位']].filter(Boolean).join(' '),color:diffusionColors[level%diffusionColors.length]};}).filter((item,index,list)=>list.findIndex(x=>x.level===item.level)===index).sort((a,b)=>a.level-b.level);
  const slabThresholds=isSlab&&rangeVisible&&diffusionLegend.length>0&&<div className={s.slabThresholds}>
    <strong>SLAB 阈值图例</strong>
    <ul aria-label="SLAB 阈值图例">
      {diffusionLegend.map(item=><li key={item.level}>
        <i aria-hidden="true" style={{backgroundColor:item.color}} />
        <span>{item.label}</span>
        <b>{item.value}</b>
      </li>)}
    </ul>
  </div>;
  const statusText=diffusionMode
    ? '扩散推演大地图 · '+(diffusionResult?.boundaryCount??0)+' 条边界 · '+(diffusionResult?.features?.some(f=>f.geometry.type==='Polygon')?'含浓度区域':'边界显示')+' · '+(originalVisible&&!labMode?'原站地标 '+(originalRegions.data?.features?.length||0)+' 个 · ':'')+'拖动平移，滚轮缩放'
    : (originalVisible&&!labMode?'原站地标 '+(originalRegions.data?.features?.length||0)+' 个 · ':'')+(data.data?.features.length||0)+' 个本地空间对象';
  return <div className={s.viewport}><Script src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive" onReady={() => {
    if ((window as any).maptalks?.TileLayer) setReady(true);
    else setTileError(true);
  }} onError={() => setTileError(true)} />
    {!diffusionMode&&<canvas ref={grid} className={s.grid} aria-hidden="true"/>}
    <div ref={host} className={s.map} aria-label={diffusionMode?'扩散推演大地图':'事件卫星态势地图'} />
    {(data.error || settings.error || (tileError&&(diffusionMode || !mapRevision))) && <div className={s.error}><Alert type="warning" message={data.error || settings.error || (diffusionMode?'卫星底图暂不可用，扩散计算图层仍可查看':'地图组件暂不可用，请刷新页面。')} action={<Button onClick={() => { data.reload(); settings.reload(); }}>重试</Button>} /></div>}
    {!diffusionMode&&<>
    <div className={s.panelSwitch}>
      <Button aria-controls="map-layers" aria-expanded={panel==='layers'} type={panel==='layers'?'primary':'default'} onClick={()=>setPanel(panel==='layers'?null:'layers')}>图层</Button>
      <Button aria-controls="map-drawing" aria-expanded={panel==='drawing'} type={panel==='drawing'?'primary':'default'} onClick={()=>setPanel(panel==='drawing'?null:'drawing')}>{isDrawing?'绘图中':'绘图'}</Button>
    </div>
    <div className={s.zoom} role="group" aria-label="地图视野">
      <Button aria-label="放大地图" icon={<PlusOutlined/>} onClick={()=>mapRef.current?.zoomIn()}/>
      <Button aria-label="缩小地图" icon={<MinusOutlined/>} onClick={()=>mapRef.current?.zoomOut()}/>
      <Button aria-label="还原地图视野" title="还原地图视野" icon={<AimOutlined/>} onClick={resetView}>复位</Button>
    </div>
    <aside id="map-drawing" className={`${s.tools} ${panel==='drawing'?s.panelOpen:''}`} aria-label="绘图工具">
      <h3>绘图工具</h3>
      <div className={s.drawingModes}>
        <Button icon={<AimOutlined />} type={isDrawing && sketch?.tool==='distance'?'primary':'default'} disabled={!mapRevision} onClick={()=>start('distance','LineString')}>测距</Button>
        <Button icon={<BorderOutlined />} type={isDrawing && sketch?.tool==='area'?'primary':'default'} disabled={!mapRevision} onClick={()=>start('area','Polygon')}>测面积</Button>
        <Button icon={<EditOutlined />} type={isDrawing && sketch?.tool==='route'?'primary':'default'} disabled={!mapRevision} onClick={()=>start('route','LineString')}>手绘路径</Button>
      </div>
      {isDrawing && <div className={s.drawingProgress}>
        <p aria-live="polite">{instruction} 已选 {vertexCount} 点。{drawing.limit>drawing.minimum && vertexCount===drawing.limit && ' 已达到点位上限。'}</p>
        {drawing.error && <p role="alert">{drawing.error}</p>}
        <Button type="primary" block disabled={vertexCount<drawing.minimum} onClick={drawing.finish}>完成绘制</Button>
        <div className={s.drawingActions}>
          <Button size="small" disabled={!vertexCount} onClick={drawing.undo}>撤销上一步</Button>
          <Button size="small" onClick={clear}>取消</Button>
        </div>
      </div>}
      {readout && <output className={s.drawingResult}>{readout}</output>}
      {sketch?.finished && <>
        {drawing.payload && !editable && <p className={s.drawingNote}>已绘制临时路径。课堂事件有编辑权限时可保存标注。</p>}
        {drawing.payload && editable && <Button block type="primary" onClick={save}>保存标注</Button>}
        <Button block onClick={clear}>清除绘制</Button>
      </>}
      {editable && !isDrawing && !sketch?.finished && <>
        <Select aria-label="标注绘制类型" value={mode} onChange={setMode} options={[{value:'Point',label:'标注点'},{value:'LineString',label:'路线'},{value:'Polygon',label:'区域'},{value:'Circle',label:'圆形范围'}]}/>
        <Button block icon={<EnvironmentOutlined />} disabled={!mapRevision} onClick={()=>start('annotation',mode)}>开始标注</Button>
      </>}
    </aside>
    <aside id="map-layers" aria-label="地图图层" className={`${s.layers} ${panel==='layers'?s.panelOpen:''}`}>
      <h3>图层</h3>{teachingEvent&&<div className={s.teachingLayers}><Checkbox checked={teachingVisible} onChange={ev=>setTeachingVisible(ev.target.checked)}>案例假设地标（{teachingReceptors.length} 个）</Checkbox><small>教学假设，非真实设施。</small></div>}
      <Space wrap><Checkbox checked={originalVisible} onChange={event => setOriginalVisible(event.target.checked)}>原站区域地标（{landmarks.length}）</Checkbox><Select size="small" aria-label="原站地标区域" value={originalRegion} onChange={setOriginalRegion} options={[{value:'福江区',label:'福江区 · 201个'},{value:'近海区',label:'近海区 · 456个'}]} /></Space>
      <Select className={s.landmarkSearch} showSearch allowClear aria-label="搜索并定位原站地标" placeholder="搜索地标名称或目录" value={selectedLandmark?.id} optionFilterProp="searchText" onChange={id=>id?selectLandmark(id):setSelectedLandmark(null)} options={landmarks.map(f=>({value:f.id,label:f.properties.name||'未命名地标',searchText:[f.properties.name,...(f.properties.folder||[])].join(' ')}))} />
      <p className={s.landmarkHint}>名称自动避让，放大或搜索可查看地标。</p>
      <OriginalRegionMap api={api}/>
      <MapFeatureManager api={api} e={e} user={user} revision={revision} onRefresh={()=>{data.reload();refresh?.();}} onLocate={locate} onRedraw={editable?redraw:undefined} hiddenIds={hiddenIds} onHiddenChange={setHiddenIds}/>
      <Checkbox.Group value={visible} onChange={v => setVisible(v as string[])} options={Object.keys(palette).map(value => ({ value, label: value === 'event' ? '事故地点' : names[value] }))} />
      <Button onClick={() => attempt(async () => { const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/geo+json' }), link = document.createElement('a'), url = URL.createObjectURL(blob); link.href = url; link.download = '事件空间数据.geojson'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); })} disabled={!data.data}>导出图层</Button>
    </aside>
    {selectedLandmark&&originalVisible&&<section className={s.landmarkDetail} aria-label="地标详情"><button className={s.landmarkClose} aria-label="关闭地标详情" onClick={()=>setSelectedLandmark(null)}>×</button><strong>{selectedLandmark.properties.name||'未命名地标'}</strong><p>原目录：{(selectedLandmark.properties.folder||[]).join(' / ')||'未分类'}</p><p>图形：{({Point:'点',LineString:'路线',Polygon:'区域'} as any)[selectedLandmark.geometry.type]||selectedLandmark.geometry.type}</p>{selectedLandmark.geometry.type==='Point'&&<p>坐标：{selectedLandmark.geometry.coordinates.slice(0,2).join(', ')}</p>}{selectedLandmark.geometry.type==='Polygon'&&<p>区域名称标记位于范围内部，用于显示；并非设施实测坐标。</p>}<p>来源：{originalRegions.data?.collectionName||'原站教学地图'}（历史教学资料）</p><Button size="small" onClick={()=>locate(selectedLandmark)}>定位到地标</Button></section>}
    </>}
    {!labMode&&selectedTeaching&&teachingVisible&&<section className={s.teachingDetail} aria-label="教学假设地标详情"><button className={s.landmarkClose} aria-label="关闭教学地标详情" onClick={()=>setSelectedTeaching(null)}>×</button><strong>{selectedTeaching.properties.name}</strong><p>所属案例：{selectedTeaching.properties.caseName}</p><p>类别：{selectedTeaching.properties.kind} · {selectedTeaching.properties.placement}</p><p>{selectedTeaching.properties.description}</p>{diffusionMode&&<p className={s.receptorFinding}>{selectedTeaching.screening.state==='inside'?'落在当前已绘制的超阈值区域内；请核对阈值、时刻和模型适用性。':selectedTeaching.screening.state==='outside'?'未落在当前已绘制的超阈值区域内；不能据此判定安全。':'当前无可用于判读的计算区域；请先生成范围。'}</p>}<p>来源：{selectedTeaching.properties.source}；距案例源点约 {selectedTeaching.properties.distance} 米。</p><p>仅供课堂练习，不代表真实设施或疏散位置。</p></section>}
    {diffusionMode&&<div className={s.diffusionControls}><Button onClick={()=>fitMap('accident')}>定位事故</Button><Button onClick={()=>fitMap('extent')}>{fitCasePoints?'适配案例点位':'适配扩散范围'}</Button><Button disabled={!diffusionResult?.features?.length} onClick={()=>setRangeVisible(v=>!v)}>{rangeVisible?'隐藏扩散范围':'显示扩散范围'}</Button><Button disabled={!teachingReceptors.length} onClick={()=>setTeachingVisible(v=>!v)}>{teachingVisible?'隐藏假设地标':'显示假设地标'}</Button>{!labMode&&<Button onClick={()=>onChange('map',teachingEvent?{teachingCase:teachingEvent.id}:e?{event:e.id}:{})}>返回一张图</Button>}</div>}
    {diffusionMode&&!labMode&&teachingVisible&&teachingReceptors.length>0&&<div className={s.teachingNotice}><strong>教学受体判读</strong><span>{canScreen?`${receptorHits.length} / ${teachingReceptors.length} 个假设地标落在已绘制的超阈值区域内`:'生成计算区域后，可逐点判读假设地标'}</span><small>橙红外圈标出落入区域的点。其余点不能判定安全；图层仅对应当前阈值与计算条件。</small><small>结合教材第 7.3.1 节，继续核对风速、稳定度、地面条件与释放高度。</small></div>}
    {diffusionMode&&rangeVisible&&classroomPlume&&<details open className={s.plumeReadout} aria-label="烟羽地图判读">
      <summary>烟羽地图判读</summary>
      <dl>
        <div><dt>绘图阈值</dt><dd>{modelNumber(classroomPlume.level)} mg/m³</dd></div>
        <div><dt>风向</dt><dd>来向 {modelNumber((classroomPlume.bearing+180)%360)}° → 去向 {modelNumber(classroomPlume.bearing)}° · {modelNumber(classroomPlume.wind)} m/s</dd></div>
        <div><dt>地面采样峰值</dt><dd>{modelNumber(classroomPlume.peak.concentration)} mg/m³</dd></div>
        <div><dt>最远达阈值采样点</dt><dd>{classroomPlume.farthest?`下风 ${modelNumber(classroomPlume.farthest.x)} m`:'网格内未达到阈值'}</dd></div>
      </dl>
      <ul aria-label="地面浓度分级">{classroomPlume.bands.map(band=><li key={band.lower}><i style={{background:band.color}}/>{band.upper==null?`≥ ${modelNumber(band.lower)}`:`${modelNumber(band.lower)} 至 < ${modelNumber(band.upper)}`} mg/m³</li>)}</ul>
      {classroomPlume.bands.length>0&&<small>黄线为绘图阈值等值线，蓝箭头为下风方向。</small>}
      <small>{classroomPlume.clipped?'达阈值采样点触及网格边缘，范围以已计算网格为限。':`首列采样在下风 ${modelNumber(classroomPlume.firstDistance)} m。`} 模型预测供课堂判读。</small>
    </details>}
    {diffusionMode&&diffusionSummary&&<aside className={diffusionSummary.className} aria-label="扩散图层说明">
      <b>{diffusionSummary.heading}</b>
      {slabThresholds}
      <p>{diffusionSummary.note}</p>
    </aside>}
    {diffusionMode&&!diffusionSummary&&slabThresholds&&<aside className={s.diffusionLegend}>{slabThresholds}</aside>}
    {diffusionMode&&rangeVisible&&!isSlab&&!classroomPlume&&diffusionLegend.length>0&&<div className={s.diffusionLegend}><strong>计算阈值图例</strong>{diffusionLegend.map(item=><span key={item.level}><i style={{background:item.color}} />{item.label}{item.value!==''?` · ${item.value}`:''}</span>)}{isGas&&<small>橙色：网格内超阈值区域；黄色：等值线</small>}</div>}
    <div className={s.status}>
      {!diffusionMode && tileError && !!mapRevision && <span className={s.offline}>卫星底图不可用，已显示坐标网格 <button onClick={()=>settings.reload()}>重试</button> · </span>}
      {statusText}{editingFeature&&` · 重绘：${editingFeature.properties.name}`}{!tileError && settings.data?.mapAttribution && <span> · 底图 {settings.data.mapAttribution}</span>}
    </div>
  </div>;
}
