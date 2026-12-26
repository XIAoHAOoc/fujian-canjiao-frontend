import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {Alert,Button,Card,Collapse,Descriptions,Form,Input,Space,Typography} from 'antd';
import {attempt,download,Fields,Grid,Loaded,stamp,useLoad} from './common';
import {apiAllowed} from './subsystems';
import example from '../../../local/aftox-native-example.json';
import {aftoxTeachingDefaults} from '../../../local/dispersion-teaching-defaults.cjs';
import buoyantExample from '../../../local/aftox-buoyant-example.json';
import liquidExample from '../../../local/aftox-liquid-example.json';
import AftoxContour from './aftox-contour';
import AftoxTimeseries from './aftox-timeseries';
const number=(key,label,min,max)=>({key,label,type:'number',min,max,required:true});
const options=(key,label,values)=>({key,label,type:'select',options:values.map(([value,label])=>({value,label})),required:true});
export default function AftoxNativeLab({api,eventId,e,user,revision,onComputed,teachingScenario,teachingPhase}:any){
 const formName=useId();
 const [form]=Form.useForm(),[selected,setSelected]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[editing,setEditing]=useState(true);
 const [parametersChanged,setParametersChanged]=useState(false);
 const preset=useMemo(()=>aftoxTeachingDefaults(teachingScenario),[teachingScenario?.id,teachingScenario?.name,teachingScenario?.lon,teachingScenario?.lat]);
 const defaultValues={...preset.input,...(teachingPhase?.solverDefaults||{}),name:teachingPhase?`${preset.name} · ${teachingPhase.name}`:preset.name,levels:(teachingPhase?.solverDefaults?.levels||preset.input.levels).join(', '),times:preset.input.times.join(', ')};
 const restoreDefaults=()=>{form.resetFields();form.setFieldsValue(defaultValues);setParametersChanged(!!selected);setEditing(true);setError('');};
 const lock=useRef(false),scope=useRef(eventId);scope.current=eventId;
 const resultAnchor=useRef<HTMLDivElement>(null);
 const release=Form.useWatch('release',form),output=Form.useWatch('output',form);
 const sourceType=Form.useWatch('sourceType',form)??'gas',knownWeight=Form.useWatch('knownMolecularWeight',form);
 const inversion=Form.useWatch('inversion',form);
 const chemicalId=Form.useWatch('chemicalId',form),knownPoolTemperature=Form.useWatch('knownPoolTemperature',form);
 const canRun=apiAllowed(user,'models.write','POST','/ops/models')&&(!eventId||e&&e.stage!=='closed'&&(e.canManage||e.members?.some(m=>m.user_id===user.id&&m.role==='operator')));
 const canCatalog=apiAllowed(user,'models.read','GET','/ops/models/aftox/catalog');
 const state=useLoad(api,canCatalog?'/ops/models/aftox/catalog':null,revision),records=useLoad(api,`/ops/models${eventId?'?eventId='+eventId:''}`,revision);
 useEffect(()=>{setSelected(null);setEditing(true);setError('');setParametersChanged(false);form.resetFields();form.setFieldsValue(defaultValues);},[eventId,form,preset,teachingPhase]);
 useEffect(()=>{if(selected&&!editing)resultAnchor.current?.scrollIntoView({block:'start'});},[selected,editing]);
 const submit=async(values:any)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError('');const id=eventId;
  try{const {name,...input}=values;for(const key of ['levels','times'])if(typeof input[key]==='string')input[key]=input[key].split(/[,，\s]+/).filter(Boolean).map(Number);const result=await api('/ops/models',{method:'POST',body:{name,model:'aftox-native',input,...(id?{eventId:id}:{})}});if(scope.current===id){setSelected(result);setParametersChanged(false);setEditing(false);records.reload();onComputed?.(result);}}
  catch(err:any){if(scope.current===id)setError(err.message);}finally{lock.current=false;setBusy(false);}
 };
 const openResult=(result:any)=>{
  form.resetFields();form.setFieldsValue({...result.input,name:result.name,...(result.input.levels?{levels:result.input.levels.join(', ')}:{}),...(result.input.times?{times:result.input.times.join(', ')}:{})});
  setSelected(result);setParametersChanged(false);setEditing(false);setError('');
 };
 return <div><Typography.Title level={3}>AFTOX 4.1 原程序实训</Typography.Title>
 <Alert type="info" showIcon message="选择释放源 → 核对站点、源项及气象 → 选择浓度、范围或时间序列 → 运行并保存 → 复核结果。" description={teachingPhase?.basis||preset.description}/>
 {!canCatalog?<Alert type="warning" message="当前账号未获AFTOX参数目录读取权限。"/>:<Loaded state={state}>{data=><Card style={{marginTop:16}} title="1. 参数与情景" extra={<Button onClick={()=>setEditing(v=>!v)} disabled={busy}>{editing?'收起参数':'展开参数'}</Button>}>
  {!data.ready&&<Alert type="warning" message="尚未安装已核验的原程序运行时" description="在项目目录运行 node local/install-aftox.cjs，再刷新本页。"/>}
  {editing&&<><Button style={{marginBottom:16}} disabled={busy||!canRun} onClick={restoreDefaults}>恢复教学默认值</Button><Space wrap style={{marginBottom:16}}><Button disabled={busy||!canRun} onClick={()=>{setParametersChanged(!!selected);form.resetFields();form.setFieldsValue({...example,sourceType:'gas',name:'AFTOX原程序 · 虚构CO课堂算例'});}}>载入气体复核算例（虚构）</Button><Button disabled={busy||!canRun} onClick={()=>{setParametersChanged(!!selected);form.resetFields();form.setFieldsValue({...buoyantExample,name:'AFTOX原程序 · 虚构烟囱浮力算例'});}}>载入烟囱浮力算例（虚构）</Button><Button disabled={busy||!canRun} onClick={()=>{setParametersChanged(!!selected);form.resetFields();form.setFieldsValue({...liquidExample,name:'AFTOX原程序 · 虚构液池算例'});}}>载入液池蒸发算例（虚构）</Button></Space>
  <Button style={{marginBottom:16}} disabled={busy||!canRun} onClick={()=>{setParametersChanged(!!selected);form.resetFields();form.setFieldsValue({...example,name:'AFTOX原程序 · 虚构阈值范围算例',output:'contours',contourUnit:'mgM3',levels:'1, 5',thresholdBasis:'虚构课堂阈值1与5mg/m³，仅用于核对原程序范围；平均时间1分钟，不作为真实毒性终点或疏散依据。'});}}>载入阈值范围算例（虚构）</Button>
  <Button style={{margin:'0 0 16px 8px'}} disabled={busy||!canRun} onClick={()=>{setParametersChanged(!!selected);form.resetFields();form.setFieldsValue({...example,name:'AFTOX原程序 · 虚构关心点时间序列',output:'timeseries',times:'0.5, 1, 2, 4'});}}>载入关心点时间序列（虚构）</Button>
  <Form name={formName} form={form} layout="vertical" disabled={busy||!canRun} onFinish={submit} initialValues={defaultValues} onValuesChange={changed=>{if(selected)setParametersChanged(true);if(changed.sourceType==='buoyant'&&form.getFieldValue('release')==='instantaneous')form.setFieldValue('release','ongoing');}}>
   {parametersChanged&&<Alert style={{marginBottom:16}} type="warning" showIcon message="当前参数尚未重新计算" description="下方保留上次保存的结果；运行并保存后会生成新记录。"/>}
   <Form.Item name="name" label="本次实验名称" rules={[{required:true,whitespace:true,max:200}]}><Input maxLength={200}/></Form.Item>
   <Collapse defaultActiveKey={['source','weather','receiver']} items={[
    {key:'source',label:'释放源与物质',children:<><Fields fields={[
      options('sourceType','源项分支',[['gas','非浮力气体释放'],['liquid','液体泄漏与液池蒸发'],['buoyant','烟囱浮力烟羽']]),
      ...(sourceType!=='buoyant'?[{key:'chemicalId',label:'原包物质（物性须核定）',type:'select',required:true,options:data.chemicals.map(c=>({value:c.id,label:`${c.id} · ${c.name} · 常压沸点${c.boilingK} K`}))}]:[]),
      options('release','释放类型',[...(sourceType!=='buoyant'?[['instantaneous',sourceType==='liquid'?'液体瞬时泄出':'瞬时气体释放']]:[]),['finite',sourceType==='liquid'?'有限时长液体泄漏':'有限时长排放'],['ongoing',sourceType==='liquid'?'液体仍在泄漏':'持续排放']]),
      ...(release==='instantaneous'?[number('mass','瞬时质量（kg）',.001,1e8)]:[number('rateKgMinute','质量速率（kg/min）',.001,1e7),...(release==='finite'?[number('durationMinutes','释放时长（min）',1,1440)]:[])]),
      ...(sourceType==='gas'?[number('height','源高（m）',0,2000)]:sourceType==='liquid'?[
       number('poolArea','核定液池面积（m²）',.01,1e6),
       ...(data.chemicals.find(c=>c.id===chemicalId)?.evaporationModel==='Clewell'?[
        {key:'knownPoolTemperature',label:'Clewell液池温度是否已知',type:'boolean'},...(knownPoolTemperature?[number('poolTemperature','液池温度（℃）',-100,200)]:[]),
       ]:[]),
      ]:[
       {key:'knownMolecularWeight',label:'污染物分子量是否已知',type:'boolean'},...(knownWeight?[number('molecularWeight','污染物分子量（g/mol）',.1,1000)]:[]),
       number('stackHeight','烟囱高度（m）',0,2000),number('stackTemperature','烟囱出口温度（℃）',-30,1500),number('volumeFlowMinute','烟囱出口体积流量（m³/min）',.001,1e8),
      ]),
    ]}/>{sourceType==='buoyant'&&<Alert type="info" showIcon message="原程序计算有效烟羽高度和平衡距离" description="出口温度需不低于环境绝对温度；烟囱高于50m及以上的逆温层时拒绝计算。分子量未知时仅给质量浓度，不补算ppm。原浮力分支将源区粗糙度固定为3cm，气象栏仍填写风速测量站点的粗糙度。"/>}{sourceType==='liquid'&&<Alert type="info" showIcon message={`原程序预计蒸发分支：${data.chemicals.find(c=>c.id===chemicalId)?.evaporationModel||'先选物质'}`} description="原程序假设液体落地、源高为0，指定面积保持不变。Clewell可填写液池温度；Shell/Vossler按原程序自动计算。持续泄漏用10分钟泄漏量估算液池存量。液体泄出量与入空气源强分别查看，不把液体瞬时泄出等同于气体瞬时释放。"/>}</>},
    {key:'weather',label:'当地标准时间、站点与气象（不采用夏令时）',children:<Fields fields={[
      {key:'localTime',label:'事故当地标准时间',type:'datetime',required:true},number('lat','北纬为正（°）',-80,80),number('lon','东经为正（°）',-180,180),number('utcOffset','标准时区UTC偏移（中国填8）',-12,14),
      number('elevation','站点海拔（m）',-500,5000),number('windHeight','风速测量高度（m）',.5,200),number('roughness','地表粗糙度（cm）',.5,100),number('temperature','环境温度（℃）',-30,49),number('wind','风速（m/s）',.5,100),number('windFrom','风向来向（°，北0、东90）',0,360),
      number('cloud','云量（八分量，0～8整数）',0,8),options('cloudCategory','主要云型（白天有云时使用）',[[1,'高云'],[2,'中云'],[3,'低云/雾']]),
      {key:'snow',label:'地面积雪（低于20℃时核对）',type:'boolean'},{key:'wet',label:'地面潮湿',type:'boolean'},number('inversion','逆温层底高（m，0表示无低层逆温）',0,500),
    ]}/>},
    {key:'receiver',label:'平均时间、受体与核定阈值',children:<><Fields fields={[
      options('output','计算目标',[['point','指定位置和时刻的浓度'],['maximum','指定高度和时刻的最大浓度'],['contours','核定阈值的原生范围'],['timeseries','固定关心点浓度时间序列']]),number('averageMinutes','浓度平均时间（min，瞬时气体源填1）',1,60),...(output!=='timeseries'?[number('elapsedMinutes','事故开始后时刻（min，持续源按稳态）',.01,1440)]:[]),number('receptorZ','受体高度（m）',0,2000),
      ...(['point','timeseries'].includes(output)?[number('receptorX','下风距离x（m）',30,100000),number('receptorY','横向距离y（m）',-100000,100000)]:[]),
      ...(output==='contours'?[options('contourUnit','核定阈值单位',[['mgM3','mg/m³'],...(sourceType!=='buoyant'||knownWeight?[['ppm','ppm']]:[])])]:[]),
    ]}/>{output==='timeseries'&&<><Form.Item name="times" label="事故开始后采样时刻（min，2～12个，逗号分隔）" rules={[{required:true,message:'请填写采样时刻'}]}><Input placeholder="例如：0.5, 1, 2, 4"/></Form.Item><Alert showIcon type={release==='ongoing'?'warning':'info'} message={release==='ongoing'?'持续源按稳态计算，请改选指定点浓度':'保持同一关心点与气象，逐个时刻运行原程序'} description="采样时间0.01～1440分钟，每组最多12点。全部完成后保存一条系列记录；任一时刻求解失败不会保存半条结果。采样峰值不代表连续时间真峰值。"/></>}{output==='contours'&&<><Form.Item name="levels" label="1～3个核定浓度阈值（逗号分隔）" rules={[{required:true,message:'请填写浓度阈值'}]}><Input placeholder="例如：1, 5"/></Form.Item><Form.Item name="thresholdBasis" label="阈值来源、单位及平均时间适用依据" rules={[{required:true,min:10,max:2000}]}><Input.TextArea rows={3} maxLength={2000}/></Form.Item><Alert type="info" message="核对实训采用的浓度阈值；原包STEL/TWA仅为历史资料，本次不会自动使用。" description="结果包括指定高度和时刻的离散边界，以及原程序另算的毒性走廊。超过100km时保留截断状态。"/></>}</>},
   ]}/>
   {inversion>0&&inversion<50&&<Alert type="warning" showIcon style={{marginTop:16}} message="原程序对低于50m的逆温采用特殊分支" description="它把垂直稳定度设为6，并将内部逆温高度重置为10000m；所填低层高度不会作为烟羽封顶值。请核对模型适用性并在依据栏说明，不要把这类结果解释为被截在该高度以内。"/>}
   <Form.Item name="basis" label="参数来源、相态判定及适用依据" style={{marginTop:16}} rules={[{required:true,min:10,max:3000}]}><Input.TextArea rows={3} maxLength={3000}/></Form.Item>
   <Button type="primary" htmlType="submit" loading={busy} disabled={!canRun||!data.ready}>运行 AFTOX 原程序并保存</Button>
  </Form></>}{error&&<Alert style={{marginTop:16}} type="error" showIcon message={error}/>}</Card>}</Loaded>}
 {selected&&<div ref={resultAnchor} style={{scrollMarginTop:96}}><Card title="2. 原程序结果" style={{marginTop:16}}><Typography.Paragraph strong>{selected.name}</Typography.Paragraph>{parametersChanged&&<Alert style={{marginBottom:12}} type="warning" showIcon message="参数已修改，以下仍是上次保存的结果。" description="修改尚未参与计算。点击“运行 AFTOX 原程序并保存”生成新记录后，再比较结果；原记录保持不变。"/>}<Alert type="info" showIcon message="本次结果已保存，请先核对情景、单位与平均时间。" description="完整适用范围和原程序口径可在下方展开；结合参数来源解释结果后，再引用到实训。"/>
  <Descriptions style={{marginTop:16}} column={2}>
   {!['contours','timeseries'].includes(selected.summary.kind)&&<><Descriptions.Item label="浓度（ppm）">{selected.summary.ppm??'原程序未给数值'}</Descriptions.Item><Descriptions.Item label="浓度（mg/m³）">{selected.summary.mgM3??'原程序未给数值'}</Descriptions.Item>
   <Descriptions.Item label="最大值位置">{selected.summary.maximumDistance==null?(selected.summary.within30m?'原程序报告源点30m内':'不适用或未报告'):`${selected.summary.maximumDistance} m`}</Descriptions.Item></>}
   <Descriptions.Item label="模型版本">{selected.version}</Descriptions.Item>
   {selected.summary.effectiveHeight!==undefined&&<><Descriptions.Item label="有效烟羽高度（原报告整数）">{selected.summary.effectiveHeight} m</Descriptions.Item><Descriptions.Item label="达到平衡高度的距离（原报告整数）">{selected.summary.equilibriumDistance} m</Descriptions.Item></>}
   {selected.summary.evaporationRateKgMinute!==undefined&&<><Descriptions.Item label="蒸发速率（原报告显示）">{selected.summary.evaporationRateKgMinute} kg/min</Descriptions.Item><Descriptions.Item label="蒸发时长（原报告显示）">{selected.summary.evaporationMinutes===null?'持续泄漏未给出':`${selected.summary.evaporationMinutes} min`}</Descriptions.Item><Descriptions.Item label="实际平均时间（原报告显示）">{selected.summary.actualAverageMinutes} min</Descriptions.Item><Descriptions.Item label="蒸发模型">{selected.input.evaporationModel}</Descriptions.Item></>}
  </Descriptions>{selected.summary.kind==='timeseries'&&<AftoxTimeseries key={selected.id} model={selected}/>} {selected.summary.kind==='contours'&&<AftoxContour key={selected.id} summary={selected.summary} api={api} user={user} model={selected} incident={e}/>} {selected.summary.negligible&&<Alert type="info" message="原程序报告该高度浓度可忽略；未自行补成零浓度。"/>}
  {(selected.notes||[]).map((note,i)=><Alert key={i} style={{marginTop:12}} type="info" showIcon message={note}/>)}
  <Space wrap style={{margin:'16px 0'}}>{[['export.docx','Word计算书','AFTOX原程序计算书.docx'],['export','Excel结果','AFTOX原程序结果.xlsx'],['artifacts.zip','原始文件ZIP','AFTOX原程序文件.zip']].map(([suffix,label,name])=>apiAllowed(user,'models.read','GET',`/ops/models/${selected.id}/${suffix}`)&&<Button key={suffix} onClick={()=>attempt(()=>download(api,`/ops/models/${selected.id}/${suffix}`,name))}>{label}</Button>)}
   {canRun&&<Button onClick={()=>{form.resetFields();form.setFieldsValue({...selected.input,...(selected.input.levels?{levels:selected.input.levels.join(', ')}:{}),...(selected.input.times?{times:selected.input.times.join(', ')}:{}),name:selected.name.slice(0,170)+' · 参数对比'});setParametersChanged(true);setEditing(true);}}>复制参数做对比</Button>}</Space>
  <Collapse items={[{key:'scope',label:'查看完整适用范围',children:<Typography.Paragraph>{selected.scope}</Typography.Paragraph>},{key:'report',label:selected.summary.kind==='timeseries'?'查看首个采样时刻AFT.DAT':'查看原始AFT.DAT',children:<pre style={{whiteSpace:'pre-wrap',maxHeight:500,overflow:'auto'}}>{selected.artifact.report}</pre>},{key:'basis',label:'复核输入、来源及哈希',children:<pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify({input:selected.input,inputSha256:selected.artifact.inputSha256,stationSha256:selected.artifact.stationSha256,reportSha256:selected.artifact.reportSha256},null,2)}</pre>}]}/>
 </Card></div>}
 <Card title="已保存的AFTOX原程序计算" style={{marginTop:16}}><Loaded state={records}>{list=><Grid data={list.filter(r=>r.modelType==='aftox-native')} columns={[{title:'名称',dataIndex:'name'},{title:'版本',dataIndex:'version'},{title:'时间',render:(_,r)=>stamp(r.createdAt)},{title:'操作',render:(_,r)=><Button type="link" onClick={()=>openResult(r)}>查看原程序结果</Button>}]}/>}</Loaded></Card>
 </div>;
}
