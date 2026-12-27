import {useEffect,useMemo,useState} from 'react';
import {Alert,Button,Select} from 'antd';
import type {ObservationEvidence} from './lab-monitoring-reference';
import type {Entry} from './monitoring-explorer';
import {stamp} from './common';
import s from '../../styles/monitoring-multipoint.module.css';

const engine=require('../../../local/monitoring-multipoint.cjs');
const monitoring=require('../../../local/monitoring-explorer.cjs');
type Point={id:string;name:string;entries:Entry[]};
type Group={id:string;parameter:string;unit:string;points:Point[]};
type Ref={key:string;token:string}|null;
type Comparison={kind:string;delta?:number;unit?:string};
const symbols=['●','■','▲','◆'];
const fmt=(number:number)=>Number(number.toPrecision(7)).toLocaleString('zh-CN',{maximumSignificantDigits:7,useGrouping:false});
const entryLabel=(entry:Entry)=>entry.point+' · '+entry.measuredAt+' · '+String(entry.value)+' '+entry.unit+' · '+entry.id+' v'+entry.version;
const messages:Record<string,string>={
  incomplete:'请选择两条原始采样记录，分别作为 A 与 B。',
  'same-point':'请选择不同稳定点位标识、不同原始记录的采样值。',
  'different-series':'监测项目或原始单位不一致，仅分别查看。',
  'different-time':'实际采样时刻不同，仅分别查看，不计算空间读数差。',
  position:'原始坐标缺失或相同，不能确认是两个不同采样位置。',
  unavailable:'原始数值差超出可表示范围，仅分别查看。'
};
function Sample({entry,label,onLocate}:{entry:Entry|null;label:string;onLocate:(key:string)=>void}){
  return <article className={s.sample}>
    <h5>{label}{entry?' · '+entry.point:''}</h5>
    {entry?<><strong className={s.value}>{String(entry.value)} {entry.unit}</strong>
      <dl><dt>点位标识</dt><dd>{entry.pointId}</dd><dt>采样时间</dt><dd>{entry.measuredAt}</dd>
        <dt>原始坐标</dt><dd>{entry.lon===null||entry.lat===null?'未记录':entry.lon+'°，'+entry.lat+'°'}</dd>
        <dt>记录</dt><dd>{entry.id} · v{entry.version}</dd><dt>来源</dt><dd>{entry.source}</dd>
      </dl><Button size="small" onClick={()=>onLocate(entry.key)}>在原点位图与时间图查看</Button></>:<p className={s.note}>尚未选择有效记录</p>}
  </article>;
}

function Workspace({group,onLocate}:{group:Group;onLocate:(key:string)=>void}){
  const [ids,setIds]=useState<string[]>([]);
  const [focus,setFocus]=useState<Ref>(null),[aRef,setA]=useState<Ref>(null),[bRef,setB]=useState<Ref>(null);
  const points:Point[]=useMemo(()=>engine.selected(group,ids),[group,ids]);
  const entries=useMemo(()=>points.flatMap(point=>point.entries),[points]);
  const focused:Entry|null=engine.resolve(entries,focus),a:Entry|null=engine.resolve(entries,aRef),b:Entry|null=engine.resolve(entries,bRef);
  // Invalid or removed originals cannot silently reappear or be used for comparison.
  useEffect(()=>{
    setIds(previous=>{
      const valid:string[]=engine.selected(group,previous).map((point:Point)=>point.id);
      return valid.length===previous.length&&valid.every((id,i)=>id===previous[i])?previous:valid;
    });
    setFocus(previous=>engine.resolve(entries,previous)?previous:null);
    setA(previous=>engine.resolve(entries,previous)?previous:null);
    setB(previous=>engine.resolve(entries,previous)?previous:null);
  },[group,entries]);
  const chart=useMemo(()=>monitoring.plot(entries),[entries]);
  const plotted=useMemo(()=>new Map<string,{x:number;y:number}>((chart?.points??[]).map((item:any)=>[item.key,item])),[chart]);
  const result:Comparison=engine.compare(a,b);
  const options=entries.map(entry=>({value:entry.key,label:entryLabel(entry)}));
  const pick=(key:string|undefined,set:(value:Ref)=>void)=>{
    const chosen=entries.find(entry=>entry.key===key);
    set(engine.ref(chosen));
  };
  return <>
    <div className={s.pointList} role="group" aria-label="叠加监测点（最多四个）">
      {group.points.map(point=>{
        const index=points.findIndex(item=>item.id===point.id),checked=index>=0;
        return <button key={point.id} type="button" aria-pressed={checked} className={s.pointChoice}
          disabled={!checked&&points.length>=engine.MAX_POINTS} onClick={()=>setIds(previous=>engine.toggle(group,previous,point.id))}>
          <span className={s.symbol} data-index={checked?index:undefined}>{checked?symbols[index]:'○'}</span>
          <span><strong>{point.name}</strong><small>{point.id} · {point.entries.length} 条记录</small></span>
        </button>;
      })}
    </div>
    <p className={s.note}>已选 {points.length}/{engine.MAX_POINTS} 个点位。所有散点共享实际采样时间轴和原始数值轴；取消选择后对应记录不会继续用于对照。</p>
    {chart&&<div className={s.chartCard}>
      <div className={s.chartHead}><strong>{group.parameter}（{group.unit}）</strong><span>{entries.length} 条本阶段原始记录</span></div>
      <div className={s.chart}>
        <div className={s.yAxis}><span>{fmt(chart.max)}</span><span>{fmt(chart.min/2+chart.max/2)}</span><span>{fmt(chart.min)}</span></div>
        <div className={s.plotOuter}><div className={s.plot} aria-label="多点位原始采样散点图">
          {points.flatMap((point,index)=>point.entries.map(entry=>{
            const position=plotted.get(entry.key);
            if(!position)return null;
            const active=focused?.key===entry.key,paired=a?.key===entry.key||b?.key===entry.key;
            return <button key={entry.key} type="button" className={s.dot} data-index={index} data-paired={paired} aria-pressed={active}
              style={{left:(position.x*100)+'%',top:(position.y*100)+'%'}}
              aria-label={entryLabel(entry)} title={entryLabel(entry)} onClick={()=>setFocus(engine.ref(entry))}>{symbols[index]}</button>;
          }))}
        </div></div>
        <div className={s.xAxis}>{chart.first===chart.last||entries.every(entry=>entry.time===entries[0].time)?
          <span>{stamp(entries[0].measuredAt)}</span>:<><span>{stamp(new Date(chart.first).toISOString())}</span><span>{stamp(new Date(chart.last).toISOString())}</span></>}</div>
      </div>
      <p className={s.note}>形状和颜色只表示点位，不表示浓度等级；无连线、无插值。重叠散点可在下面的记录选择框逐条查看。</p>
      <label className={s.field}><span>查看一条原始采样记录</span><Select value={focused?.key} allowClear showSearch optionFilterProp="label"
        aria-label="查看叠加图采样记录" options={options} onChange={key=>pick(key,setFocus)} placeholder="点选图中散点或搜索原记录"/></label>
      {focused&&<div className={s.focus}><Sample entry={focused} label="查看记录" onLocate={onLocate}/><div className={s.actions}>
        <Button size="small" onClick={()=>setA(engine.ref(focused))}>设为 A</Button><Button size="small" onClick={()=>setB(engine.ref(focused))}>设为 B</Button>
      </div></div>}
    </div>}
    {!chart?<p className={s.note}>选择监测点开始探索；建议选取两个或更多点位。</p>:<section className={s.compare} aria-label="同刻空间读数对照">
      <h4>同刻空间读数对照</h4>
      <div className={s.two}><label className={s.field}>记录 A<Select aria-label="对照记录 A" showSearch optionFilterProp="label" allowClear value={a?.key} options={options} onChange={key=>pick(key,setA)} placeholder="明确选择 A"/></label>
        <label className={s.field}>记录 B<Select aria-label="对照记录 B" showSearch optionFilterProp="label" allowClear value={b?.key} options={options} onChange={key=>pick(key,setB)} placeholder="明确选择 B"/></label></div>
      <div className={s.two}><Sample label="A" entry={a} onLocate={onLocate}/><Sample label="B" entry={b} onLocate={onLocate}/></div>
      {result.kind==='comparable'?<div className={s.delta} role="status"><span>原始读数差（B − A）</span>
        <strong>{result.delta!>0?'+':''}{String(result.delta)} {result.unit}</strong><span>同项目、原始单位、同采样时刻，两个不同点位与原始坐标。</span></div>:
        <p className={s.note} role="status">{messages[result.kind]??messages.unavailable}</p>}
      <p className={s.note}>这只是两条记录的数值差，仍需核对采样方法和现场条件。不代表空间梯度、污染来源、实际风险或处置成效，不改变任何正式作答。</p>
    </section>}
  </>;
}

export default function MonitoringMultipoint({records,onLocate}:{records:ObservationEvidence[];onLocate:(key:string)=>void}){
  const groups:Group[]=useMemo(()=>engine.project(records),[records]);
  const [expanded,setExpanded]=useState(false),[groupId,setGroupId]=useState<string>();
  const group=groups.find(item=>item.id===groupId);
  useEffect(()=>{if(groupId&&!group)setGroupId(undefined);},[groupId,group]);
  if(!groups.length&&!expanded)return null;
  return <section className={s.region} aria-label="多点位原始采样对照">
    <div className={s.header}><div><h4>多点位原始采样对照</h4><p className={s.note}>在同一项目、原始单位下，叠加本阶段多个点位的已发布教学采样记录。</p></div>
      <Button size="small" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>{expanded?'收起':'展开对照'}</Button>
    </div>
    {expanded&&!groups.length&&<Alert type="info" message="当前筛选下没有两个可按稳定点位标识、同项目、原始单位对照的有效点位。"/>}
    <div hidden={!expanded} className={s.body}>
      {expanded&&groups.length>0&&<label className={s.field}>监测项目及原始单位<Select aria-label="多点位监测项目及原始单位" value={group?.id}
        showSearch optionFilterProp="label" placeholder="选择相同监测项目和单位"
        options={groups.map(item=>({value:item.id,label:item.parameter+'（'+item.unit+'） · '+item.points.length+' 个点位'}))} onChange={setGroupId}/></label>}
      {group&&<Workspace key={group.id} group={group} onLocate={onLocate}/>}
    </div>
  </section>;
}
