import { useMemo, useState } from 'react';
import { Alert, Button, Card, Checkbox, Input, Select, Tag } from 'antd';
import { PoweroffOutlined, ReadOutlined } from '@ant-design/icons';
import type { ObservationEvidence, MonitoringBaseline, ReferencePoint } from './lab-monitoring-reference';
import type { Entry, Series } from './monitoring-explorer';
import { stamp } from './common';
import s from '../../styles/monitoring-reader.module.css';

const engine=require('../../../local/monitoring-reader.cjs');
type Props={records:ObservationEvidence[],baselines:MonitoringBaseline[],points:ReferencePoint[],
  phaseName:string,version:number,embedded?:boolean,onUse?:(id:string,version:number)=>void};
type State={powered:boolean,selectedKey:string|null,displayToken:string|null};
type Draft={value:string,unit:string,metadata:boolean};
type Check={status:string,valueMatch:boolean,unitMatch:boolean,metadata:boolean,complete:boolean};
type Receipt={key:string,token:string,id:string,version:number,kind:Entry['kind'],point:string,parameter:string,unit:string,
  value:number,measuredAt:string,source:string,phase:Entry['phase'],configVersion:number|null};
type Projection={series:Series[],entries:Entry[],excluded:number};
const blank=():Draft=>({value:'',unit:'',metadata:false});
const phaseNames={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const phaseLabel=(entry:Entry|Receipt,phaseName:string,version:number)=>entry.kind==='current'
  ? phaseName+' · 配置 v'+version : (entry.phase?phaseNames[entry.phase]:'较早阶段')+' · 配置 v'+entry.configVersion;
const coords=(lon:number|null,lat:number|null)=>lon==null||lat==null?'未记录':lon+'°, '+lat+'°';
const preferred=(group:Series|undefined)=>group?.entries.filter(item=>item.kind==='current').at(-1);

export function ReaderDevice({state,entry,onPower,onRead}:{state:State,entry:Entry|undefined,onPower:()=>void,onRead:()=>void}) {
  const displayed=engine.isReading(state,entry);
  return <section className={s.device} aria-label="虚拟教学读数台">
    <div className={s.deviceTop}><span>环境监测 · 教学读数台</span><span className={s.deviceStatus}>
      <span className={state.powered?s.ledOn:s.ledOff}/>{state.powered?'已开启':'已关闭'}</span></div>
    <div className={s.display} aria-live="polite">
      <span className={s.displayLabel}>{displayed?entry?.parameter:state.powered?'待读取已开放记录':'读数台未开启'}</span>
      <div className={s.readout}><strong>{displayed?String(entry?.value):'—'}</strong>{displayed&&<span>{entry?.unit}</span>}</div>
      <span className={s.displayLabel}>{displayed?'原始历史读数 · 非实时检测':'原始读数尚未加载'}</span>
    </div>
    <div className={s.deviceControls}>
      <Button icon={<PoweroffOutlined/>} onClick={onPower}>{state.powered?'关闭读数台':'开启读数台'}</Button>
      <Button type="primary" icon={<ReadOutlined/>} disabled={!state.powered||!entry} onClick={onRead}>读取历史记录</Button>
    </div>
  </section>;
}

export function ReaderWorkspace({records,baselines,points,phaseName,version,onUse,projection}:{projection:Projection}&Props) {
  const [groupId,setGroupId]=useState<string|undefined>(()=>projection.series[0]?.id);
  const [state,setState]=useState<State>(()=>engine.select(engine.fresh(),preferred(projection.series[0])?.key,projection.entries));
  const [draft,setDraft]=useState<Draft>(blank);
  const [check,setCheck]=useState<Check|null>(null);
  const [log,setLog]=useState<Receipt[]>([]);
  const group=projection.series.find(item=>item.id===groupId);
  const entry=group?.entries.find(item=>item.key===state.selectedKey);
  const displayed=engine.isReading(state,entry);
  const receipts:Receipt[]=engine.validReceipts(log,projection.entries);
  const reference=entry?engine.reference(entry,points):null;
  const resetDraft=()=>{setDraft(blank());setCheck(null);};
  const pick=(id:string,key?:string)=>{
    const next=projection.series.find(item=>item.id===id);
    setGroupId(next?.id);setState(previous=>engine.select(previous,key??preferred(next)?.key,projection.entries));resetDraft();
  };
  const update=(patch:Partial<Draft>)=>{setDraft(previous=>({...previous,...patch}));setCheck(null);};
  if(!projection.entries.length)return <Alert type="info" message="暂无可读取的已开放有效记录" description="不生成模拟检测值。可返回实验浏览已开放的其他资料。"/>;
  return <div className={s.workspace}>
    <div className={s.selectors}>
      <label><span>监测点位 / 项目</span><Select aria-label="监测点位及项目" value={group?.id} placeholder="选择监测点位及项目"
        options={projection.series.map(item=>({value:item.id,label:item.point+' · '+item.parameter+'（'+item.unit+'）'+(item.pointId?' · '+item.pointId:' · 未记录点位标识')}))}
        onChange={id=>pick(id)}/></label>
      <label><span>采样记录</span><Select aria-label="采样记录" value={entry?.key} disabled={!group} placeholder="选择采样记录"
        options={(group?.entries??[]).map(item=>({value:item.key,label:phaseLabel(item,phaseName,version)+' · '+stamp(item.measuredAt)+' · 记录 v'+item.version+' · '+item.id}))}
        onChange={key=>group&&pick(group.id,key)}/></label>
    </div>
    <div className={s.columns}>
      <ReaderDevice state={state} entry={entry} onPower={()=>{setState(engine.power);resetDraft();}}
        onRead={()=>{setState(previous=>engine.read(previous,entry));resetDraft();}}/>
      <section className={s.metadata} aria-label="原始采样资料">
        <h4>原始采样资料</h4>
        {entry?<dl>
          <dt>记录</dt><dd>{phaseLabel(entry,phaseName,version)} · 记录 v{entry.version}</dd>
          <dt>点位</dt><dd>{entry.point} · {entry.pointId??'未记录标识'}</dd>
          <dt>采样时间</dt><dd title={entry.measuredAt}>{stamp(entry.measuredAt)}</dd>
          <dt>原始来源</dt><dd>{entry.source}</dd>
          <dt>采样坐标</dt><dd>{coords(entry.lon,entry.lat)}</dd>
        </dl>:<p>请选择一条已开放记录。</p>}
        {entry&&<div className={s.reference}>
          <strong>发布时的参考布点</strong>
          {reference?<><p>{reference.name} · {reference.method??'未记录参考方法'} · {reference.frequencyMinutes==null?'未记录参考频次':'每 '+reference.frequencyMinutes+' 分钟'}</p>
            <p>参考坐标：{coords(reference.lon,reference.lat)}。{reference.position==='different'?'与实际采样坐标不同。':reference.position==='unknown'?'坐标不完整，无法核对。':'与记录坐标一致。'}</p></>:<p>没有唯一且同项目、同单位的参考布点，不推断采样方法。</p>}
          <small>参考方法和频次不代表此记录实际执行的检测规程。</small>
        </div>}
      </section>
    </div>
    <section className={s.recordForm} aria-label="读数记录核对">
      <h4>记录与核对</h4>
      <div className={s.selectors}>
        <label><span>原始读数</span><Input aria-label="填写原始读数" value={displayed?draft.value:''} disabled={!displayed}
          maxLength={120} placeholder="按显示值填写" onChange={event=>update({value:event.target.value})}/></label>
        <label><span>原始单位</span><Input aria-label="填写原始单位" value={displayed?draft.unit:''} disabled={!displayed}
          maxLength={220} placeholder="按原单位填写，不换算" onChange={event=>update({unit:event.target.value})}/></label>
      </div>
      <Checkbox checked={displayed&&draft.metadata} disabled={!displayed} onChange={event=>update({metadata:event.target.checked})}>已核对原采样时间与数据来源</Checkbox>
      <div className={s.actions}>
        <Button type="primary" disabled={!displayed} onClick={()=>{
          const result:Check=engine.verify(state,entry,draft);setCheck(result);
          setLog(previous=>engine.collect(previous,state,entry,draft,projection.entries));
        }}>核对并收录</Button>
        {onUse&&entry&&engine.canUse(entry,state,receipts,records,projection.entries)&&<Button onClick={()=>onUse(entry.id,entry.version)}>选用此记录填写实验</Button>}
      </div>
      {displayed&&check&&<div role="status" className={s.feedback}>
        <Tag color={check.valueMatch?'green':'orange'}>{check.valueMatch?'读数一致':'请核对数值'}</Tag>
        <Tag color={check.unitMatch?'green':'orange'}>{check.unitMatch?'单位一致':'请核对单位'}</Tag>
        <Tag color={check.metadata?'green':'orange'}>{check.metadata?'时间与来源已核对':'尚未确认时间与来源'}</Tag>
        {check.complete&&<span>已收录原始记录。{entry?.kind==='baseline'?'较早阶段记录仅用于对照。':''}</span>}
      </div>}
      {displayed&&check?.complete&&onUse&&entry?.kind==='current'&&!engine.canUse(entry,state,receipts,records,projection.entries)&&
        <p className={s.note}>本记录无法唯一对应本阶段正式记录，不能直接选用。</p>}
    </section>
    <section className={s.receipts} aria-label="本次练习记录">
      <div className={s.receiptHeader}><h4>本次练习记录 ({receipts.length}/{engine.MAX_RECEIPTS})</h4>
        <Button size="small" disabled={!log.length} onClick={()=>{setLog([]);setCheck(null);}}>清空本次练习记录</Button></div>
      <p className={s.note}>仅本页保留，不是新采样或实验提交，不计分。重复核对不重复收录。</p>
      {receipts.length?<ul>{[...receipts].reverse().map(item=><li key={item.key}>
        <div><strong>{item.point} · {item.parameter}　{String(item.value)} {item.unit}</strong>
          <p>{phaseLabel(item,phaseName,version)} · 记录 v{item.version} · {stamp(item.measuredAt)} · {item.source}</p></div>
        <Button size="small" onClick={()=>{const parent=projection.series.find(series=>series.entries.some(record=>record.key===item.key));if(parent)pick(parent.id,item.key);}}>回看记录</Button>
      </li>)}</ul>:<p className={s.note}>尚未收录。开启读数台，读取并核对一条记录。</p>}
    </section>
  </div>;
}

export default function MonitoringReader(props:Props) {
  const [expanded,setExpanded]=useState(false);
  const [opened,setOpened]=useState(false);
  const projection:Projection=useMemo(()=>engine.project(props.records,props.baselines),[props.records,props.baselines]);
  const body=<>
    <p className={s.note}>使用本阶段已开放的原始教学记录及兼容的历史对照：{projection.entries.length} 条可读记录。不是实时检测，不模拟具体仪器或校准。</p>
    {projection.excluded>0&&<p className={s.note}>已排除 {projection.excluded} 条无效或冲突记录。</p>}
    <div hidden={!(props.embedded||expanded)}>{props.embedded||opened?<ReaderWorkspace {...props} projection={projection}/>:null}</div>
  </>;
  return props.embedded?<div>{body}</div>:<Card size="small" title="虚拟监测读数练习" className={s.card} extra={<Button size="small" aria-expanded={expanded} onClick={()=>{setOpened(true);setExpanded(v=>!v);}}>{expanded?'收起读数台':'打开读数台'}</Button>}>{body}</Card>;
}
