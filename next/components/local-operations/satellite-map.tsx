import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Select, Space, Typography } from 'antd';
import { AimOutlined, BorderOutlined, EditOutlined, EnvironmentOutlined } from '@ant-design/icons';
import Script from 'next/script';
import { classroomBasePath } from './classroom-config';
import OfflineMap from './map-offline';
import MapFeatureManager from './map-feature-manager';
import OriginalRegionMap from './original-region-map';
import {featureSymbol} from './map-feature-style';
import {diffusionMapViewport,type DiffusionMapCamera} from './diffusion-map-viewport';
import { attempt, f, names, useLoad } from './common';
import s from '../../styles/original-spatial.module.css';
const {labelPoint}=require('../../../local/landmark-label-point.cjs');
const {landmarks:caseLandmarks}=require('../../../local/case-teaching-landmarks.cjs');
const {receptorStatus}=require('../../../local/teaching-receptor-analysis.cjs');
const palette: any = { event: '#ff6556', monitor: '#10d4f5', resource: '#33c99c', route: '#69c5ff', isolation: '#ffb94a', evacuation: '#dc87ff', area: '#b0a2ff', point: '#00d4ff' };
const diffusionColors=['#ff3b30','#ff8a00','#ffd60a','#20c997','#00b7ff','#7b61ff'];
const diffusionLevel=(feature:any,index:number)=>{const data=feature?.properties?.data||{};const raw=data['阈值序号']??data.thresholdIndex??feature?.properties?.thresholdIndex??index+1;const value=Number(raw);return Number.isFinite(value)&&value>0?Math.max(0,Math.floor(value)-1):index;};
const diffusionAnchor=(geometry:any)=>{if(geometry.type==='Point')return geometry.coordinates;const points=geometry.type==='LineString'?geometry.coordinates:geometry.coordinates?.[0]||[];if(!points.length)return null;const sum=points.reduce((a,p)=>[a[0]+p[0],a[1]+p[1]],[0,0]);return [sum[0]/points.length,sum[1]/points.length];};
export default function SatelliteMap(props: any) {
  const { api, e, user, revision, act, onChange,refresh,diffusionMode=false,diffusionResult,diffusionScenario,diffusionPanelRef,diffusionToolbarRef,diffusionPanelOpen=true,labLandmarks,labFitFeatures,onLabLandmark,labSelectedLandmarkId,onBasemapUnavailable } = props, base = classroomBasePath;
  const labCamera:DiffusionMapCamera|undefined = props.labCamera;
  const labCameraActive = props.labCameraActive;
  const labMode = Array.isArray(labLandmarks);
  const data = useLoad(api, labMode ? null : `/ops/geojson${e ? `?eventId=${e.id}` : ''}`, revision), settings = useLoad(api, '/ops/presentation');
  // The original site displayed the regional landmarks as a persistent map layer.
  // Keep the captured source data separate from editable event features so students
  // can see the reference map without being able to alter it accidentally.
  const [originalRegion,setOriginalRegion]=useState('福江区');
  const originalRegions = useLoad(api, labMode ? null : `/ops/features/original-regions?region=${encodeURIComponent(originalRegion)}`);
  const host = useRef<HTMLDivElement>(null), mapRef = useRef<any>(null), layers = useRef<any>({}), draw = useRef<any>(null);
  const originalRegionMounted=useRef(false);
  const [ready, setReady] = useState(false), [mapRevision, setMapRevision] = useState(0), [offline, setOffline] = useState(false), [draft, setDraft] = useState<any>(null), [tool, setTool] = useState(''), [mode, setMode] = useState('Point'), [measure, setMeasure] = useState(''), [visible, setVisible] = useState(Object.keys(palette)), [tileError, setTileError] = useState(false);
  const [editingFeature,setEditingFeature]=useState<any>(null),[hiddenIds,setHiddenIds]=useState<string[]>([]),[originalVisible,setOriginalVisible]=useState(true);
  const [selectedLandmark,setSelectedLandmark]=useState<any>(null);
  const [teachingVisible,setTeachingVisible]=useState(true),[teachingCase,setTeachingCase]=useState('ach-hcn'),[selectedTeaching,setSelectedTeaching]=useState<any>(null);
  const [rangeVisible,setRangeVisible]=useState(true),[fitRevision,setFitRevision]=useState(0),[fitTarget,setFitTarget]=useState('extent');
  const requestedLabFit = useRef(false);
  useEffect(()=>{setEditingFeature(null);setHiddenIds([]);setDraft(null);setTool('');layers.current.draft?.clear();},[e?.id]);
  const editable = !!e && e.stage !== 'closed' && (e.canManage || e.members.some(m => m.user_id === user.id && m.role === 'operator'));
  useEffect(() => { if ((window as any).maptalks) setReady(true); }, []);
  useEffect(() => {
    if (onBasemapUnavailable && (tileError || settings.error)) onBasemapUnavailable();
  }, [tileError,settings.error,onBasemapUnavailable]);
  useEffect(() => {
    if (!ready || !settings.data || !host.current || offline) return;
    const m = (window as any).maptalks;
    if (!m?.TileLayer || !m.Map) { setTileError(true); return; }
    const tileUrl = settings.data.mapTileUrl;
    const imagery = tileUrl ? new m.TileLayer('imagery', { urlTemplate: tileUrl, attribution: false }) : null;
    const map = new m.Map(host.current, { center: [119.30845466, 26.02760201], zoom: 16, minZoom: 3, maxZoom: 18, attribution: false, baseLayer: imagery });
    setTileError(!imagery);
    let loaded = false; imagery?.on('tileload', () => { loaded = true; setTileError(false); }); const timer = imagery ? setTimeout(() => { if (!loaded) setTileError(true); }, 15000) : undefined;
    mapRef.current = map; layers.current = { originalRegions: new m.VectorLayer('original-regions').addTo(map), areaLabels:new m.VectorLayer('original-area-labels').addTo(map), objects: new m.VectorLayer('objects').addTo(map), draft: new m.VectorLayer('draft').addTo(map), diffusion:new m.VectorLayer('diffusion-result').addTo(map), diffusionLabels:new m.VectorLayer('diffusion-labels').addTo(map), teachingLandmarks:new m.VectorLayer('teaching-landmarks').addTo(map) }; setMapRevision(n => n + 1);
    const observer = new ResizeObserver(() => map.checkSize()); observer.observe(host.current);
    return () => { clearTimeout(timer); observer.disconnect(); draw.current?.remove(); draw.current = null; map.remove(); mapRef.current = null; layers.current = {}; };
  }, [ready, settings.data, offline]);
  useEffect(() => {
    const layer = layers.current.objects; if (!layer || !data.data) return;
    const m = (window as any).maptalks; layer.clear();
    data.data.features.filter(feature => visible.includes(feature.properties.category)&&!hiddenIds.includes(feature.id)&&!diffusionMode).forEach(feature => {
      const g = feature.geometry, color = palette[feature.properties.category] || '#10d4f5', name = feature.properties.name || '';
      const geometry = g.type === 'Point' ? new m.Marker(g.coordinates, { symbol: { markerFile: `${base}/marker/paicha.png`, markerWidth: 24, markerHeight: 32, textName: name, textFill: '#fff', textHaloFill: '#17303b', textHaloRadius: 2, textDy: -36, textSize: 13 } }) : g.type === 'LineString' ? new m.LineString(g.coordinates, { symbol: { lineColor: color, lineWidth: 3 } }) : new m.Polygon(g.coordinates, { symbol: { lineColor: color, lineWidth: 2, polygonFill: color, polygonOpacity: .16 } });
      geometry.setProperties(feature.properties); geometry.addTo(layer);
      if(feature.properties.style||feature.properties.highlightStyle){
        geometry.setSymbol(featureSymbol(g.type,feature.properties,color));
        if(feature.properties.highlightStyle){
          geometry.on('mouseover',()=>geometry.setSymbol(featureSymbol(g.type,feature.properties,color,true)));
          geometry.on('mouseout',()=>geometry.setSymbol(featureSymbol(g.type,feature.properties,color)));
        }
      }
    });
  }, [data.data, visible, mapRevision, base,hiddenIds,diffusionMode]);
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
      const name = feature.properties?.name || '';
      const folder = (feature.properties?.folder || []).join(' ');
      if (feature.geometry.type === 'Point') return {
        markerType: 'ellipse', markerFill: color, markerFillOpacity: .95,
        markerLineColor: '#fff', markerLineWidth: 1, markerWidth: /医院|学校|公安|消防/.test(folder) ? 14 : 11,
        markerHeight: /医院|学校|公安|消防/.test(folder) ? 14 : 11,
        textName: name, textFill: '#fff', textHaloFill: '#142d3a', textHaloRadius: 2,
        textDy: -17, textSize: 12
      };
      const lineWidth = /边界|道路|河|江|水系/.test(folder) ? 2.5 : 1.5;
      const opacity = feature.geometry.type === 'Polygon' ? (/边界|行政区/.test(folder) ? .10 : .07) : 1;
      return feature.geometry.type === 'LineString'
        ? { lineColor: color, lineOpacity: .9, lineWidth }
        : { lineColor: color, lineOpacity: .9, lineWidth, polygonFill: color, polygonOpacity: opacity };
    };
    for (const feature of originalRegions.data.features) {
      const color = semantic(feature), geometry = feature.geometry, symbol = makeSymbol(feature, color);
      const shape = geometry.type === 'Point'
        ? new m.Marker(geometry.coordinates, { interactive: !diffusionMode && !tool, symbol })
        : geometry.type === 'LineString'
          ? new m.LineString(geometry.coordinates, { interactive: !diffusionMode && !tool, symbol })
          : new m.Polygon(geometry.coordinates, { interactive: !diffusionMode && !tool, symbol });
      shape.setProperties({ ...feature.properties, originalRegion: true, originalId: feature.id }).addTo(layer);
      if(!diffusionMode&&!tool){
        shape.on('click',()=>setSelectedLandmark(feature));
        shape.on('mouseover',()=>mapRef.current?.setCursor('pointer'));
        shape.on('mouseout',()=>mapRef.current?.resetCursor());
      }
      if(!diffusionMode&&geometry.type==='Polygon'&&feature.properties?.name&&areaLabels){
        const point=labelPoint(geometry.coordinates);
        if(point){
          const marker=new m.Marker(point,{interactive:!tool,symbol:{markerType:'ellipse',markerFill:color,markerLineColor:'#fff',markerLineWidth:1,markerWidth:8,markerHeight:8,textName:feature.properties.name,textFill:'#fff',textHaloFill:'#142d3a',textHaloRadius:2,textDy:-12,textSize:12}}).addTo(areaLabels);
          if(!tool)marker.on('click',()=>setSelectedLandmark({...feature,displayAnchor:point}));
        }
      }
    }
    const updateLabels=()=>{if(mapRef.current?.getZoom()>=15)areaLabels?.show();else areaLabels?.hide();};
    updateLabels();mapRef.current?.on('zoomend',updateLabels);
    return ()=>{mapRef.current?.off('zoomend',updateLabels);};
  }, [originalRegions.data, originalVisible, mapRevision, diffusionMode, tool]);
  useEffect(()=>{setSelectedLandmark(null);},[originalRegion]);
  useEffect(()=>{if(!originalVisible)setSelectedLandmark(null);},[originalVisible]);
  const teachingId=diffusionMode?diffusionScenario?.id:teachingCase;
  const teachingReceptors=useMemo(()=>(labLandmarks ?? caseLandmarks(teachingId)).map(f=>({...f,screening:diffusionMode&&!labMode?receptorStatus(f.geometry.coordinates,diffusionResult):{state:'unavailable',matched:0}})),[teachingId,diffusionMode,diffusionResult,labLandmarks,labMode]);
  const receptorHits=teachingReceptors.filter(f=>f.screening.state==='inside');
  const canScreen=diffusionMode&&teachingReceptors.some(f=>f.screening.state!=='unavailable');
  useEffect(()=>{
    const layer=layers.current.teachingLandmarks;if(!layer)return;layer.clear();
    if(!teachingVisible||!teachingId)return;
    const m=(window as any).maptalks,colors={'居住区':'#ef89c0','学校':'#77aaff','医疗':'#bf8cff','应急资源':'#40dfce','交通':'#ffc35b','水环境':'#4ad9ff','监测点':'#9ce875','企业':'#f9a878'};
    for(const f of teachingReceptors){
      const color=colors[f.properties.kind]||'#61e8e7';
      const hit=f.screening.state==='inside';
      const selected=labMode && f.id===labSelectedLandmarkId;
      const marker=new m.Marker(f.geometry.coordinates,{interactive:!tool,symbol:{markerType:'ellipse',markerFill:color,markerWidth:hit||selected?18:13,markerHeight:hit||selected?18:13,markerLineColor:selected?'#fff39b':hit?'#ff4b28':'#fff',markerLineWidth:hit||selected?4:2,textName:f.properties.name,textFill:'#fff',textHaloFill:'#102832',textHaloRadius:3,textDy:-21,textSize:12}}).addTo(layer);
      if(!tool)marker.on('click',()=>{if(labMode)onLabLandmark?.(f.id);else setSelectedTeaching(f);});
    }
  },[teachingReceptors,teachingVisible,mapRevision,tool,labMode,onLabLandmark,labSelectedLandmarkId,teachingId]);
  useEffect(()=>{setSelectedTeaching(null);},[teachingReceptors,teachingVisible]);
  useEffect(() => { const map = mapRef.current; if (map && e?.lon != null && e?.lat != null) map.setCenter([e.lon, e.lat]); }, [e?.id, e?.lon, e?.lat, mapRevision]);
  useEffect(() => {
    if(!originalRegionMounted.current){originalRegionMounted.current=true;return;}
    const map=mapRef.current;if(!map||!originalRegion)return;
    const center=originalRegion==='近海区'?[117.61,23.82]:[119.308455,26.027602];
    map.setCenterAndZoom(center,originalRegion==='近海区'?11:14);
  }, [originalRegion,mapRevision]);
  useEffect(()=>{setRangeVisible(true);setFitTarget('extent');},[diffusionResult?.id]);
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
      const anchor=!isGas?diffusionAnchor(g):null;if(anchor&&labels)new m.Marker(anchor,{interactive:false,symbol:{markerType:'ellipse',markerFill:color,markerFillOpacity:0,markerLineWidth:0,textName:name,textFill:'#fff',textHaloFill:'#17303b',textHaloRadius:3,textDy:0,textSize:12}}).addTo(labels);
    }
    if (rangeVisible && diffusionResult?.windLine) {
      new m.LineString(diffusionResult.windLine,{interactive:false,symbol:{lineColor:'#29e5fb',lineWidth:3,lineDasharray:[8,5]}}).addTo(labels);
      new m.Marker(diffusionResult.windLine[1],{interactive:false,symbol:{markerType:'ellipse',markerFill:'#29e5fb',markerWidth:5,markerHeight:5,textName:'下风向',textFill:'#fff',textHaloFill:'#102832',textHaloRadius:3,textDy:-11}}).addTo(labels);
    }
    new m.Marker([scenario.lon,scenario.lat],{symbol:{markerType:'ellipse',markerFill:'#ff3b30',markerWidth:18,markerHeight:18,markerLineColor:'#fff',markerLineWidth:3,textName:(scenario.sourceLabel||'事故点')+' · '+scenario.name,textFill:'#fff',textHaloFill:'#183743',textHaloRadius:3,textDy:-24,textSize:14}}).addTo(labels);
  },[diffusionMode,diffusionResult,diffusionScenario,mapRevision,rangeVisible]);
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
          const features=fitTarget==='accident'?[]:[...(diffusionResult?.features||[]),...(labFitFeatures||[]),...(labLandmarks||[])],vertices=features.flatMap(f=>f.geometry.type==='Point'?[f.geometry.coordinates]:f.geometry.type==='LineString'?f.geometry.coordinates:f.geometry.coordinates.flat(f.geometry.type==='MultiPolygon'?2:1));
          vertices.push([diffusionScenario.lon,diffusionScenario.lat]);
          const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1]),extent=new (window as any).maptalks.Extent(Math.min(...xs)-.0001,Math.min(...ys)-.0001,Math.max(...xs)+.0001,Math.max(...ys)+.0001);
          const zoom=features.length?Math.min(18,map.getFitZoom(extent,true)+padding.zoomAdjustment):16;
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
  },[diffusionMode,diffusionResult,diffusionScenario,mapRevision,diffusionPanelOpen,fitRevision,fitTarget,labMode,labLandmarks,labFitFeatures,labCamera,labCameraActive]);
  const fitMap = (target:string) => {
    if (labCamera) requestedLabFit.current=true;
    setFitTarget(target);
    setFitRevision(value=>value+1);
  };
  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    if (!tool || tool === 'draw' && !editable) return;
    if (tool === 'draw' && mode === 'Point') {
      const click = ev => {
        const coordinates = [ev.coordinate.x, ev.coordinate.y], m = (window as any).maptalks;
        layers.current.draft.clear();
        new m.Marker(coordinates, { symbol: { markerType: 'ellipse', markerFill: '#00d4ff', markerWidth: 12, markerHeight: 12 } }).addTo(layers.current.draft);
        setDraft({ geometry: { type: 'Point', coordinates } }); setTool('');
      };
      map.on('click', click);
      return () => { map.off('click', click); };
    }
    const m = (window as any).maptalks, drawTool = new m.DrawTool({ mode: tool === 'distance' ? 'LineString' : tool === 'area' ? 'Polygon' : mode, symbol: { lineColor: '#00d4ff', lineWidth: 3, polygonFill: '#00d4ff', polygonOpacity: .15, markerType: 'ellipse', markerFill: '#00d4ff', markerWidth: 12, markerHeight: 12 } }).addTo(map);
    draw.current = drawTool;
    drawTool.on('drawend', ev => {
      const geometry = ev.geometry; layers.current.draft.clear(); geometry.copy().addTo(layers.current.draft);
      if (tool === 'distance') setMeasure(`测距：${geometry.getLength().toFixed(1)} m`);
      else if (tool === 'area') setMeasure(`测面积：${geometry.getArea().toFixed(1)} m²`);
      else setDraft(mode === 'Circle' ? { circle: { lon: geometry.getCenter().x, lat: geometry.getCenter().y, radius: geometry.getRadius() } } : { geometry: geometry.toGeoJSON().geometry });
      setTool('');
    });
    return () => { drawTool.remove(); if (draw.current === drawTool) draw.current = null; };
  }, [tool, mode, mapRevision, editable]);
  const clear = () => { setTool(''); setDraft(null); setMeasure('');setEditingFeature(null); layers.current.draft?.clear(); };
  const save = () => act(editingFeature?'保存重绘标注':'保存空间标注', [f('name', '标注名称'), f('category', '用途', 'select', ['point', 'route', 'area', 'isolation', 'evacuation'].map(value => ({ value, label: names[value] })))], async v => {if(editingFeature)await api(`/ops/features/${editingFeature.id}`,{method:'PUT',body:{version:editingFeature.version,geometry:draft.geometry,properties:{...editingFeature.properties,...v}}});else await api(`/ops/events/${e.id}/features`, { method: 'POST', body: { ...v, ...draft } }); clear(); }, { name:editingFeature?.properties.name,category: editingFeature?.properties.category||(mode === 'LineString' ? 'route' : mode === 'Point' ? 'point' : 'area') });
  const locate=f=>{const map=mapRef.current;if(!map)return;const g=f.geometry;if(g.type==='Point'){map.setCenter(g.coordinates.slice(0,2));map.setZoom(16);return;}const coords=g.type==='LineString'?g.coordinates:g.coordinates.flat(),xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]),m=(window as any).maptalks;map.fitExtent(new m.Extent(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)),0,{animation:false});};
  const landmarks=originalRegions.data?.features||[];
  const selectLandmark=(id:string)=>{const feature=landmarks.find(f=>f.id===id);if(!feature)return;setOriginalVisible(true);setSelectedLandmark(feature);locate(feature);};
  const redraw=f=>{clear();setEditingFeature(f);setMode(f.geometry.type);setTool('draw');locate(f);};
  const isGas=['gas','gaussian-puff'].includes(diffusionResult?.source?.model);
  const diffusionLegend=isGas&&diffusionResult?.features?.length?[{level:0,label:`≥ ${diffusionResult.input.mapping?.level} mg/m³`,value:'',color:'#ff762f'}]:[...(diffusionResult?.features||[])].map((feature,index)=>{const level=diffusionLevel(feature,index),data=feature.properties?.data||{};return {level,label:`阈值 ${level+1}`,value:[data['核定阈值']??data['浓度阈值'],data['单位']??data['浓度单位']].filter(Boolean).join(' '),color:diffusionColors[level%diffusionColors.length]};}).filter((item,index,list)=>list.findIndex(x=>x.level===item.level)===index).sort((a,b)=>a.level-b.level);
  const statusText=diffusionMode
    ? '扩散推演大地图 · '+(diffusionResult?.boundaryCount??0)+' 条边界 · '+(diffusionResult?.features?.some(f=>f.geometry.type==='Polygon')?'含浓度区域':'边界显示')+' · '+(originalVisible&&!labMode?'原站地标 '+(originalRegions.data?.features?.length||0)+' 个 · ':'')+'拖动平移，滚轮缩放'
    : (originalVisible&&!labMode?'原站地标 '+(originalRegions.data?.features?.length||0)+' 个 · ':'')+(data.data?.features.length||0)+' 个本地空间对象 · 先选事件→导入或绘制→保存核对 · 双击结束路线/多边形';
  if (offline) return <div className={s.offline}><Button onClick={() => setOffline(false)}>返回卫星地图</Button><OfflineMap {...props} /></div>;
  return <div className={s.viewport}><Script src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive" onReady={() => {
    if ((window as any).maptalks?.TileLayer) setReady(true);
    else setTileError(true);
  }} onError={() => setTileError(true)} /><div ref={host} className={s.map} aria-label={diffusionMode?'扩散推演大地图':'事件卫星态势地图'} />
    {(data.error || settings.error || tileError) && <div className={s.error}><Alert type="warning" message={data.error || settings.error || (diffusionMode?'卫星底图暂不可用，扩散计算图层仍可查看':'卫星服务暂不可用，可切换离线坐标示意图')} action={<Button onClick={() => { data.reload(); settings.reload(); }}>重试</Button>} /></div>}
    {!diffusionMode&&<>
    <aside className={s.tools}><h3>绘图工具</h3><Button block icon={<AimOutlined />} onClick={() => { clear(); setTool('distance'); }}>测距</Button><Button block icon={<BorderOutlined />} onClick={() => { clear(); setTool('area'); }}>测面积</Button><Button block icon={<EditOutlined />} disabled={!editable} onClick={() => { clear(); setMode('LineString'); setTool('draw'); }}>手绘路径</Button><Button block onClick={clear}>清除</Button>{measure && <Typography.Paragraph>{measure}</Typography.Paragraph>}{editable && <><Select aria-label="标注绘制类型" value={mode} onChange={value => { clear(); setMode(value); }} options={[{ value: 'Point', label: '标注点' }, { value: 'LineString', label: '路线' }, { value: 'Polygon', label: '区域' }, { value: 'Circle', label: '圆形范围' }]} /><Button block icon={<EnvironmentOutlined />} onClick={() => { clear(); setTool('draw'); }}>开始标注</Button><Button block type="primary" disabled={!draft} onClick={save}>保存标注</Button></>}<Button block onClick={() => { clear(); setOffline(true); }}>离线坐标示意</Button></aside>
    <aside className={s.layers}><h3>图层</h3><Space wrap><Checkbox checked={originalVisible} onChange={event => setOriginalVisible(event.target.checked)}>原站区域地标（{landmarks.length}）</Checkbox><Select size="small" aria-label="原站地标区域" value={originalRegion} onChange={setOriginalRegion} options={[{value:'福江区',label:'福江区 · 201个'},{value:'近海区',label:'近海区 · 456个'}]} /></Space><Select className={s.landmarkSearch} showSearch allowClear aria-label="搜索并定位原站地标" placeholder="搜索地标名称或目录" value={selectedLandmark?.id} optionFilterProp="searchText" onChange={id=>id?selectLandmark(id):setSelectedLandmark(null)} options={landmarks.map(f=>({value:f.id,label:f.properties.name||'未命名地标',searchText:[f.properties.name,...(f.properties.folder||[])].join(' ')}))} /><p className={s.landmarkHint}>放大地图可查看企业、设施等区域名称。</p><OriginalRegionMap api={api}/><MapFeatureManager api={api} e={e} user={user} revision={revision} onRefresh={()=>{data.reload();refresh?.();}} onLocate={locate} onRedraw={editable?redraw:undefined} hiddenIds={hiddenIds} onHiddenChange={setHiddenIds}/><Checkbox.Group value={visible} onChange={v => setVisible(v as string[])} options={Object.keys(palette).map(value => ({ value, label: value === 'event' ? '事故地点' : names[value] }))} /><Button onClick={() => attempt(async () => { const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/geo+json' }), link = document.createElement('a'), url = URL.createObjectURL(blob); link.href = url; link.download = '事件空间数据.geojson'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); })} disabled={!data.data}>导出图层</Button></aside>
    {selectedLandmark&&originalVisible&&<section className={s.landmarkDetail} aria-label="地标详情"><button className={s.landmarkClose} aria-label="关闭地标详情" onClick={()=>setSelectedLandmark(null)}>×</button><strong>{selectedLandmark.properties.name||'未命名地标'}</strong><p>原目录：{(selectedLandmark.properties.folder||[]).join(' / ')||'未分类'}</p><p>图形：{({Point:'点',LineString:'路线',Polygon:'区域'} as any)[selectedLandmark.geometry.type]||selectedLandmark.geometry.type}</p>{selectedLandmark.geometry.type==='Point'&&<p>坐标：{selectedLandmark.geometry.coordinates.slice(0,2).join(', ')}</p>}{selectedLandmark.geometry.type==='Polygon'&&<p>区域名称标记位于范围内部，用于显示；并非设施实测坐标。</p>}<p>来源：{originalRegions.data?.collectionName||'原站教学地图'}（历史教学资料）</p><Button size="small" onClick={()=>locate(selectedLandmark)}>定位到地标</Button></section>}
    </>}
    {!diffusionMode&&<div className={s.shortcuts}><Space><Button onClick={() => onChange('resources')}>环境应急辅助</Button><Button onClick={() => onChange('video')}>视频会商</Button><Button onClick={() => onChange('models',{modelTab:'scenario'})}>模拟扩散</Button></Space></div>}
    {!diffusionMode&&<aside className={s.teachingControls}><strong>案例配套地标</strong><Select aria-label="选择案例配套地标" value={teachingCase} onChange={id=>{setTeachingCase(id);const p=caseLandmarks(id)[0];if(p&&mapRef.current)mapRef.current.setCenterAndZoom(p.geometry.coordinates,14);}} options={[{value:'ach-hcn',label:'氰化氢泄漏'},{value:'trichloroethylene',label:'三氯乙烯泄漏'}]}/><Checkbox checked={teachingVisible} onChange={ev=>setTeachingVisible(ev.target.checked)}>显示假设地标（12 个）</Checkbox><small>教学假设，非真实设施。</small></aside>}
    {!labMode&&selectedTeaching&&teachingVisible&&<section className={s.teachingDetail} aria-label="教学假设地标详情"><button className={s.landmarkClose} aria-label="关闭教学地标详情" onClick={()=>setSelectedTeaching(null)}>×</button><strong>{selectedTeaching.properties.name}</strong><p>所属案例：{selectedTeaching.properties.caseName}</p><p>类别：{selectedTeaching.properties.kind}</p><p>{selectedTeaching.properties.description}</p>{diffusionMode&&<p className={s.receptorFinding}>{selectedTeaching.screening.state==='inside'?'落在当前已绘制的超阈值区域内；请核对阈值、时刻和模型适用性。':selectedTeaching.screening.state==='outside'?'未落在当前已绘制的超阈值区域内；不能据此判定安全。':'当前无可用于判读的计算区域；请先生成范围。'}</p>}<p>来源：{selectedTeaching.properties.source}；距案例源点约 {selectedTeaching.properties.distance} 米。</p><p>仅供课堂练习，不代表真实设施或疏散位置。</p></section>}
    {diffusionMode&&<div className={s.diffusionControls}><Button onClick={()=>fitMap('accident')}>定位事故</Button><Button onClick={()=>fitMap('extent')}>适配扩散范围</Button><Button disabled={!diffusionResult?.features?.length} onClick={()=>setRangeVisible(v=>!v)}>{rangeVisible?'隐藏扩散范围':'显示扩散范围'}</Button><Button disabled={!caseLandmarks(teachingId).length} onClick={()=>setTeachingVisible(v=>!v)}>{teachingVisible?'隐藏假设地标':'显示假设地标'}</Button>{!labMode&&<Button onClick={()=>onChange('map')}>返回一张图</Button>}</div>}
    {diffusionMode&&!labMode&&teachingVisible&&teachingReceptors.length>0&&<div className={s.teachingNotice}><strong>教学受体判读</strong><span>{canScreen?`${receptorHits.length} / ${teachingReceptors.length} 个假设地标落在已绘制的超阈值区域内`:'生成计算区域后，可逐点判读假设地标'}</span><small>橙红外圈标出落入区域的点。其余点不能判定安全；图层仅对应当前阈值与计算条件。</small><small>结合教材第 7.3.1 节，继续核对风速、稳定度、地面条件与释放高度。</small></div>}
    {diffusionMode&&rangeVisible&&diffusionLegend.length>0&&<div className={s.diffusionLegend}><strong>计算阈值图例</strong>{diffusionLegend.map(item=><span key={item.level}><i style={{background:item.color}} />{item.label}{item.value!==''?` · ${item.value}`:''}</span>)}{isGas&&<small>橙色：网格内超阈值区域；黄色：等值线</small>}</div>}
    <div className={s.status}>{statusText}{editingFeature&&` · 重绘：${editingFeature.properties.name}`}{tool && ` · 正在${tool === 'distance' ? '测距' : tool === 'area' ? '测面积' : '标注'}`}{draft && ' · 有未保存草稿'}</div>
  </div>;
}
