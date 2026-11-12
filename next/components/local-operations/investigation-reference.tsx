import {useEffect,useState} from 'react';
import {Alert,Button,Card,Descriptions,Input,Select,Space} from 'antd';
import {Loaded,useLoad} from './common';
import {appendInvestigationEvidence,surveyGuidance,unknownPollutant} from './investigation-reference-data';

export default function InvestigationReference({api,values,fields,onChange,disabled}:any){
 const [query,setQuery]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState<number>(),[sampling,setSampling]=useState(false),[feedback,setFeedback]=useState('');
 const [color,setColor]=useState<number>(),[odor,setOdor]=useState<number>();
 const status=values.pollutionStatus,unknown=unknownPollutant(status),lookup=!!status&&(!unknown||sampling);
 const list=useLoad(api,lookup?`/ops/manual/reference/chemicals?q=${encodeURIComponent(query)}&page=${page}`:null);
 const detail=useLoad(api,lookup&&selected?`/ops/manual/reference/chemicals/${selected}`:null);
 const traits=useLoad(api,unknown?'/ops/manual/reference/traits':null);
 useEffect(()=>{setSampling(false);setSelected(undefined);setColor(undefined);setOdor(undefined);setFeedback('');},[status]);
 const target=fields.some(f=>f.key==='referenceEvidence')?'referenceEvidence':'verification';
 const append=text=>{
  if(disabled)return;
  try{const result=appendInvestigationEvidence(values[target],text);if(result.changed)onChange({[target]:result.value});setFeedback(result.changed?'已追加资料及出处。请在核实记录中区分线索、已确认事实和待验证事项，并保存草稿。':'该段摘录已存在，保留原记录。');}catch(err:any){setFeedback(err.message);}
 };
 const trait=(kind,entry,metadata)=>{
  if(!entry)return;
  append(`${metadata.source} · ${kind}条目 ${entry.id} · 采集 ${metadata.retrievedAt}\n已有调查资料中的${kind}：${entry.characteristic}\n可能物质（尚未确认）：${entry.conformingSubstance}`);
 };
 if(!status)return null;
 return <Card size="small" title="现场排查：查询资料与核实线索" style={{marginBottom:16}}>
  <Alert type="info" showIcon message={surveyGuidance(status)} description="查询使用已采集的原站资料，原站缺失字段保持缺失。名称、物性和特征线索须结合资料版本、工况及现场证据核实。"/>
  {unknown&&<><Loaded state={traits}>{data=><Space direction="vertical" style={{width:'100%',marginTop:12}}>
   <p>仅查阅已有调查材料中的颜色与气味，不安排学生直接嗅闻未知物质。</p>
   {[
    {label:'颜色',rows:data.colors,value:color,set:setColor},
    {label:'气味',rows:data.odors,value:odor,set:setOdor}
   ].map(item=>{const entry=item.rows.find(row=>row.id===item.value);return <div key={item.label}>
    <Space wrap><Select aria-label={`原站${item.label}特征`} placeholder={`选择已记录的${item.label}特征`} style={{minWidth:220}} value={item.value} onChange={item.set}
     options={item.rows.map(row=>({value:row.id,label:row.characteristic}))}/><Button disabled={disabled||!entry} onClick={()=>trait(item.label,entry,data.metadata)}>追加{item.label}查询结果</Button></Space>
    {entry&&<p style={{marginTop:8,whiteSpace:'pre-wrap'}}>{entry.conformingSubstance}</p>}
   </div>;})}
   <small>特征结果是原站提供的可能物质范围，不自动填成已确认污染物。</small>
  </Space>}</Loaded>
  <Button style={{margin:'12px 0'}} onClick={()=>setSampling(v=>!v)}>{sampling?'收起采样鉴定资料查询':'现场采样送检：查询鉴定物质资料'}</Button>
  {sampling&&<p>核对采样编号、方法、检测报告与证据，再查询鉴定物质。此入口用于记录和查阅，不会实际送检，也不自动确认污染物。</p>}
  </>}
  {lookup&&<div style={{marginTop:12}}>
   <Input.Search aria-label="查询原站物质资料" placeholder="按中文名、英文名、别名、CAS 或条目编号查询" allowClear maxLength={200}
    onSearch={value=>{setQuery(value);setPage(1);setSelected(undefined);setFeedback('');}}/>
   <Loaded state={list}>{data=><>
    <p>原站 {data.metadata.count} 条资料，其中 {data.metadata.namedCount} 条填写中文名；其余可按英文或 CAS 查找。本次匹配 {data.total} 条，第 {data.page} 页。</p>
    <Space wrap><Select aria-label="原站物质查询结果" showSearch optionFilterProp="label" placeholder="从本页结果中选择物质" style={{width:'min(520px, 76vw)'}}
     value={selected} onChange={setSelected} options={data.list.map(row=>({value:row.id,label:`${row.title}${row.casNo?' · '+row.casNo:''} · #${row.id}`}))}/>
     <Button disabled={page===1||list.loading} onClick={()=>{setPage(v=>v-1);setSelected(undefined);}}>上一页资料</Button>
     <Button disabled={page*data.size>=data.total||list.loading} onClick={()=>{setPage(v=>v+1);setSelected(undefined);}}>下一页资料</Button></Space>
   </>}</Loaded>
   {selected&&<Loaded state={detail}>{data=><Card size="small" title={data.title} style={{marginTop:12}} extra={<Button disabled={disabled} onClick={()=>append(data.excerpt)}>追加物质资料摘录</Button>}>
    <p>{data.metadata.source} · 条目 {data.id} · 采集 {data.metadata.retrievedAt}；有 {data.missingFields} 个字段未提供。</p>
    <Descriptions bordered size="small" column={1}>{data.fields.map(field=><Descriptions.Item label={field.label} key={field.key}><span style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{String(field.value)}</span></Descriptions.Item>)}</Descriptions>
   </Card>}</Loaded>}
  </div>}
  {feedback&&<Alert style={{marginTop:12}} type="info" message={feedback}/>}
 </Card>;
}
