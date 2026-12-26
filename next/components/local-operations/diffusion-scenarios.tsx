import {useState} from 'react';
import {Alert, Button, Card, Descriptions, Modal, Select, Space} from 'antd';
import reference from '../../../local/diffusion-scenarios.json';
import maps from '../../../local/diffusion-scenario-maps.json';
import MonitoringLayoutMap from './monitoring-layout-map';

const historicalCases=reference.items.filter(item=>maps.items.some(map=>map.id===item.id));
const empty=[];
const noop=()=>{};
export default function DiffusionScenarios({api,onStart}:{api:any;onStart:(id:string,title:string)=>void}){
 const [id,setId]=useState(historicalCases[0].id),[open,setOpen]=useState(false);
 const item=historicalCases.find(item=>item.id===id);
 const map=maps.items.find(map=>map.id===id);
 const [lon,lat]=item.location.split(',').map(Number);
 return <Card title="从原案例背景资料开始">
  <p>先阅读事故资料，再建立个人或事件实训。创建后逐步核对初期内容，并填写中期、后期的变化和建议。</p>
  <Space wrap>
   <Select aria-label="原版扩散演示情景" value={id} onChange={setId} style={{width:'min(460px,70vw)'}}
    options={historicalCases.map(item=>({value:item.id,label:item.name}))}/>
   <Button onClick={()=>setOpen(true)}>查看情景资料</Button>
   <Button type="primary" onClick={()=>onStart(item.id,item.name)}>用此情景新建实训</Button>
  </Space>
  <small style={{display:'block',marginTop:12}}>资料取自原前端内置演示。创建时保留来源，原记录中的物性、单位和源强请由教师复核。</small>
  <Modal title={item.name} open={open} width={850} footer={<Button onClick={()=>setOpen(false)}>关闭资料</Button>}
   onCancel={()=>setOpen(false)} bodyStyle={{maxHeight:'70vh',overflowY:'auto'}}>
   <Alert style={{marginBottom:16}} type="warning" message="历史示意资料，不是本次模型计算结果；其中圆圈不作为实际扩散范围。"/>
   <p>图层按 PAC 标注与本情景结果匹配。原图层参考点和事故坐标各自保留，请核对两者位置。</p>
   {open&&<MonitoringLayoutMap api={api} focus={{lon,lat}}
    sites={[{lon,lat,name:'情景事故坐标',medium:'',kind:'事故点'}]} features={map.features as any}
    points={empty} candidates={empty} selection={empty} circles={empty} lines={empty}
    picking={false} onPick={noop} onToggle={noop} mapLabel="历史示意图层（非模型计算）"
    customLegend={<><span>🔴 情景事故坐标</span><span>🔵 历史资料图层（非计算）</span></>}/>}
   <p>共 {map.features.length} 个原始标注。创建实训时同时生成可保存的 KML 范围附件。</p>
   <Descriptions bordered column={1} size="small">
    {[['污染物',item.monName],['事故点位',item.location],['发生时间',item.date],['规模',item.scale],
      ['采用模型',item.modelType],['风险源',item.risk],['泄漏情景',item.scene],['物质性质',item.material],
      ['环境参数',item.environmental],['泄漏参数',item.leakage],['原演示结果',item.modelResult],
      ['资料来源',reference.source]].map(([label,value])=><Descriptions.Item key={label} label={label}>{value}</Descriptions.Item>)}
   </Descriptions>
  </Modal>
 </Card>;
}
