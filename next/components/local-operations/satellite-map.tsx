import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Select, Space, Typography } from 'antd';
import { AimOutlined, BorderOutlined, EditOutlined, EnvironmentOutlined } from '@ant-design/icons';
import Script from 'next/script';
import getConfig from 'next/config';
import OfflineMap from './map-offline';
import MapFeatureManager from './map-feature-manager';
import OriginalRegionMap from './original-region-map';
import {featureSymbol} from './map-feature-style';
import {diffusionMapViewport} from './diffusion-map-viewport';
import { attempt, f, names, useLoad } from './common';
import s from '../../styles/original-spatial.module.css';
const palette: any = { event: '#ff6556', monitor: '#10d4f5', resource: '#33c99c', route: '#69c5ff', isolation: '#ffb94a', evacuation: '#dc87ff', area: '#b0a2ff', point: '#00d4ff' };
export default function SatelliteMap(props: any) {
  const { api, e, user, revision, act, onChange,refresh,diffusionMode=false,diffusionResult,diffusionScenario,diffusionPanelRef,diffusionToolbarRef,diffusionPanelOpen=true } = props, base = getConfig().publicRuntimeConfig.basePath || '';
  const data = useLoad(api, `/ops/geojson${e ? `?eventId=${e.id}` : ''}`, revision), settings = useLoad(api, '/ops/presentation');
  // The original site displayed the regional landmarks as a persistent map layer.
  // Keep the captured source data separate from editable event features so students
  // can see the reference map without being able to alter it accidentally.
  const [originalRegion,setOriginalRegion]=useState('福江区');
  const originalRegions = useLoad(api, `/ops/features/original-regions?region=${encodeURIComponent(originalRegion)}`);
  const host = useRef<HTMLDivElement>(null), mapRef = useRef<any>(null), layers = useRef<any>({}), draw = useRef<any>(null);
  const originalRegionMounted=useRef(false);
  const [ready, setReady] = useState(false), [mapRevision, setMapRevision] = useState(0), [offline, setOffline] = useState(false), [draft, setDraft] = useState<any>(null), [tool, setTool] = useState(''), [mode, setMode] = useState('Point'), [measure, setMeasure] = useState(''), [visible, setVisible] = useState(Object.keys(palette)), [tileError, setTileError] = useState(false);
  const [editingFeature,setEditingFeature]=useState<any>(null),[hiddenIds,setHiddenIds]=useState<string[]>([]),[originalVisible,setOriginalVisible]=useState(true);
  const [rangeVisible,setRangeVisible]=useState(true),[fitRevision,setFitRevision]=useState(0),[fitTarget,setFitTarget]=useState('extent');
  useEffect(()=>{setEditingFeature(null);setHiddenIds([]);setDraft(null);setTool('');layers.current.draft?.clear();},[e?.id]);
  const editable = !!e && e.stage !== 'closed' && (e.canManage || e.members.some(m => m.user_id === user.id && m.role === 'operator'));
  useEffect(() => { if ((window as any).maptalks) setReady(true); }, []);
  useEffect(() => {
    if (!ready || !settings.data || !host.current || offline) return;
    const m = (window as any).maptalks, imagery = new m.TileLayer('imagery', { urlTemplate: settings.data.mapTileUrl, attribution: false });
    const map = new m.Map(host.current, { center: [119.30845466, 26.02760201], zoom: 16, minZoom: 3, maxZoom: 18, attribution: false, baseLayer: imagery });
    let loaded = false; imagery.on('tileload', () => { loaded = true; setTileError(false); }); const timer = setTimeout(() => { if (!loaded) setTileError(true); }, 15000);
    mapRef.current = map; layers.current = { originalRegions: new m.VectorLayer('original-regions').addTo(map), objects: new m.VectorLayer('objects').addTo(map), draft: new m.VectorLayer('draft').addTo(map), diffusion:new m.VectorLayer('diffusion-result').addTo(map) }; setMapRevision(n => n + 1);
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
    const layer = layers.current.originalRegions;
    if (!layer) return;
    const m = (window as any).maptalks;
    layer.clear();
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
        ? new m.Marker(geometry.coordinates, { interactive: false, symbol })
        : geometry.type === 'LineString'
          ? new m.LineString(geometry.coordinates, { interactive: false, symbol })
          : new m.Polygon(geometry.coordinates, { interactive: false, symbol });
      shape.setProperties({ ...feature.properties, originalRegion: true, originalId: feature.id }).addTo(layer);
    }
  }, [originalRegions.data, originalVisible, mapRevision]);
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
    const m=(window as any).maptalks,layer=layers.current.diffusion;layer.clear();
    const scenario=diffusionScenario;
    new m.Marker([scenario.lon,scenario.lat],{symbol:{markerType:'ellipse',markerFill:'#ff6556',markerWidth:15,markerHeight:15,markerLineColor:'#fff',markerLineWidth:2,textName:(scenario.sourceLabel||'事故点')+' · '+scenario.name,textFill:'#fff',textHaloFill:'#183743',textHaloRadius:2,textDy:-20,textSize:13}}).addTo(layer);
    if(rangeVisible&&diffusionResult?.input?.mode==='calculation')for(const f of diffusionResult.features||[]){
      const g=f.geometry,symbol=featureSymbol(g.type,f.properties,'#ffcc55');
      const shape=g.type==='Point'?new m.Marker(g.coordinates,{symbol}):g.type==='LineString'?new m.LineString(g.coordinates,{symbol}):new m.Polygon(g.coordinates,{symbol});
      shape.setProperties(f.properties).addTo(layer);
    }
  },[diffusionMode,diffusionResult,diffusionScenario,mapRevision,rangeVisible]);
  useEffect(()=>{
    const map=mapRef.current;if(!diffusionMode||!map||!host.current||!diffusionScenario)return;
    const fit=()=>{
      const box=host.current?.getBoundingClientRect();if(!box||box.width<1||box.height<1)return;
      map.checkSize();
      const panel=diffusionPanelOpen?diffusionPanelRef?.current?.getBoundingClientRect():null,toolbar=diffusionToolbarRef?.current?.getBoundingClientRect();
      const padding=diffusionMapViewport(box.width,box.height,panel?{width:panel.width,height:panel.height,top:panel.top-box.top,right:panel.right-box.left}:null,toolbar?toolbar.bottom-box.top:150);
      const features=fitTarget==='accident'?[]:diffusionResult?.features||[],vertices=features.flatMap(f=>f.geometry.type==='Point'?[f.geometry.coordinates]:f.geometry.type==='LineString'?f.geometry.coordinates:f.geometry.coordinates.flat());
      vertices.push([diffusionScenario.lon,diffusionScenario.lat]);
      const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1]),extent=new (window as any).maptalks.Extent(Math.min(...xs)-.0001,Math.min(...ys)-.0001,Math.max(...xs)+.0001,Math.max(...ys)+.0001);
      const zoom=features.length?Math.min(18,map.getFitZoom(extent,true)+padding.zoomAdjustment):16;
      map.setCenterAndZoom(extent.getCenter(),zoom);
      map.setCenter(map.containerPointToCoordinate({x:box.width/2-padding.offsetX,y:box.height/2-padding.offsetY}));
    };
    const frame=requestAnimationFrame(fit),observer=new ResizeObserver(fit);observer.observe(host.current);if(diffusionPanelRef?.current)observer.observe(diffusionPanelRef.current);if(diffusionToolbarRef?.current)observer.observe(diffusionToolbarRef.current);
    return()=>{cancelAnimationFrame(frame);observer.disconnect();};
  },[diffusionMode,diffusionResult,diffusionScenario,mapRevision,diffusionPanelOpen,fitRevision,fitTarget]);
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
  const redraw=f=>{clear();setEditingFeature(f);setMode(f.geometry.type);setTool('draw');locate(f);};
  if (offline) return <div className={s.offline}><Button onClick={() => setOffline(false)}>返回卫星地图</Button><OfflineMap {...props} /></div>;
  return <div className={s.viewport}><Script src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive" onLoad={() => setReady(true)} onError={() => setTileError(true)} /><div ref={host} className={s.map} aria-label={diffusionMode?'扩散推演大地图':'事件卫星态势地图'} />
    {(data.error || settings.error || tileError) && <div className={s.error}><Alert type="warning" message={data.error || settings.error || (diffusionMode?'卫星底图暂不可用，扩散计算图层仍可查看':'卫星服务暂不可用，可切换离线坐标示意图')} action={<Button onClick={() => { data.reload(); settings.reload(); }}>重试</Button>} /></div>}
    {!diffusionMode&&<>
    <aside className={s.tools}><h3>绘图工具</h3><Button block icon={<AimOutlined />} onClick={() => { clear(); setTool('distance'); }}>测距</Button><Button block icon={<BorderOutlined />} onClick={() => { clear(); setTool('area'); }}>测面积</Button><Button block icon={<EditOutlined />} disabled={!editable} onClick={() => { clear(); setMode('LineString'); setTool('draw'); }}>手绘路径</Button><Button block onClick={clear}>清除</Button>{measure && <Typography.Paragraph>{measure}</Typography.Paragraph>}{editable && <><Select aria-label="标注绘制类型" value={mode} onChange={value => { clear(); setMode(value); }} options={[{ value: 'Point', label: '标注点' }, { value: 'LineString', label: '路线' }, { value: 'Polygon', label: '区域' }, { value: 'Circle', label: '圆形范围' }]} /><Button block icon={<EnvironmentOutlined />} onClick={() => { clear(); setTool('draw'); }}>开始标注</Button><Button block type="primary" disabled={!draft} onClick={save}>保存标注</Button></>}<Button block onClick={() => { clear(); setOffline(true); }}>离线坐标示意</Button></aside>
    <aside className={s.layers}><h3>图层</h3><Space wrap><Checkbox checked={originalVisible} onChange={event => setOriginalVisible(event.target.checked)}>原站区域地标（{originalRegions.data?.features?.length || 0}）</Checkbox><Select size="small" aria-label="原站地标区域" value={originalRegion} onChange={setOriginalRegion} options={[{value:'福江区',label:'福江区 · 201个'},{value:'近海区',label:'近海区 · 456个'}]} /></Space><OriginalRegionMap api={api}/><MapFeatureManager api={api} e={e} user={user} revision={revision} onRefresh={()=>{data.reload();refresh?.();}} onLocate={locate} onRedraw={editable?redraw:undefined} hiddenIds={hiddenIds} onHiddenChange={setHiddenIds}/><Checkbox.Group value={visible} onChange={v => setVisible(v as string[])} options={Object.keys(palette).map(value => ({ value, label: value === 'event' ? '事故地点' : names[value] }))} /><Button onClick={() => attempt(async () => { const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/geo+json' }), link = document.createElement('a'), url = URL.createObjectURL(blob); link.href = url; link.download = '事件空间数据.geojson'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); })} disabled={!data.data}>导出图层</Button></aside>
    </>}
    {!diffusionMode&&<div className={s.shortcuts}><Space><Button onClick={() => onChange('resources')}>环境应急辅助</Button><Button onClick={() => onChange('video')}>视频会商</Button><Button onClick={() => onChange('models',{modelTab:'scenario'})}>模拟扩散</Button></Space></div>}
    {diffusionMode&&<div className={s.diffusionControls}><Button onClick={()=>{setFitTarget('accident');setFitRevision(n=>n+1);}}>定位事故</Button><Button onClick={()=>{setFitTarget('extent');setFitRevision(n=>n+1);}}>适配扩散范围</Button><Button disabled={!diffusionResult?.features?.length} onClick={()=>setRangeVisible(v=>!v)}>{rangeVisible?'隐藏扩散范围':'显示扩散范围'}</Button><Button onClick={()=>onChange('map')}>返回一张图</Button></div>}
    <div className={s.status}>{diffusionMode?`扩散推演大地图 · ${diffusionResult?.boundaryCount??0} 条边界 · ${diffusionResult?.features?.some(f=>f.geometry.type==='Polygon')?'含浓度区域':'边界显示'} · ${originalVisible?`原站地标 ${originalRegions.data?.features?.length||0} 个 · `:''}拖动平移，滚轮缩放`:`${originalVisible?`原站地标 ${originalRegions.data?.features?.length||0} 个 · `:''}${data.data?.features.length||0} 个本地空间对象 · 先选事件→导入或绘制→保存核对 · 双击结束路线/多边形`}{editingFeature&&` · 重绘：${editingFeature.properties.name}`}{tool && ` · 正在${tool === 'distance' ? '测距' : tool === 'area' ? '测面积' : '标注'}`}{draft && ' · 有未保存草稿'}</div>
  </div>;
}
