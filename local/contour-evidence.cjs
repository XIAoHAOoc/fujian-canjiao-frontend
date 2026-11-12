// These are metadata from an uploaded KML, not a substitute for checking the source model.
function contourEvidence(features) {
  const seen=new Set(),blocks=[];
  for(const feature of features){
    const data=feature.properties?.data;
    const slab=data?.['绘图版本']==='slab-native-grid-contour-1.0',aftox=data?.['解析版本']==='aftox-native-contours-1.0';
    if(!slab&&!aftox)continue;
    const signature=JSON.stringify(data);
    if(seen.has(signature))continue;seen.add(signature);
    blocks.push({label:true,text:`${aftox?'AFTOX 原生范围':'SLAB 等值线'}附件说明（来自上传文件扩展属性）`},
      {text:`下列内容按附件原文列出，教师须结合原生 ${aftox?'AFT.DAT / CONCXY.DAT':'input / predict'}、哈希和情景核验；上传文件可由作者编辑，不属于系统对专业结果的认证。`},
      {table:true,headers:['项目','附件记录值'],rows:Object.entries(data).map(([key,value])=>[key,String(value)])});
  }
  return blocks;
}
module.exports={contourEvidence};
