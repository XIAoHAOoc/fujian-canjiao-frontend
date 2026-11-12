function report(row,result){
  const inputRows=Object.entries(result.input).map(([key,value])=>[key,String(value)]);
  const blocks=[{text:'AFTOX 教学复核记录。此记录使用本地高斯烟团近似，覆盖指定点、指定高度最大值和阈值范围的学习目标，不是 AFTOX 4.1 原生输出。'},
    {table:true,headers:['记录信息','内容'],rows:[['名称',row.name],['版本',result.version],['记录编号',row.id],['保存时间',new Date(row.created_at).toISOString()]]},
    {heading:true,text:'输入参数'}, {table:true,headers:['参数','输入'],rows:inputRows},
    {heading:true,text:'结果摘要'}, {table:true,headers:['指标','结果','单位'],rows:[['指定点浓度',result.pointConcentration,result.unit],['中轴线最大浓度',result.maximum,result.unit],['最大值位置',result.maximumDistance,'m'],['阈值影响距离',result.hazardDistance,'m']]},
    {heading:true,text:'公式与适用范围'},{text:result.formula},{text:result.scope},{text:result.note},
    {heading:true,text:'来源'},...result.sources.map(source=>({text:source.name+'\n'+source.url}))];
  return {blocks};
}
async function workbook(row,result,ExcelJS){
  const book=new ExcelJS.Workbook(),data=report(row,result);const summary=book.addWorksheet('结果摘要');summary.columns=[{header:'指标',width:35},{header:'结果',width:35},{header:'单位',width:18}];summary.addRows([['指定点浓度',result.pointConcentration,result.unit],['中轴线最大浓度',result.maximum,result.unit],['最大值位置',result.maximumDistance,'m'],['阈值影响距离',result.hazardDistance,'m']]);
  const params=book.addWorksheet('输入与说明');params.columns=[{header:'项目',width:40},{header:'内容',width:110}];params.addRows([...Object.entries(result.input),['公式',result.formula],['适用范围',result.scope],['说明',result.note],...result.sources.map(s=>[s.name,s.url])]);
  const profile=book.addWorksheet('中轴线剖面');profile.columns=[{header:'距离(m)',key:'distance',width:22},{header:`浓度(${result.unit})`,key:'concentration',width:28}];profile.addRows(result.profile);
  const grid=book.addWorksheet('影响范围网格');grid.columns=[{header:'下风距离(m)',key:'x',width:22},{header:'横向距离(m)',key:'y',width:22},{header:`浓度(${result.unit})`,key:'concentration',width:28}];grid.addRows(result.contour);
  for(const sheet of book.worksheets){sheet.views=[{state:'frozen',ySplit:1}];sheet.getRow(1).font={bold:true};}return book;
}
module.exports={report,workbook};
