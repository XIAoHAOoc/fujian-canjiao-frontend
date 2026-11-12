export function featureStyle(properties:any,color:string,highlight=false,labelColor='#234259'){
 const fallback={lineColor:color,lineOpacity:1,lineWidth:properties.category==='route'?3:2,fillColor:color,fillOpacity:.14,fill:true,outline:true,pointColor:color,pointOpacity:1,pointScale:1,labelColor,labelOpacity:1,labelScale:1};
 return {...fallback,...properties.style,...highlight?properties.highlightStyle:{}};
}
export function featureSymbol(type:string,properties:any,color:string,highlight=false){
 const p=featureStyle(properties,color,highlight,'#ffffff');
 if(type==='Point')return {markerType:'ellipse',markerFill:p.pointColor,markerFillOpacity:p.pointOpacity,markerLineWidth:0,markerWidth:12*p.pointScale,markerHeight:12*p.pointScale,textName:properties.name||'',textFill:p.labelColor,textOpacity:p.labelOpacity,textSize:13*p.labelScale,textDy:-14*p.pointScale,textHaloFill:'#17303b',textHaloRadius:2};
 const line={lineColor:p.lineColor,lineOpacity:p.lineOpacity,lineWidth:p.lineWidth};
 return type==='LineString'?line:{...line,lineOpacity:p.outline?p.lineOpacity:0,polygonFill:p.fillColor,polygonOpacity:p.fill?p.fillOpacity:0};
}
