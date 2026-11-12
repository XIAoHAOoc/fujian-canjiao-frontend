function report(row,result,summary,inputRows){
 const metadata=[['记录编号',row.id],['模型版本',result.version],['后处理版本',summary.processorVersion],['系列清单SHA-256',result.seriesSha256],['来源及适用依据',result.input.basis],['EPA原程序来源',result.artifact.provenance.archives.aftox.url],['EPA归档SHA-256',result.artifact.provenance.archives.aftox.sha256],['DOSBox归档SHA-256',result.artifact.provenance.archives.dosbox.sha256],['适用范围',result.scope]];
 const peak=summary.sampledPeak,values=[['关心点下风/横向/高度(m)',[result.input.receptorX,result.input.receptorY,result.input.receptorZ].join(' / ')],['离散时刻数',summary.points.length],['采样峰值(mg/m³)',peak?.mgM3??'原程序未给数值'],['采样峰值时刻(min)',peak?.minutes??'原程序未给数值'],['峰值含义','仅在已采样时刻中取最大，不代表连续时间真峰值']];
 const headers=['事故后时刻(min)','ppm','mg/m³','实际平均时间(min)','原报告说明'];
 const points=summary.points.map(p=>[String(p.minutes),p.ppm===null?'原程序未报告':String(p.ppm),p.mgM3===null?'原程序未报告':String(p.mgM3),String(p.actualAverageMinutes),p.negligible?'原程序定性可忽略，未补零':'原报告数值（含显示精度限制）']);
 const provenance=result.runs.flatMap((r,i)=>[['时刻'+(i+1)+'(min)',r.input.elapsedMinutes],['输入SHA-256',r.artifact.inputSha256],['站点SHA-256',r.artifact.stationSha256],['报告SHA-256',r.artifact.reportSha256],...(r.artifact.sourceProbe?[['源项预计算报告SHA-256',r.artifact.sourceProbe.reportSha256]]:[])]);
 const notes=result.notes||[];
 return {metadata:[...metadata,...provenance],values,summary,blocks:[{text:result.scope},...notes.map(text=>({text})),{table:true,headers:['记录与来源','内容'],rows:metadata.map(row=>row.map(String))},{heading:true,text:'离散时间序列摘要'},{table:true,headers:['指标','结果'],rows:values.map(row=>row.map(String))},{table:true,headers,rows:points},{heading:true,text:'共同输入参数'},{table:true,headers:['字段','值'],rows:inputRows(result)},...result.runs.flatMap((r,i)=>[{heading:true,text:`时刻 ${i+1} · 事故后 ${r.input.elapsedMinutes} min`},{text:`输入SHA-256：${r.artifact.inputSha256}\n站点SHA-256：${r.artifact.stationSha256}\n报告SHA-256：${r.artifact.reportSha256}`},...(r.artifact.sourceProbe?[{text:`源项预计算报告SHA-256：${r.artifact.sourceProbe.reportSha256}`}]:[]),{text:r.artifact.report}])]};
}
function addSheets(book,result,summary){
 const sheet=book.addWorksheet('关心点时间序列');sheet.addRow(['事故后时刻(min)','ppm','mg/m³','实际平均时间(min)','原报告说明','报告SHA-256']);
 summary.points.forEach(p=>sheet.addRow([p.minutes,p.ppm??'原程序未报告',p.mgM3??'原程序未报告',p.actualAverageMinutes,p.negligible?'原程序定性可忽略，未补零':'原报告数值',p.reportSha256]));sheet.columns=[{width:22},{width:24},{width:24},{width:26},{width:40},{width:70}];
 result.runs.forEach((r,i)=>{const sheet=book.addWorksheet('时刻'+(i+1)+'原始AFT');r.artifact.report.split(/\r?\n/).forEach(line=>sheet.addRow([line]));sheet.columns=[{width:120}];});
}
module.exports={report,addSheets};
