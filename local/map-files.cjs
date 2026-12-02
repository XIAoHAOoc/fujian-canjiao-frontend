const XML=require('fast-xml-parser'),JSZip=require('jszip');
const styles=require('./map-styles.cjs');
const MAX_BYTES=2*1024*1024,bindings=['other','park','enterprise','hazard','sensitive','facility','river','road','sea'];
const fail=m=>{const e=new Error(m);e.status=400;throw e;};
const str=(v,label,max=200,empty=false)=>{if(typeof v!=='string'||v.trim().length>max||!empty&&!v.trim())fail(`${label}格式或长度不正确`);return v.trim();};
function geometry(g){
 if(!g||!['Point','LineString','Polygon'].includes(g.type))fail('支持Point、LineString、Polygon；请先转换其他几何类型');
 const point=p=>{if(!Array.isArray(p)||![2,3].includes(p.length)||p.some(v=>typeof v!=='number'||!Number.isFinite(v))||Math.abs(p[0])>180||Math.abs(p[1])>90||p.length===3&&Math.abs(p[2])>1e7)fail('坐标须为有效WGS84经度、纬度和可选高度');return [...p];};
 const line=(v,min)=>{if(!Array.isArray(v)||v.length<min||v.length>1000)fail(`每条线/环须有${min}～1000个坐标`);return v.map(point);};
 let coordinates;
 if(g.type==='Point')coordinates=point(g.coordinates);
 if(g.type==='LineString'){coordinates=line(g.coordinates,2);if(new Set(coordinates.map(p=>p.slice(0,2).join(','))).size<2)fail('路线至少需要两个不同位置');}
 if(g.type==='Polygon'){
  if(!Array.isArray(g.coordinates)||!g.coordinates.length||g.coordinates.length>20)fail('多边形须有1～20个环');
  coordinates=g.coordinates.map(r=>{const ring=line(r,4);if(JSON.stringify(ring[0])!==JSON.stringify(ring.at(-1)))fail('多边形边界须闭合');if(new Set(ring.map(p=>p.slice(0,2).join(','))).size<3)fail('多边形至少需要三个不同位置');return ring;});
 }
 return {type:g.type,coordinates};
}
function feature(v){
 if(!v||typeof v!=='object')fail('标注数据无效');const shape=geometry(v.geometry),p=v.properties||{},folder=p.folder||[];
 if(!Array.isArray(folder)||folder.length>12)fail('目录最多12级');const binding=p.binding||'other';if(!bindings.includes(binding))fail('绑定类型无效');
 const category=p.category||({Point:'point',LineString:'route',Polygon:'area'})[shape.type];if(!['point','route','area','isolation','evacuation'].includes(category))fail('标注用途无效');
 const extra=p.data||{};if(!extra||typeof extra!=='object'||Array.isArray(extra)||Object.keys(extra).length>50)fail('扩展属性最多50项');const data={};for(const [k,x] of Object.entries(extra)){if(['__proto__','constructor','prototype'].includes(k))fail('不支持此扩展属性名');data[str(k,'扩展属性名',100)]=str(x,'扩展属性值',5000,true);}
 return {type:'Feature',geometry:shape,properties:{name:str(p.name||v.name,'标注名称'),category,binding,folder:folder.map(x=>str(x,'目录名称')),description:str(p.description||'','标注说明',10000,true),sourceName:str(p.sourceName||'','来源文件',200,true),data,...(p.style!==undefined?{style:styles.normalize(p.style)}:{}),...(p.highlightStyle!==undefined?{highlightStyle:styles.normalize(p.highlightStyle)}:{})}};
}
const array=x=>x==null?[]:Array.isArray(x)?x:[x];
const xmlDecode=s=>String(s).replace(/&(amp|lt|gt|quot|apos|#x[0-9a-f]+|#[0-9]+);/gi,(_,key)=>{if(key[0]!=='#')return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[key.toLowerCase()];const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):parseInt(key.slice(1),10);if(n<1||n>0x10ffff||n>=0xd800&&n<=0xdfff)fail('XML字符实体无效');return String.fromCodePoint(n);});
function parseKml(xml){
 if(typeof xml!=='string'||Buffer.byteLength(xml)>MAX_BYTES)fail('KML内容不能超过2MB');
 if(/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml))fail('不支持DTD及实体声明');
 if(/<\s*\/?\s*(?:[\w.-]+:)?(?:__proto__|constructor|prototype)(?:\s|\/|>)/i.test(xml))fail('KML包含不支持的节点名称');
 if(/[\uE000\uE001]|&#(?:x0*e00[01]|0*5734[45]);/i.test(xml))fail('KML包含不支持的控制标记');
 let parsed, cdata;
 if (XML.XMLParser) {
  if(XML.XMLValidator.validate(xml)!==true)fail('KML XML格式不正确');
  cdata=[];
  const source=xml.replace(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>/g,(section,value)=>
   value===undefined?section:`\uE000${cdata.push(value)-1}\uE001`);
  parsed=new XML.XMLParser({
   ignoreAttributes:false,removeNSPrefix:true,parseTagValue:false,parseAttributeValue:false,trimValues:true,
   processEntities:false,
   tagValueProcessor:(_name,value)=>xmlDecode(value),
   attributeValueProcessor:(_name,value)=>xmlDecode(value)
  }).parse(source);
 } else {
  if(XML.validate(xml)!==true)fail('KML XML格式不正确');
  parsed=XML.parse(xml,{ignoreAttributes:false,ignoreNameSpace:true,parseNodeValue:false,parseAttributeValue:false,trimValues:true,tagValueProcessor:xmlDecode,attrValueProcessor:xmlDecode,cdataTagName:'__cdata',cdataPositionChar:'\uE000'});
 }
 let nodes=0;const inspect=(v,depth=0)=>{if(++nodes>50000||depth>60)fail('KML结构过大或过深');if(!v||typeof v!=='object')return;for(const [k,x]of Object.entries(v)){if(['NetworkLink','GroundOverlay','PhotoOverlay','ScreenOverlay','Model','Track','MultiTrack'].includes(k))fail(`当前不支持${k}，请转为静态点线面后导入`);inspect(x,depth+1);}};inspect(parsed);
 if(!parsed.kml||typeof parsed.kml!=='object')fail('需要有效的kml根节点');const features=[],warnings=new Set();
 const text=x=>{
  if(cdata) return String(typeof x==='object'&&x!==null?x['#text']??'':x??'').replace(/\uE000(\d+)\uE001/g,(_,index)=>cdata[Number(index)]??'');
  if(typeof x!=='object'||x===null)return String(x??'');
  const c=array(x.__cdata);let i=0;
  return x['#text']?String(x['#text']).replace(/\uE000/g,()=>String(c[i++]??'')):c.join('');
 };
 const resolveStyles=styles.resolver(parsed.kml,array,text,warnings);
 const coordinate=v=>{const raw=text(v).trim();if(!raw)fail('KML缺少coordinates');return raw.split(/\s+/).map(part=>{const t=part.split(',');if(t.some(x=>!x.trim())||![2,3].includes(t.length))fail('KML坐标须为经度,纬度[,高度]');return t.map(Number);});};
 function shapes(node){
  const out=[];for(const key of ['Point','LineString','Polygon'])for(const g of array(node[key])){
   if(key==='Point'){const c=coordinate(g.coordinates);if(c.length!==1)fail('Point必须恰好有一个坐标');out.push({type:key,coordinates:c[0]});}
   else if(key==='LineString')out.push({type:key,coordinates:coordinate(g.coordinates)});
   else {const outer=array(g.outerBoundaryIs);if(outer.length!==1)fail('Polygon须有一个外环');out.push({type:key,coordinates:[coordinate(outer[0].LinearRing?.coordinates),...array(g.innerBoundaryIs).map(r=>coordinate(r.LinearRing?.coordinates))]});}
  }
  for(const m of array(node.MultiGeometry))out.push(...shapes(m));return out;
 }
 function walk(node,path=[],depth=0){
  if(depth>16)fail('KML层级过深');if(!node||typeof node!=='object')return;
  for(const k of ['NetworkLink','GroundOverlay','PhotoOverlay','ScreenOverlay','Model','Track','MultiTrack'])if(node[k])fail(`当前不支持${k}，请转为静态点线面后导入`);
  for(const pm of array(node.Placemark)){
   if(pm.Model||pm.Track||pm.MultiTrack)fail('不支持模型或轨迹扩展，请转换为静态点线面');
   const data={};for(const d of array(pm.ExtendedData?.Data))data[text(d['@_name'])]=text(d.value);
   for(const schema of array(pm.ExtendedData?.SchemaData))for(const d of array(schema.SimpleData))data[text(d['@_name'])]=text(d);
   const geoms=shapes(pm);if(!geoms.length)fail('Placemark缺少支持的几何数据');const style=resolveStyles(pm);
   const category=data.local_category,binding=data.local_binding;delete data.local_category;delete data.local_binding;
   for(const [i,g]of geoms.entries()){features.push(feature({geometry:g,properties:{name:(text(pm.name)||'未命名标注')+(geoms.length>1?` (${i+1})`:''),folder:path,description:text(pm.description),category,binding,data:{...data},...style}}));if(features.length>500)fail('一次最多导入500个标注');}
  }
  for(const key of ['Document','Folder'])for(const child of array(node[key]))walk(child,[...path,...(key==='Folder'&&text(child.name)?[text(child.name)]:[])],depth+1);
 }
 walk(parsed.kml);if(!features.length)fail('文件没有可导入的点线面标注');
 const hasHeight=x=>Array.isArray(x)&&(typeof x[0]==='number'?x.length===3:x.some(hasHeight));if(features.some(f=>hasHeight(f.geometry.coordinates)))warnings.add('地图按二维经纬度显示；可选高度值在保存和KML导出中保留。');
 return {features,warnings:[...warnings]};
}
async function readFile(buffer,name){
 if(!Buffer.isBuffer(buffer)||buffer.length>MAX_BYTES)fail('导入文件不能超过2MB');let result;
 if(/\.kmz$/i.test(name)){
  let zip;try{zip=await JSZip.loadAsync(buffer);}catch{fail('KMZ压缩包无效');}
  const files=Object.values(zip.files).filter(f=>!f.dir);if(files.length>100||files.reduce((n,f)=>n+(f._data?.uncompressedSize??MAX_BYTES+1),0)>10*MAX_BYTES)fail('KMZ展开内容过多');
  const kmls=files.filter(f=>/\.kml$/i.test(f.name));const main=kmls.find(f=>f.name.toLowerCase()==='doc.kml')||(kmls.length===1?kmls[0]:null);if(!main||main._data?.uncompressedSize>MAX_BYTES)fail('KMZ须包含doc.kml或唯一KML，且KML不超过2MB');
  result=parseKml(await main.async('string'));if(files.length>1)result.warnings.push('KMZ附带图片/图标等资源未导入；不会从文件中加载外部资源。');
 }else if(/\.kml$/i.test(name))result=parseKml(buffer.toString('utf8'));
 else if(/\.(geojson|json)$/i.test(name)){
  let data;try{data=JSON.parse(buffer.toString('utf8'));}catch{fail('GeoJSON格式不正确');}
  const list=data.type==='FeatureCollection'?data.features:data.type==='Feature'?[data]:null;
  if(!Array.isArray(list)||!list.length||list.length>500)fail('GeoJSON须包含1～500个Feature');
  if(data.crs)fail('请先转换为WGS84经纬度GeoJSON');result={features:list.map(feature),warnings:[]};
 }else fail('支持.kml、.kmz、.geojson、.json');
 const sourceName=str(name,'文件名');return {...result,features:result.features.map(f=>({...f,properties:{...f.properties,sourceName}}))};
}
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function toKml(features,name='事件标注'){
 const root={children:new Map(),features:[]};for(const raw of features){const f=feature(raw);let node=root;for(const part of f.properties.folder){if(!node.children.has(part))node.children.set(part,{children:new Map(),features:[]});node=node.children.get(part);}node.features.push(f);}
 const coords=x=>x.map(p=>p.join(',')).join(' '),write=f=>{const g=f.geometry,p=f.properties;let shape;
 if(g.type==='Point')shape=`<Point><coordinates>${g.coordinates.join(',')}</coordinates></Point>`;
 else if(g.type==='LineString')shape=`<LineString><coordinates>${coords(g.coordinates)}</coordinates></LineString>`;
 else shape='<Polygon>'+g.coordinates.map((r,i)=>`<${i?'inner':'outer'}BoundaryIs><LinearRing><coordinates>${coords(r)}</coordinates></LinearRing></${i?'inner':'outer'}BoundaryIs>`).join('')+'</Polygon>';
 const data={...p.data,local_binding:p.binding,local_category:p.category};return `<Placemark><name>${escape(p.name)}</name><description>${escape(p.description)}</description>${styles.toKml(p)}<ExtendedData>${Object.entries(data).map(([k,v])=>`<Data name="${escape(k)}"><value>${escape(v)}</value></Data>`).join('')}</ExtendedData>${shape}</Placemark>`;
 };
 const walk=node=>node.features.map(write).join('')+[...node.children].map(([name,child])=>`<Folder><name>${escape(name)}</name>${walk(child)}</Folder>`).join('');
 return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${escape(name)}</name>${walk(root)}</Document></kml>`;
}
module.exports={geometry,feature,readFile,parseKml,toKml,MAX_BYTES,bindings};
