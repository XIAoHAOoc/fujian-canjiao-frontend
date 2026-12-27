import {Button,Select,Space,Tag} from 'antd';
import type {ReactNode} from 'react';
import type {Entry} from './monitoring-explorer';
import s from '../../styles/student-sampling-overlay.module.css';

const engine=require('../../../local/student-sampling-overlay.cjs');
export type SampleRef={key:string;token:string;position:string};
export type SampleRequest={scope:string;sequence:number;reference:SampleRef};
export type SamplePosition={id:string;coordinate:[number,number];number:number;name:string;entries:Entry[]};
export type SampleCatalog={positions:SamplePosition[];entries:Entry[];excluded:number;unlocated:number};
export type SampleState={scope:string;enabled:boolean;position:string|null;record:SampleRef|null};
export type SampleOverlay={
  enabled:boolean;positions:SamplePosition[];selectedId:string|null;onToggle:()=>void;onMarker:(id:string)=>void;
  domain?:[number,number][];showDomain?:boolean;
};
const recordLabel=(entry:Entry)=>entry.point+' · '+entry.parameter+' · '+String(entry.value)+' '+entry.unit+' · '+entry.measuredAt+' · '+entry.id+' v'+entry.version;

export function SamplingMarks({positions,selectedId,project,onSelect}:{positions:SamplePosition[];selectedId:string|null;project:(point:[number,number])=>number[];onSelect:(id:string)=>void}){
  return <g aria-label="本阶段原始采样坐标标记">
    {positions.map(position=>{
      const [x,y]=project(position.coordinate),active=position.id===selectedId;
      return <g key={position.id} className={s.marker} role="button" tabIndex={0}
        aria-label={'采样 '+position.number+' · '+position.name+' · '+position.entries.length+' 条原始记录'} aria-pressed={active}
        onClick={()=>onSelect(position.id)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();onSelect(position.id);}}}>
        <title>{position.name+' · '+position.entries.length+' 条原始记录'}</title>
        <circle cx={x} cy={y} r="15" fill="transparent"/>
        <circle cx={x} cy={y} r="16" className={active?s.selected:s.focusRing}/>
        <rect x={x-10} y={y-10} width="20" height="20" rx="2" className={s.markerSquare}/>
        <text x={x} y={y+4} textAnchor="middle" className={s.markerNumber}>{position.number}</text>
      </g>;
    })}
  </g>;
}
export default function StudentSamplingOverlay({id,catalog,state,scope,phaseName,version,onPosition,onRecord,onExplore,onClose,onReturn,onOrganize,comparison}:{
  id:string;catalog:SampleCatalog;state:SampleState;scope:string;phaseName:string;version:number;
  onPosition:(id:string)=>void;onRecord:(ref:SampleRef)=>void;onExplore:()=>void;onClose:()=>void;onReturn?:()=>void;onOrganize?:()=>void;comparison?:ReactNode;
}){
  const selected:SampleState=engine.current(state,scope,catalog);
  if(!selected.enabled)return null;
  const position=catalog.positions.find(item=>item.id===selected.position);
  const entry:Entry|null=engine.resolve(catalog,selected.record);
  return <section id={id} tabIndex={-1} className={s.panel} aria-label="原始采样坐标观察">
    <header className={s.header}><div><h4>原始采样坐标观察</h4><p className={s.note}>{phaseName} · 配置 v{version} · {catalog.positions.length} 个原始坐标 · {catalog.entries.length} 条可定位记录</p></div>
      <Space wrap>{onReturn&&<Button size="small" onClick={onReturn}>返回探索路线</Button>}<Button size="small" onClick={onClose}>关闭观察层</Button></Space></header>
    <div className={s.legend}><span><i className={s.sampleKey}/>编号方形：原始采样坐标</span><span><i className={s.landmarkKey}/>圆点：原课堂参照</span></div>
    <p className={s.note}>只在当前个人已保存的计算图层上显示本阶段已开放的原采样经纬度，全部有效位置共用观察视野。方形编号不表示风险；采样时刻与模型计算时间独立，不从图层重合推断点位浓度或实际污染影响。</p>
    {(catalog.excluded>0||catalog.unlocated>0)&&<p className={s.note}>未纳入观察层：{catalog.excluded} 条无效或身份重复记录，{catalog.unlocated} 条无有效原始坐标记录。仍可在原记录表查阅。</p>}
    <div className={s.selects}>
      <label>采样坐标<Select aria-label="选择原始采样坐标" showSearch optionFilterProp="label" value={position?.id}
        options={catalog.positions.map(item=>({value:item.id,label:'采样 '+item.number+' · '+item.name+' · '+item.coordinate.join('，')+'°（'+item.entries.length+' 条）'}))}
        placeholder="点图中方形或搜索采样位置" onChange={onPosition}/></label>
      <label>原始记录<Select aria-label="选择该坐标的原始记录" showSearch optionFilterProp="label" value={entry?.key} disabled={!position}
        options={(position?.entries??[]).map(item=>({value:item.key,label:recordLabel(item)}))} placeholder={position?'明确选择一条记录':'先选择采样坐标'}
        onChange={key=>{const item=position?.entries.find(record=>record.key===key);const ref:SampleRef|null=engine.reference(item);if(ref)onRecord(ref);}}/></label>
    </div>
    {position&&<p className={s.note} role="status">采样 {position.number} · {position.coordinate.join('°，')}° · {position.entries.length} 条记录；{entry?'已选择单条记录。':'请选择原记录，不自动选取同坐标的其他采样。'}</p>}
    {entry&&<div className={s.fact}>
      <div><Tag color="cyan">本阶段原始教学记录</Tag><strong>{entry.point} · {entry.parameter}</strong><b>{String(entry.value)} {entry.unit}</b></div>
      <dl><dt>采样时间</dt><dd>{entry.measuredAt}</dd><dt>原始记录</dt><dd>{entry.id} · v{entry.version}</dd>
        <dt>稳定点位标识</dt><dd>{entry.pointId??'未记录'}</dd><dt>原始坐标</dt><dd>{entry.lon}°，{entry.lat}°</dd><dt>数据来源</dt><dd>{entry.source}</dd></dl>
      <Space wrap><Button type="primary" onClick={onExplore}>在采样点位与时间图查看此记录</Button>{onOrganize&&<Button onClick={onOrganize}>将此原记录与本次计算加入证据板</Button>}</Space>
    </div>}
    {comparison}
    <p className={s.note}>选中原始采样记录仅用于浏览，不选择假设地标、填写正式拟布点、引用记录或修改实验结论。关闭观察层恢复此前地图方式。</p>
  </section>;
}
