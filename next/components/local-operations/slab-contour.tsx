import {useRef,useState} from 'react';
import {Alert,Button,Card,Form,Input,InputNumber,Popconfirm,Select,Space,Typography} from 'antd';
import {download,Grid,Loaded,useLoad} from './common';
import {apiAllowed} from './subsystems';
import MonitoringLayoutMap from './monitoring-layout-map';

const empty=[],noop=()=>{};
export default function SlabContour({api,user,model,runs,incident,recordId,previousFile,onAttach,disabled=false}:any){
  const [form]=Form.useForm(),[result,setResult]=useState<any>(null),[savedPath,setSavedPath]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState('');
  const lock=useRef(false),weatherIndex=Form.useWatch('weatherIndex',form)??0,unit=Form.useWatch('unit',form)??'ppmv';
  const base=`/ops/models/${model.id}/slab-contour`,canRead=apiAllowed(user,'models.read','GET',base);
  const canAttach=onAttach&&apiAllowed(user,'manual.write','POST',`/ops/manual/records/${recordId}/attachments`);
  const run=runs[weatherIndex];
  const currentScope=useRef(model.id);currentScope.current=model.id;
  const incidentLon=incident?.lon==null?NaN:Number(incident.lon),incidentLat=incident?.lat==null?NaN:Number(incident.lat);
  const validIncident=Number.isFinite(incidentLon)&&Number.isFinite(incidentLat)&&Math.abs(incidentLon)<=180&&Math.abs(incidentLat)<=85;
  const action=async(fn:()=>Promise<void>)=>{
    if(lock.current)return;lock.current=true;setBusy(true);setError('');setNote('');
    try{await fn();}catch(err:any){setError(err.message);}finally{lock.current=false;setBusy(false);}
  };
  const calculate=(values:any)=>action(async()=>{
    const id=model.id,query=new URLSearchParams(Object.entries(values).filter(([,v])=>v!==undefined&&v!==null&&v!=='').map(([k,v])=>[k,String(v)]));
    const path=base+'?'+query.toString(),data=await api(path);
    if(currentScope.current===id){setResult(data);setSavedPath(path);}
  });
  const attach=()=>action(async()=>{
    const data=await api(savedPath+'&format=kml',{binary:true}),file=new FormData();
    file.append('file',data,'SLAB固定高度等值线.kml');
    const uploaded=await api(`/ops/manual/records/${recordId}/attachments`,{method:'POST',form:file});
    onAttach(uploaded.id);setNote('已选为本步范围文件；保存草稿或进入下一步后保留。');
  });
  if(!canRead)return <Alert type="info" showIcon message="查看阈值等值线需要 SLAB 等值线读取接口权限。"/>;
  return <Card size="small" title="3. 影响范围与阈值等值线" style={{marginTop:24}}>
    <Typography.Paragraph>选择固定受体高度 → 核对源点和风向 → 填写教师指定阈值及依据 → 绘图 → 下载或纳入实训。</Typography.Paragraph>
    <Alert type="info" showIcon message="使用官方原生固定高度浓度表，绘制各距离采样峰值的包络等值线。" description="各距离的达峰时间可能不同，因此本图不是同一时刻的云团。只在原生采样范围内插值；阈值来源及平均时间需核定。此处不自动把 mg/m³ 换算成体积分数。"/>
    <Form form={form} layout="vertical" disabled={busy||disabled} onFinish={calculate} initialValues={{weatherIndex:0,planeIndex:0,unit:'ppmv',...(validIncident?{lon:incidentLon,lat:incidentLat}:{})}}
      onValuesChange={()=>{setResult(null);setSavedPath('');setNote('');}} style={{marginTop:16}}>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:'0 16px'}}>
        <Form.Item name="weatherIndex" label="气象工况" rules={[{required:true}]}><Select aria-label="等值线气象工况" options={runs.map((r,i)=>({value:i,label:`气象 ${i+1} · ${model.input.meteorology[i].ua} m/s`}))} onChange={()=>form.setFieldValue('planeIndex',0)}/></Form.Item>
        <Form.Item name="planeIndex" label="固定受体高度" rules={[{required:true}]}><Select aria-label="等值线固定受体高度" options={(run?.planes||[]).map((p,i)=>({value:i,label:`受体 ${i+1} · ${p.requestedHeight} m`}))}/></Form.Item>
        <Form.Item name="lon" label="源点经度（WGS84）" rules={[{required:true}]}><InputNumber aria-label="SLAB等值线源点经度" min={-180} max={180} style={{width:'100%'}}/></Form.Item>
        <Form.Item name="lat" label="源点纬度（WGS84）" rules={[{required:true}]}><InputNumber aria-label="SLAB等值线源点纬度" min={-85} max={85} style={{width:'100%'}}/></Form.Item>
        <Form.Item name="windFrom" label="风向来向（°，北0、东90）" rules={[{required:true}]}><InputNumber aria-label="SLAB等值线风向来向" min={0} max={360} style={{width:'100%'}}/></Form.Item>
        <Form.Item name="unit" label="两个阈值共用浓度单位" rules={[{required:true}]}><Select aria-label="SLAB等值线浓度单位" options={[{value:'ppmv',label:'ppmv（体积分数×10⁶）'},{value:'fraction',label:'体积分数（m³/m³）'}]} onChange={()=>{form.resetFields(['level','level2']);}}/></Form.Item>
        <Form.Item name="level" label={`阈值一（${unit==='ppmv'?'ppmv':'体积分数'}）`} rules={[{required:true}]}><InputNumber aria-label="SLAB等值线阈值一" min={0} max={unit==='ppmv'?1e6:1} stringMode={false} style={{width:'100%'}}/></Form.Item>
        <Form.Item name="level2" label={`阈值二（选填，${unit==='ppmv'?'ppmv':'体积分数'}）`}><InputNumber aria-label="SLAB等值线阈值二" min={0} max={unit==='ppmv'?1e6:1} style={{width:'100%'}}/></Form.Item>
      </div>
      <Form.Item name="basis" label="阈值、坐标、风向来源及平均时间核对依据" rules={[{required:true,min:10,max:1000,message:'请填写10～1000字的来源及核对依据'}]}><Input.TextArea aria-label="SLAB等值线绘图依据" rows={3} maxLength={1000}/></Form.Item>
      <Space wrap><Button type="primary" htmlType="submit" loading={busy}>生成影响范围等值线</Button>{validIncident&&<Button onClick={()=>{form.setFieldsValue({lon:incidentLon,lat:incidentLat});setResult(null);setSavedPath('');}}>采用本次事故源点</Button>}</Space>
    </Form>
    {error&&<Alert style={{marginTop:16}} type="error" showIcon message={error}/>}
    {result&&<div style={{marginTop:16}}>
      <Typography.Paragraph>固定高度 {result.requestedHeight} m；平均时间 {result.averageTime} s；采样峰值 {Number(result.maximum.toPrecision(6))} {result.unit}。风从 {result.input.windFrom}° 来，向 {result.downwindBearing}° 扩散。</Typography.Paragraph>
      <Typography.Paragraph type="secondary">原生范围 x={result.firstDistance}～{result.lastDistance} m，横向到各距离有效半宽的 ±2.5 倍（最大横距 {Number(result.maxCrossDistance.toPrecision(6))} m）。{result.rowCount}×{result.lateralCount} 个采样位置，网格外没有结果。下表的距离是采样场插值范围，不能当作安全距离。</Typography.Paragraph>
      <Grid size="small" pagination={false} data={result.levels.map((r,i)=>({...r,id:String(i)}))} columns={[
        {title:`阈值（${result.unit}）`,dataIndex:'level'},
        {title:'采样场最远x(m)',render:(_,r)=>r.reach===null?'未达到':`${r.reachesLastDistance?'≥ ':''}${Number(r.reach.toPrecision(6))}`},
        {title:'等值线段',render:(_,r)=>r.features.length},
        {title:'边界核对',render:(_,r)=>r.touchesBoundary?[r.boundary.first?'起始边缘':'',r.boundary.last?'最远边缘':'',r.boundary.lateral?'横向边缘':''].filter(Boolean).join('、')+'仍达阈值':'采样边缘未达到阈值'},
      ]}/>
      <Button disabled={busy||disabled} style={{marginBottom:12}} onClick={()=>action(()=>download(api,savedPath,'SLAB影响范围复核.json'))}>下载参数与范围复核 JSON</Button>
      {result.levels.some(r=>r.touchesBoundary)&&<Alert type="warning" showIcon message="达到阈值的范围触及采样边缘，当前图不能给出完整包络。" description="请核对原生计算范围和阈值。图线保持开放，不用采样边缘代替真实边界。"/>}
      {result.features.length>0?<>
        <MonitoringLayoutMap api={api} focus={result.sourcePoint} sites={[{...result.sourcePoint,name:'SLAB 源点',medium:'',kind:'事故点'}]}
          points={empty} candidates={empty} selection={empty} circles={empty} lines={empty}
          features={result.features} picking={false} onPick={noop} onToggle={noop} mapLabel="SLAB固定高度阈值等值线地图"
          featureColors={Object.fromEntries(result.features.map(f=>[f.properties.name,f.properties.data['阈值序号']==='2'?'#ff9e3d':'#00d3ea']))}
          customLegend={<><span>🔴 SLAB 源点</span>{result.levels.map((r,i)=><span key={i}>{i?'🟠':'🔵'} 阈值{i+1}：{r.level} {result.unit}</span>)}</>}/>
        <Space wrap style={{marginTop:12}}><Button disabled={busy||disabled} onClick={()=>action(()=>download(api,savedPath+'&format=kml','SLAB固定高度等值线.kml'))}>下载 SLAB 等值线 KML</Button>
          {canAttach&&(previousFile?<Popconfirm title="将等值线选为本步范围文件？原文件仍保留在附件中。" onConfirm={attach}><Button disabled={busy||disabled}>选为本步范围文件</Button></Popconfirm>:<Button disabled={busy||disabled} onClick={attach}>选为本步范围文件</Button>)}
        </Space>
      </>:<Alert type="info" showIcon message="当前阈值没有形成线段" description={result.levels.every(r=>r.fraction>result.maximum/result.input.factor)?'两个阈值均超过所选高度的采样峰值。':'请核对阈值是否等于孤立峰值，或整个采样范围都达到阈值。系统不会虚构闭合线。'}/>}
      <Typography.Paragraph type="secondary" style={{marginTop:12}}>KML 保留阈值及单位、来源说明、模型编号、固定高度、气象工况、风向、坐标、版本及原文件哈希，可导入一张图或用于实训范围文件。</Typography.Paragraph>
    </div>}
    {note&&<Alert type="success" message={note} style={{marginTop:12}}/>}
  </Card>;
}

export function SlabReferenceContour({api,user,modelIds,eventId,...props}:any){
  const [open,setOpen]=useState(false),[selected,setSelected]=useState('');
  const listPath=`/ops/models${eventId?'?eventId='+eventId:''}`;
  const canList=apiAllowed(user,'models.read','GET',listPath);
  const state=useLoad(api,open&&canList?listPath:null);
  const list=(state.data||[]).filter(r=>modelIds.includes(r.id)&&r.modelType==='slab');
  const model=list.find(r=>r.id===selected)||list[0];
  const nativePath=model?`/ops/models/${model.id}/slab-results`:'';
  const legacy=model&&!model.runs?.every(run=>run.planes?.length);
  const canNative=apiAllowed(user,'models.read','GET',nativePath);
  const native=useLoad(api,open&&legacy&&canNative?nativePath:null);
  return <Card size="small" title="引用 SLAB 计算生成影响范围" style={{marginTop:16}}><Space wrap><Button disabled={props.disabled||!canList} onClick={()=>setOpen(v=>!v)}>{open?'收起 SLAB 影响范围工具':'打开 SLAB 影响范围工具'}</Button>
    {open&&list.length>1&&<Select aria-label="实训SLAB等值线计算记录" value={model?.id} options={list.map(r=>({value:r.id,label:r.name}))} onChange={setSelected} style={{width:300}}/>}</Space>
    {open&&<Loaded state={state}>{()=>!model?<Alert type="info" message="未找到可访问的 SLAB 记录，请先保存本步模型引用。"/>:legacy&&!native.data?(canNative?<Loaded state={native}>{()=>null}</Loaded>:<Alert type="info" message="旧记录需获得原生结果解析接口权限。"/>):<SlabContour key={model.id} api={api} user={user} model={model} runs={native.data?.runs||model.runs} {...props}/>}</Loaded>}
  </Card>;
}
