import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Card,Checkbox,Collapse,Descriptions,Form,Input,InputNumber,Select,Space,Table,Typography} from 'antd';
import {attempt,download,Loaded,stamp,useLoad} from './common';
import {apiAllowed} from './subsystems';
const fmt=(n:any)=>n===null?'未定义':Number(n.toPrecision(7)).toString();
const colors=['#32c7e7','#ffb85c','#bd9cff','#7ddca2'];
function Curve({result,unit}:any){
 const factor=unit==='ppm'?1e6:1,valid=result.points.filter(p=>p.concentration!==null),max=Math.max(...valid.map(p=>p.concentration*factor))||1,minT=Math.min(...result.points.map(p=>p.time)),maxT=Math.max(...result.points.map(p=>p.time)),segments:any[]=[];
 let current:any[]=[],last;
 for(const p of result.points){if(p.concentration===null||p.segment!==last){if(current.length)segments.push(current);current=[];}if(p.concentration!==null)current.push(p);last=p.segment;}if(current.length)segments.push(current);
 const x=p=>55+(p.time-minT)/(maxT-minT||1)*690,y=p=>225-p.concentration*factor/max*195;
 return <svg viewBox="0 0 800 275" role="img" aria-label="SLAB固定关心点原时刻公式复算曲线" style={{width:'100%',background:'#102f3b',border:'1px solid #4d727d',marginTop:16}}>
  <path d="M55 25V225H745" fill="none" stroke="#9bb5c0"/>
  {[0,.5,1].map(q=><g key={q}><line x1={55} x2={745} y1={225-q*195} y2={225-q*195} stroke="#365362"/><text x={49} y={229-q*195} textAnchor="end" fill="#dcecf0" fontSize={10}>{Number((max*q).toPrecision(3))}</text></g>)}
  {segments.map((points,i)=><g key={i}><polyline points={points.map(p=>`${x(p)},${y(p)}`).join(' ')} fill="none" stroke={colors[points[0].segment%4]} strokeWidth={2}/>{points.map(p=><circle key={p.index} cx={x(p)} cy={y(p)} r={2.5} fill={colors[p.segment%4]}><title>原索引{p.index+1}，第{p.segment+1}段；{p.time}s：{p.concentration*factor} {unit==='ppm'?'ppmv':'体积分数'}</title></circle>)}</g>)}
  <text x={55} y={244} fill="#dcecf0" fontSize={11}>{minT}</text><text x={745} y={244} textAnchor="end" fill="#dcecf0" fontSize={11}>{maxT}</text><text x={400} y={267} textAnchor="middle" fill="#dcecf0" fontSize={12}>事故后时间（s），分段连接原样本；颜色区分原始连续段</text>
 </svg>;
}
export default function SlabReceptor({api,user,eventId,e,sourceModel}:any){
 const [form]=Form.useForm(),[result,setResult]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[changed,setChanged]=useState(false);
 const context=useRef(eventId),lock=useRef(false);context.current=eventId;
 const records=useLoad(api,`/ops/models${eventId?'?eventId='+eventId:''}`);
 const canWrite=apiAllowed(user,'models.write','POST','/ops/models')&&(!eventId||e&&e.stage!=='closed'&&(e.canManage||e.members?.some(m=>m.user_id===user.id&&m.role==='operator')));
 useEffect(()=>{setResult(null);setError('');setChanged(false);form.resetFields();},[sourceModel.id,eventId,form]);
 const run=async values=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');const captured=eventId;try{const {name,...input}=values,r=await api('/ops/models',{method:'POST',body:{name,model:'slab-receptor',input:{...input,sourceId:sourceModel.id},...(captured?{eventId:captured}:{})}});if(context.current===captured){setResult(r);setChanged(false);records.reload();}}catch(err:any){if(context.current===captured)setError(err.message);}finally{lock.current=false;setBusy(false);}};
 const open=r=>{setResult(r);form.resetFields();form.setFieldsValue({...r.input,name:r.name});setChanged(false);setError('');};
 return <Card title="固定关心点 · 原参数公式复算" style={{margin:'24px 0'}}>
  <Alert type="info" showIcon message="沿用本条SLAB原文件，在固定位置复算原表61个时刻" description="先核对受体x/y/z和本次气象组。前三类源的空间参数只在原相邻行线性插值；瞬时源按原时刻参数读取。它属于独立公式后处理，保留原文件与原求解版本，不修改原SLAB记录。"/>
  <Form name="slab-receptor" form={form} layout="vertical" disabled={busy||!canWrite} initialValues={{weatherIndex:0,useCloudBx:false}} onFinish={run} onValuesChange={()=>setChanged(!!result)} style={{marginTop:16}}>
   <Form.Item name="name" label="关心点实验名称" rules={[{required:true,whitespace:true}]}><Input aria-label="关心点实验名称" maxLength={200}/></Form.Item>
   <Form.Item name="weatherIndex" label="原计算气象组" rules={[{required:true}]}><Select options={sourceModel.input.meteorology.map((m,i)=>({value:i,label:`气象 ${i+1}：${m.ua}m/s，${m.ta}K，稳定度${m.stab}`}))}/></Form.Item>
   <Space wrap align="start">{[['x','下风距离 x（m）',0,100000],['y','横向距离 y（m）',-50000,50000],['z','受体高度 z（m）',0,10000]].map(([key,label,min,max])=><Form.Item key={String(key)} name={String(key)} label={String(label)} rules={[{required:true}]}><InputNumber min={Number(min)} max={Number(max)} aria-label={String(label)} style={{width:170}}/></Form.Item>)}</Space>
   {sourceModel.input.idspl===4&&<Alert type="warning" showIcon message="瞬时源原表的bx列需单独核对" description="原源码在浓度参数输出中使用bxp(k)而非bxp(i)。本工具要求明确采用同次云团状态表的逐行bx；结果同时保留原浓度表bx与采用值，便于复核。"/>}
   {sourceModel.input.idspl===4&&<Form.Item name="useCloudBx" valuePropName="checked" style={{marginTop:12}}><Checkbox>已核对瞬时源差异，采用同次EDITs云团状态表逐行bx</Checkbox></Form.Item>}
   <Form.Item name="basis" label="关心点位置、时段及公式适用依据" rules={[{required:true,min:10,max:4000}]}><Input.TextArea aria-label="关心点位置、时段及公式适用依据" rows={3} maxLength={4000}/></Form.Item>
   <Button type="primary" htmlType="submit" loading={busy}>复算并保存关心点结果</Button>
  </Form>
  {error&&<Alert type="error" showIcon message={error} style={{marginTop:12}}/>}
  {result&&<SlabReceptorResult api={api} user={user} result={result} changed={changed}/>}
  <Typography.Title level={5} style={{marginTop:20}}>本条SLAB来源的已保存关心点</Typography.Title>
  <Loaded state={records}>{list=><Table<any> rowKey="id" size="small" scroll={{x:500}} dataSource={list.filter(r=>r.modelType==='slab-receptor'&&r.source.id===sourceModel.id)} columns={[{title:'名称',dataIndex:'name'},{title:'保存时间',render:(_,r)=>stamp(r.createdAt)},{title:'操作',render:(_,r)=><Button onClick={()=>open(r)}>查看关心点结果</Button>}]}/>}</Loaded>
 </Card>;
}

export function SlabReceptorResult({api,user,result,changed=false}:any){
 const [unit,setUnit]=useState('fraction');
 return <Card data-slab-receptor-result="true" size="small" title={result.name} style={{marginTop:20}}>
   {changed&&<Alert type="warning" message="输入已修改，以下仍是上次保存结果；请重新复算后比较。"/>}
   <Descriptions column={1} size="small"><Descriptions.Item label="固定受体">x={result.input.x}m，y={result.input.y}m，z={result.input.z}m；气象{result.input.weatherIndex+1}</Descriptions.Item><Descriptions.Item label="原表样本峰值">{fmt(result.peak.concentration)}体积分数；事故后{result.peak.time}s，原索引{result.peak.index+1}</Descriptions.Item></Descriptions>
   {result.warnings.map((w,i)=><Alert key={i} type="warning" showIcon message={w} style={{marginTop:8}}/>)}
   <Select aria-label="关心点复算浓度单位" value={unit} onChange={setUnit} style={{marginTop:16,width:200}} options={[{value:'fraction',label:'体积分数'},{value:'ppm',label:'ppmv（体积分数×10⁶）'}]}/>
   <Curve result={result} unit={unit}/>
   <Table<any> rowKey="index" size="small" scroll={{x:650}} dataSource={result.points} columns={[{title:'原索引',render:(_,p)=>p.index+1},{title:'连续段',render:(_,p)=>p.segment+1},{title:'事故后(s)',dataIndex:'time'},{title:unit==='ppm'?'ppmv':'体积分数',render:(_,p)=>p.concentration===null?'未定义':fmt(p.concentration*(unit==='ppm'?1e6:1))},{title:'状态',render:(_,p)=>p.reason||(p.capped?'上限截为1':'公式复算')}]} pagination={{pageSize:10,showSizeChanger:false}}/>
   <Typography.Paragraph>连线只辅助读图，不补算时刻；不跨缺失或原时间回跳连线。不能直接从图估算完整超标持续时间或连续时间真峰值。</Typography.Paragraph>
   <Space wrap>{[['export.docx','Word计算书','SLAB关心点复算.docx'],['export','Excel逐点参数','SLAB关心点61样本.xlsx'],['artifacts.zip','原文件与复算JSON','SLAB关心点来源.zip']].map(([path,label,name])=><Button key={path} disabled={!apiAllowed(user,'models.read','GET',`/ops/models/${result.id}/${path}`)} onClick={()=>attempt(()=>download(api,`/ops/models/${result.id}/${path}`,name))}>{label}</Button>)}</Space>
   <Collapse style={{marginTop:16}} items={[{key:'basis',label:'复核公式、插值和原文件来源',children:<><p>{result.formula}</p><p>{result.scope}</p><p>{result.input.basis}</p><p>{result.spatial?`空间参数原索引${result.spatial.indices.map(i=>i+1).join('、')}，线性权重${result.spatial.weight}`:'参数全部取原时间行'}</p><p style={{overflowWrap:'anywhere'}}>来源{result.source.name}（{result.source.id}）<br/>输入SHA-256：{result.sourceInputSha256}<br/>predict SHA-256：{result.sourcePredictSha256}</p><p>求解版本：{result.source.version}；后处理版本：{result.version}</p>{result.sources.map(s=><p key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.name}</a></p>)}</>}]} />
  </Card>;
}
