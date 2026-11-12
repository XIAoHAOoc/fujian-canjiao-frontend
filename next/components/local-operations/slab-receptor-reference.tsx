import {Alert,Button,Card,Space,Typography} from 'antd';
import {Loaded,useLoad} from './common';
import {apiAllowed} from './subsystems';
import {SlabReceptorResult} from './slab-receptor';

export default function SlabReceptorReference({api,user,modelIds=[],eventId,onCalculate,disabled}:any){
 const path=`/ops/models${eventId?'?eventId='+eventId:''}`;
 const canRead=apiAllowed(user,'models.read','GET',path);
 const state=useLoad(api,modelIds.length&&canRead?path:null);
 return <Card size="small" title="关心点结果引用与核对" style={{margin:'16px 0'}} extra={<Button disabled={disabled} onClick={onCalculate}>打开 SLAB 关心点工具</Button>}>
  <p>在 SLAB 实验室打开已保存的原求解记录，复算并保存关心点，再返回本步选择引用。逐项核对位置、气象组、时间分段、缺失样本和本阶段适用依据。</p>
  <Alert type="info" showIcon message="关心点引用与范围文件分别核对" description="这里引用原参数公式后处理，来源原文件随结果保留。它不能代替 SLAB 原生求解记录或阈值范围，也不能由采样峰值直接确定疏散距离、超标时长或伤害概率。"/>
  {!modelIds.length?<Typography.Paragraph type="secondary" style={{marginTop:12}}>尚未引用关心点。此项可选；选择后须填写上方的复核与采用理由。</Typography.Paragraph>:
   !canRead?<Alert type="warning" message="当前账号没有模型记录读取权限，无法显示引用详情。"/>:
   <Loaded state={state}>{records=><Space direction="vertical" style={{width:'100%'}}>{modelIds.map(id=>{
    const r=records.find(r=>r.id===id&&r.modelType==='slab-receptor');
    return r?<SlabReceptorResult key={id} api={api} user={user} result={r}/>:<Alert key={id} type="warning" message="引用的关心点结果当前不可读取，请核对事件范围和权限。"/>;
   })}</Space>}</Loaded>}
 </Card>;
}
