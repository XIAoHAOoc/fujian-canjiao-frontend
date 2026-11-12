import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {Alert,Button,Card,Collapse,Descriptions,Form,Input,InputNumber,Select,Space,Typography} from 'antd';
import {attempt,download,Fields,Grid,Loaded,stamp,useLoad} from './common';
import {apiAllowed} from './subsystems';
import {Plot} from './plot';
import SlabContour from './slab-contour';
import SlabReceptor from './slab-receptor';
import catalog from '../../../local/slab-catalog.json';
import {slabTeachingDefaults} from '../../../local/dispersion-teaching-defaults.cjs';
import s from '../../styles/local-operations.module.css';

export default function SlabLab({api,eventId,e,user,revision,onComputed,teachingScenario,teachingPhase}:any){
  const formName=useId();
 const [form]=Form.useForm(),[selected,setSelected]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[editing,setEditing]=useState(true);
  const preset=useMemo(()=>slabTeachingDefaults(teachingScenario),[teachingScenario?.id,teachingScenario?.name,teachingScenario?.lon,teachingScenario?.lat]);
  const resultAnchor=useRef<HTMLDivElement>(null),formAnchor=useRef<HTMLDivElement>(null);
  const lock=useRef(false),context=useRef(eventId);context.current=eventId;
  const canReadCatalog=apiAllowed(user,'models.read','GET','/ops/models/slab/catalog');
  const state=useLoad(api,canReadCatalog?'/ops/models/slab/catalog':null,revision);
  const records=useLoad(api,`/ops/models${eventId?`?eventId=${eventId}`:''}`,revision);
  const legacy=selected&&!selected.runs?.every(run=>Array.isArray(run.planes));
  const nativePath=selected?`/ops/models/${selected.id}/slab-results`:'';
  const canReadNative=!!selected&&apiAllowed(user,'models.read','GET',nativePath);
  const native=useLoad(api,legacy&&canReadNative?nativePath:null,revision);
  const stability=Form.useWatch(['meteorology',0,'stab'],form);
  const canCalculate=apiAllowed(user,'models.write','POST','/ops/models')&&(!eventId||!!e&&e.stage!=='closed'&&(e.canManage||e.members.some(m=>m.user_id===user.id&&m.role==='operator')));
  const defaultValues={...preset.input,...(teachingPhase?.solverDefaults||{}),name:preset.name};
  useEffect(()=>{setSelected(null);setError('');setEditing(true);form.resetFields();form.setFieldsValue(defaultValues);},[eventId,form,preset,teachingPhase]);
  useEffect(()=>{if(selected&&!editing)resultAnchor.current?.scrollIntoView({block:'start'});},[selected,editing]);
  const fill=(input:any,name:string)=>{form.resetFields();form.setFieldsValue({...input,name});setEditing(true);setError('');formAnchor.current?.scrollIntoView({block:'start'});};
  const calculate=async(values:any)=>{
    if(lock.current)return;lock.current=true;setBusy(true);setError('');
    const scope=eventId;
    try{
      const {name,...input}=values;
      const result=await api('/ops/models',{method:'POST',body:{name,model:'slab',input,...(scope?{eventId:scope}:{})}});
      if(context.current===scope){setSelected(result);setEditing(false);records.reload();onComputed?.(result);}
    }catch(err:any){if(context.current===scope)setError(err.message);}
    finally{lock.current=false;setBusy(false);}
  };
  return <div className={s.stack}>
    <Typography.Title level={3}>SLAB 重气扩散实验</Typography.Title>
    <Alert type="info" showIcon message="课堂顺序：核定释放情景和物性 → 选择气象 → 运行官方程序 → 核对原生输出 → 说明结论边界。" description={preset.description}/>
    {!canReadCatalog?<Alert type="warning" message="当前账号未获 SLAB 参数目录读取权限。请由管理员分配模型读取权限。"/>:<Loaded state={state}>{data=><>
      {!data.ready&&<Alert type="warning" showIcon message="本机尚未安装已验证的 SLAB 官方程序" description="在项目目录运行 node local/install-slab.cjs，安装后刷新本页。运行时下载后保留原版权及官方算例。"/>}
      <div ref={formAnchor} style={{scrollMarginTop:96}}><Card title="1. 选择算例或填写课堂情景" extra={<Button onClick={()=>setEditing(v=>!v)} disabled={busy}>{editing?'收起参数':'展开参数'}</Button>}>
        <div style={{display:editing?'block':'none'}}>
        <Space wrap style={{marginBottom:16}}><Button disabled={busy||!canCalculate} onClick={()=>fill(preset.input,preset.name)}>恢复教学默认值</Button><Select aria-label="EPA SLAB 参考算例" placeholder="载入 EPA 官方参考算例" style={{width:360,maxWidth:'100%'}} options={data.examples.map(x=>({value:x.id,label:x.label}))}
          onChange={id=>{const example=data.examples.find(x=>x.id===id);if(example)fill(example.input,example.label+' · 课堂复核');}} disabled={busy||!canCalculate}/></Space>
        <Form name={formName} form={form} layout="vertical" onFinish={calculate} disabled={busy||!canCalculate} initialValues={defaultValues}>
          <Form.Item name="name" label="本次实验名称" rules={[{required:true,whitespace:true,message:'请填写实验名称'},{max:200}]}><Input maxLength={200}/></Form.Item>
          <Form.Item name="idspl" label="释放类型 idspl" rules={[{required:true}]}><Select options={catalog.sourceTypes}/></Form.Item>
          <Form.Item name="ncalc" label="积分子步倍数 ncalc（本地课堂 1–4）" rules={[{required:true}]}><InputNumber min={1} max={4} precision={0}/></Form.Item>
          <Collapse defaultActiveKey={['0','1','2','weather']} items={[
            ...catalog.groups.map((group,i)=>({key:String(i),label:group.title,children:<Fields fields={group.fields.map(([key,label,min,max])=>({key:String(key),label:String(label),type:'number',min:Number(min),max:Number(max)}))}/>})),
            {key:'weather',label:'气象（测量风速对应所填高度；温度用 K）',children:<>{catalog.weatherFields.filter(([key])=>key!=='ala'||stability===0).map(([key,label,min,max])=><Form.Item key={String(key)} name={['meteorology',0,String(key)]} label={String(label)} rules={[{required:true,message:`请填写${label}`}]}>
              {key==='stab'?<Select options={[{value:0,label:'输入逆 Monin–Obukhov 长度 ala'},...[1,2,3,4,5,6].map((value,i)=>({value,label:`${value} · ${'ABCDEF'[i]} 类`}))]}/>:<InputNumber min={Number(min)} max={Number(max)} style={{width:'100%'}}/>}
            </Form.Item>)}</>}
          ]}/>
          <Form.Item style={{marginTop:20}} name="basis" label="参数来源、相态与模型适用依据" rules={[{required:true,min:10,max:4000,message:'请填写 10–4000 字的参数来源、相态与适用依据'}]}><Input.TextArea rows={4} maxLength={4000}/></Form.Item>
          {error&&<Alert type="error" showIcon message={error} style={{marginBottom:16}}/>}
          <Button type="primary" htmlType="submit" loading={busy} disabled={!canCalculate||!data.ready}>运行 SLAB 并保存结果</Button>
        </Form>
        </div>{!editing&&<Typography.Text>计算完成后可在下方核对结果。修改参数并再次运行会保存一条新记录。</Typography.Text>}
      </Card></div>
    </>}</Loaded>}
    {selected&&<div ref={resultAnchor} style={{scrollMarginTop:96}}><Card title="2. 结果复核">
      <Typography.Paragraph strong>{selected.name}</Typography.Paragraph><Space wrap style={{marginBottom:16}}>
      {apiAllowed(user,'models.read','GET',`/ops/models/${selected.id}/export.docx`)&&<Button onClick={()=>attempt(()=>download(api,`/ops/models/${selected.id}/export.docx`,'SLAB计算书.docx'))}>Word 计算书</Button>}
      {apiAllowed(user,'models.read','GET',`/ops/models/${selected.id}/export`)&&<Button onClick={()=>attempt(()=>download(api,`/ops/models/${selected.id}/export`,'SLAB完整结果.xlsx'))}>Excel 完整结果</Button>}
      {apiAllowed(user,'models.read','GET',`/ops/models/${selected.id}/artifacts.zip`)&&<Button onClick={()=>attempt(()=>download(api,`/ops/models/${selected.id}/artifacts.zip`,'SLAB原生文件.zip'))}>原生 input / predict</Button>}
    </Space>
      <Alert type="warning" showIcon message="浓度为体积分数，不是 mg/m³；固定高度与各距离最大值分开查看。" description="先选择受体高度，再核对横向位置。若选择各距离中轴线最大值，其高度可能变化。所有曲线均连接原生离散点，不用于直接判定安全边界。"/>
      {legacy&&!native.data&&(canReadNative?<Loaded state={native}>{()=>null}</Loaded>:<Alert type="info" message="本记录保留旧版中轴线结果。读取固定高度表需获原生结果解析接口权限，也可下载原生文件核对。"/>)}
      {(native.data?.runs||selected.runs).map((run,i)=><SlabRunView key={`${selected.id}-${i}-${native.data?.postprocessorVersion||selected.postprocessorVersion||'legacy'}`} run={run} weather={selected.input.meteorology[i]} index={i} averageTime={selected.input.tav||1}/>)}
      {(native.data?.runs||selected.runs).every(run=>run.planes?.length)&&<SlabContour key={selected.id} api={api} user={user} model={selected} runs={native.data?.runs||selected.runs} incident={e}/>}
      <SlabReceptor key={selected.id+'-receptor'} api={api} user={user} sourceModel={selected} eventId={eventId} e={e}/>
      <Collapse items={[{key:'source',label:'核对参数依据、版本与文件哈希',children:<Descriptions column={1}><Descriptions.Item label="模型版本">{selected.version}</Descriptions.Item><Descriptions.Item label="原生表解析版本">{native.data?.postprocessorVersion||selected.postprocessorVersion||'尚未解析固定高度表'}</Descriptions.Item><Descriptions.Item label="参数依据">{selected.input.basis}</Descriptions.Item><Descriptions.Item label="输出 SHA-256">{selected.artifact.predictSha256}</Descriptions.Item></Descriptions>},{key:'input',label:'核对实际送入程序的参数',children:<pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(selected.input,null,2)}</pre>},{key:'raw',label:'查看官方 predict 原始输出',children:<pre style={{maxHeight:450,overflow:'auto',fontSize:12}}>{selected.artifact.predict}</pre>},{key:'note',label:'查看原计算说明与精度',children:<Typography.Paragraph>{selected.note}</Typography.Paragraph>}]}/>
      <Typography.Paragraph style={{marginTop:16}}>{selected.scope}</Typography.Paragraph>
      {canCalculate&&<Button disabled={busy} onClick={()=>fill(selected.input,selected.name.slice(0,175)+' · 参数对比')}>复制参数开展对比实验</Button>}
    </Card></div>}
    <Card title="已保存的 SLAB 实验"><Loaded state={records}>{list=><Grid data={list.filter(x=>x.engine==='slab')} columns={[{title:'名称',dataIndex:'name'},{title:'版本',dataIndex:'version'},{title:'时间',render:(_,r)=>stamp(r.createdAt)},{title:'操作',render:(_,r)=><Button type="link" onClick={()=>{setSelected(r);setEditing(false);}}>查看结果</Button>}]}/>}</Loaded></Card>
    <Card title="来源与适用范围"><Typography.Paragraph>{catalog.scope}</Typography.Paragraph><Typography.Paragraph>{catalog.license}</Typography.Paragraph>{catalog.sources.map(source=><a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.name}</a>)}</Card>
  </div>;
}

function SlabRunView({run,weather,index,averageTime}:any){
  const [view,setView]=useState(run.planes?.length?'plane-0':'maximum'),[ratioIndex,setRatioIndex]=useState(0);
  const plane=view==='maximum'?null:run.planes?.[Number(view.slice(6))];
  const ratio=run.lateralRatios?.[ratioIndex]??0;
  const data=plane?plane.profile.map(p=>({...p,height:plane.requestedHeight,crossDistance:ratio*p.halfWidth,concentration:p.concentrations[ratioIndex]})):run.profile;
  return <div style={{marginTop:24}}>
    <Typography.Title level={4}>气象 {index+1} · {plane?`固定高度 ${plane.requestedHeight} m`:'各距离中轴线最大值'}</Typography.Title>
    <Space wrap style={{marginBottom:16}}>
      <Select aria-label={`气象${index+1}结果类型与受体高度`} value={view} onChange={setView} style={{width:300,maxWidth:'100%'}} options={[
        ...(run.planes||[]).map((p,j)=>({value:`plane-${j}`,label:`受体 ${j+1} · 固定高度 ${p.requestedHeight} m`})),
        {value:'maximum',label:'各距离中轴线最大值（高度可变）'}
      ]}/>
      {plane&&<Select aria-label={`气象${index+1}横向位置比值`} value={ratioIndex} onChange={setRatioIndex} style={{width:200}} options={run.lateralRatios.map((r,i)=>({value:i,label:`y/bbc=${r}${r===0?' · 中轴线':''}`}))}/>}
    </Space>
    <Typography.Paragraph>风速 {weather.ua} m/s（测量高度 {weather.za} m）；平均时间 {run.averageTime??averageTime} s。当前采样最大体积分数 {Math.max(...data.map(p=>p.concentration))}。</Typography.Paragraph>
    {plane?<Alert type="info" showIcon message="固定高度结果来自官方原生表，每档有 61 个采样点。" description={`当前 y/bbc=${ratio}。bbc 是各下风距离处的有效半宽，横距 y=${ratio}×bbc，随距离变化，不是固定横距。表内给出换算横距。高度原生标题显示为 ${plane.height} m，实际输入为 ${plane.requestedHeight} m。达峰时间和云团时长不能代替关心点浓度时间序列。`}/>:<Alert type="info" showIcon message="此曲线在各个距离取中轴线最大值，高度可能不同；请查看表中的高度列。"/>}
    <Plot data={data.map(p=>({x:p.distance,y:p.concentration}))} xLabel="下风距离（m）" yLabel="时间平均体积分数"/>
    <Grid rowKey={(_,i)=>String(i)} scroll={{x:plane?850:650}} data={data} columns={[
      {title:'下风距离(m)',dataIndex:'distance'},
      ...(plane?[{title:'横距y(m，换算)',dataIndex:'crossDistance',render:value=>Number(value.toPrecision(7))},{title:'有效半宽bbc(m)',dataIndex:'halfWidth'}]:[{title:'最大值高度(m)',dataIndex:'height'}]),
      {title:'体积分数',dataIndex:'concentration'},{title:'达峰时间(s)',dataIndex:'time'},{title:'云团时长(s)',dataIndex:'duration'}
    ]}/>
    {plane&&<Typography.Paragraph type="secondary">课堂核对：先保持气象和高度不变，比较六档横向位置；再固定同一比值比较不同高度。曲线连接离散输出点，未生成毒性终点或安全边界。</Typography.Paragraph>}
  </div>;
}
