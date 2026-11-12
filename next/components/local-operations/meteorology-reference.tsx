import {Alert,Button,Card,Descriptions,Space,Table,Typography} from 'antd';
import {attempt,download,Loaded,useLoad} from './common';
import {apiAllowed} from './subsystems';
const fmt=(v:any)=>v===null?'缺失':typeof v==='number'?Number(v.toPrecision(7)).toString():String(v);

export default function MeteorologyReference({api,user,modelIds=[],eventId,onPrepare,disabled}:any){
 const state=useLoad(api,modelIds.length?`/ops/models${eventId?'?eventId='+eventId:''}`:null);
 return <Card size="small" title="气象资料引用与核对" style={{marginBottom:16}} extra={<Button disabled={disabled} onClick={onPrepare}>打开气象准备</Button>}>
  <p>先保存气象统计，再在上方选择引用。核对站点、年份、缺测与稳定度依据，并填写本阶段采用哪组条件及理由；选择记录不会自动代填扩散模型。</p>
  {!modelIds.length?<Typography.Text type="secondary">本步骤尚未引用本地气象统计。也可在参数和来源中记录经核定的外部资料。</Typography.Text>:
   <Loaded state={state}>{records=><Space direction="vertical" style={{width:'100%'}}>{modelIds.map(id=>{
    const r=records.find(r=>r.id===id&&r.modelType==='meteorology-summary');
    if(!r)return <Alert key={id} type="warning" message="引用统计当前不可读取，请核对事件范围及读取权限。"/>;
    return <Card key={id} size="small" title={r.name}>
     <Descriptions column={1} size="small"><Descriptions.Item label="站点与年份">{r.input.station} · {r.input.year}</Descriptions.Item><Descriptions.Item label="已有/全年小时">{r.coverage.actualHours}/{r.coverage.expectedHours}；缺少{r.coverage.missingHours}小时</Descriptions.Item><Descriptions.Item label="时间依据">{r.input.timeBasis}</Descriptions.Item><Descriptions.Item label="静风规则">风速 &lt; {r.input.calmThreshold} m/s</Descriptions.Item></Descriptions>
     {r.warnings.map((w,i)=><Alert key={i} type="warning" showIcon message={w} style={{margin:'8px 0'}}/>)}
     <Typography.Paragraph strong>最高频率稳定度：{r.dominant.join('、')}{r.dominant.length>1?'（并列，须分别论证）':''}</Typography.Paragraph>
     <Table<any> size="small" pagination={false} rowKey="stability" scroll={{x:660}} dataSource={r.groups.filter(g=>r.dominant.includes(g.stability))} columns={[
      {title:'稳定度',dataIndex:'stability'},{title:'频率(%)',dataIndex:'frequency',render:fmt},{title:'非静风均风(m/s)',dataIndex:'meanNonCalmWind',render:fmt},
      {title:'最高日均温(℃)',dataIndex:'maxDailyMeanTemperature',render:fmt},{title:'平均湿度(%)',dataIndex:'meanHumidity',render:fmt}
     ]}/>
     <p style={{marginTop:12}}>这是已有样本的统计。资料引用和完成步骤不代表教师已核定适用性；最不利气象条件与本统计分别论证。</p>
     <Space wrap><Button disabled={!apiAllowed(user,'models.read','GET',`/ops/models/${r.id}/export`)} onClick={()=>attempt(()=>download(api,`/ops/models/${r.id}/export`,'引用气象完整统计.xlsx'))}>下载逐时与逐日明细</Button><Button disabled={!apiAllowed(user,'models.read','GET',`/ops/models/${r.id}/artifacts.zip`)} onClick={()=>attempt(()=>download(api,`/ops/models/${r.id}/artifacts.zip`,'引用气象原始资料.zip'))}>下载原始CSV</Button></Space>
     <p style={{overflowWrap:'anywhere',marginTop:12}}>记录：{r.id}；版本：{r.version}<br/>原CSV SHA-256：{r.sourceSha256}</p>
    </Card>;
   })}</Space>}</Loaded>}
 </Card>;
}
