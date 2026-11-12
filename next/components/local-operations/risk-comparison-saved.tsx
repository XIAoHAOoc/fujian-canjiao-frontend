import {useState} from 'react';
import {Alert,Button,Card,Descriptions,Space,Table,Tag} from 'antd';
import {download,stamp} from './common';
import {displayValue} from './risk-comparison';

export function ComparisonEvidence({api,id,name}:any){
 const [record,setRecord]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const open=async()=>{setBusy(true);setError('');try{setRecord(await api(`/ops/models/${id}/comparison`));}catch(e:any){setRecord(null);setError(e.message);}finally{setBusy(false);}};
 const exportFile=async(word:boolean)=>{setError('');try{await download(api,`/ops/models/${id}/${word?'export.docx':'export'}`,`${name||'比较实验'}.${word?'docx':'xlsx'}`);}catch(e:any){setError(e.message);}};
 return <Card size="small" title={name||'已保存比较实验'} style={{marginTop:12}}>
  <Space wrap><Button disabled={busy} loading={busy} onClick={open}>{record?'重新校验来源快照':'查看已保存预测与解释'}</Button><Button disabled={false} onClick={()=>exportFile(true)}>下载比较Word</Button><Button disabled={false} onClick={()=>exportFile(false)}>下载比较Excel</Button></Space>
  {error&&<Alert type="error" showIcon message={error}/>}
  {record&&<>
   <p><Tag color={record.comparison.singleVariable?'green':'gold'}>{record.comparison.singleVariable?'单变量自检通过':'需要说明可比性'}</Tag>保存时间：{stamp(record.createdAt)}</p>
   <Descriptions bordered column={1} size="small" style={{overflowWrap:'anywhere'}}>
    <Descriptions.Item label="原预测与依据（学生回填）"><span style={{whiteSpace:'pre-wrap'}}>{record.input.prediction}</span></Descriptions.Item>
    <Descriptions.Item label="结果解释与反思"><span style={{whiteSpace:'pre-wrap'}}>{record.input.observation}</span></Descriptions.Item>
    <Descriptions.Item label="基准来源">{record.baseline.name} · {record.baseline.id}<br/>快照SHA-256：{record.baseline.sha256}</Descriptions.Item>
    <Descriptions.Item label="对比来源">{record.experiment.name} · {record.experiment.id}<br/>快照SHA-256：{record.experiment.sha256}</Descriptions.Item>
   </Descriptions>
   <Table<any> size="small" rowKey="key" dataSource={record.comparison.metrics} pagination={false} scroll={{x:650}} columns={[
    {title:'指标',render:(_,m)=>`${m.label} ${m.unit||''}`},{title:'基准',render:(_,m)=>displayValue(m.baseline)},{title:'对比',render:(_,m)=>displayValue(m.experiment)},
    {title:'相对变化',render:(_,m)=>m.percent===null?m.zeroBaseline?'基准为零，不计算':'不适用':`${Number(m.percent.toPrecision(7))}%`}
   ]}/><p>{record.scope}</p>
  </>}
 </Card>;
}
export default function SavedComparisons({api,records}:any){
 return <Card title="已保存的比较实验"><p>同一范围的实训可在“引用已保存计算”中选择这些记录，预测、解释和来源快照会随实训Word导出。需要修改时请另存一条，已提交的引用保留原结果。</p>
  {records.length?records.map(r=><ComparisonEvidence key={r.id} api={api} id={r.id} name={r.name}/>):<p>暂无已保存比较实验。</p>}
 </Card>;
}
