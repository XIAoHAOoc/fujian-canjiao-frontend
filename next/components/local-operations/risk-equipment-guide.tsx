import {useState} from 'react';
import {Alert,Button,Card,Select,Space} from 'antd';

const equipment = {
 'ambient-liquid': {
  label: '常温常压液体容器',
  guide: '先核实液位、裂口和液体是否保持单相。形成液池后，按蒸发阶段另行估算入空气的速率。',
  action: '填写非闪蒸液体泄漏参数',
  model: 'liquid-leak',
 },
 'pressurized-gas': {
  label: '压力气体容器',
  guide: '若释放物为单相理想气体，使用容器与环境绝压判断临界流，再估算泄漏速率。',
  action: '填写理想气体泄漏参数',
  model: 'gas-leak',
 },
 'refrigerated-liquid': {
  label: '低温液化气容器',
  guide: '先比较储存温度与释放压力下的沸点。有过热且液体泄漏速率已核定时，可估算闪蒸。已形成低温液池且早期蒸发由地面导热主导时，可单独估算液池热量蒸发。',
  action: '填写过热液体闪蒸参数',
  model: 'flash-evaporation',
 },
 'pressurized-liquid': {
  label: '压力液化气容器',
  guide: '先核定泄漏相态和液体泄漏速率。释放后存在部分闪蒸时，可估算蒸气份额。两相泄漏与液滴夹带需单独分析。',
  action: '填写过热液体闪蒸参数',
  model: 'flash-evaporation',
 },
};

export const equipmentGuideUrl='https://help.ihamodel.com/docs/环安风险评价模型计算在线平台简要说明/';

export default function RiskEquipmentGuide({disabled,onStart}:{
 disabled:boolean;
 onStart:(model:string,label:string)=>void;
}){
 const [selection,setSelection]=useState<keyof typeof equipment>();
 const device=selection&&equipment[selection];
 return <Card size="small" title="按风险设备选择源项工具">
  <p>根据储存条件和相态选择设备，再填写对应的源项参数。已有经核定的入空气源强时，可直接填写模型筛选参数。</p>
  <Space wrap>
   <Select aria-label="风险设备类型" placeholder="选择风险设备类型" value={selection} onChange={setSelection}
    style={{width:250,maxWidth:'100%'}} options={Object.entries(equipment).map(([value,item])=>({value,label:item.label}))}/>
   {device&&<Button type="primary" disabled={disabled} onClick={()=>onStart(device.model,device.label)}>{device.action}</Button>}
   {(selection==='refrigerated-liquid'||selection==='pressurized-liquid')&&<Button disabled={disabled} onClick={()=>onStart('pool-heat-evaporation',device.label)}>填写液池热量蒸发参数</Button>}
   {device&&<Button disabled={disabled} onClick={()=>onStart('richardson',device.label)}>使用已核定源强开展筛选</Button>}
  </Space>
  {device&&<Alert type="info" style={{marginTop:12}} message={device.guide}/>}
  <p style={{marginTop:10,marginBottom:0}}><a href={equipmentGuideUrl} target="_blank" rel="noreferrer">参考环安平台的设备分类与操作顺序</a></p>
 </Card>;
}
