import {useState} from 'react';
import {featureStyle} from './map-feature-style';
export default function MapFeatureSvg({feature,color,x,y}:any){
 const [highlight,setHighlight]=useState(false),g=feature.geometry,p=featureStyle(feature.properties,color,highlight),name=feature.properties.name;
 return <g data-map-feature={feature.id||name} data-style-state={highlight?'highlight':'normal'} role="img" aria-label={name}
  tabIndex={feature.properties.highlightStyle?0:undefined} onMouseEnter={()=>setHighlight(true)} onMouseLeave={()=>setHighlight(false)} onFocus={()=>setHighlight(true)} onBlur={()=>setHighlight(false)}>
  <title>{name}</title>
  {g.type==='Point'?<><circle cx={x(g.coordinates[0])} cy={y(g.coordinates[1])} r={5*p.pointScale} fill={p.pointColor} fillOpacity={p.pointOpacity}/><text x={x(g.coordinates[0])+9} y={y(g.coordinates[1])-7} fontSize={11*p.labelScale} fill={p.labelColor} fillOpacity={p.labelOpacity}>{name}</text></>:
   g.type==='LineString'?<polyline points={g.coordinates.map(c=>`${x(c[0])},${y(c[1])}`).join(' ')} fill="none" stroke={p.lineColor} strokeWidth={p.lineWidth} strokeOpacity={p.lineOpacity}/>:
   <path d={g.coordinates.map(r=>'M'+r.map(c=>`${x(c[0])},${y(c[1])}`).join(' L')+' Z').join(' ')} fillRule="evenodd" fill={p.fill?p.fillColor:'none'} fillOpacity={p.fillOpacity} stroke={p.outline?p.lineColor:'none'} strokeOpacity={p.lineOpacity} strokeWidth={p.lineWidth}/>}
 </g>;
}
