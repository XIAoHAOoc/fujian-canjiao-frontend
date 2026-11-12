import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Card,Collapse,Descriptions,Form,Input,InputNumber,Space,Table,Tag,Typography} from 'antd';
import {attempt,download,Loaded,stamp,useLoad} from './common';
import {apiAllowed} from './subsystems';
import example from '../../../local/meteorology-example.json';
import s from '../../styles/local-operations.module.css';

const fmt=(n:any)=>n===null?'缺失':typeof n==='number'?Number(n.toPrecision(7)).toString():String(n);
function textFile(text:string,name:string){const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function MeteorologyLab({api,eventId,e,user,revision}:any){
 const [form]=Form.useForm(),[selected,setSelected]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[editing,setEditing]=useState(true),[changed,setChanged]=useState(false);
 const lock=useRef(false),context=useRef(eventId),anchor=useRef<HTMLDivElement>(null);context.current=eventId;
 const records=useLoad(api,`/ops/models${eventId?`?eventId=${eventId}`:''}`,revision);
 const canWrite=apiAllowed(user,'models.write','POST','/ops/models')&&(!eventId||!!e&&e.stage!=='closed'&&(e.canManage||e.members?.some(m=>m.user_id===user.id&&m.role==='operator')));
 useEffect(()=>{setSelected(null);setError('');setEditing(true);setChanged(false);form.resetFields();},[eventId,form]);
 useEffect(()=>{if(selected&&!editing)anchor.current?.scrollIntoView({block:'start'});},[selected,editing]);
 const run=async values=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError('');const scope=eventId;
  try{const {name,...input}=values,r=await api('/ops/models',{method:'POST',body:{name,model:'meteorology-summary',input,...(scope?{eventId:scope}:{})}});if(context.current===scope){setSelected(r);setChanged(false);setEditing(false);records.reload();}}
  catch(err:any){if(context.current===scope)setError(err.message);}finally{lock.current=false;setBusy(false);}
 };
 const fill=(r:any,copy=false)=>{form.resetFields();form.setFieldsValue({...r.input,name:r.name+(copy?'（统计对比）':'')});setSelected(r);setChanged(copy);setEditing(copy);setError('');};
 const load=()=>{form.resetFields();form.setFieldsValue({...example,name:'逐时气象统计（虚构两日样本）'});setChanged(!!selected);setError('');};
 const importCsv=async file=>{const captured=eventId;try{if(file.size>800000)throw new Error('CSV最多800KB。');const text=await file.text();if(context.current===captured){form.setFieldsValue({csv:text});setChanged(!!selected);setError('');}}catch(err:any){if(context.current===captured)setError(err.message);}};
 return <div className={s.stack}>
  <Typography.Title level={3}>气象条件准备 · 逐时统计</Typography.Title>
  <Typography.Paragraph>先核对站点、观测年份与稳定度依据，再导入逐时数据，检查完整性后比较稳定度频率。最后将经教师核定的气象条件用于扩散计算，并保留统计依据。</Typography.Paragraph>
  <Card size="small" title="最不利条件 · 独立参考"><Space wrap><Tag color="blue">F类稳定度</Tag><span>风速 1.5 m/s</span><span>气温 25℃（298.15 K）</span><span>相对湿度 50%</span></Space><p style={{margin:'8px 0 0'}}>依据 HJ 169-2018 第9.1.1.4节。与下面的常见条件统计分开；AFTOX所需云量、云型和逆温等须单独准备。</p></Card>
  <Card title="1. 准备逐时观测资料" extra={<Button onClick={()=>setEditing(v=>!v)}>{editing?'收起输入':'展开输入'}</Button>}>
   {editing&&<>
    <Alert type="info" showIcon message="使用已核定稳定度的UTF-8 CSV" description="每行一个当地标准时小时，稳定度A～F，风速m/s、气温℃、相对湿度%。支持单个公历年2～8784条；本工具不从温度猜测稳定度，也不解析OQA。"/>
    <Space wrap style={{margin:'16px 0'}}><Button onClick={()=>textFile(example.csv.split('\n').slice(0,3).join('\n'),'逐时气象格式示例.csv')}>下载CSV格式示例</Button><Button disabled={busy||!canWrite} onClick={load}>载入虚构两日样本</Button><Button disabled={busy||!canWrite}><label style={{cursor:'pointer'}}>导入CSV<input type="file" accept=".csv,text/csv" aria-label="导入逐时气象CSV" style={{display:'none'}} onChange={ev=>{const file=ev.target.files?.[0];if(file)void importCsv(file);ev.target.value='';}}/></label></Button></Space>
    <Form form={form} layout="vertical" disabled={busy||!canWrite} onFinish={run} onValuesChange={()=>setChanged(!!selected)}>
     {changed&&<Alert type="warning" message="参数已修改，尚未重新统计。下方结果仍是原保存记录。" style={{marginBottom:16}}/>}
     <Form.Item name="name" label="本次统计名称" rules={[{required:true,whitespace:true}]}><Input maxLength={200}/></Form.Item>
     <div className={s.two}>
      <Form.Item name="year" label="统计公历年" rules={[{required:true}]}><InputNumber min={2000} max={2100} precision={0} style={{width:'100%'}}/></Form.Item>
      <Form.Item name="calmThreshold" label="静风阈值（m/s，小于此值计为静风）" rules={[{required:true}]}><InputNumber min={.01} max={2} step={.1} style={{width:'100%'}}/></Form.Item>
     </div>
     <Form.Item name="station" label="站点、位置与代表性" rules={[{required:true,whitespace:true}]}><Input maxLength={200}/></Form.Item>
     <Form.Item name="timeBasis" label="当地标准时、时区与10m风速观测依据" rules={[{required:true,whitespace:true}]}><Input maxLength={300}/></Form.Item>
     <Form.Item name="csv" label="逐时数据（可导入或粘贴CSV）" rules={[{required:true,whitespace:true}]}><Input.TextArea rows={9} spellCheck={false} style={{fontFamily:'monospace'}} placeholder={example.csv.split('\n')[0]}/></Form.Item>
     <Form.Item name="parameterSource" label="资料来源、稳定度判定方法、质控与缺测说明" rules={[{required:true,whitespace:true}]}><Input.TextArea rows={3} maxLength={2000}/></Form.Item>
     <Button type="primary" htmlType="submit" loading={busy}>校验、统计并保存</Button>
    </Form>
   </>}
   {!canWrite&&<Alert type="warning" message="当前权限或事件状态只允许读取已保存统计。"/>}
   {error&&<Alert type="error" showIcon message={error} style={{marginTop:16}}/>}
  </Card>
  {selected&&<div ref={anchor}><Card title={selected.name} extra={<Space wrap><Button onClick={()=>attempt(()=>download(api,`/ops/models/${selected.id}/export.docx`,'气象统计依据.docx'))}>导出Word</Button><Button onClick={()=>attempt(()=>download(api,`/ops/models/${selected.id}/export`,'气象统计完整结果.xlsx'))}>导出Excel</Button><Button onClick={()=>attempt(()=>download(api,`/ops/models/${selected.id}/artifacts.zip`,'气象原始输入与摘要.zip'))}>下载原始CSV与摘要</Button></Space>}>
   {changed&&<Alert type="warning" message="输入已修改，以下仍为原保存结果；请重新统计后再比较。"/>}
   <h3>2. 检查资料完整性</h3>
   <Descriptions size="small" column={{xs:1,sm:1,md:2,lg:2,xl:2,xxl:2}}><Descriptions.Item label="站点">{selected.input.station}</Descriptions.Item><Descriptions.Item label="统计年份">{selected.input.year}</Descriptions.Item><Descriptions.Item label="已有/全年小时">{selected.coverage.actualHours} / {selected.coverage.expectedHours}</Descriptions.Item><Descriptions.Item label="全年缺少小时">{selected.coverage.missingHours}</Descriptions.Item><Descriptions.Item label="完整24小时日">{selected.coverage.completeDays}天</Descriptions.Item><Descriptions.Item label="已有但不完整日">{selected.coverage.partialDays}天</Descriptions.Item><Descriptions.Item label="首末时刻">{selected.coverage.first} ～ {selected.coverage.last}</Descriptions.Item><Descriptions.Item label="静风条件">风速 &lt; {selected.input.calmThreshold} m/s</Descriptions.Item></Descriptions>
   {selected.warnings.map((w,i)=><Alert key={i} type="warning" showIcon message={w} style={{marginTop:8}}/>)}
   <h3>3. 比较稳定度统计</h3>
   <Typography.Paragraph strong>最高频率稳定度：{selected.dominant.join('、')}{selected.dominant.length>1?'（并列，须分别复核）':''}</Typography.Paragraph>
   <Table<any> rowKey="stability" size="small" pagination={false} scroll={{x:850}} dataSource={selected.groups} columns={[
    {title:'稳定度',dataIndex:'stability',render:v=><Tag color={selected.dominant.includes(v)?'blue':undefined}>{v}</Tag>},
    {title:'已有小时',dataIndex:'hours'},{title:'频率(%)',dataIndex:'frequency',render:fmt},{title:'非静风小时',dataIndex:'nonCalmHours'},
    {title:'非静风均风(m/s)',dataIndex:'meanNonCalmWind',render:fmt},{title:'最高日均温(℃)',dataIndex:'maxDailyMeanTemperature',render:fmt},{title:'平均湿度(%)',dataIndex:'meanHumidity',render:fmt}
   ]}/>
   <Typography.Paragraph style={{marginTop:12}}>频率分母为全部已有小时。各稳定度的温湿度包含静风小时；日均温仅使用当天该类已有小时。未出现或全静风时保留“缺失”，不补零。逐日小时数和原始输入可在Excel中复核。</Typography.Paragraph>
   <h3>4. 核定后再用于模型</h3><p>教师核对年份、站点、缺测、稳定度方法和静风阈值；有并列条件时分别论证。SLAB使用稳定度、风速、温湿度；AFTOX还需云量、云型、逆温等资料。先保存此统计依据，再到对应计算页填入核定值。</p>
   <Collapse items={[{key:'basis',label:'查看统计方法、输入依据与完整适用范围',children:<><p>{selected.formula}</p><p>{selected.scope}</p><p>{selected.input.timeBasis}</p><p>{selected.input.parameterSource}</p><p style={{overflowWrap:'anywhere'}}>CSV SHA-256：{selected.sourceSha256}</p><p>版本：{selected.version}；记录：{selected.id}</p>{selected.sources.map(src=><p key={src.url}><a href={src.url} target="_blank" rel="noreferrer">{src.name}</a></p>)}</>}]} />
  </Card></div>}
  <Card title="已保存的气象统计"><Loaded state={records}>{list=><Table<any> rowKey="id" scroll={{x:600}} dataSource={list.filter(r=>r.modelType==='meteorology-summary')} columns={[{title:'名称',dataIndex:'name'},{title:'年份',render:(_,r)=>r.input.year},{title:'已有/全年小时',render:(_,r)=>`${r.coverage.actualHours}/${r.coverage.expectedHours}`},{title:'保存时间',render:(_,r)=>stamp(r.createdAt)},{title:'操作',render:(_,r)=><Space wrap><Button onClick={()=>fill(r)}>查看结果</Button><Button disabled={busy||!canWrite} onClick={()=>fill(r,true)}>复制资料</Button></Space>}]}/>}</Loaded></Card>
 </div>;
}
