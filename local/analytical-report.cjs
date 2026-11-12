const catalog = require('./analytical-catalog.json');

function analyticalReport(row, result) {
  const definition = catalog.find(entry => entry.id === row.model);
  if (!definition) throw Object.assign(new Error('此模型尚未配置解析计算书'), {status:422});
  const inputRows = Object.entries(result.input).map(([key,value]) =>
    [definition.fields.find(field => field[0] === key)?.[1] || key, value]);
  const metadata = [
    ['计算名称', row.name], ['模型名称', result.name], ['模型版本', row.model_version],
    ['计算记录编号', row.id], ['保存时间（UTC）', new Date(row.created_at).toISOString()],
    ['练习范围', row.event_id ? '事件计算' : '个人计算'],
    ...(row.event_id ? [['事件编号', row.event_id]] : [])
  ];
  const results = [
    ['网格或采样最大浓度', result.maximum, result.unit],
    ['剖面采样点数', result.profile.length, '个']
  ];
  if (row.model === 'gas') results.push(['地面网格点数', result.grid.length, '个']);
  if (row.model === 'river') results.push(
    ['理论峰值位置', result.centreDistance, 'm'],
    ['理论峰值浓度', result.centreConcentration, result.unit],
    ['理论峰值是否在绘制距离内', result.centreDistance <= result.input.range ? '是' : '否', '']
  );
  const note = row.model === 'gas'
    ? '剖面为地面烟羽中轴线。网格为地面二维采样，最大值取已保存的网格点。近源和网格外的浓度需结合计算范围另行分析。' +
      (Object.hasOwn(result.input, 'background') ? '剖面与网格给出总浓度。烟羽增量等于总浓度减去所填背景浓度。' : '')
    : '剖面为所填释放后时刻的下游浓度。采样最大值仅取绘制范围内的离散点；理论峰值位置与浓度另列，可能位于范围外。';
  const format = value => typeof value === 'number' ? Number(value).toPrecision(9) : String(value);
  // Sample by existing indices and include the profile maximum, preserving the stored values.
  const indices = new Set(Array.from({length:11},(_,i)=>Math.round(i*(result.profile.length-1)/10)));
  const peak = result.profile.reduce((best,p,i,a)=>p.concentration>a[best].concentration?i:best,0);
  indices.add(peak);
  const selected = [...indices].sort((a,b)=>a-b).map(i=>result.profile[i]);
  const blocks = [
    {text:'本计算书供课堂作业与公式复核使用。输入和结果取自已保存的计算记录。'},
    {table:true,headers:['记录信息','内容'],rows:metadata},
    {heading:true,text:'输入参数'},
    {table:true,headers:['参数与单位','输入'],rows:inputRows.map(([key,value])=>[key,String(value)])},
    {heading:true,text:'计算结果'},
    {table:true,headers:['指标','结果','单位'],rows:results.map(([key,value,unit])=>[key,format(value),unit])},
    {text:note},
    {heading:true,text:'剖面抽样数据'},
    {text:'从已保存剖面按索引等间隔选取 11 个点，另外包含剖面采样最大值点。完整剖面和地面网格可导出 Excel 核对。'},
    {table:true,headers:['下游或下风距离（m）',`浓度（${result.unit}）`],
      rows:selected.map(p=>[format(p.distance),format(p.concentration)])},
    {heading:true,text:'公式与适用范围'},{text:result.formula},{text:result.scope},
    {heading:true,text:'参考来源'},...result.sources.map(source=>({text:source.name+'\n'+source.url}))
  ];
  return {metadata,inputRows,results,note,blocks};
}

async function analyticalWorkbook(row, result, ExcelJS) {
  const report = analyticalReport(row,result);
  const workbook = new ExcelJS.Workbook();
  const profile = workbook.addWorksheet('diffusion-profile');
  profile.columns = [
    {header:'下游/下风距离(m)',key:'distance',width:26},
    {header:`浓度(${result.unit})`,key:'concentration',width:26}
  ];
  profile.addRows(result.profile);
  const input = workbook.addWorksheet('输入及依据');
  input.columns = [{header:'参数与单位',width:45},{header:'输入或依据',width:100}];
  input.addRows([...report.metadata,...report.inputRows,['公式',result.formula],['适用范围',result.scope],
    ['结果说明',report.note],...result.sources.map(source=>[source.name,source.url])]);
  const summary = workbook.addWorksheet('结果摘要');
  summary.columns = [{header:'指标',width:40},{header:'结果',width:28},{header:'单位',width:18}];
  summary.addRows(report.results);
  if (row.model === 'gas') {
    const grid = workbook.addWorksheet('地面浓度网格');
    grid.columns = [
      {header:'下风距离（m）',key:'x',width:24},{header:'横向距离（m）',key:'y',width:24},
      {header:'经度（WGS84）',key:'lon',width:26},{header:'纬度（WGS84）',key:'lat',width:26},
      {header:`浓度（${result.unit}）`,key:'concentration',width:26}
    ];
    grid.addRows(result.grid);
  }
  for(const sheet of workbook.worksheets) {
    sheet.views=[{state:'frozen',ySplit:1}];
    sheet.getRow(1).font={bold:true};
  }
  return workbook;
}

module.exports = {analyticalReport,analyticalWorkbook};
