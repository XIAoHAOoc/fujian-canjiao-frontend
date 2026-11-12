import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Card,Collapse,Descriptions,Form,Input,InputNumber,Popconfirm,Select,Space,Table,Typography} from 'antd';
import {download,Loaded,useLoad} from './common';
import {apiAllowed,pageAllowed} from './subsystems';
import MonitoringLayoutMap from './monitoring-layout-map';
import AftoxTimeseries from './aftox-timeseries';
import s from '../../styles/local-operations.module.css';
const empty=[],noop=()=>{};
export default function AftoxContour({summary,api,user,model,incident,recordId,previousFile,onAttach,disabled=false}:any){
 const [form]=Form.useForm(),[geo,setGeo]=useState<any>(null),[path,setPath]=useState(''),[error,setError]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false),lock=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const base=`/ops/models/${model.id}/aftox-contour`,canRead=apiAllowed(user,'models.read','GET',base);
 const canAttach=onAttach&&recordId&&apiAllowed(user,'manual.write','POST',`/ops/manual/records/${recordId}/attachments`);
 const perform=async(fn)=>{if(lock.current||disabled)return;lock.current=true;setBusy(true);setError('');setNote('');try{await fn();}catch(e:any){if(mounted.current)setError(e.message);}finally{lock.current=false;if(mounted.current)setBusy(false);}};
 const attach=()=>perform(async()=>{
  const blob=await api(path+'&format=kml',{binary:true});if(!mounted.current)return;
  const file=new FormData();file.append('file',blob,'AFTOX原生阈值范围.kml');
  const uploaded=await api(`/ops/manual/records/${recordId}/attachments`,{method:'POST',form:file});
  if(mounted.current){onAttach(uploaded.id);setNote('已选为本步范围文件。点击保存草稿或下一步后保留；原附件继续留存。');}
 });
 const curves=summary.thresholds.filter(t=>t.points.length),points=curves.flatMap(t=>t.points);
 const maxX=Math.max(1,...points.map(p=>p.x)),maxY=Math.max(1,...points.map(p=>p.y));
 // Keep equal metre scales in both directions; this is a source-relative plot.
 const scale=Math.min(620/maxX,240/(2*maxY)),x=v=>70+v*scale,y=v=>155-v*scale;
 const colors=['#00d5ff','#ffd166','#f47fff'];
 return <div>
  <Typography.Title level={4}>核定阈值的原程序范围</Typography.Title>
  <Alert showIcon type="info" message="先核对阈值与平均时间，再比较同一时刻的范围" description="下图使用CONCXY.DAT原生点及左右镜像，连线只用于展示。坐标相对释放源，横轴为下风距离，纵轴为横向距离，两轴采用相同米制比例。站点经纬度不作为事故点。"/>
  <Typography.Paragraph style={{marginTop:12}}>受体高度 {model.input.receptorZ} m；{/ELAPSED TIME SINCE START OF SPILL IS/.test(model.artifact.report)?`事故后 ${model.input.elapsedMinutes} min`:'持续源稳态'}；实际平均时间 {summary.actualAverageMinutes} min。</Typography.Paragraph>
  <Table<any> className={s.compactModelTable} style={{marginTop:12}} size="small" pagination={false} rowKey="requestedThreshold" dataSource={summary.thresholds} columns={[
   {title:'核定阈值',render:(_,t)=>`${t.requestedThreshold} ${t.unit==='ppm'?'ppm':'mg/m³'}`},
   {title:'原报告最远距离',render:(_,t)=>t.status==='computed'?`${t.printedDistance} ${t.printedDistanceUnit}${summary.truncated?'（范围截断）':''}`:t.status==='not-reached'?'原程序：阈值过高，未形成范围':'原程序未继续计算'},
   {title:'原生边界点',render:(_,t)=>t.points.length},
  ]}/>
  {!!points.length&&<svg viewBox="0 0 760 330" role="img" aria-label="AFTOX原生阈值等值线示意" style={{width:'100%',background:'#102d3d',marginTop:12,border:'1px solid #487082'}}>
   <line x1="70" x2="710" y1="155" y2="155" stroke="#b1ccd6"/><line x1="70" x2="70" y1="25" y2="285" stroke="#b1ccd6"/>
   <text x="74" y="18" fill="#d8edf6" fontSize="12">横向距离（m）</text>
   {[0,.5,1].map(t=><g key={t}><text x={x(t*maxX)} y="306" fill="#d8edf6" fontSize="11">{(t*maxX).toPrecision(4)}</text><text x="62" y={y(t*maxY)} textAnchor="end" fill="#d8edf6" fontSize="11">{(t*maxY).toPrecision(3)}</text></g>)}
   {curves.map((t,i)=>{const upper=t.points.map(p=>`${x(p.x)},${y(p.y)}`).join(' '),lower=[...t.points].reverse().map(p=>`${x(p.x)},${y(-p.y)}`).join(' ');return <g key={t.requestedThreshold}>
    {t.closed?<polygon points={upper+' '+lower} fill={colors[i]+'22'} stroke={colors[i]} strokeWidth="2"/>:<><polyline points={upper} fill="none" stroke={colors[i]} strokeWidth="2"/><polyline points={lower} fill="none" stroke={colors[i]} strokeWidth="2"/></>}
    {t.points.map((p,j)=><circle key={j} cx={x(p.x)} cy={y(p.y)} r="3" fill={colors[i]}><title>{t.requestedThreshold} {t.unit==='ppm'?'ppm':'mg/m³'}：下风{p.x}m，半宽{p.y}m</title></circle>)}
    <text x={450} y={25+i*18} fontSize="12" fill={colors[i]}>{t.requestedThreshold} {t.unit==='ppm'?'ppm':'mg/m³'}</text>
   </g>;})}<text x="380" y="325" textAnchor="middle" fill="#d8edf6" fontSize="12">下风距离（m）</text>
  </svg>}
  {summary.truncated&&<Alert showIcon type="warning" message="原程序在100km边界停止绘制；不将边界强行闭合，也不解释为完整影响范围。"/>}
  {summary.thresholds.some(t=>t.status==='not-reported')&&<Alert type="warning" message="原程序在前一个阈值未形成范围后停止，其余阈值保留为未计算；可分别运行核对。"/>}
  <Descriptions style={{marginTop:12}} column={2} title="原程序毒性走廊（单独解读）">
   <Descriptions.Item label="最大长度">{summary.corridor?`${summary.corridor.printedLength} ${summary.corridor.printedUnit}`:'原程序未给出'}</Descriptions.Item>
   {summary.corridor&&<><Descriptions.Item label="原程序最远时刻">{summary.corridor.maximumTime===null?'持续源':`${summary.corridor.maximumTime} min`}</Descriptions.Item><Descriptions.Item label="下风方向及半角">{summary.corridor.downwind}° ± {summary.corridor.halfAngle}°</Descriptions.Item></>}
  </Descriptions>
  <Typography.Paragraph>走廊以最低阈值计算并考虑原程序的风向不确定性，与上图指定时刻边界不同；不能解释为实测概率或法定疏散线。平均时间为原报告的 {summary.actualAverageMinutes} min。</Typography.Paragraph>
  {canRead&&<Collapse style={{marginBottom:12}} items={[{key:'geo',label:'核对源点，在地图查看并导出KML',children:<>
   <Typography.Paragraph>填写实际释放源的WGS84坐标；气象站坐标不自动带入。方向沿用本次计算的风向来向 {model.input.windFrom}°，修改风向须重新计算。</Typography.Paragraph>
   <Form form={form} layout="vertical" disabled={busy||disabled} onValuesChange={()=>{setGeo(null);setPath('');setNote('');}} onFinish={values=>perform(async()=>{const p=base+'?'+new URLSearchParams(Object.entries(values).map(([k,v])=>[k,String(v)])).toString(),result=await api(p);if(mounted.current){setGeo(result);setPath(p);}})}>
    <Space wrap align="start"><Form.Item name="lon" label="释放源经度（WGS84）" rules={[{required:true}]}><InputNumber min={-180} max={180}/></Form.Item><Form.Item name="lat" label="释放源纬度（WGS84）" rules={[{required:true}]}><InputNumber min={-85} max={85}/></Form.Item></Space>
    <Form.Item name="basis" label="源点坐标、阈值范围及适用依据" rules={[{required:true,min:10,max:2000}]}><Input.TextArea rows={2} maxLength={2000}/></Form.Item>
    <Space wrap><Button htmlType="submit" type="primary" loading={busy}>定位原生范围</Button>{incident?.lon!=null&&incident?.lat!=null&&<Button onClick={()=>{form.setFieldsValue({lon:Number(incident.lon),lat:Number(incident.lat)});setGeo(null);setPath('');setNote('');}}>带入本次实训事故坐标后核对</Button>}</Space>
   </Form>
   {error&&<Alert type="error" message={error} style={{marginTop:12}}/>}
   {geo&&<div style={{marginTop:12}}>{geo.features.length?<>
    <MonitoringLayoutMap api={api} focus={geo.sourcePoint} sites={[{...geo.sourcePoint,name:'AFTOX释放源',medium:'',kind:'事故点'}]} points={empty} candidates={empty} selection={empty} circles={empty} lines={empty} features={geo.features} picking={false} onPick={noop} onToggle={noop} mapLabel="AFTOX原生阈值范围地图"
      featureColors={Object.fromEntries(geo.features.map(f=>[f.properties.name,colors[Number(f.properties.data['阈值序号'])-1]]))}
      customLegend={<><span>🔴 AFTOX释放源</span>{summary.thresholds.filter(t=>t.status==='computed').map((t,i)=><span key={i} style={{color:colors[i]}}>{t.requestedThreshold} {t.unit==='ppm'?'ppm':'mg/m³'}</span>)}</>}/>
    <Space wrap style={{marginTop:12}}><Button disabled={busy||disabled} onClick={()=>perform(()=>download(api,path+'&format=kml','AFTOX原生阈值范围.kml'))}>下载原生范围KML</Button><Button disabled={busy||disabled} onClick={()=>perform(()=>download(api,path,'AFTOX范围定位复核.json'))}>下载定位依据JSON</Button>
     {canAttach&&(previousFile?<Popconfirm title="将AFTOX范围选为本步范围文件？原文件仍保留在附件中。" onConfirm={attach}><Button disabled={busy||disabled}>选为本步范围文件</Button></Popconfirm>:<Button disabled={busy||disabled} loading={busy} onClick={attach}>选为本步范围文件</Button>)}
    </Space>
    <Typography.Paragraph>文件保留模型编号、阈值、平均时间、时刻、坐标与依据及原文件哈希，可导入一张图或用于实训。{canAttach?'选为本步范围文件后，还须保存草稿或进入下一步。':'坐标与依据未另行保存，离开前请下载。'}</Typography.Paragraph>
   </>:<Alert type="info" message="原程序未形成可定位的边界；保留原始结果，不生成虚构范围。"/>}</div>}
   {note&&<Alert showIcon type="success" message={note} style={{marginTop:12}}/>}
  </>} ]}/>}
  <Collapse items={[{key:'points',label:'逐点核对原生边界坐标',children:summary.thresholds.map(t=><div key={t.requestedThreshold}><Typography.Text strong>{t.requestedThreshold} {t.unit==='ppm'?'ppm':'mg/m³'}</Typography.Text><Table className={s.compactModelTable} size="small" pagination={{pageSize:10}} rowKey={(_,i)=>String(i)} dataSource={t.points} columns={[{title:'下风距离（m）',dataIndex:'x'},{title:'半宽（m）',dataIndex:'y'},{title:'中轴浓度（原单位）',render:(_,p)=>p.peak??'原程序未报告'}]}/></div>)}]}/>
 </div>;
}

export function AftoxReferenceContour({api,user,modelIds=[],eventId,onCalculate,...props}:any){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState('');
 const listPath=`/ops/models${eventId?'?eventId='+eventId:''}`,canList=apiAllowed(user,'models.read','GET',listPath);
 const state=useLoad(api,open&&canList?listPath:null);
 const list=(state.data||[]).filter(r=>modelIds.includes(r.id)&&r.modelType==='aftox-native');
 const model=list.find(r=>r.id===selected)||list[0];
 return <Card size="small" title="引用AFTOX原程序范围作为实训成果" style={{marginTop:16}}>
  <Typography.Paragraph>选择本步引用的原程序计算 → 核对高度、时刻和阈值 → 定位释放源 → 选为本步范围文件 → 保存本步。</Typography.Paragraph>
  <Space wrap><Button disabled={props.disabled||!canList} onClick={()=>setOpen(v=>!v)}>{open?'收起AFTOX范围工具':'打开AFTOX范围工具'}</Button>
   {onCalculate&&pageAllowed(user,'models')&&<Button disabled={props.disabled} onClick={onCalculate}>打开AFTOX原程序计算</Button>}
   {open&&list.length>1&&<Select aria-label="实训AFTOX范围计算记录" style={{width:300,maxWidth:'100%'}} value={model?.id} options={list.map(r=>({value:r.id,label:r.name+(r.summary?.kind==='contours'?' · 阈值范围':r.summary?.kind==='timeseries'?' · 时间序列':' · 浓度结果')}))} onChange={setSelected}/>}
  </Space>
  {!canList&&<Alert type="info" message="打开工具需获得模型记录列表读取权限。"/>}
  {open&&<Loaded state={state}>{()=>!model?<Alert style={{marginTop:12}} type="info" message="未找到可访问的AFTOX原程序记录，请先选择本步模型引用。"/>:model.summary?.kind==='timeseries'?<><Alert style={{marginTop:12}} type="info" message="这条记录为关心点时间序列，不包含平面范围文件。"/><AftoxTimeseries key={model.id} model={model}/></>:model.summary?.kind!=='contours'?<Alert style={{marginTop:12}} type="info" message="这条记录只有点浓度或最大浓度，没有原生阈值范围。" description="前往污染物扩散推演的AFTOX原程序页，复制参数并选择核定阈值范围，保存后返回本步选择新记录。原浓度记录继续保留。"/>:<AftoxContour key={model.id} api={api} user={user} model={model} summary={model.summary} {...props}/>}</Loaded>}
 </Card>;
}
