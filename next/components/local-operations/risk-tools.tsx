import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Card,Checkbox,Descriptions,Form,Input,InputNumber,Modal,Select,Space,Table,Tag,Typography} from 'antd';
import catalog from '../../../local/risk-catalog.json';
import {download,Loaded,stamp,useLoad} from './common';
import {Plot} from './plot';
import RiskComparisonPanel from './risk-comparison-panel';
import {screeningDraft} from './risk-screening';
import RiskEquipmentGuide from './risk-equipment-guide';
import s from '../../styles/manual-workspace.module.css';
const format=v=>typeof v==='number'?Number(v).toPrecision(7):String(v);
const gradeDefinition=catalog.find(entry=>entry.id==='risk-grade');
const balanceDefinition=catalog.find(entry=>entry.id==='evaporation-balance');
const sensitivities=[{value:'E1',label:'E1 · 高度敏感'},{value:'E2',label:'E2 · 中度敏感'},{value:'E3',label:'E3 · 低度敏感'},{value:'excluded',label:'不纳入 · 须说明依据'}];

function GradeInputs(){
 return <>
  <h3>1. 危险物质清单</h3>
  <p>同一物质合并填写。最大存在量和临界量都用吨，逐项写明附录 B 条目或选取依据。</p>
  <Form.List name="substances" initialValue={[{}]}>{(fields,{add,remove})=><Space direction="vertical" style={{width:'100%'}}>
   {fields.map(({key,name})=><Card size="small" key={key} title={`物质 ${name+1}`} extra={fields.length>1&&<Button type="link" onClick={()=>remove(name)} aria-label={`移除物质 ${name+1}`}>移除</Button>}>
    <div className={s.fieldGrid}>
     <Form.Item name={[name,'name']} label="物质名称或 CAS" rules={[{required:true,whitespace:true}]}><Input maxLength={100}/></Form.Item>
     <Form.Item name={[name,'quantity']} label="最大存在量（t）" rules={[{required:true}]}><InputNumber min={0} max={1e8} style={{width:'100%'}}/></Form.Item>
     <Form.Item name={[name,'threshold']} label="临界量（t）" rules={[{required:true}]}><InputNumber min={.000001} max={1e8} style={{width:'100%'}}/></Form.Item>
     <Form.Item name={[name,'basis']} label="临界量条目或选取依据" rules={[{required:true,whitespace:true}]}><Input maxLength={200}/></Form.Item>
    </div>
   </Card>)}
   <Button type="dashed" disabled={fields.length>=30} onClick={()=>add()}>添加物质</Button>
  </Space>}</Form.List>
  <h3 style={{marginTop:20}}>2. 工艺与环境敏感程度</h3>
  <p>预计 Q 小于 1 时，可留空。Q 达到 1 时，填写 M 合计分值并逐项选择 E，至少有一个环境要素纳入初判。</p>
  <div className={s.fieldGrid}>
   <Form.Item name="processScore" label="工艺合计分值 M（表 C.1）"><InputNumber min={5} max={100000} step={5} style={{width:'100%'}} placeholder="汇总各工艺单元得分"/></Form.Item>
   {gradeDefinition.media.map(([key,label])=><Form.Item name={key} key={key} label={`${label}敏感程度 E`}><Select aria-label={`${label}敏感程度 E`} allowClear options={sensitivities} placeholder="按附录 D 选择"/></Form.Item>)}
  </div>
 </>;
}

function BalanceInputs({records}){
 return <>
  <p>先在当前个人空间或所选事件中保存所需阶段的计算，再从下方选择。至少选择一项液池蒸发；未选择的阶段请在依据栏说明。</p>
  <Loaded state={records}>{rows=><>
   {balanceDefinition.stages.map(({key,label,models,required})=>{
    const options=rows.filter(row=>models.includes(row.modelType)).map(row=>{
     const initialMass=row.input.availableMass??row.metrics.find(metric=>metric.key===(row.modelType==='flash-evaporation'?'liquidMass':'mass'))?.value;
     const initialLabel=key==='originId'?'泄出':'起始液池';
     return {value:row.id,label:`${row.name} · ${initialLabel} ${format(initialMass)} kg · ${stamp(row.createdAt)}`};
    });
    return <Form.Item key={key} name={key} label={label} rules={required?[{required:true,message:'请选择起始阶段计算'}]:[]}>
     <Select aria-label={label} allowClear showSearch optionFilterProp="label" options={options}
      placeholder={options.length?'选择已保存的计算':'先保存该类型的计算'} notFoundContent="当前范围内无匹配的计算"/>
    </Form.Item>;
   })}
  </>}</Loaded>
  <details style={{marginBottom:16}}><summary>查看课堂算例的填写顺序</summary>
   <ol>
    <li>载入并保存过热液体闪蒸的虚构算例。泄出 30 kg，闪蒸 6 kg，可转入液池 24 kg。</li>
    <li>载入液池热量蒸发算例，把初始液池质量改为 24 kg 再保存。记录蒸发约 13.82334 kg、剩余约 10.17666 kg。</li>
    <li>载入液池质量蒸发算例，把初始液池质量改为 10 kg 再保存。课堂假定其余液体留在围堰单独回收。</li>
    <li>选择以上三条记录并说明假设。预计累计蒸气约 21.67037 kg、未转入约 0.17666 kg、末阶段剩余约 8.15297 kg，合计为 30 kg。</li>
   </ol>
  </details>
 </>;
}

export default function RiskTools({api,eventId,e,user,revision,onChange}:any){
 const [kind,setKind]=useState('risk-grade'),[result,setResult]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[refresh,setRefresh]=useState(0),[draft,setDraft]=useState<any>(null),[form]=Form.useForm();
 const inputPanel=useRef<HTMLDivElement>(null);
 const resultPanel=useRef<HTMLDivElement>(null);
 const [screening,setScreening]=useState<any>(null),[confirmed,setConfirmed]=useState(false),[screeningNote,setScreeningNote]=useState('');
 const lock=useRef(false),context=useRef(eventId),def=catalog.find(x=>x.id===kind),isGrade=kind==='risk-grade',isBalance=kind===balanceDefinition.id;
 const records=useLoad(api,`/ops/models${eventId?'?eventId='+eventId:''}`,revision+refresh);
 useEffect(()=>{context.current=eventId;setResult(null);setError('');setScreening(null);setScreeningNote('');setDraft(null);form.resetFields();},[eventId,form]);
 useEffect(()=>{if(draft){form.resetFields();form.setFieldsValue(structuredClone(draft));inputPanel.current?.scrollIntoView({block:'start',behavior:'smooth'});}},[draft,form]);
 useEffect(()=>{if(result)resultPanel.current?.scrollIntoView({block:'start',behavior:'smooth'});},[result]);
 const canWrite=!eventId||!!e&&e.stage!=='closed'&&(e.canManage||e.members?.some(m=>m.user_id===user.id&&m.role==='operator'));
 const run=async values=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');const captured=eventId;try{const {name,...input}=values;const saved=await api('/ops/models',{method:'POST',body:{name,model:kind,input,...(eventId?{eventId}:{})}});if(context.current===captured){setResult(saved);setRefresh(x=>x+1);}}catch(err:any){if(context.current===captured)setError(err.message);}finally{lock.current=false;setBusy(false);}};
 const exportFile=async(type)=>{try{await download(api,`/ops/models/${result.id}/${type==='word'?'export.docx':'export'}`,`${result.name}.${type==='word'?'docx':'xlsx'}`);}catch(err:any){setError(err.message);}};
 const loadExample=()=>{
  form.resetFields();
  setScreeningNote('');
  const parameterSource=isGrade?'虚构教学算例。A、B 的库存由课堂给定；M=15，示例由 10 分和 5 分相加。课堂假定大气 E1、地表水 E2，情景未设地下水影响途径。':
   '虚构教学算例：用于核对公式和单位，不代表任何真实化学品或设备工况。';
  form.setFieldsValue({...structuredClone(def.example),name:`${def.title}教学算例`,parameterSource});
  setError('');
 };
 const inputRows=result&&(result.inputRows||Object.entries(result.input).map(([key,value])=>[catalog.find(c=>c.id===result.modelType)?.fields.find(f=>f[0]===key)?.[1]||'参数来源与假设',value]));
 const isHeatResult=result?.modelType==='pool-heat-evaporation';
 const copy=r=>{if(busy||!canWrite)return;setKind(r.modelType);setResult(null);setError('');setScreeningNote('');setDraft({...structuredClone(r.input),name:`${r.name.slice(0,175)}（对比实验）`});};
 const startScreening=()=>{try{const values=screeningDraft(result);setConfirmed(false);setScreening({source:result,values});setError('');}catch(err:any){setError(err.message);}};
 const balanceStage=balanceDefinition.stages.find(stage=>stage.models.includes(result?.modelType));
 const startBalance=()=>{
  if(!balanceStage||busy||!canWrite)return;
  setKind(balanceDefinition.id);
  setDraft({[balanceStage.key]:result.id,name:`${result.name.slice(0,170)}（蒸发衡算）`});
  setResult(null);setError('');setScreeningNote('');
 };
 const startEquipment=(model:string,device:string)=>{
  if(busy||!canWrite)return;
  const title=catalog.find(entry=>entry.id===model).title;
  setKind(model);
  setResult(null);
  setError('');
  setScreeningNote('');
  setDraft({name:`${device} · ${title}`,parameterSource:`设备类型：${device}\n`});
 };
 const acceptScreening=()=>{if(!confirmed||busy||!canWrite)return;setKind('richardson');setDraft(screening.values);setScreeningNote(`已带入“${screening.source.name}”的速率和有效时长；其余参数须填写并核实。来源编号和假设已写入依据栏，计算保存后进入新记录及计算书。`);setResult(null);setScreening(null);setError('');};
 return <div className={s.workspace}><div className={s.heading}><div><p>评价初判、源项计算与模型选择</p><h2>风险源项计算实验室</h2></div><Button onClick={()=>onChange('chemical-safety')}>进入化工安全分步实训</Button></div>
 <Alert type="info" showIcon message="计算记录会保存到当前账号或所选事件。" description={isGrade?'先核对危险物质清单、工艺分值与影响途径，再比较各环境要素的结果。':'压力一律使用绝压，温度使用 K，摩尔质量使用 kg/mol。液体泄漏量与进入空气的释放量需要分别论证。'}/>
 <RiskEquipmentGuide disabled={busy||!canWrite} onStart={startEquipment}/>
 <Space wrap><Select aria-label="风险教学计算类型" value={kind} disabled={busy} style={{minWidth:250}} options={catalog.map(d=>({value:d.id,label:d.title}))} onChange={v=>{form.resetFields();setKind(v);setResult(null);setError('');setScreeningNote('');}}/><Tag>{eventId?'事件计算记录（授权成员可查看）':'个人计算记录'}</Tag></Space>
 <Card title={`学习目标：${def.title}`}><p>{def.goal}</p><p>{def.reference}</p>{def.note&&<p>{def.note}</p>}<p>{isGrade?'自检：是否合并了相同物质？库存和临界量是否都是吨？每个 E 和排除项能否找到依据？':'自检：参数有无来源？单位是否统一？假设在情景中是否成立？改变一个参数，结果能否解释？'}</p><a href="https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/other/pjjsdz/201810/W020181026519881869834.pdf" target="_blank" rel="noreferrer">查阅 HJ 169-2018 原文</a></Card>
 <div ref={inputPanel}><Card title={isGrade?'填写评价初判资料':isBalance?'选择阶段记录与填写衔接依据':'输入工况'} extra={def.example&&<Button disabled={busy||!canWrite} onClick={loadExample}>载入虚构教学算例</Button>}>
  {screeningNote&&<Alert style={{marginBottom:16}} type="info" showIcon message="接续源项开展模型筛选" description={screeningNote}/>}
  <Form form={form} layout="vertical" onFinish={run} disabled={busy||!canWrite}>
   <Form.Item name="name" label="本次计算名称" rules={[{required:true,whitespace:true}]}><Input maxLength={200}/></Form.Item>
   {def.surfacePresets&&<div style={{marginBottom:16}}>
    <p>表 F.2 地面参数。选取材质可填入热导系数和热扩散系数，也可根据资料手填。在依据栏记录材质和数据来源。</p>
    <Space wrap>{def.surfacePresets.map(({label,conductivity,diffusivity})=>
     <Button key={label} onClick={()=>form.setFieldsValue({conductivity,diffusivity})}>{label}</Button>
    )}</Space>
   </div>}
   {isGrade?<GradeInputs/>:isBalance?<BalanceInputs records={records}/>:<div className={s.fieldGrid}>
    {def.fields.map(([key,label,min,max])=><Form.Item key={String(key)} name={String(key)} label={String(label)} rules={[{required:true,message:'请填写数值'}]}><InputNumber aria-label={String(label)} min={Number(min)} max={Number(max)} style={{width:'100%'}}/></Form.Item>)}
    {def.choices?.map(({key,label,values})=><Form.Item key={key} name={key} label={label} rules={[{required:true,message:'请选择稳定度'}]}><Select aria-label={label} options={values.map(value=>({value,label:value}))}/></Form.Item>)}
   </div>}
   <Form.Item name="parameterSource" label={isGrade?'库存来源、M 评分及 E 分级依据（含排除理由）':isBalance?'同一物料、阶段衔接与去向依据':'参数来源、物性温度条件及假设依据'} rules={[
    {required:true,whitespace:true},
    ...(isBalance?[{min:10,message:'请说明相同物料、阶段时间边界及未转入液体的去向（至少 10 字）'}]:[]),
    {validator:(_,value)=>value?.trim().startsWith('设备类型：')&&!value.trim().includes('\n')?Promise.reject(new Error('请在设备类型下补充参数来源及工况依据')):Promise.resolve()}
   ]}><Input.TextArea rows={3} maxLength={2000} showCount/></Form.Item>
   <Button htmlType="submit" type="primary" loading={busy}>计算并保存本次结果</Button>
  </Form>
  {!canWrite&&<Alert type="warning" message="当前事件只读。清除事件选择后可开展个人计算。"/>}{error&&<Alert type="error" message={error}/>}
 </Card></div>
 {result&&<div ref={resultPanel}><Card title={result.name} extra={<Space wrap><Button onClick={()=>exportFile('word')}>导出Word计算书</Button><Button onClick={()=>exportFile('excel')}>导出Excel结果</Button></Space>}>
  <p><b>{result.modelName||result.name}</b> · 版本 {result.version}</p>
  <Descriptions bordered column={1} size="small">{result.metrics.map(m=><Descriptions.Item key={m.key} label={m.label}>{result.modelType==='risk-grade'?String(m.value):format(m.value)} {m.unit}</Descriptions.Item>)}</Descriptions>
  <Typography.Paragraph style={{marginTop:20}}>{result.formula}</Typography.Paragraph><Alert className={s.riskScope} type="warning" showIcon message="适用范围与结果边界" description={result.scope}/>
  {['gas-leak','pool-evaporation','flash-evaporation'].includes(result.modelType)&&<Card size="small" style={{marginTop:16}} title="下一步：论证扩散模型"><p>先确认这条源项对应进入大气的释放，再带入速率和有效时长。初始密度、10 m 风速和源直径需要单独论证。</p><Button disabled={busy||!canWrite} onClick={startScreening}>用此源项开展模型筛选</Button></Card>}
  {result.modelType==='liquid-leak'&&<Alert style={{marginTop:16}} type="info" message="下一步：核算进入空气的源项" description="本结果是流出设备的液体。请先根据物料衡算和热力学条件论证液池、闪蒸及蒸发阶段，再开展模型筛选。液池的热量蒸发与质量蒸发可按各自适用条件估算。"/>}
  {isHeatResult&&<Alert style={{marginTop:16}} type="info" message="下一步：说明时变源项" description="核对蒸发时段、剩余液体和物料衡算。后续若转入非沸腾的质量蒸发阶段，须另行确认工况和物性，再据此计算。"/>}
  {balanceStage&&<Button style={{marginTop:16}} disabled={busy||!canWrite} onClick={startBalance}>将此结果加入蒸发阶段物料衡算</Button>}
  {result.series&&<><Plot data={result.series.map(p=>({x:p.time,y:p.mass}))} xLabel="假定工况持续时间（s）" yLabel={result.modelType==='flash-evaporation'?'累计闪蒸蒸气量（kg）':isHeatResult||result.modelType==='pool-evaporation'?'累计蒸发量（kg）':'累计释放量（kg）'}/><p>{isHeatResult?'耗尽前累计量随时间的平方根增长，耗尽后达到液池初始质量上限。':'曲线按恒定工况和库存上限估算。'}</p></>}
  <h3>本次输入快照</h3><Descriptions size="small" column={1}>{inputRows.map(([label,value])=><Descriptions.Item key={label} label={label}>{String(value)}</Descriptions.Item>)}</Descriptions>
  {result.sources.map(source=><p key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.name}</a></p>)}
 </Card></div>}
 <Card title="已保存的风险教学计算"><Loaded state={records}>{rows=><Table<any> rowKey="id" dataSource={rows.filter(r=>r.category==='risk-source')} scroll={{x:650}} columns={[{title:'名称',dataIndex:'name'},{title:'模型',dataIndex:'modelName'},{title:'保存时间',render:(_,r)=>stamp(r.createdAt)},{title:'操作',render:(_,r)=><Space wrap><Button onClick={()=>{setResult(r);setError('');}}>查看结果</Button><Button disabled={busy||!canWrite} onClick={()=>copy(r)}>复制参数</Button></Space>}]}/>}</Loaded></Card>
 <Loaded state={records}>{rows=><RiskComparisonPanel key={eventId||'personal'} api={api} records={rows.filter(r=>r.category==='risk-source'&&r.modelType!==balanceDefinition.id).map(r=>({...r,eventId}))} savedRecords={rows.filter(r=>r.modelType==='risk-comparison')} onSaved={()=>setRefresh(x=>x+1)} onCopy={copy} canWrite={!busy&&canWrite}/>}</Loaded>
 <Modal title="确认源项与大气释放情景" open={!!screening} onCancel={()=>setScreening(null)} onOk={acceptScreening} okText="带入并补充筛选参数" okButtonProps={{disabled:!confirmed||busy||!canWrite}} destroyOnClose>
  {screening&&<><p>来源：{screening.source.name}</p><p>恒定速率：{format(screening.values.rate)} kg/s；有效时长：{format(screening.values.duration)} s。</p><p>有效时长按库存上限缩短，沿用原计算的恒定工况假设。{screening.source.modelType==='flash-evaporation'?'本次带入闪蒸蒸气阶段。液滴和后续液池蒸发须单独核算。':'本次带入原计算覆盖的释放阶段。其他释放阶段须单独核算。'}</p><p>请另行核实入大气初始密度和 10 m 风速。</p><Checkbox checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}>确认本课堂情景采用该源项全部进入大气的简化假设，并另行核实剩余参数</Checkbox></>}
 </Modal>
 </div>;
}
