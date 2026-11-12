import {useRef,useState} from 'react';
import {Alert,Button,Card,Input,Select,Space,Table,Tag} from 'antd';
import {compareRiskRuns,comparisonReport,displayValue} from './risk-comparison';
import {stamp} from './common';
import SavedComparisons from './risk-comparison-saved';
const compactValue=value=>typeof value==='number'?String(Number(value.toPrecision(7))):displayValue(value);

export default function RiskComparisonPanel({api,records,savedRecords,onSaved,onCopy,canWrite}:any){
 const [baselineId,setBaselineId]=useState<string>(),[experimentId,setExperimentId]=useState<string>(),[observation,setObservation]=useState('');
 const [prediction,setPrediction]=useState(''),[name,setName]=useState(''),[busy,setBusy]=useState(false),[saveError,setSaveError]=useState(''),[saved,setSaved]=useState<string>();
 const saveLock=useRef(false);
 const baseline=records.find(r=>r.id===baselineId),experiment=records.find(r=>r.id===experimentId);
 const comparable=baseline?records.filter(r=>r.id!==baseline.id&&r.modelType===baseline.modelType&&r.version===baseline.version):[];
 let comparison:any=null,error='';
 if(baseline&&experiment)try{comparison=compareRiskRuns(baseline,experiment);}catch(e:any){error=e.message;}
 const choose=(which,value)=>{if(which==='baseline'){setBaselineId(value);setExperimentId(undefined);}else setExperimentId(value);setObservation('');setPrediction('');setSaved(undefined);setSaveError('');};
 const options=rows=>rows.map(r=>({value:r.id,label:`${r.name} · ${stamp(r.createdAt)} · ${r.id.slice(0,8)}`}));
 const save=()=>{const href=URL.createObjectURL(new Blob(['\uFEFF','原预测与依据（学生回填）：\n',prediction||'未填写','\n\n',comparisonReport(baseline,experiment,observation)],{type:'text/plain;charset=utf-8'})),link=document.createElement('a');link.href=href;link.download='风险模型比较实验记录.txt';link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);};
 const persist=async()=>{
  if(saveLock.current||saved)return;saveLock.current=true;setBusy(true);setSaveError('');
  try{const r=await api('/ops/models',{method:'POST',body:{name:name.trim(),model:'risk-comparison',input:{baselineId,experimentId,prediction,observation},...(baseline.eventId?{eventId:baseline.eventId}:{})}});setSaved(r.id);onSaved();}
  catch(e:any){setSaveError(e.message);}finally{saveLock.current=false;setBusy(false);}
 };
 return <><Card title="比较实验：改变一个参数，解释结果">
  <p>先选基准记录，复制其参数开始新实验。预测变化方向，只修改一个工况参数，计算并保存后选择新记录比较。评价等级初判也可比较；清单按行核对，建议保持物质顺序。</p>
  <Space direction="vertical" style={{width:'100%'}}>
   <label>基准计算<Select aria-label="比较实验基准计算" disabled={busy} showSearch optionFilterProp="label" allowClear value={baselineId} options={options(records)} onChange={v=>choose('baseline',v)} style={{width:'100%'}} placeholder="选择一条已保存记录"/></label>
   {baseline&&<Button disabled={!canWrite||busy} onClick={()=>onCopy(baseline)}>复制基准参数开始新实验</Button>}
   <label>对比计算<Select aria-label="比较实验对比计算" showSearch optionFilterProp="label" allowClear disabled={!baseline||busy} value={experimentId} options={options(comparable)} onChange={v=>choose('experiment',v)} style={{width:'100%'}} placeholder="选择相同模型、相同版本的另一条记录"/></label>
   {baseline&&!comparable.length&&<Alert type="info" message="当前范围内尚无可比较记录。复制基准参数，修改一个参数并保存后再来比较。"/>}
   {error&&<Alert type="error" message={error}/>}
   {comparison&&<>
    <Alert type={comparison.singleVariable?'success':'warning'} showIcon message={comparison.singleVariable?'控制变量自检：仅一个输入参数变化':`控制变量自检：${comparison.changes.length} 个输入参数变化`} description={comparison.singleVariable?'来源与假设文本一致，仍需核对实际工况。比较只说明给定模型的响应，不代表真实事故的全部影响。':`${comparison.basisChanged?'来源或假设文本也发生变化。':''}请说明可比性；多参数同时变化时不宜将结果直接归因于某一个参数。`}/>
    <Table<any> size="small" rowKey="key" dataSource={comparison.parameters} pagination={false} scroll={{x:620}} columns={[{title:'输入参数',dataIndex:'label',width:230},{title:'基准',render:(_,p)=>displayValue(p.baseline)},{title:'对比',render:(_,p)=><>{displayValue(p.experiment)} {p.changed&&<Tag color="gold">{p.basis?'依据变化':'已改变'}</Tag>}</>}]}/>
    <Table<any> size="small" rowKey="key" dataSource={comparison.metrics} pagination={false} scroll={{x:760}} columns={[{title:'结果指标',render:(_,m)=>`${m.label}${m.unit?'（'+m.unit+'）':''}`},{title:'基准',render:(_,m)=>compactValue(m.baseline)},{title:'对比',render:(_,m)=>compactValue(m.experiment)},{title:'变化量',render:(_,m)=>m.delta===null?'不适用':compactValue(m.delta)},{title:'相对变化',render:(_,m)=>m.percent===null?m.zeroBaseline?'基准为零，不计算':'不适用':`${compactValue(m.percent)}%`}]}/>
    <p>相对变化 =（对比 − 基准）/ |基准| × 100%。保留原始数值参与计算和导出；结果表按 7 位有效数字显示。</p>
    <label>实验名称<Input aria-label="比较实验名称" disabled={busy} maxLength={200} value={name} onChange={e=>{setName(e.target.value);setSaved(undefined);}} placeholder="例如：裂口面积对泄漏速率的影响"/></label>
    <label>原预测与依据（按课前记录填写）<Input.TextArea aria-label="比较实验原预测与依据" disabled={busy} value={prediction} onChange={e=>{setPrediction(e.target.value);setSaved(undefined);}} rows={3} maxLength={2000} showCount placeholder="改变哪个参数？预计结果向哪个方向变化，公式依据是什么？系统不证明本段填写早于结果。"/></label>
    <label>解释与反思<Input.TextArea aria-label="比较实验解释与反思" disabled={busy} value={observation} onChange={e=>{setObservation(e.target.value);setSaved(undefined);}} rows={4} maxLength={5000} showCount placeholder="预测是否符合结果？公式中的哪一项起作用？是否发生流动/模型分支变化，或达到库存上限？哪些条件还需核实？"/></label>
    <p>原预测与结果解释分别至少10字。保存后可刷新重开，并在同一范围的化工安全实训中引用，直接交由教师评阅。修改后另存新记录。</p>
    <Button type="primary" loading={busy} disabled={!canWrite||!!saved||!name.trim()||prediction.trim().length<10||observation.trim().length<10} onClick={persist}>保存比较实验到当前范围</Button>
    {saved&&<Alert type="success" showIcon message="比较实验已保存，可刷新重开并在实训中引用" description={`记录编号：${saved}`}/>}
    {saveError&&<Alert type="error" showIcon message={saveError}/>}
    <Button onClick={save}>下载比较实验记录（含输入、结果与解释）</Button>
   </>}
  </Space>
 </Card><SavedComparisons api={api} records={savedRecords||[]}/></>;
}
