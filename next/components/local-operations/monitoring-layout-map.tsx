import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Space } from 'antd';
import Script from 'next/script';
import getConfig from 'next/config';
import { useLoad } from './common';
import {featureSymbol} from './map-feature-style';
import s from '../../styles/manual-workspace.module.css';

const { rings, normalizeLon, validSite, layoutDistance } = require('../../../local/monitoring-layout.cjs');
export type Coords = { lon: number; lat: number };
export type Site = Coords & { name: string; medium: string; kind: '事故点' | '敏感点' };
export type Candidate = Coords & { id: string; radius: number; direction: string; bearing: number };
export type PlanPoint = Partial<Coords> & { name?: string; medium?: string; reason?: string };
export type LayoutCircle = Coords & { name: string; medium: string; radius: number };
export type LayoutLine = { name: string; medium: string; vertices: Coords[] };
export type Drawing = { kind: 'circle' | 'line'; vertices: Coords[] };
export type LayoutFeature = { geometry: { type: 'Point' | 'LineString' | 'Polygon'; coordinates: any }; properties: { name: string } };
export const fuzhou = { lon: 119.308455, lat: 26.027602 };

export default function MonitoringLayoutMap({ api, focus, origin, sites, points, candidates, selection, circles, lines, drawing, picking, onPick, onToggle, mapLabel, features, customLegend, featureColors }: {
  api: any; focus: Coords; origin?: Coords; sites: Site[]; points: PlanPoint[]; candidates: Candidate[];
  circles: LayoutCircle[]; lines: LayoutLine[]; drawing?: Drawing;
  selection: string[]; picking: boolean; onPick: (point: Coords) => void; onToggle: (id: string) => void;
  mapLabel?: string; features?: LayoutFeature[]; customLegend?: React.ReactNode; featureColors?: Record<string,string>;
}) {
  const base = getConfig().publicRuntimeConfig.basePath || '';
  const settings = useLoad(api, '/ops/presentation');
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [tilesFailed, setTilesFailed] = useState(false);
  const [imagery, setImagery] = useState(true), [mapState, setMapState] = useState<any>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const tileUrl = settings.data?.mapTileUrl;

  useEffect(() => { if ((window as any).maptalks) setReady(true); }, []);
  useEffect(() => {
    if (!ready || !host.current) return;
    const m = (window as any).maptalks;
    const baseLayer = imagery && tileUrl ? new m.TileLayer('monitoring-imagery', { urlTemplate: tileUrl }) : undefined;
    const map = new m.Map(host.current, { center: [fuzhou.lon, fuzhou.lat], zoom: 15, maxZoom: 18, attribution: false, baseLayer });
    const guides = new m.VectorLayer('layout-guides').addTo(map);
    const overlay = new m.VectorLayer('layout-points').addTo(map);
    const resize = new ResizeObserver(() => map.checkSize());
    resize.observe(host.current);
    let loaded = false;
    baseLayer?.on('tileload', () => { loaded = true; setTilesFailed(false); });
    const timer = baseLayer ? setTimeout(() => { if (!loaded) setTilesFailed(true); }, 12000) : undefined;
    setMapState({ m, map, guides, overlay });
    return () => { clearTimeout(timer); resize.disconnect(); map.remove(); };
  }, [ready, tileUrl, imagery]);
  useEffect(() => {
    if (!mapState) return;
    mapState.map.setView({ center: [focus.lon, focus.lat], zoom: origin ? 12 : 15 });
  }, [mapState, focus.lon, focus.lat, !!origin]);
  useEffect(() => {
    if (!mapState || !features?.length) return;
    const { m, map } = mapState;
    const vertices = features.flatMap(({geometry}) => geometry.type==='Point'?[geometry.coordinates]:
      geometry.type==='LineString'?geometry.coordinates:geometry.coordinates.flat());
    // Keep the accident/source point visible even when all threshold samples begin downwind.
    vertices.push([focus.lon,focus.lat]);
    let west=Infinity,south=Infinity,east=-Infinity,north=-Infinity;
    for(const [lon,lat] of vertices){
      const x=focus.lon+normalizeLon(lon-focus.lon);
      west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,lat);north=Math.max(north,lat);
    }
    map.fitExtent(new m.Extent(west-.00015,south-.00015,east+.00015,north+.00015),0,{animation:false});
  }, [mapState, features, focus.lon]);
  useEffect(() => {
    if (!mapState || !picking) return;
    const { map } = mapState;
    const click = ({ coordinate }) => {
      const lon = +normalizeLon(coordinate.x).toFixed(6), lat = +coordinate.y.toFixed(6);
      if (validSite(lon, lat)) onPickRef.current({ lon, lat });
    };
    map.setCursor('crosshair');
    map.on('click', click);
    return () => { map.off('click', click); map.resetCursor(); };
  }, [mapState, picking]);
  useEffect(() => {
    if (!mapState) return;
    const { m, guides, overlay } = mapState;
    const coord = ({ lon, lat }) => [focus.lon + normalizeLon(lon - focus.lon), lat];
    guides.clear(); overlay.clear();
    if (origin) for (const { radius, color } of [...rings].reverse()) {
      new m.Circle(coord(origin), radius, { interactive: false, symbol: { lineColor: color, lineWidth: 1, polygonFill: color, polygonOpacity: 0.10 } }).addTo(guides);
    }
    const drawCircle = (center: Coords, radius: number, color: string) => {
      new m.Circle(coord(center), radius, { interactive: false, symbol: { lineColor: color, lineWidth: 2, polygonFill: color, polygonOpacity: .16 } }).addTo(guides);
    };
    const marker = (point, color, size, text = '', interactive = false, textDy = -16) => new m.Marker(coord(point), {
      interactive, symbol: { markerType: 'ellipse', markerFill: color, markerWidth: size, markerHeight: size,
        markerLineColor: '#fff', markerLineWidth: 1.5, textName: text, textFill: '#fff', textHaloFill: '#102b39', textHaloRadius: 2, textDy, textSize: 13 }
    }).addTo(overlay);
    const rangeStyle={lineColor:'#00d3ea',lineWidth:3,polygonFill:'#00b2ce',polygonOpacity:.22};
    const vertex=([lon,lat])=>coord({lon,lat});
    for(const {geometry,properties} of features||[]){
      const style=featureColors?.[properties.name]?{...rangeStyle,lineColor:featureColors[properties.name],polygonFill:featureColors[properties.name]}:rangeStyle;
      const custom=(properties as any).style?featureSymbol(geometry.type,properties,style.lineColor):null;
      if(geometry.type==='Point'){
        const point=marker({lon:geometry.coordinates[0],lat:geometry.coordinates[1]},'#00d3ea',12,properties.name);
        if(custom)point.setSymbol(custom);
      }
      else if(geometry.type==='LineString')new m.LineString(geometry.coordinates.map(vertex),{interactive:false,symbol:custom||style}).addTo(guides);
      else new m.Polygon(geometry.coordinates.map(ring=>ring.map(vertex)),{interactive:false,symbol:custom||style}).addTo(guides);
    }
    for (const c of candidates) {
      const selected = selection.includes(c.id);
      const geometry = marker(c, selected ? '#00d8ff' : '#13b982', selected ? 15 : 11, '', !picking);
      if (!picking) geometry.on('click', () => onToggle(c.id));
    }
    for (const site of sites) marker(site, site.kind === '事故点' ? '#ff6b58' : '#bd8cff', 15, site.name);
    for (const point of points) if (validSite(point.lon, point.lat)) marker(point, '#00a9e3', 12, point.name);
    const drawLine = (vertices: Coords[], color: string) => {
      if (vertices.length >= 2) {
        let [longitude] = coord(vertices[0]);
        const path = vertices.map(point => {
          longitude += normalizeLon(point.lon - longitude);
          return [longitude, point.lat];
        });
        new m.LineString(path, { interactive: false, symbol: { lineColor: color, lineWidth: 3 } }).addTo(guides);
      }
      vertices.forEach((point, index) => marker(point, color, 9, index ? `${layoutDistance(vertices[index - 1], point).toFixed(1)} m` : '起点'));
    };
    for (const circle of circles) {
      drawCircle(circle, circle.radius, '#ff7366');
      marker(circle, '#ff7366', 10, circle.name, false, 16);
    }
    for (const line of lines) drawLine(line.vertices, '#ffd25d');
    if (drawing?.kind === 'line') drawLine(drawing.vertices, '#fbfb94');
    if (drawing?.kind === 'circle' && drawing.vertices.length) {
      const [center, edge] = drawing.vertices;
      marker(center, '#ffab87', 10, '圆心');
      if (edge) drawCircle(center, layoutDistance(center, edge), '#ffab87');
    }
  }, [mapState, focus.lon, origin, sites, points, candidates, selection, circles, lines, drawing, picking, onToggle, features, featureColors]);

  return <div className={s.layoutMapBlock}>
    <Script src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive" onReady={() => setReady(true)} onError={() => setFailed(true)} />
    {failed ? <Alert type="warning" message={mapLabel?'地图组件暂不可用。':'地图组件暂不可用，可以手工输入经纬度，或从候选点列表选择。'} /> : <>
      <div ref={host} aria-label={mapLabel||'应急监测布点地图'} className={s.layoutMap} />
      <Space wrap className={s.layoutLegend}>
        <Button size="small" onClick={() => setImagery(value => !value)}>{imagery ? '切换坐标底图' : '切换卫星底图'}</Button>
        {customLegend||(mapLabel?<><span>🔴 事故点</span>{!!features?.length&&<span>🔵 导入范围</span>}</>:<><span>🔴 事故点</span><span>🟣 敏感点</span><span>🟢 候选点</span><span>🔵 已选／已填入</span></>)}
        {(circles.length > 0 || drawing?.kind === 'circle') && <span>◯ 标绘范围</span>}
        {(lines.length > 0 || drawing?.kind === 'line') && <span>🟡 测线</span>}
      </Space>
      {imagery && (tilesFailed || settings.error) && <Alert type="warning" message={mapLabel?'卫星底图暂不可用，可切换坐标底图。':'卫星底图暂不可用，仍可标记坐标及查看布点。'} />}
    </>}
  </div>;
}
