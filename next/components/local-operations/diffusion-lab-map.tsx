import { useCallback, useId, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Alert, Button, Space, Tag } from 'antd';
import { useLoad } from './common';
import styles from '../../styles/student-diffusion-lab.module.css';

const SatelliteMap = dynamic(() => import('./satellite-map'), { ssr:false });
export type Coordinate = [number, number];
type Geometry = {type:'Point',coordinates:Coordinate} | {type:'LineString',coordinates:Coordinate[]} |
  {type:'Polygon',coordinates:Coordinate[][]} | {type:'MultiPolygon',coordinates:Coordinate[][][]};
export type Landmark = {id:string,geometry:{type:'Point',coordinates:Coordinate},properties:{name:string,kind:string,description:string,riverDistance?:number}};
export type Scenario = {id:string,name:string,pollutant:string,lon:number,lat:number,occurredAt:string,scale:string};
export type MapResult = {
  id:string, source:{model:string,version:string}, input:{model:string,mapping?:{level?:number}},
  features:{id?:string,geometry:Geometry,properties:{style?:{fillColor?:string,fillOpacity?:number,lineColor?:string,lineWidth?:number},data?:Record<string,string>}}[],
  windLine?:Coordinate[], bearing?:number, maximum?:number, unit?:string, version:string, scope:string, note:string, resultNote:string,
  river?:{range:number,interval:[number,number]|null,centreDistance:number,centreConcentration:number,
    profile:{distance:number,concentration:number}[],formula:string,reference:{name:string,url:string}},
  thresholds:string[], clipped:boolean
};
type MapProps = {api:any,user:any,scenario:Scenario,result:MapResult,landmarks:Landmark[],onLandmark:(id:string)=>void,companion?:MapResult};

function vertices(geometry:Geometry):Coordinate[] {
  switch (geometry.type) {
    case 'Point': return [geometry.coordinates];
    case 'LineString': return geometry.coordinates;
    case 'Polygon': return geometry.coordinates.flat();
    case 'MultiPolygon': return geometry.coordinates.flat(2);
  }
}

function OfflineLabMap({ scenario, result, landmarks, onLandmark, companion }:MapProps) {
  const gridId = useId();
  const source:Coordinate = [scenario.lon,scenario.lat];
  const { point, paths } = useMemo(() => {
    const w = 900, h = 450, lonScale = Math.cos(scenario.lat * Math.PI / 180);
    const all = [source, ...landmarks.map(p=>p.geometry.coordinates),
      ...[result,companion].flatMap(run=>run?[...run.features.flatMap(f=>vertices(f.geometry)), ...(run.windLine || [])]:[])];
    const xs = all.map(p=>p[0]), ys = all.map(p=>p[1]);
    const west = Math.min(...xs), east = Math.max(...xs), south = Math.min(...ys), north = Math.max(...ys);
    const scale = Math.min((w-100)/Math.max((east-west)*lonScale,0.001),(h-80)/Math.max(north-south,0.001));
    const point = ([lon,lat]:Coordinate) => [w/2+(lon-(west+east)/2)*lonScale*scale, h/2-(lat-(south+north)/2)*scale];
    const segment = (points:Coordinate[]) => 'M'+points.map(p=>point(p).join(',')).join(' L');
    const paths = result.features.map(({geometry:g,properties}) => {
      const {lineColor,lineWidth} = properties.style || {};
      if (g.type==='Point') return {dot:point(g.coordinates),lineColor};
      if (g.type==='LineString') return {line:segment(g.coordinates),lineColor,lineWidth};
      const polygons = g.type==='Polygon' ? [g.coordinates] : g.coordinates;
      return { area:polygons.flatMap(polygon=>polygon.map(ring=>segment(ring)+' Z')).join(' '), color:properties.style?.fillColor };
    });
    return {point,paths};
  }, [scenario.lon,scenario.lat,result,landmarks,companion]);
  const [x,y] = point(source);
  return <svg className={styles.coordinateMap} viewBox="0 0 900 450" aria-label={result.river?'青湾河沿河判读图':'扩散实验离线坐标图'}>
    <defs>
      <pattern id={gridId} width="50" height="50" patternUnits="userSpaceOnUse"><path d="M 0 50 V 0 H 50" fill="none" stroke="#284253" strokeWidth="1"/></pattern>
    </defs>
    <rect width="900" height="450" fill={`url(#${gridId})`}/>
    <g opacity=".42" fill="#ff792d" fillRule="evenodd">{paths.map((path,i) => path.area && <path key={i} d={path.area} fill={path.color}/>)}</g>
    {paths.map((path,i) => path.line ? <path key={i} d={path.line} fill="none" stroke={path.lineColor||'#ffd866'}
      strokeWidth={path.lineWidth||2} strokeLinejoin="round"/> :
      path.dot && <circle key={i} cx={path.dot[0]} cy={path.dot[1]} r="5" fill={path.lineColor||'#ffd866'}/>)}
    {result.windLine?.length===2 && <><polyline points={result.windLine.map(p=>point(p).join(',')).join(' ')} stroke="#63eafa" strokeWidth="2.5" strokeDasharray="7 5" fill="none"/>
      <text x={point(result.windLine[1])[0]} y={point(result.windLine[1])[1]-10} className={styles.mapLabel}>下风向</text></>}
    <circle cx={x} cy={y} r="8" fill="#ff6556" stroke="#fff" strokeWidth="2"/>
    <text x={x+12} y={y-12} className={styles.mapLabel}>事故点</text>
    {landmarks.map(item => {
      const [x,y] = point(item.geometry.coordinates);
      return <g key={item.id} className={styles.mapPoint} role="button" tabIndex={0} aria-label={item.properties.name}
        onClick={()=>onLandmark(item.id)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onLandmark(item.id);}}}>
        <circle cx={x} cy={y} r="7" fill="#85e8fc" stroke="#103948" strokeWidth="2"/>
        <text x={x+10} y={y-8} className={styles.mapLabel}>{item.properties.name}
          {item.properties.riverDistance!==undefined&&` · ${item.properties.riverDistance} m`}</text>
      </g>;
    })}
    <path d="M 865 61 V 27 m -5 8 l 5 -8 l 5 8" fill="none" stroke="#fff" strokeWidth="2"/>
    <text x="865" y="22" textAnchor="middle" className={styles.mapLabel}>北</text>
  </svg>;
}

const displayNumber = (number:number) => number.toLocaleString('zh-CN',{maximumFractionDigits:3});

function RiverProfile({result,companion}:{result:MapResult,companion?:MapResult}) {
  const {river,maximum,input} = result;
  if (!river) return null;
  const threshold = input.mapping?.level ?? 0;
  const upper = Math.max(threshold,maximum??0,companion?.maximum??0,companion?.input.mapping?.level??0)*1.1;
  const x = (distance:number) => 67+distance/river.range*645;
  const y = (concentration:number) => 160-concentration/upper*132;
  const across = [0, 0.25, 0.5, 0.75, 1];
  const curve = river.profile.map(row=>`${x(row.distance)},${y(row.concentration)}`).join(' ');
  return <div className={styles.profilePanel}>
    <h4>沿河浓度剖面</h4>
    <svg viewBox="0 0 750 208" className={styles.profilePlot} role="img" aria-label="沿河距离与断面平均浓度的关系">
      <text x="67" y="17" fill="#def1f8" fontSize="13">断面平均浓度（mg/L）</text>
      {across.map(fraction=><g key={fraction}>
        <line x1="67" x2="712" y1={y(fraction*upper)} y2={y(fraction*upper)} stroke="#315265"/>
        <text x="60" y={y(fraction*upper)+4} textAnchor="end" fill="#def1f8" fontSize="12">{displayNumber(fraction*upper)}</text>
        <text x={x(fraction*river.range)} y="179" textAnchor="middle" fill="#def1f8" fontSize="12">{displayNumber(fraction*river.range)}</text>
      </g>)}
      <line x1="67" x2="712" y1={y(threshold)} y2={y(threshold)} stroke="#ffad42" strokeWidth="2" strokeDasharray="6 4"/>
      <polyline points={curve} fill="none" stroke="#75ddff" strokeWidth="3"/>
      <text x="388" y="199" textAnchor="middle" fill="#def1f8" fontSize="13">事故点起沿河距离（m）</text>
    </svg>
    <p className={styles.caption}>蓝线为计算浓度，橙色虚线为课堂阈值。河段边界由公式求得。</p>
    <details className={styles.notice}>
      <summary>公式与资料来源</summary>
      <p>{river.formula}</p>
      <a href={river.reference.url} target="_blank" rel="noreferrer">{river.reference.name}</a>
    </details>
  </div>;
}

export default function DiffusionLabMap(props:MapProps) {
  const {api,user,scenario,result,landmarks,onLandmark,companion} = props;
  const river = result.river;
  const presentation = useLoad(api,river?null:'/ops/presentation');
  const hasImagery = Boolean(presentation.data?.mapTileUrl) && !presentation.error;
  const [useCoordinates,setUseCoordinates] = useState(false);
  const offline = !!river || !hasImagery || useCoordinates;
  const fallback = useCallback(()=>setUseCoordinates(true),[]);
  const threshold = result.input.mapping?.level;
  const unit = result.unit || 'mg/m³';
  const hasArea = result.features.some(f=>f.geometry.type==='Polygon'||f.geometry.type==='MultiPolygon');
  return <div className={styles.mapPanel}>
    <div className={styles.mapToolbar}>
      <Space wrap><strong>{result.input.model}</strong><Tag>{result.source.version}</Tag>
        {threshold!==undefined ? <Tag color="orange">≥ {threshold} {unit}</Tag> : result.thresholds.map(level=><Tag color="orange" key={level}>{level}</Tag>)}
        {result.bearing!==undefined && <Tag>下风向 {result.bearing}°</Tag>}
        {river && <Tag>理论峰位 {displayNumber(river.centreDistance)} m{river.centreDistance>river.range?'（图示河段外）':''}</Tag>}
        {result.maximum!==undefined && <Tag>{river?'图示河段峰值':'网格峰值'} {result.maximum.toPrecision(4)} {unit}</Tag>}
      </Space>
      {hasImagery && <Button size="small" onClick={()=>setUseCoordinates(value=>!value)}>{offline?'切换卫星底图':'切换离线坐标图'}</Button>}
    </div>
    <div className={styles.mapFrame}>
      {offline ? <OfflineLabMap {...props}/> : <SatelliteMap api={api} user={user} diffusionMode
        diffusionResult={result} diffusionScenario={scenario} labLandmarks={landmarks} labFitFeatures={companion?.features}
        onLabLandmark={onLandmark} onBasemapUnavailable={fallback}/>}
    </div>
    {offline && <p className={styles.caption}>{river?'青色为假设河道，橙色为达到课堂阈值的河段。可点击断面判读。':'当前显示离线坐标图，可继续查看图层并点击地标。'}</p>}
    {river ? <>
      <Alert type={river.interval?'info':'warning'} showIcon
        message={river.interval?`阈值河段：沿河 ${displayNumber(river.interval[0])}–${displayNumber(river.interval[1])} m`:'图示河段内暂无达到课堂阈值的位置'}
        description={<>{result.note} {result.clipped&&'阈值段延伸到图示河段之外，图上只显示河段内的部分。'} {result.scope}</>}/>
      <RiverProfile result={result} companion={companion}/>
    </> : <Alert type={hasArea?'info':'warning'} showIcon message={hasArea?'超阈值区域':'当前没有可用于面判读的范围'}
      description={<>{result.note || result.resultNote} {result.scope}</>}/>}
  </div>;
}
