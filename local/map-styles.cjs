// KML 2.2 ColorStyle uses aabbggrr. Browser renderers receive validated scalar values only.
const defaults={lineColor:'#ffffff',lineOpacity:1,lineWidth:1,fillColor:'#ffffff',fillOpacity:1,fill:true,outline:true,pointColor:'#ffffff',pointOpacity:1,pointScale:1,labelColor:'#ffffff',labelOpacity:1,labelScale:1};
const fail=m=>{const e=new Error(m);e.status=400;throw e;};
function normalize(value){
 if(!value||typeof value!=='object'||Array.isArray(value))fail('图层样式须为对象');
 const out={...defaults};
 for(const [key,v] of Object.entries(value)){
  if(!Object.hasOwn(defaults,key))fail('不支持的图层样式字段：'+key);
  if(key.endsWith('Color')){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))fail('样式颜色须为#RRGGBB');out[key]=v.toLowerCase();}
  else if(['fill','outline'].includes(key)){if(typeof v!=='boolean')fail('填充与边界开关须为布尔值');out[key]=v;}
  else{const max=key.endsWith('Opacity')?1:key==='lineWidth'?100:10;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max)fail(`${key}须为0～${max}的数值`);out[key]=v;}
 }
 return out;
}
function decodeColor(raw){
 if(typeof raw!=='string'||! /^[0-9a-f]{8}$/i.test(raw))fail('KML颜色须为8位aabbggrr');
 const s=raw.toLowerCase();return {color:'#'+s.slice(6,8)+s.slice(4,6)+s.slice(2,4),opacity:parseInt(s.slice(0,2),16)/255};
}
function encodeColor(color,opacity){const s=color.slice(1);return Math.round(opacity*255).toString(16).padStart(2,'0')+s.slice(4,6)+s.slice(2,4)+s.slice(0,2);}
function resolver(root,array,text,warnings){
 const shared=new Map();
 function collect(node){if(!node||typeof node!=='object')return;for(const [key,value]of Object.entries(node)){
  if(['Style','StyleMap'].includes(key))for(const style of array(value)){const id=text(style?.['@_id']);if(id){if(shared.has(id))fail('KML样式ID重复：'+id);shared.set(id,{kind:key,node:style});}}
  if(Array.isArray(value))value.forEach(collect);else collect(value);
 }}collect(root);
 const scalar=(raw,label)=>{if(Array.isArray(raw)||raw&&typeof raw==='object')fail(`${label}须为单一标量`);return text(raw);};
 function style(node){
  if(node==='')node={};
  if(!node||typeof node!=='object'||Array.isArray(node))fail('KML Style格式不正确');
  const out={};
  for(const [tag,prefix]of [['LineStyle','line'],['PolyStyle','fill'],['IconStyle','point'],['LabelStyle','label']]){
   let item=node[tag];if(item==null)continue;if(item==='')item={};
   if(Array.isArray(item)||typeof item!=='object')fail(`${tag}格式不正确`);
   if(item.color!==undefined){const c=decodeColor(scalar(item.color,tag+'颜色'));out[prefix+'Color']=c.color;out[prefix+'Opacity']=c.opacity;}
   if(item.colorMode!==undefined){const mode=scalar(item.colorMode,'colorMode');if(!['normal','random'].includes(mode))fail('KML colorMode无效');if(mode==='random')warnings.add('random随机颜色未执行，采用给定的基础颜色及透明度。');}
   const key=tag==='LineStyle'?'width':['IconStyle','LabelStyle'].includes(tag)?'scale':null;
   if(key&&item[key]!==undefined){const raw=scalar(item[key],key);if(!raw.trim())fail('KML样式数值不能为空');out[key==='width'?'lineWidth':prefix+'Scale']=Number(raw);}
   if(tag==='PolyStyle')for(const key of ['fill','outline'])if(item[key]!==undefined){const v=scalar(item[key],key);if(!['0','1','true','false'].includes(v))fail('KML填充/边界开关须为0或1');out[key]=['1','true'].includes(v);}
   const allowed=new Set(['color','colorMode',...(key?[key]:[]),...(tag==='PolyStyle'?['fill','outline']:[])]);
   if(Object.keys(item).some(k=>!k.startsWith('@_')&&!allowed.has(k)))warnings.add(`${tag}中的图标文件、锚点、旋转或扩展字段未绘制；保留本地基本符号，未加载附带或外部资源。`);
  }
  if(Object.keys(node).some(k=>!k.startsWith('@_')&&!['LineStyle','PolyStyle','IconStyle','LabelStyle'].includes(k)))warnings.add('气泡、列表或其他扩展样式未绘制；名称和说明保留为文本。');
  // Validate provided values without filling defaults until shared/inline styles are merged.
  normalize(out);return out;
 }
 function url(raw,state,chain){
  const ref=scalar(raw,'styleUrl');
  if(!ref.startsWith('#')){warnings.add('外部styleUrl未加载，缺失样式使用本地默认显示。');return {};}
  const id=ref.slice(1),entry=shared.get(id);if(!entry){warnings.add('未找到共享样式：'+id+'；缺失部分使用默认样式。');return {};}
  if(chain.includes(id)||chain.length>=32)fail('KML样式引用循环或层级过深');
  return selector(entry.kind,entry.node,state,[...chain,id]);
 }
 function selector(kind,node,state,chain=[]){
  if(kind==='Style')return style(node);
  if(!node||typeof node!=='object'||Array.isArray(node))fail('KML StyleMap格式不正确');
  const pairs=array(node.Pair),keys=new Set();
  for(const pair of pairs){const key=scalar(pair.key,'StyleMap key');if(!['normal','highlight'].includes(key)||keys.has(key))fail('StyleMap普通/高亮状态须唯一');keys.add(key);}
  const pair=pairs.find(p=>text(p.key)===state)||pairs.find(p=>text(p.key)==='normal');if(!pair)return {};
  if(pair.styleUrl!==undefined&&pair.Style!==undefined)fail('StyleMap Pair不能同时包含styleUrl和Style');
  if(pair.Style!==undefined)return style(pair.Style);
  return pair.styleUrl!==undefined?url(pair.styleUrl,state,chain):{};
 }
 return pm=>{
  const has=pm.styleUrl!==undefined||pm.Style!==undefined||pm.StyleMap!==undefined;if(!has)return {};
  if(Array.isArray(pm.Style)||Array.isArray(pm.StyleMap))fail('一个标注只能有一个内联样式选择器');
  if(pm.Style&&pm.StyleMap)fail('标注不能同时使用内联Style与StyleMap');
  const resolve=state=>normalize({...pm.styleUrl!==undefined?url(pm.styleUrl,state,[]):{},...pm.StyleMap?selector('StyleMap',pm.StyleMap,state):{},...pm.Style?style(pm.Style):{}});
  const normal=resolve('normal'),highlight=resolve('highlight');
  return {style:normal,...JSON.stringify(normal)!==JSON.stringify(highlight)?{highlightStyle:highlight}:{}};
 };
}
function writeStyle(raw){const p=normalize(raw);return `<Style><IconStyle><color>${encodeColor(p.pointColor,p.pointOpacity)}</color><scale>${p.pointScale}</scale></IconStyle><LabelStyle><color>${encodeColor(p.labelColor,p.labelOpacity)}</color><scale>${p.labelScale}</scale></LabelStyle><LineStyle><color>${encodeColor(p.lineColor,p.lineOpacity)}</color><width>${p.lineWidth}</width></LineStyle><PolyStyle><color>${encodeColor(p.fillColor,p.fillOpacity)}</color><fill>${p.fill?1:0}</fill><outline>${p.outline?1:0}</outline></PolyStyle></Style>`;}
function toKml(properties){
 if(!properties.style&&!properties.highlightStyle)return '';
 if(properties.highlightStyle)return `<StyleMap><Pair><key>normal</key>${writeStyle(properties.style||{})}</Pair><Pair><key>highlight</key>${writeStyle(properties.highlightStyle)}</Pair></StyleMap>`;
 return writeStyle(properties.style);
}
module.exports={normalize,decodeColor,encodeColor,resolver,toKml,defaults};
