import {useMemo,useState} from 'react';
import {Button,Checkbox,Input,Space,Tag} from 'antd';
import type {Coordinate} from './diffusion-lab-map';
import type {Entry} from './monitoring-explorer';
import type {SampleRef} from './student-sampling-overlay';
import s from '../../styles/student-model-sample-comparison.module.css';

const engine=require('../../../local/student-model-sample-comparison.cjs');
export type Relation='in-range'|'in-domain'|'outside-domain'|'no-fill'|'unavailable';
type Row={entry:Entry;reference:SampleRef;number:number;status:Relation;reason:string;distance?:number};
type Summary={model:string;version:string;sourceVersion:string;level:number;maximum:number;unit:string;time:{kind:'steady'|'duration';seconds:number|null};clipped:boolean};
export type ModelSampleComparison={kind:'gas'|'river'|'unavailable';summary:Summary|null;domain:Coordinate[]|null;rows:Row[];mapReady:boolean};
type Props={data:ModelSampleComparison;selected:SampleRef|null;domainVisible:boolean;onDomain:(visible:boolean)=>void;onLocate:(entry:Entry)=>void};
const statuses:Relation[]=['in-range','in-domain','outside-domain','no-fill','unavailable'];
export function relationLabel(status:Relation,kind:ModelSampleComparison['kind']){
  switch(status){
    case 'in-range':return kind==='river'?'匹配断面在阈值河段':'落入已绘制填色';
    case 'in-domain':return kind==='river'?'河段内、阈值段外':'网格内、填色外';
    case 'outside-domain':return kind==='river'?'图示河段外':'计算网格外';
    case 'no-fill':return kind==='river'?'无阈值河段':'网格内、无阈值填色';
    default:return '无法核对';
  }
}
const pageSize=6;
export default function StudentModelSampleComparison({data,selected,domainVisible,onDomain,onLocate}:Props){
  const [open,setOpen]=useState(false);
  const [filter,setFilter]=useState<Relation|'all'>('all'),[query,setQuery]=useState(''),[page,setPage]=useState(1);
  const rows:Row[]=useMemo(()=>engine.filter(data.rows,filter,query),[data.rows,filter,query]);
  const counts=useMemo(()=>Object.fromEntries(statuses.map(status=>[status,data.rows.filter(row=>row.status===status).length])),[data.rows]);
  const pages=Math.max(1,Math.ceil(rows.length/pageSize)),visiblePage=Math.min(page,pages);
  const shown=rows.slice((visiblePage-1)*pageSize,visiblePage*pageSize);
  const summary=data.summary;
  return <section className={s.panel} aria-label="模型与实测证据空间核对">
    <header className={s.header}><div><h5>模型与实测证据空间核对</h5><p>按原计算范围筛选采样位置，再逐条核对记录。</p></div>
      <Button size="small" aria-expanded={open} onClick={()=>{setOpen(value=>!value);if(open&&domainVisible)onDomain(false);}}>{open?'收起空间核对':'展开空间核对'}</Button></header>
    {open&&<>
      {summary?<div className={s.facts}>
        <div><span>原计算模型</span><strong>{summary.model}</strong><small>计算 v{summary.version} · 来源 {summary.sourceVersion}</small></div>
        <div><span>课堂绘图阈值</span><strong>{String(summary.level)} {summary.unit}</strong></div>
        <div><span>{data.kind==='river'?'图示河段':'计算网格'}峰值（非点位浓度）</span><strong>{String(summary.maximum)} {summary.unit}</strong></div>
        <div><span>模型时间口径</span><strong>{summary.time.kind==='steady'?'稳态（无采样时刻）':String(summary.time.seconds)+' s'}</strong></div>
      </div>:<p className={s.note} role="status">当前原计算缺少可核对的模型资料。原采样记录仍可浏览，不套用其他图层。</p>}
      {summary?.clipped&&<p className={s.note}>原结果标明绘制范围触及或超出计算边界，不能外推。</p>}
      {data.kind==='gas'&&data.domain&&<div className={s.domain}><Checkbox checked={domainVisible} onChange={event=>onDomain(event.target.checked)}>在上方计算图显示原网格边界</Checkbox><span><i/>青绿色虚线：原计算域，非污染范围</span></div>}
      {data.kind==='gas'&&!data.domain&&<p className={s.note}>没有可核对的原网格边界，不能区分网格内外。</p>}
      {data.kind==='river'&&<p className={s.note}>仅与同名、原经纬度完全一致且唯一的课堂断面核对发布时的沿河距离；没有断面匹配时显示无法核对，不按直线距离推算河道位置。</p>}
      <div className={s.filters} role="group" aria-label="按空间关系筛选原采样记录">
        <Button size="small" type={filter==='all'?'primary':'default'} aria-pressed={filter==='all'} onClick={()=>{setFilter('all');setPage(1);}}>全部 {data.rows.length}</Button>
        {statuses.map(status=><Button key={status} size="small" type={filter===status?'primary':'default'} aria-pressed={filter===status}
          onClick={()=>{setFilter(status);setPage(1);}}>{relationLabel(status,data.kind)} · {counts[status]}</Button>)}
      </div>
      <Input aria-label="搜索原记录" placeholder="搜索采样点、监测项目或原记录编号" value={query} allowClear onChange={event=>{setQuery(event.target.value);setPage(1);}}/>
      <p className={s.note} role="status">符合条件 {rows.length} 条；同坐标多条记录分别显示，计数不是监测覆盖率。</p>
      {shown.length?<div className={s.tableWrap}><table className={s.table} aria-label="原采样记录与原计算空间关系">
        <thead><tr><th scope="col">原采样记录</th><th scope="col">采样原值与时间</th><th scope="col">空间关系（非风险）</th><th scope="col">定位</th></tr></thead>
        <tbody>{shown.map(row=>{
          const active=selected?.token===row.reference.token&&selected.position===row.reference.position;
          return <tr key={row.reference.key} data-selected={active}><td><strong>采样 {row.number} · {row.entry.point}</strong><small>{row.entry.parameter} · {row.entry.id} v{row.entry.version}</small><small>{row.entry.lon}°，{row.entry.lat}°</small></td>
            <td><strong>{String(row.entry.value)} {row.entry.unit}</strong><small>{row.entry.measuredAt}</small><small>{row.entry.source}</small></td>
            <td><Tag color={row.status==='in-range'?'blue':undefined}>{relationLabel(row.status,data.kind)}</Tag><small>{row.reason}</small>{row.distance!==undefined&&<small>原课堂断面沿河 {String(row.distance)} m</small>}</td>
            <td><Button size="small" type={active?'primary':'default'} aria-pressed={active} onClick={()=>onLocate(row.entry)}>{active?'当前记录':'选中并定位'}</Button></td></tr>;
        })}</tbody></table></div>:<p className={s.empty}>没有符合条件的原采样记录。可清除搜索或更换空间关系。</p>}
      {pages>1&&<Space wrap><Button size="small" disabled={visiblePage<=1} onClick={()=>setPage(visiblePage-1)}>上一页</Button><span className={s.note}>第 {visiblePage} / {pages} 页</span><Button size="small" disabled={visiblePage>=pages} onClick={()=>setPage(visiblePage+1)}>下一页</Button></Space>}
      <p className={s.note}>空间重合仅表示原坐标与原计算图层的关系。模型阈值不是自动适用的监测限值，模型峰值不是采样点预测值；采样时刻独立于模型时长。未落入填色或计算域不能说明安全，也不证明模型准确或失准。选中记录不会填写正式地标判读、拟布点或监测引用。</p>
    </>}
  </section>;
}
