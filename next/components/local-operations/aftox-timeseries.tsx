import {useState} from 'react';
import {Alert,Collapse,Descriptions,Select,Table,Typography} from 'antd';
import s from '../../styles/local-operations.module.css';
export default function AftoxTimeseries({model}:any){
 const [unit,setUnit]=useState('mgM3'),[sample,setSample]=useState(0),summary=model.summary,points=summary.points;
 const valid=points.filter(p=>p[unit]!==null),highest=Math.max(0,...valid.map(p=>p[unit])),max=highest>0?highest:1,start=points[0].minutes,end=points.at(-1).minutes;
 const x=v=>70+(v-start)/(end-start)*620,y=v=>250-v/max*200,peak=summary.sampledPeak;
 return <div>
  <Typography.Title level={4}>固定关心点的离散时间序列</Typography.Title>
  <Alert type="info" showIcon message="每个圆点对应一次原DOS指定点求解" description="共同输入与气象保持不变，横轴为事故开始后的分钟数。连线仅辅助读图，不补算中间时刻。定性可忽略的值保留为空并断开连线。"/>
  <Descriptions column={2} style={{marginTop:12}}>
   <Descriptions.Item label="下风/横向/受体高度">{model.input.receptorX} / {model.input.receptorY} / {model.input.receptorZ} m</Descriptions.Item>
   <Descriptions.Item label="离散时刻数">{points.length}</Descriptions.Item>
   <Descriptions.Item label="采样峰值">{peak?`${peak.mgM3} mg/m³，事故后${peak.minutes} min`:'原程序没有数值结果'}</Descriptions.Item>
  </Descriptions>
  <Typography.Paragraph>采样峰值仅在已计算时刻中取最大。要核对峰值附近变化，请复制参数并在相邻时段增加采样点；它不自动给出真实达峰时刻、暴露剂量或伤害概率。</Typography.Paragraph>
  <Select aria-label="时间序列浓度单位" value={unit} onChange={setUnit} style={{width:180}} options={[{value:'mgM3',label:'质量浓度 mg/m³'},{value:'ppm',label:'体积浓度 ppm'}]}/>
  {valid.length?<svg viewBox="0 0 760 320" role="img" aria-label="AFTOX关心点离散浓度时间曲线" style={{width:'100%',marginTop:12,background:'#102d3d',border:'1px solid #487082'}}>
   <line x1="70" x2="710" y1="250" y2="250" stroke="#a9c8d5"/><line x1="70" x2="70" y1="35" y2="250" stroke="#a9c8d5"/>
   {[0,.5,1].map(t=><g key={t}><text x="62" y={y(t*max)+4} textAnchor="end" fill="#d8edf6" fontSize="11">{(t*max).toPrecision(4)}</text><text x={x(start+(end-start)*t)} y="272" fill="#d8edf6" fontSize="11" textAnchor="middle">{(start+(end-start)*t).toPrecision(4)}</text></g>)}
   {points.map((p,i)=>{const previous=points[i-1];return p[unit]===null?null:<g key={p.minutes}>{previous&&previous[unit]!==null&&<line x1={x(previous.minutes)} x2={x(p.minutes)} y1={y(previous[unit])} y2={y(p[unit])} stroke="#00d5ff" strokeWidth="2"/>}<circle cx={x(p.minutes)} cy={y(p[unit])} r="4" fill="#00d5ff"><title>{p.minutes} min：{p[unit]} {unit==='ppm'?'ppm':'mg/m³'}</title></circle></g>;})}
   <text x="70" y="20" fill="#d8edf6" fontSize="12">浓度（{unit==='ppm'?'ppm':'mg/m³'}）</text><text x="380" y="306" textAnchor="middle" fill="#d8edf6" fontSize="12">事故开始后时刻（min）</text>
  </svg>:<Alert style={{marginTop:12}} type="info" message="该单位没有原程序数值，保留缺失状态，不自行换算或补零。"/>}
  <Table<any> style={{marginTop:12}} className={s.compactModelTable} size="small" rowKey="minutes" pagination={false} dataSource={points} columns={[
   {title:'事故后(min)',dataIndex:'minutes'},{title:'ppm',render:(_,p)=>p.ppm??'未报告'},{title:'mg/m³',render:(_,p)=>p.mgM3??'未报告'},
   {title:'实际平均(min)',dataIndex:'actualAverageMinutes'},{title:'口径',render:(_,p)=>p.negligible?'定性可忽略':'原报告数值'},
  ]}/>
  <Collapse style={{marginTop:12}} items={[{key:'raw',label:'逐时复核原报告与哈希',children:<>
   <Select aria-label="复核时间序列原报告时刻" value={sample} onChange={setSample} options={points.map((p,i)=>({value:i,label:`事故后 ${p.minutes} min`}))} style={{width:240,maxWidth:'100%'}}/>
   <Typography.Paragraph copyable style={{marginTop:12}}>报告SHA-256：{model.runs[sample].artifact.reportSha256}</Typography.Paragraph>
   <Typography.Paragraph copyable>输入SHA-256：{model.runs[sample].artifact.inputSha256}</Typography.Paragraph>
   <pre style={{whiteSpace:'pre-wrap',maxHeight:450,overflow:'auto'}}>{model.runs[sample].artifact.report}</pre>
  </>} ]}/>
 </div>;
}
