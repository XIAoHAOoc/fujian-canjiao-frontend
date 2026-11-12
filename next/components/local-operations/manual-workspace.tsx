import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { Alert, Button, Card, Checkbox, Collapse, Form, Input, InputNumber, Modal, Popconfirm, Radio, Select, Space, Steps, Table, Tag, Typography, Upload, message } from 'antd';
import { download, Loaded, stamp, useLoad } from './common';
import MonitoringReferencePicker from './monitoring-reference-picker';
import MonitoringLayoutEditor, { MonitoringPointRows } from './monitoring-layout-editor';
import MonitoringFrequencyEditor from './monitoring-frequency-editor';
import MonitoringMethodEditor from './monitoring-method-editor';
import SamplingPreparation from './sampling-preparation';
import { DisposalChoices, DisposalMeasureSummary, disposalChoice } from './disposal-measures';
import DisposalWaste from './disposal-waste';
import DisposalProtection from './disposal-protection';
import InvestigationReference from './investigation-reference';
import DiffusionPhaseMap from './diffusion-phase-map';
import GasContour from './gas-contour';
import {SlabReferenceContour} from './slab-contour';
import {AftoxReferenceContour} from './aftox-contour';
import DiffusionScenarios from './diffusion-scenarios';
import MeteorologyReference from './meteorology-reference';
import SlabReceptorReference from './slab-receptor-reference';
import {ComparisonEvidence} from './risk-comparison-saved';
import { ComponentTotalsEditor, ComponentTotalsSummary, DischargeSummary, LaboratoryAssessment, LaboratoryStarter, TrackingReportSummary, TrackingStatistics } from './tracking-results';
import s from '../../styles/manual-workspace.module.css';

const { planSummary } = require('../../../local/monitoring-plan.cjs');
const { trackingSummary } = require('../../../local/tracking-summary.cjs');
const { stages:diffusionStages, phaseFields, previousPhaseValues } = require('../../../local/diffusion-phases.cjs');
const diffusionModelGuide:any = require('../../../local/diffusion-model-guide.json');
const diffusionGroups=[{id:'incident',title:'事故发生'},...diffusionStages];
const statusNames={draft:'草稿',submitted:'待教师评阅',approved:'已通过',returned:'退回修改',finished:'自主实训已完成'};
const get=(object,key)=>String(key).split('.').reduce((a,k)=>a?.[k],object);
const matches=(rule,values)=>rule.in?rule.in.includes(get(values,rule.field)):rule.contains?Array.isArray(get(values,rule.field))&&get(values,rule.field).includes(rule.contains):get(values,rule.field)===rule.equals;
const visible=(item,values)=>(!item.when||matches(item.when,values))&&(!item.whenAll||item.whenAll.every(r=>matches(r,values)))&&(!item.whenAny||item.whenAny.some(r=>matches(r,values)));
function SimpleInput({field,value,onChange,label}:any){
 // Some saved laboratory definitions use a lower bound smaller than InputNumber can format.
 if(field.type==='number'||field.type==='integer')return <InputNumber aria-label={label||field.label} min={field.min===Number.MIN_VALUE?0:field.min} max={field.max} precision={field.type==='integer'?0:undefined} value={value} onChange={onChange} style={{width:'100%'}}/>;
 if(field.type==='select'||field.type==='multiple')return <Select aria-label={label||field.label} allowClear showSearch optionFilterProp="label" mode={field.type==='multiple'?'multiple':undefined} value={value} onChange={onChange} options={field.options.map(value=>({value,label:value}))}/>;
 if(field.type==='datetime')return <Input aria-label={label||field.label} type="datetime-local" value={value||''} onChange={e=>onChange(e.target.value)}/>;
 if(field.type==='text')return <Input aria-label={label||field.label} value={value||''} maxLength={1000} onChange={e=>onChange(e.target.value)}/>;
 return <Input.TextArea aria-label={label||field.label} value={value||''} maxLength={12000} rows={3} showCount onChange={e=>onChange(e.target.value)}/>;
}
function ModelSelectionGuide({values}:any){
 const rows=[['大气', 'airModel'], ['水体', 'waterModel']];
 return <Card size="small" title="模型选择提示" style={{marginBottom:12}}>
  <Space direction="vertical" style={{width:'100%'}}>
   {rows.map(([label,key])=>{
    const model=values?.[key]||'不使用';
    const guide=diffusionModelGuide[key==='airModel'?'air':'water']?.[model];
    if(!guide)return <Typography.Text key={key} type="secondary">{label}：{model}</Typography.Text>;
    return <div key={key}>
     <Typography.Text strong>{label}：{guide.title}</Typography.Text>
     <div><Typography.Text type="secondary">适用：{guide.fit}</Typography.Text></div>
     <div><Typography.Text type="secondary">准备：{guide.prepare}</Typography.Text></div>
     <div><Typography.Text type="warning">核对：{guide.check}</Typography.Text></div>
    </div>;
   })}
  </Space>
 </Card>;
}
function ExclusiveChecklist({field,value=[],onChange,disabled,selectAllLabel}:any){
 const selected=value||[];
 const choices=field.options.filter(option=>option!==field.exclusiveOption);
 const allSelected=choices.every(option=>selected.includes(option));
 return <Space direction="vertical" role="group" aria-label={field.label}>
  {selectAllLabel&&<Checkbox disabled={disabled} checked={allSelected}
   indeterminate={!allSelected&&choices.some(option=>selected.includes(option))}
   onChange={event=>onChange(event.target.checked?choices:[])}>{selectAllLabel}</Checkbox>}
  {field.options.map(option=><Checkbox key={option} disabled={disabled} checked={selected.includes(option)}
   onChange={event=>{
    if(!event.target.checked){onChange(selected.filter(item=>item!==option));return;}
    onChange(option===field.exclusiveOption?[option]:[...selected.filter(item=>item!==field.exclusiveOption),option]);
   }}>{option}</Checkbox>)}
 </Space>;
}
function PresetRows({presets,rows,remaining,onChange}:any){
 const findIndex=item=>rows.findIndex(row=>presets.keys.every(key=>row[key]===item[key]));
 const labelFor=item=>presets.keys.map(key=>item[key]).join(' · ');
 const available=presets.items.filter(item=>findIndex(item)<0);
 const add=items=>onChange([...rows,...items.slice(0,remaining)]);
 if(presets.checklist)return <Space direction="vertical">
  <Typography.Text type="secondary">勾选适用于本情景的事项，再在下方填写责任人和时间。可另外添加自定义事项。</Typography.Text>
  {presets.items.map(item=>{
   const label=labelFor(item),index=findIndex(item);
   return <Checkbox key={label} checked={index>=0} disabled={index<0&&remaining<=0} onChange={event=>{
    if(event.target.checked){add([item]);return;}
    const remove=()=>onChange(rows.filter((_,i)=>i!==index));
    const entered=Object.entries(rows[index]).some(([key,value])=>!presets.keys.includes(key)&&value);
    if(entered)Modal.confirm({title:'移除已填写的事项？',content:label,okText:'移除此项',cancelText:'保留',onOk:remove});
    else remove();
   }}>{label}</Checkbox>;
  })}
 </Space>;
 return <Space wrap>
  <Select aria-label="原版清单候选" placeholder="搜索并加入适用条目" value={null} disabled={!available.length||remaining<=0} showSearch
   style={{width:'min(460px, 70vw)'}} options={available.map(item=>({value:labelFor(item),label:labelFor(item)}))}
   onChange={label=>add([available.find(item=>labelFor(item)===label)])}/>
  <Button disabled={!available.length||remaining<=0} onClick={()=>add(available)}>载入原版清单</Button>
 </Space>;
}
function RowInput({field,value=[],onChange,disabled,laboratory=false,sampleOptions,disposalStep}:any){
 const update=(index,patch)=>onChange(value.map((row,i)=>i===index?{...row,...patch}:row));
 const sampleSelector=(row,index)=><Select aria-label={`污水样品与项目 第${index+1}行`} style={{width:'100%'}} showSearch optionFilterProp="label"
  options={sampleOptions} value={row.sampleId&&row.project?JSON.stringify([row.sampleId,row.project]):undefined}
  onChange={selected=>{const [sampleId,project]=JSON.parse(selected);update(index,{sampleId,project});}}/>;
 const inputs=(columns,row,index)=><div className={s.fieldGrid}>{columns.map(col=>{
  const label=`${col.label} 第${index+1}行`;
  const change=value=>update(index,{[col.key]:value});
  const options=!disabled&&disposalStep?disposalChoice(disposalStep,col.key):undefined;
  const input=<SimpleInput field={col} label={label} value={row[col.key]} onChange={change}/>;
  return <div key={col.key} className={col.type==='long'?s.wide:''}>
   <label className={s.rowLabel}>{sampleOptions&&col.key==='sampleId'?'污水样品与项目':col.label}{col.required&&<span aria-hidden="true"> *</span>}</label>
   {sampleOptions&&col.key==='sampleId'?sampleSelector(row,index):options?<DisposalChoices options={options} field={col.key} label={label} value={row[col.key]} onChange={change}>{input}</DisposalChoices>:input}
  </div>;
 })}</div>;
 const actionChoices=field.actionChoices?.filter(choice=>!value.some(row=>row.action===choice));
 const remaining=(field.maxRows??100)-value.length;
 const addActions=choices=>onChange([...value,...choices.slice(0,remaining).map(action=>({action,state:'待执行'}))]);
 return <div className={s.rows}>
  {!disabled&&field.presetRows&&<PresetRows presets={field.presetRows} rows={value} remaining={remaining} onChange={onChange}/>}
  {!disabled&&actionChoices&&<Space wrap>
   <Select aria-label="原版终止行动" placeholder="选择行动并加入清单" value={null} disabled={!actionChoices.length||remaining<=0}
    style={{width:'min(460px, 70vw)'}} options={actionChoices.map(action=>({value:action,label:action}))}
    onChange={action=>addActions([action])}/>
   <Button disabled={!actionChoices.length||remaining<=0} onClick={()=>addActions(actionChoices)}>加入全部原版行动</Button>
  </Space>}
  {value.map((row,index)=>{
  const columns=field.columns.filter(c=>visible(c,row)&&(!sampleOptions||c.key!=='project'));
  const sections=[...new Set<string>(columns.map(c=>c.section).filter(Boolean))];
  return <Card key={index} size="small" title={`第 ${index+1} 行`} extra={!disabled&&<Button danger size="small" onClick={()=>onChange(value.filter((_,i)=>i!==index))}>删除此行</Button>}>
   {inputs(columns.filter(c=>!c.section),row,index)}
   {laboratory&&<LaboratoryAssessment result={row}/>}
   {sections.length>0&&<Collapse style={{marginTop:16}} items={sections.map(section=>({key:section,label:section,
    children:inputs(columns.filter(c=>c.section===section),row,index)}))}/>}
  </Card>;
 })}{!disabled&&<Button block type="dashed" disabled={value.length>=(field.maxRows??100)||sampleOptions?.length===0} onClick={()=>onChange([...value,{}])}>{sampleOptions?'添加排放时段':'＋ 添加一行'}</Button>}{!value.length&&disabled&&<p>未填写</p>}</div>;
}
function ReferenceInput({field,api,record,value,onChange}:any){
 const state=useLoad(api,field.type==='model'?`/ops/models${record.event_id?'?eventId='+record.event_id:''}`:`/ops/records?kind=${field.target}`);
 const options=(state.data||[]).filter(x=>(!field.modelType||x.modelType===field.modelType)&&(field.target!=='professional-model-result'||!field.modelChoice||String(x.data?.modelName||'').trim().toUpperCase()===field.modelChoice.toUpperCase()));
 return <><Select aria-label={field.label} mode="multiple" value={value||[]} onChange={onChange} allowClear showSearch optionFilterProp="label" loading={state.loading} options={options.map(x=>({value:x.id,label:x.title||x.name}))}/>{state.error&&<Alert type="error" message={state.error}/>}<small>{field.modelType==='meteorology-summary'?'显示当前个人空间或所选事件的气象统计，最多3条。引用后填写本阶段的复核与采用理由。':field.modelType==='slab-receptor'?'最多3条。原参数公式后处理与SLAB原生记录分别引用，选择后填写本阶段复核理由。':field.modelType?'显示当前练习范围内符合所选模型的已保存计算。':'只引用当前账号可访问的已保存资料。列表为空时可先由教师维护资料，或在文字栏注明所采用的来源。'}</small>{field.type==='model'&&options.filter(x=>value?.includes(x.id)&&x.modelType==='risk-comparison').map(x=><ComparisonEvidence key={x.id} api={api} id={x.id} name={x.name}/>)}</>;
}
function AttachmentInput({api,record,value=[],onChange,disabled,label,field}:any){
 const [revision,setRevision]=useState(0),[uploading,setUploading]=useState(false),[error,setError]=useState('');
 const files=useLoad(api,`/ops/manual/records/${record.id}/attachments`,revision);
 const extensions=field?.extensions;
 const allowed=(name:string)=>!extensions||extensions.includes(name.split('.').at(-1)?.toLowerCase());
 const maxMB=field?.mapPreview||field?.workbookPreview?2:25;
 const single=field?.maxFiles===1;
 const options=(files.data||[]).filter(file=>allowed(file.filename));
 const upload=async file=>{
  if(!allowed(file.name)){setError(`请选择 ${extensions.join(' 或 ')} 文件`);return;}
  if(file.size>maxMB*1024*1024){setError(`附件不能超过 ${maxMB} MB`);return;}
  setUploading(true);setError('');
  try{
   const data=new FormData();data.append('file',file);
   const result=await api(`/ops/manual/records/${record.id}/attachments`,{method:'POST',form:data});
   setRevision(x=>x+1);onChange(single?[result.id]:[...value,result.id]);
  }catch(e:any){setError(e.message);}finally{setUploading(false);}
 };
 return <div className={s.attachments}>
  <Select aria-label={label||'选择本记录附件'} mode={single?undefined:'multiple'} allowClear={single}
   value={single?value[0]:value} onChange={selected=>onChange(single?(selected?[selected]:[]):selected)} disabled={disabled||uploading}
   options={options.map(f=>({value:f.id,label:f.filename}))}/>
  {!disabled&&<Upload showUploadList={false} disabled={uploading}
   accept={extensions?extensions.map(ext=>'.'+ext).join(','):'.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.json,.geojson,.kml,.csv,.txt,.mp4,.webm'}
   beforeUpload={file=>{void upload(file);return false;}}><Button loading={uploading}>上传并选择附件（≤{maxMB}MB）</Button></Upload>}
  {options.filter(f=>value.includes(f.id)).map(f=><Button key={f.id} type="link"
   onClick={()=>download(api,`/ops/attachments/${f.id}/download`,f.filename).catch(e=>setError(e.message))}>{f.filename} · 下载</Button>)}
  {(error||files.error)&&<Alert type="error" message={error||files.error}/>}
 </div>;
}
function MonitoringWorkbookPreview({api,recordId,fileId}:any){
 const [open,setOpen]=useState(false);
 const result=useLoad(api,open?`/ops/manual/records/${recordId}/monitoring-workbook/${fileId}`:null);
 return <div className={s.layoutWorkbench}>
  <Button onClick={()=>setOpen(!open)}>{open?'收起监测数据':'预览监测 Excel 数据'}</Button>
  {open&&<Loaded state={result}>{data=><>
   <p>共 {data.sheetCount} 个工作表。预览前 6 个表各自的前 25 行、12 列。原文件随实训保留，业务监测数据另行核实和录入。</p>
   <Collapse items={data.sheets.map((sheet,i)=>({key:i,label:`${sheet.name} · ${sheet.rowCount} 条非空行`,children:
    <Table size="small" pagination={false} rowKey="number" scroll={{x:'max-content'}} dataSource={sheet.rows}
     columns={[{title:'行号',dataIndex:'number'},...Array.from({length:sheet.rows[0]?.cells.length||0},(_,col)=>({
      title:String.fromCharCode(65+col),key:col,render:(_,row)=>row.cells[col]||'—'
     }))]}/>
   }))}/>
  </>}</Loaded>}
 </div>;
}
function PlanPreview({record,onStep}:any){
 if(record.workflow!=='monitoring-plan'||!record.data.points?.points)return null;
 const {rows,issues,phase}=planSummary(record.definition,record.data);
 const names={points:'点位布设',frequency:'监测频次',projects:'监测项目',methods:'监测方法'};
 const pending=(value:any)=>value==null||value===''?'待填写':String(value);
 return <Card title={`已保存的点位、项目、方法与频次${phase?` · 事故${phase}`:''}`}>
  {issues.length>0&&<Alert type="warning" showIcon message={`还有 ${issues.length} 项内容需要核对`} description={<ul>
   {issues.map((issue,index)=><li key={index}>{issue.message}{onStep&&<Button type="link" size="small" onClick={()=>onStep(issue.step)}>前往{names[issue.step]}</Button>}</li>)}
  </ul>}/>}
  <Table<any> rowKey="key" size="small" pagination={false} scroll={{x:1100}} dataSource={rows} columns={[
   {title:'点位',dataIndex:'point'},{title:'环境对象',dataIndex:'medium'},{title:'项目',dataIndex:'project'},
   {title:'污染物来源',dataIndex:'source',render:pending},{title:'单位',dataIndex:'unit',render:pending},
   {title:'方法与依据',render:(_,row)=><div>{pending(row.method)}<small>{pending(row.reference)}</small></div>},
   {title:'间隔（分钟）',dataIndex:'minutes',render:pending},{title:'频次依据',dataIndex:'basis',render:pending}
  ]}/><p>审核后，事件负责教师可将组合写入业务监测点位。业务点位审核通过后即可录入检测值。</p>
 </Card>;
}
function RecordEditor({api,user,record:initial,onBack,onRefresh,onTool}:any){
 const [r,setRecord]=useState(initial),[stepId,setStepId]=useState(initial.current_step),[values,setValues]=useState<any>({}),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reviewOpen,setReviewOpen]=useState(false);
 const [form]=Form.useForm(),[reviewForm]=Form.useForm(),[notice,noticeHolder]=message.useMessage(),lock=useRef(false);
 const def=r.definition,steps=def.steps.filter(x=>visible(x,{...r.data,[stepId]:values})),step=steps.find(x=>x.id===stepId)||steps[0],index=steps.findIndex(x=>x.id===step.id),own=r.author_id===user.id,editable=own&&['draft','returned'].includes(r.status);
 const currentFields=phaseFields(step,r.data);
 const fields=currentFields.filter(f=>visible(f,values));
 const grouped=def.id==='diffusion-phases'&&def.version>=2;
 const shownSteps=grouped?steps.filter(x=>x.phase===step.phase):steps;
 const previous=grouped&&editable?previousPhaseValues(step,r.data,r.completed):null;
 const phaseSelection=grouped&&step.phaseTitle?r.data[step.phase+'-selection']:null;
 useEffect(()=>{const v=r.data[step.id]||{};form.resetFields();form.setFieldsValue(v);setValues(v);setDirty(false);},[r.id,r.version,step.id,form]);
 useEffect(()=>{const warn=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 const action=async(fn)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e:any){setError(e.message);}finally{lock.current=false;setBusy(false);}};
 const refresh=async()=>{const updated=await api(`/ops/manual/records/${r.id}`);setRecord(updated);onRefresh();return updated;};
 const save=async(complete=false,next=step.id)=>{const v=Object.fromEntries(fields.map(f=>[f.key,values[f.key]??(f.type==='rows'||['files','reference','model','multiple'].includes(f.type)?[]:null)]));await api(`/ops/manual/records/${r.id}`,{method:'PUT',body:{version:r.version,step:step.id,values:v,completeStep:complete,nextStep:next}});const updated=await refresh();setStepId(updated.current_step);setDirty(false);return updated;};
 const canGo=target=>!editable||steps.slice(0,steps.indexOf(target)).every(p=>r.completed.includes(p.id));
 const go=next=>{if(!editable){setStepId(next);return;}action(async()=>{await save(false,next);});};
 const tool=(target,options={})=>action(async()=>{if(editable&&dirty)await save();onTool(target,r,options);});
 const exportWord=()=>action(async()=>{
  if(editable&&dirty)await save();
  await download(api,`/ops/manual/records/${r.id}/export.docx`,`${r.title.replace(/[\\/:*?"<>|]/g,'_')}.docx`);
 });
 const guidedTermination=r.workflow==='termination'&&def.version>=2;
 const conditionField=guidedTermination&&fields.find(f=>f.exclusiveOption);
 const checkedConditions=conditionField?values[conditionField.key]||[]:[];
 const canApplyTermination=checkedConditions.length>0&&!checkedConditions.includes(conditionField?.exclusiveOption);
 const onFormValuesChange=changed=>{
  let patch=changed;
  if(guidedTermination&&Object.hasOwn(changed,'type')){
   patch={...changed,decision:null,approvalStatus:null};
  }else if(conditionField&&Object.hasOwn(changed,conditionField.key)){
   const selection=changed[conditionField.key];
   if(!selection?.length||selection.includes(conditionField.exclusiveOption)){
    patch={...changed,decision:selection?.length?'继续响应':null,approvalStatus:null};
   }else patch={...changed,approvalStatus:null};
  }else if(guidedTermination&&Object.hasOwn(changed,'decision')){
   patch={...changed,approvalStatus:null};
  }
  if(patch!==changed)form.setFieldsValue(patch);
  setValues(current=>({...current,...patch}));
  setDirty(true);
 };
 const disposalStep=r.workflow==='disposal'&&fields.some(f=>f.key==='measures')?step.id:undefined;
 const pointLayout=r.workflow==='monitoring-plan'&&step.id==='points'&&fields.some(f=>f.layoutTool);
 const updateValues=patch=>{form.setFieldsValue(patch);setValues(current=>({...current,...patch}));setDirty(true);};
 const useEventIncident=()=>{
  const event=r.event;
  if(!event)return;
  const patch:any={name:event.name,location:event.location};
  if(event.lon!=null&&event.lat!=null){patch.lon=Number(event.lon);patch.lat=Number(event.lat);}
  const time=new Date(event.occurred_at);
  if(Number.isFinite(time.getTime()))patch.occurredAt=new Date(time.getTime()-time.getTimezoneOffset()*60000).toISOString().slice(0,16);
  updateValues(patch);
 };
 const monitoringProjectStep=['monitoring-plan','initial-monitoring'].includes(r.workflow);
 const referenceMode=monitoringProjectStep&&(step.id==='projects'||step.id==='methods')?step.id:r.workflow==='tracking-monitoring'&&step.id==='sampling'?'containers':null;
 const referenceField=fields.find(f=>f.key===referenceMode&&f.type==='rows');
 const laboratory=r.workflow==='tracking-monitoring'&&step.id==='laboratory';
 const laboratorySummary=laboratory&&def.version>=4?trackingSummary({...r.data,laboratory:values}):null;
 const dischargeSamples=laboratorySummary?.rows.filter(row=>row.medium==='水质').map(row=>({
  value:JSON.stringify([row.sampleId,row.project]),label:`${row.sampleId} · ${row.project} · ${row.point} · ${row.sampleTime}`
 }));
 return <div className={s.workspace}>{noticeHolder}<div className={s.heading}><div><p>{def.title} · {r.event_id?`事件实训：${r.event?.name||r.event_id}`:'个人自主实训'}</p><h2>{r.title}</h2><Space wrap><Tag>{statusNames[r.status]}</Tag><span>作者：{r.authorName}</span><span>版本 {r.version}</span>{r.score!=null&&<span>成绩 {r.score} / 100</span>}</Space></div><Space wrap><Button disabled={busy} onClick={()=>dirty?Modal.confirm({title:'尚有未保存内容',content:'是否保存草稿后返回？',okText:'保存后返回',cancelText:'继续填写',onOk:()=>action(async()=>{await save();onBack();})}):onBack()}>返回记录列表</Button><Button disabled={busy} onClick={exportWord}>{editable&&dirty?'保存并导出 Word':'导出 Word'}</Button></Space></div>
 {error&&<Alert showIcon type="error" message={error} action={<Button onClick={()=>action(refresh)}>刷新当前记录</Button>}/>}<Alert type="info" showIcon message={def.goal} description={def.notice||'按步骤填写实际操作和依据；填写完整不代表专业结论正确。正式事件实训提交后由事件负责教师评阅。'}/>
 {def.source&&<Alert type="info" message={`资料定位：${def.source.name}`} description={def.source.detail}/>}
 {grouped&&<Space wrap aria-label="事故推演阶段">{diffusionGroups.map(group=>{
  const groupSteps=steps.filter(item=>item.phase===group.id);
  const target=groupSteps.find(item=>!r.completed.includes(item.id))||groupSteps[0];
  return <Button key={group.id} type={group.id===step.phase?'primary':'default'} disabled={busy||!canGo(target)}
   onClick={()=>group.id!==step.phase&&go(target.id)}>{group.title} {groupSteps.filter(item=>r.completed.includes(item.id)).length}/{groupSteps.length}</Button>;
 })}</Space>}
 {shownSteps.length>1&&<Steps className={s.steps} size="small" current={shownSteps.indexOf(step)} items={shownSteps.map(x=>({title:x.title,disabled:!canGo(x)}))} onChange={i=>go(shownSteps[i].id)}/>}
 {r.workflow==='monitoring-plan'&&step.id==='document'&&<PlanPreview record={r} onStep={go}/>}
 <Card title={`第 ${index+1} 步 · ${step.phaseTitle?step.phaseTitle+' · ':''}${step.title}`} extra={<span>{dirty?'有未保存内容':`已保存 · ${stamp(r.updated_at)}`}</span>}>
 {grouped&&step.part==='incident'&&<>
  {editable&&r.event&&<Button style={{marginBottom:12}} disabled={busy} onClick={useEventIncident}>填入当前事件的名称、点位和时间</Button>}
  <DiffusionPhaseMap key={step.id} api={api} recordId={r.id} incident={{...values,name:values.location}} locationMode disabled={busy} onPick={editable?updateValues:undefined}/>
 </>}
 {phaseSelection&&step.part!=='selection'&&<Space wrap style={{marginBottom:12}}>
  <Tag>大气：{phaseSelection.airModel}</Tag><Tag>水体：{phaseSelection.waterModel}</Tag>
 </Space>}
 {grouped&&step.part==='selection'&&<Alert style={{marginBottom:12}} type="info"
  message="更换已保存的模型会清除本阶段该模型的参数和结果。共用结果文件也需要重新核对并关联。"/>}
 {grouped&&step.part==='selection'&&<ModelSelectionGuide values={values}/>} 
 {grouped&&editable&&r.completed.includes(step.id)&&steps.slice(index+1).some(item=>r.completed.includes(item.id))&&<Alert style={{marginBottom:12}} type="info" showIcon message="修改已完成的步骤后，后续内容仍保留，但需要重新核对完成。" description="保存修改后，使用“保存并进入下一步”依次复核，全部步骤完成后再提交。"/>}
 {previous&&<Popconfirm title={`用${previous.title}的对应内容替换本步匹配项？`}
  onConfirm={()=>updateValues(previous.values)}><Button style={{marginBottom:12}} disabled={busy}>沿用{previous.title}{step.title}</Button></Popconfirm>}
 {pointLayout&&<MonitoringLayoutEditor api={api} values={values} savedVersion={r.version} event={r.event} readOnly={!editable} disabled={!editable||busy} canDraw={fields.some(f=>f.key==='layoutCircles')} onChange={updateValues}/>}
 {step.stagedFrequencies&&<MonitoringFrequencyEditor phase={values.phase} stages={values.stages} disabled={!editable||busy} readOnly={!editable}
  pointMedia={(r.data.points?.points||[]).map(point=>point.medium).filter(Boolean)} onChange={updateValues}/>}
 {step.copyPrevious&&editable&&<Popconfirm title="将上一阶段的模型、参数与建议复制到本阶段？" onConfirm={()=>{const previous=r.data[def.steps[def.steps.findIndex(x=>x.id===step.id)-1].id]||{};const next={...values,...JSON.parse(JSON.stringify(previous))};form.setFieldsValue(next);setValues(next);setDirty(true);}}><Button style={{marginBottom:20}}>沿用上一阶段内容</Button></Popconfirm>}
 {editable&&fields.some(f=>f.key==='pollutionStatus')&&<InvestigationReference key={step.id} api={api} values={values} fields={fields} onChange={updateValues} disabled={busy}/>}
 {editable&&referenceField&&referenceMode!=='methods'&&<MonitoringReferencePicker key={step.id} mode={referenceMode} rows={values[referenceMode]||[]}
  media={referenceField.columns.find(col=>col.key==='medium')?.options||[]}
  pollutantRoles={referenceField.columns.find(col=>col.key==='role')?.options}
  savedProjects={[...new Set<string>((r.data.projects?.projects||[]).map(row=>row.project).filter(Boolean))]}
  disabled={busy} onChange={rows=>updateValues({[referenceMode]:rows})}/>}
 {editable&&r.workflow==='tracking-monitoring'&&step.id==='sampling'&&<SamplingPreparation values={values} user={user} disabled={busy} onChange={updateValues}/>}
 {editable&&laboratory&&<LaboratoryStarter sampling={r.data.sampling} results={values.results||[]} disabled={busy} onChange={updateValues}/>}
 {r.workflow==='tracking-monitoring'&&step.id==='report'&&<TrackingReportSummary data={r.data} work={values.work} editable={editable} disabled={busy} onChange={updateValues}/>}
 <Form form={form} layout="vertical" preserve={false} disabled={!editable||busy} onValuesChange={onFormValuesChange}><div className={s.fieldGrid}>{!step.stagedFrequencies&&fields.filter(f=>!f.layoutTool).map(f=><Form.Item className={f.exclusiveOption||['rows','long','files','reference','model'].includes(f.type)?s.wide:''} key={f.key} name={f.key} label={f.label} required={f.required||f.key==='meteorologyReview'&&!!values.meteorologyRefs?.length||f.key==='slabReceptorReview'&&!!values.slabReceptorRefs?.length}
 extra={r.workflow==='monitoring-plan'&&f.key==='layout'?'选择 PNG 或 JPEG 布点图，导出 Word 时会按原比例嵌入方案。其他格式保留附件名称。':
  f.key==='dischargePeriods'?'先录入实验室结果，再选择污水样品与项目。按北京时间填写时段，并采用该时段实测的累计排水体积。':
  f.key==='meteorologyReview'?'引用后至少写10字：说明缺测和代表性、本阶段采用的条件及理由，区分课堂演示与正式评价。':
  f.key==='slabReceptorReview'?'引用后至少写10字：核对受体位置、气象组、原时刻与缺失；说明本阶段采用理由和公式后处理的局限。':undefined}>
 {f.exclusiveOption?<ExclusiveChecklist field={f} disabled={!editable||busy} selectAllLabel={guidedTermination?'全选现场情形':undefined}/>:
  guidedTermination&&f.key==='decision'?<Radio.Group aria-label={f.label} options={f.options.map(value=>({value,label:value,disabled:value==='申请终止'&&!canApplyTermination}))}/>:
  r.workflow==='disposal'&&step.id==='protection'&&f.key==='materials'?<DisposalProtection field={f} disabled={!editable||busy}/>:
  r.workflow==='disposal'&&step.id==='waste'&&f.key==='waste'?<DisposalWaste field={f} disabled={!editable||busy}/>:
  laboratory&&f.key==='componentTotals'?<ComponentTotalsEditor waterSamples={r.data.sampling?.waterSamples} disabled={!editable||busy}/>:
  laboratory&&f.key==='dischargePeriods'?<RowInput field={f} disabled={!editable||busy} sampleOptions={dischargeSamples}/>:
  referenceMode==='methods'&&f.key==='methods'?<MonitoringMethodEditor api={api} user={user} projects={(r.data.projects?.projects||[]).map(row=>row.project).filter(Boolean)} disabled={!editable||busy} limits={f.columns.some(col=>col.key==='lowerLimit')}/>:pointLayout&&f.key==='points'?<MonitoringPointRows media={f.columns.find(c=>c.key==='medium').options} disabled={!editable||busy}/>:f.type==='rows'?<RowInput field={f} disabled={!editable||busy} laboratory={laboratory&&f.key==='results'} disposalStep={f.key==='measures'?disposalStep:undefined}/>:f.type==='files'?<AttachmentInput key={f.mapPreview?values[f.key]?.[0]||f.key:f.key} api={api} record={r} disabled={!editable||busy} field={f} label={grouped||r.workflow==='recovery'&&def.version>=2?f.label:undefined}/>:['reference','model'].includes(f.type)?<ReferenceInput api={api} record={r} field={f}/>:<SimpleInput field={f}/>}</Form.Item>)}</div></Form>
 {grouped&&values.mapFile?.[0]&&<DiffusionPhaseMap key={step.id} api={api} recordId={r.id}
  incident={{...r.data.incident,name:r.data.incident?.location}} fileId={values.mapFile[0]} disabled={busy}/>}
 {grouped&&step.part==='parameters'&&fields.some(f=>f.key==='meteorologyRefs')&&
  <MeteorologyReference key={step.id+'-meteorology'} api={api} user={user} eventId={r.event_id} modelIds={values.meteorologyRefs||[]} disabled={busy}
   onPrepare={()=>tool('models',{modelTab:'meteorology'})}/>}
 {grouped&&step.part==='results'&&fields.some(f=>f.key==='airRefs')&&values.airRefs?.length>0&&
  <GasContour key={step.id+'-contour'} api={api} modelIds={values.airRefs} recordId={r.id} previousFile={values.mapFile?.[0]}
   incident={{...r.data.incident,name:r.data.incident?.location}} disabled={busy}
   onAttach={editable?id=>updateValues({mapFile:[id]}):undefined}/>}
 {grouped&&step.part==='results'&&fields.some(f=>f.key==='slabRefs')&&values.slabRefs?.length>0&&
  <SlabReferenceContour key={step.id+'-slab-contour'} api={api} user={user} modelIds={values.slabRefs} eventId={r.event_id}
   recordId={r.id} previousFile={values.mapFile?.[0]} incident={r.data.incident} disabled={busy}
   onAttach={editable?id=>updateValues({mapFile:[id]}):undefined}/>}
 {grouped&&step.part==='results'&&fields.some(f=>f.key==='slabReceptorRefs')&&
  <SlabReceptorReference key={step.id+'-receptor'} api={api} user={user} modelIds={values.slabReceptorRefs||[]} eventId={r.event_id}
   disabled={busy} onCalculate={()=>tool('models',{modelTab:'slab'})}/>}
 {grouped&&step.part==='results'&&fields.some(f=>f.key==='aftoxNativeRefs')&&values.aftoxNativeRefs?.length>0&&
  <AftoxReferenceContour key={step.id+'-aftox-contour'} api={api} user={user} modelIds={values.aftoxNativeRefs} eventId={r.event_id}
   recordId={r.id} previousFile={values.mapFile?.[0]} incident={r.data.incident} disabled={busy}
   onCalculate={()=>tool('models',{modelTab:'aftox-native'})}
   onAttach={editable?id=>updateValues({mapFile:[id]}):undefined}/>}
 {grouped&&values.monitorWorkbook?.[0]&&<MonitoringWorkbookPreview key={values.monitorWorkbook[0]} api={api} recordId={r.id} fileId={values.monitorWorkbook[0]}/>}
 {disposalStep&&<DisposalMeasureSummary rows={values.measures}/>}
 {guidedTermination&&values.decision&&<Alert style={{marginBottom:16}} type="info" showIcon message={
  values.decision==='继续响应'?'继续响应。请记录仍需开展的工作和复核依据。':
  values.approvalStatus==='已批准'?'已记录批准。请逐项填写行动、执行状态、责任人和时间。':
  '请记录指挥机构审批情况。已批准后可填写终止行动。'
 }/>}
 {laboratorySummary&&<><TrackingStatistics statistics={laboratorySummary.statistics} preview={editable}/>
  <ComponentTotalsSummary totals={laboratorySummary.componentTotals} preview={editable}/>
  <DischargeSummary discharge={laboratorySummary.discharge} /></>}
 <Space wrap className={s.actions}><Button disabled={busy||index===0} onClick={()=>go(steps[index-1].id)}>上一步</Button>{editable&&<><Button loading={busy} onClick={()=>action(async()=>{await save();notice.success('草稿已保存');})}>保存草稿</Button>{index<steps.length-1?<Button type="primary" loading={busy} onClick={()=>action(async()=>{await save(true,steps[index+1].id);})}>保存并进入下一步</Button>:<Popconfirm title={r.event_id?'保存并提交教师评阅？提交后不能继续编辑。':'完成自主实训？内容将锁定保存，不计正式成绩。'} onConfirm={()=>action(async()=>{const saved=await save(true);await api(`/ops/manual/records/${r.id}/submit`,{method:'POST',body:{version:saved.version}});await refresh();notice.success(r.event_id?'已提交教师':'自主实训已完成');})}><Button type="primary" loading={busy}>{r.event_id?'保存并提交教师':'完成自主实训'}</Button></Popconfirm>}</>}{!editable&&index<steps.length-1&&<Button onClick={()=>go(steps[index+1].id)}>下一步</Button>}</Space>
 </Card>
 {r.workflow==='disposal'&&step.id==='interception'&&<Alert type="info" message={
  !values.emergencyValve||!values.rainValve?'选择两项阀门状态后查看截流分支。':
  values.emergencyValve==='开启'&&values.rainValve==='关闭'?'教学分支：进入应急池、污水在厂区内截流。请记录现场核实结果。':
  '教学分支：可能进入外环境，请核实流向并填写防扩散措施。'
 }/>}
 {r.workflow==='monitoring-stop'&&step.id==='conditions'&&(values.meets==='不具备'||values.approval!=='是')&&<Alert type="warning" message="尚不具备进入终止总结的条件" description="先保存本次判断；继续监测时，从记录列表新建下一期“跟踪监测”。本表不会自动终止实际事件。"/>}
 {r.feedback&&<Alert type={r.status==='approved'?'success':'warning'} message="教师反馈" description={<div className={s.pre}>{r.feedback}</div>}/>}
 {step.id!=='document'&&<PlanPreview record={r}/>}
 <Space wrap>{r.canReview&&r.status==='submitted'&&<Button type="primary" onClick={()=>{reviewForm.resetFields();setReviewOpen(true);}}>评阅这份实训</Button>}{r.canReview&&r.status==='approved'&&r.workflow==='monitoring-plan'&&<Popconfirm title="按已审核方案生成业务监测点位？这些点位会先进入待审核状态。" onConfirm={()=>action(async()=>{const result=await api(`/ops/manual/records/${r.id}/apply-plan`,{method:'POST',body:{version:r.version}});await refresh();notice.success(result.applied?'本方案已应用':`已生成 ${result.count} 个点位项目`);})}><Button disabled={!!r.applied_at}>将方案应用到业务布点</Button></Popconfirm>}{r.canReview&&r.status==='approved'&&def.reportKind&&<Button disabled={!!r.report_id} onClick={()=>action(async()=>{await api(`/ops/manual/records/${r.id}/to-report`,{method:'POST',body:{version:r.version}});await refresh();notice.success('已归入事件报告，可从已有报告中查看');})}>归入已审核事件报告</Button>}</Space>
 <Card title="相关操作工具"><Space wrap><Button disabled={busy} onClick={()=>tool('events')}>事件与执行成员</Button><Button disabled={busy} onClick={()=>tool('records')}>查询物质、方法与预案资料</Button><Button disabled={busy} onClick={()=>tool('map')}>一张图与点位标注</Button>{def.module==='chemical-safety'&&<Button onClick={()=>tool('risk-tools')}>打开风险源项计算实验室</Button>}{(def.id==='diffusion-phases'||def.id==='chemical-scenario')&&<Button disabled={busy} onClick={()=>tool('models',{modelTab:phaseSelection?.airModel==='AFTOX'?'aftox-native':phaseSelection?.airModel==='SLAB'?'slab':'analytical'})}>打开扩散模型实验室</Button>}{['monitoring-plan','initial-monitoring','tracking-monitoring'].includes(def.id)&&<Button onClick={()=>tool('monitor-data')}>查看业务检测与质控数据</Button>}</Space><p>打开工具前会保存当前已填写内容；工具仍按原事件权限运行。</p></Card>
 <Modal forceRender title="教师评阅" open={reviewOpen} onCancel={()=>!busy&&setReviewOpen(false)} onOk={()=>reviewForm.submit()} confirmLoading={busy}><Form form={reviewForm} layout="vertical" onFinish={v=>action(async()=>{await api(`/ops/manual/records/${r.id}/review`,{method:'POST',body:{...v,version:r.version}});setReviewOpen(false);await refresh();})}><Form.Item name="status" label="评阅结论" rules={[{required:true}]}><Radio.Group options={[{value:'approved',label:'通过并锁定'},{value:'returned',label:'退回修改'}]}/></Form.Item><Form.Item name="score" label="成绩（可选，0～100）"><InputNumber min={0} max={100}/></Form.Item><Form.Item name="feedback" label="专业依据、问题与改进意见" rules={[{required:true,whitespace:true}]}><Input.TextArea rows={5} maxLength={10000}/></Form.Item></Form></Modal>
 </div>;
}
export default function ManualWorkspace({api,user,module,eventId,e,onChange,setEventId}:any){
 const router=useRouter(),[revision,setRevision]=useState(0),[creating,setCreating]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reviewOnly,setReviewOnly]=useState(false),[createForm]=Form.useForm();
 const catalog=useLoad(api,'/ops/manual/catalog'),records=useLoad(api,'/ops/manual/records',revision),id=typeof router.query.form==='string'?router.query.form:'',detail=useLoad(api,id?`/ops/manual/records/${id}`:null,revision);
 const defs=(catalog.data||[]).filter(d=>d.module===module),recordList=(records.data||[]).filter(r=>defs.some(d=>d.id===r.workflow)&&(!reviewOnly||r.status==='submitted'));
 const open=id=>{const query={...router.query};if(id)query.form=id;else delete query.form;return router.push({pathname:router.pathname,query},undefined,{shallow:true});};
 useEffect(()=>{if(creating){createForm.resetFields();createForm.setFieldsValue({title:creating.title,mode:eventId&&e?.stage!=='closed'?'event':'practice'});}},[creating,createForm]);
 if(id)return <Loaded state={detail}>{r=><RecordEditor key={r.id} api={api} user={user} record={r} onRefresh={()=>setRevision(n=>n+1)} onBack={()=>open('')} onTool={(target,r,options={})=>{setEventId?.(r.event_id||'');onChange(target,{...options,returnForm:r.id,returnModule:module});}}/>}</Loaded>;
 return <div className={s.workspace}><div className={s.heading}><div><p>{module==='chemical-safety'?'按教材和风险模型资料开展实训':'按用户操作手册开展实训'}</p><h2>{defs.length===1?defs[0].title:({['chemical-safety']:'化工安全分步实训',['emergency-monitoring']:'应急监测',['recovery-training']:'后期处置',reports:'事件报告模板',['monitor-reports']:'应急监测报告模板'} as any)[module]||'分步实训'}</h2></div><Button onClick={()=>setRevision(x=>x+1)}>刷新记录</Button></div>
 <Alert type="info" showIcon message={eventId?`已选择事件：${e?.name||'加载中'}；正式实训由该事件负责教师评阅。`:'可以直接开始个人自主实训；需要教师评阅时，请先选择教师分配的事件。'}/>
 {module==='diffusion-phases'&&defs[0]&&<DiffusionScenarios api={api} onStart={(originalScenario,title)=>{
  setError('');setCreating({...defs[0],title,originalScenario});
 }}/>}
 <Loaded state={catalog}>{()=> <div className={s.catalog}>{defs.map(d=><Card key={d.id} title={d.title}><p>{d.goal}</p>{d.source&&<small>资料定位：{d.source.name}</small>}<ol>{(d.id==='diffusion-phases'&&d.version>=2?diffusionGroups:d.steps).map(step=><li key={step.id}>{step.title}</li>)}</ol><Button type="primary" onClick={()=>{setError('');setCreating(d);}}>新建{d.title}</Button></Card>)}</div>}</Loaded>
 <Card title="实训记录与教师反馈" extra={user.role!=='student'&&<Button onClick={()=>setReviewOnly(v=>!v)}>{reviewOnly?'查看全部记录':'仅看待评阅'}</Button>}><Loaded state={records}>{()=> <Table<any> rowKey="id" dataSource={recordList} scroll={{x:800}} columns={[{title:'名称',dataIndex:'title'},{title:'作者',dataIndex:'authorName'},{title:'事件 / 模式',render:(_,r)=>r.eventName||'个人自主实训'},{title:'状态',render:(_,r)=><Tag>{statusNames[r.status]}</Tag>},{title:'成绩',render:(_,r)=>r.score??'—'},{title:'保存时间',render:(_,r)=>stamp(r.updated_at)},{title:'操作',render:(_,r)=><Button onClick={()=>open(r.id)}>{r.status==='submitted'&&r.author_id!==user.id?'查看 / 评阅':'继续 / 查看'}</Button>}]} />}</Loaded></Card>
 <Modal forceRender title={`新建${creating?.title||'实训'}`} open={!!creating} onCancel={()=>!busy&&setCreating(null)} onOk={()=>createForm.submit()} confirmLoading={busy}><Form form={createForm} layout="vertical" onFinish={async v=>{setBusy(true);setError('');try{const result=await api('/ops/manual/records',{method:'POST',body:{workflow:creating.id,title:v.title,...(creating.originalScenario?{originalScenario:creating.originalScenario}:{}),eventId:v.mode==='event'?eventId:null}});setCreating(null);setRevision(x=>x+1);await open(result.id);}catch(e:any){setError(e.message);}finally{setBusy(false);}}}>{error&&<Alert type="error" message={error}/>}<Form.Item name="title" label="本次实训名称" rules={[{required:true,whitespace:true}]}><Input maxLength={200}/></Form.Item><Form.Item name="mode" label="使用方式" rules={[{required:true}]}><Radio.Group><Space direction="vertical"><Radio value="practice">个人自主实训：独立保存，不计正式成绩</Radio><Radio value="event" disabled={!eventId||!e||e.stage==='closed'}>事件正式实训：{e?.name||'请先选择有执行权限的事件'}</Radio></Space></Radio.Group></Form.Item><p>每次新建均保存为独立记录，不覆盖已有成果。正式实训需事件执行权限。</p></Form></Modal>
 </div>;
}
