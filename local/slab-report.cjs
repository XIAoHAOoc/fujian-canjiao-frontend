const catalog=require('./slab-catalog.json');
function report(row,result){
  const native=require('./slab.cjs').nativeResults(result);
  const meta=[['计算记录',row.id],['名称',row.name],['保存时间（UTC）',new Date(row.created_at).toISOString()],['模型版本',result.version],
    ['释放类型',catalog.sourceTypes.find(t=>t.value===result.input.idspl)?.label],['子步倍数 ncalc',result.input.ncalc],['参数来源及假设',result.input.basis],
    ['输入 SHA-256',result.artifact.inputSha256],['输出 SHA-256',result.artifact.predictSha256],['程序 SHA-256',result.artifact.executableSha256],['原生表解析版本',native.postprocessorVersion]];
  const inputs=catalog.groups.flatMap(g=>g.fields).map(([key,label])=>[label,result.input[key]]);
  result.input.meteorology.forEach((w,i)=>catalog.weatherFields.filter(([key])=>key in w).forEach(([key,label])=>inputs.push([`气象 ${i+1} · ${label}`,w[key]])));
  const blocks=[{text:'SLAB 官方程序计算记录。浓度为体积分数。中轴最大值在各距离处的高度可能不同；固定高度结果单列。配套 ZIP 保存实际 input、predict 和来源快照，可独立复算。'},
    {table:true,headers:['记录与复核','内容'],rows:meta},{heading:true,text:'输入参数（实际送入程序的数值）'},
    {table:true,headers:['参数与单位','输入'],rows:inputs.map(([a,b])=>[a,String(b)])}];
  native.runs.forEach((run,i)=>{
    const indices=new Set(Array.from({length:11},(_,n)=>n*6));
    const peak=run.profile.reduce((best,p,j,a)=>p.concentration>a[best].concentration?j:best,0);indices.add(peak);
    blocks.push({heading:true,text:`气象 ${i+1} · 中轴线最大时间平均体积分数`},{text:'下表按索引每隔 6 点抽样，另含采样峰值。完整 61 点见 Excel；原始精度及全部输出见 ZIP。峰值不等于毒性终点或安全距离。'},
      {table:true,headers:['下风距离(m)','高度(m)','体积分数','达峰时间(s)','云团时长(s)'],rows:[...indices].sort((a,b)=>a-b).map(j=>{const p=run.profile[j];return [p.distance,p.height,p.concentration,p.time,p.duration].map(String);})});
    run.planes.forEach((plane,j)=>{
      const peak=plane.profile.reduce((best,p,k,a)=>p.concentrations[0]>a[best].concentrations[0]?k:best,0),sample=new Set(Array.from({length:11},(_,n)=>n*6));sample.add(peak);
      blocks.push({heading:true,text:`气象 ${i+1} · 受体 ${j+1} · 固定高度 ${plane.requestedHeight} m`},
        {text:`平均时间 ${plane.averageTime} s。下表为 y/bbc=0 的中轴线浓度；与前节各距离在不同高度取最大值的曲线分开复核。原生标题高度显示为 ${plane.height} m，保留原输出精度。`},
        {table:true,headers:['下风距离(m)','中轴体积分数','有效半宽 bbc(m)'],rows:[...sample].sort((a,b)=>a-b).map(k=>{const p=plane.profile[k];return [p.distance,p.concentrations[0],p.halfWidth].map(String);})},
        {text:`固定高度中轴采样峰值所在距离 ${plane.profile[peak].distance} m 处的横向六档结果。横距为原表 bbc 与比值的乘积，仅使用原表精度。`},
        {table:true,headers:['y/bbc','横距 y(m)','时间平均体积分数'],rows:run.lateralRatios.map((ratio,k)=>[ratio,Number((ratio*plane.profile[peak].halfWidth).toPrecision(7)),plane.profile[peak].concentrations[k]].map(String))});
    });
  });
  blocks.push({heading:true,text:'结果说明与适用范围'},{text:result.note},{text:native.note},{text:result.scope},{heading:true,text:'程序来源及使用条件'},
    ...result.sources.map(s=>({text:s.name+'\n'+s.url})),{text:result.artifact.archiveUrl},{text:result.license});
  return {meta,inputs,blocks,native};
}
async function workbook(row,result,ExcelJS){
  const book=new ExcelJS.Workbook(),data=report(row,result);
  const inputs=book.addWorksheet('输入与复核');inputs.columns=[{header:'项目',width:65},{header:'内容',width:100}];
  inputs.addRows([...data.meta,...data.inputs,['输出说明',result.note],['固定高度结果说明',data.native.note],['适用范围',result.scope],['原始程序许可',result.license],['官方归档',result.artifact.archiveUrl]]);
  data.native.runs.forEach((run,i)=>{
    const sheet=book.addWorksheet(`气象${i+1}中轴线`);sheet.columns=[{header:'下风距离(m)',key:'distance',width:24},{header:'高度(m)',key:'height',width:24},
      {header:'最大时间平均体积分数',key:'concentration',width:32},{header:'达峰时间(s)',key:'time',width:24},{header:'云团时长(s)',key:'duration',width:24}];sheet.addRows(run.profile);
    run.planes.forEach((plane,j)=>{
      const sheet=book.addWorksheet(`气象${i+1}高度${j+1}`);
      sheet.columns=[{header:'受体实际输入高度(m)',key:'height',width:26},{header:'平均时间(s)',key:'averageTime',width:22},
        {header:'下风距离(m)',key:'distance',width:22},{header:'达峰时间(s)',key:'time',width:22},{header:'云团时长(s)',key:'duration',width:22},{header:'有效半宽bbc(m)',key:'halfWidth',width:24},
        ...run.lateralRatios.map((ratio,k)=>({header:`体积分数(y/bbc=${ratio})`,key:'c'+k,width:28})),
        ...run.lateralRatios.map((ratio,k)=>({header:`横距m(y/bbc=${ratio}，按bbc换算)`,key:'y'+k,width:36}))];
      sheet.addRows(plane.profile.map(p=>({...p,height:plane.requestedHeight,averageTime:plane.averageTime,
        ...Object.fromEntries(run.lateralRatios.flatMap((ratio,k)=>[['c'+k,p.concentrations[k]],['y'+k,ratio*p.halfWidth]]))})));
    });
  });
  for(const [name,raw]of [['原生输入',result.artifact.input],['原生输出',result.artifact.predict]]){
    const sheet=book.addWorksheet(name);sheet.columns=[{header:'行号',width:10},{header:'原始文本（精确文件请下载 ZIP）',width:150}];
    sheet.addRows(raw.split(/\r?\n/).map((line,i)=>[i+1,line]));
  }
  for(const sheet of book.worksheets){sheet.views=[{state:'frozen',ySplit:1}];sheet.getRow(1).font={bold:true};}return book;
}
module.exports={report,workbook};
