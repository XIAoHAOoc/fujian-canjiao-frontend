import {useEffect,useMemo,useState} from 'react';
import {Alert,Button,Select,Space} from 'antd';
import {ReplayMap,type ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import type {ObservationEvidence,MonitoringBaseline} from './lab-monitoring-reference';
import s from '../../styles/diffusion-parameter-matrix.module.css';

const engine=require('../../../local/diffusion-parameter-matrix.cjs');
type Field={key:string;label:string;unit:string;editable:boolean};
type Entry={frame:ReplayFrame;index:number;x:number;y:number};
type Cell={key:string;x:number;y:number;entries:Entry[]};
type Matrix={base:ReplayFrame;x:string;y:string;columns:number[];rows:number[];cells:Cell[];entries:Entry[];excluded:number;occupied:number;unit:string};
type Ref={id:string;token:string;frame:ReplayFrame};
type Context={scope:string;base:ReplayFrame;token:string;axis:string};
type Selection={context:Context;cell:string|null;focus:Ref|null;a:Ref|null;b:Ref|null};
type Metrics={before:number;after:number;delta:number|null;percent:number|null;unit:string};
type Comparison={kind:string;target?:string;metrics?:Metrics};
type Inputs={scope:string;frames:ReplayFrame[];baselineId?:string;fields:Field[]};
const param=(n:number,field:Field)=>String(n)+(field.unit?' '+field.unit:'');
const value=(n:number|null|undefined,unit:string)=>typeof n==='number'&&Number.isFinite(n)?String(n)+' '+unit:'不可计算';
const messages:Record<string,string>={incomplete:'请明确选取两次已保存计算 A 与 B。',
  'same-frame':'A 与 B 是同一次计算，请选择不同快照。',
  'same-cell':'两个参数取值均相同，是同档位重复计算，仅分别核对原结果。',
  'two-variables':'两项参数同时变化，只并排查看原结果，不计算单变量差或归因。',
  unavailable:'当前原快照口径不支持单变量对照。'};

// Stored in the parent control-variable workspace so switching its tool tabs
// preserves state, while scope and frame validity are checked on each render.
export function useParameterMatrix({scope,frames,baselineId,fields}:Inputs){
  const available:Field[]=useMemo(()=>engine.variables(fields),[fields]);
  const [expanded,setExpanded]=useState(false);
  const [x,setX]=useState<string>(),[y,setY]=useState<string>();
  const [stored,setStored]=useState<Selection|null>(null);
  const matrix:Matrix|null=useMemo(()=>x&&y?engine.project(frames,baselineId,x,y,fields):null,[frames,baselineId,x,y,fields]);
  const ctx:Context|null=useMemo(()=>engine.context(scope,matrix,fields),[scope,matrix,fields]);
  const selection:Selection|null=engine.current(stored,ctx,matrix);
  useEffect(()=>{
    setStored(previous=>engine.current(previous,ctx,matrix));
    if(x&&!available.some(field=>field.key===x))setX(undefined);
    if(y&&!available.some(field=>field.key===y))setY(undefined);
  },[ctx,matrix,available,x,y]);
  const chooseX=(key:string)=>{setX(key);if(y===key)setY(undefined);setStored(null);};
  const chooseY=(key:string)=>{setY(key);if(x===key)setX(undefined);setStored(null);};
  return {available,expanded,toggle:()=>setExpanded(previous=>!previous),x,y,chooseX,chooseY,matrix,selection,
    pickCell:(key:string)=>setStored(previous=>engine.pickCell(previous,ctx,matrix,key)),
    pickFrame:(id:string)=>setStored(previous=>engine.pickFrame(previous,ctx,matrix,id)),
    slot:(side:'a'|'b',id?:string)=>setStored(previous=>engine.slot(previous,ctx,matrix,side,id)),
    clearFocus:()=>setStored(previous=>{const current:Selection|null=engine.current(previous,ctx,matrix);return current?{...current,cell:null,focus:null}:null;}),
    clear:()=>setStored(null)};
}
type Controller=ReturnType<typeof useParameterMatrix>;

function FrameCard({entry,label,x,y,unit,projection}:{entry:Entry;label:string;x:Field;y:Field;unit:string;projection:any}){
  const {frame,index}=entry;
  return <article className={s.frame}>
    <h5>{label} · 快照 {index+1}</h5>
    <div className={s.facts}><div><span>{x.label}</span><strong>{param(entry.x,x)}</strong></div>
      <div><span>{y.label}</span><strong>{param(entry.y,y)}</strong></div>
      <div><span>图示计算域峰值</span><strong>{value(frame.result.maximum,unit)}</strong></div></div>
    <ReplayMap projection={projection} frame={frame} showSamples/>
    <p className={s.note}>原模型：{frame.result.input.model} · 计算 v{frame.result.version} · 来源 {frame.result.source.model} / {frame.result.source.version} · 课堂阈值 {param(frame.parameters.level,{key:'level',label:'阈值',unit,editable:false})}</p>
  </article>;
}
function MatrixGrid({matrix,x,y,selection,onCell}:{matrix:Matrix;x:Field;y:Field;selection:Selection|null;onCell:(key:string)=>void}){
  return <div className={s.scroll} tabIndex={0} role="region" aria-label="双参数计算组合表，可横向滚动">
    <table className={s.grid}>
      <caption>横轴：{x.label}{x.unit?'（'+x.unit+'）':''}；纵轴：{y.label}{y.unit?'（'+y.unit+'）':''}。已保存 {matrix.occupied}/{matrix.cells.length} 个当前可见组合。</caption>
      <thead><tr><th scope="col">{y.label} / {x.label}</th>{matrix.columns.map(column=><th key={column} scope="col">{String(column)}</th>)}</tr></thead>
      <tbody>{matrix.rows.map(row=><tr key={row}><th scope="row">{String(row)}</th>
        {matrix.cells.filter(cell=>cell.y===row).map(cell=>{
          const base=cell.entries.some(entry=>entry.frame.id===matrix.base.id),a=cell.entries.some(entry=>entry.frame.id===selection?.a?.id),
            b=cell.entries.some(entry=>entry.frame.id===selection?.b?.id),active=selection?.cell===cell.key;
          return <td key={cell.key} className={s.cell}>
            {cell.entries.length?<button type="button" className={s.cellButton} data-base={base} aria-pressed={active}
              onClick={()=>onCell(cell.key)} aria-label={param(cell.x,x)+' / '+param(cell.y,y)+'，'+cell.entries.length+' 个保存快照'+(base?'，包含固定条件基准':'')}>
              <span className={s.marks}>{base&&<span>基准</span>}{a&&<span>A</span>}{b&&<span>B</span>}</span>
              {cell.entries.length===1?<><strong>{value(cell.entries[0].frame.result.maximum,matrix.unit)}</strong><small>快照 {cell.entries[0].index+1}</small></>:
                <><strong>{cell.entries.length} 次计算</strong><small>逐条查看</small></>}
            </button>:<span className={s.empty}>未保存</span>}
          </td>;
        })}
      </tr>)}</tbody>
    </table>
  </div>;
}

export default function DiffusionParameterMatrix({controller,fields,scenario,landmarks,records=[],baselines=[],onCompare}:{
  controller:Controller;fields:Field[];scenario:Scenario;landmarks:Landmark[];records?:ObservationEvidence[];baselines?:MonitoringBaseline[];
  onCompare:(base:ReplayFrame,candidate:ReplayFrame,target:string)=>void;
}){
  const {available,expanded,toggle,x,y,chooseX,chooseY,matrix,selection,pickCell,pickFrame,slot,clearFocus,clear}=controller;
  const xField=available.find(field=>field.key===x),yField=available.find(field=>field.key===y);
  const cell=matrix?.cells.find(item=>item.key===selection?.cell);
  const focus:Entry|null=engine.resolve(matrix,selection?.focus),a:Entry|null=engine.resolve(matrix,selection?.a),b:Entry|null=engine.resolve(matrix,selection?.b);
  const projection=useMemo(()=>expanded&&matrix?engine.maps(matrix,scenario,landmarks,records,baselines):null,[expanded,matrix,scenario,landmarks,records,baselines]);
  const comparison:Comparison=engine.compare(matrix,selection?.a,selection?.b,fields);
  const options=available.map(field=>({value:field.key,label:field.label+(field.unit?'（'+field.unit+'）':'')}));
  const label=(entry:Entry)=>'快照 '+(entry.index+1)+' · '+(xField?param(entry.x,xField):entry.x)+' / '+(yField?param(entry.y,yField):entry.y)+' · 峰值 '+value(entry.frame.result.maximum,matrix?.unit??'');
  const runs=(matrix?.entries??[]).map(entry=>({value:entry.frame.id,label:label(entry)}));
  if(available.length<2&&!expanded)return null;
  return <section className={s.region} aria-label="双参数计算观察矩阵">
    <div className={s.header}><div><h4>双参数观察矩阵</h4><p className={s.note}>在固定基准的其他条件下，浏览本人已经保存的不同参数组合，不运行新模型。</p></div>
      <Button size="small" aria-expanded={expanded} onClick={toggle}>{expanded?'收起矩阵':'展开矩阵'}</Button></div>
    {expanded&&(available.length<2?<Alert type="info" message="至少需要两个本阶段已开放的物理参数。"/>:<>
      <div className={s.two}>
        <label className={s.field}>横轴参数<Select aria-label="矩阵横轴参数" value={xField?.key} placeholder="选择第一个变量"
          options={options.filter(option=>option.value!==y)} onChange={chooseX}/></label>
        <label className={s.field}>纵轴参数<Select aria-label="矩阵纵轴参数" value={yField?.key} placeholder="选择另一个变量"
          options={options.filter(option=>option.value!==x)} onChange={chooseY}/></label>
      </div>
      {!xField||!yField?<p className={s.note}>选择两项不同的已开放参数。课堂阈值保持固定，不作为观察轴。</p>:
        !matrix?<Alert type="warning" message="原固定基准或参数口径不可用，请回到固定对照组选择仍保留的快照。"/>:<>
          <p className={s.note}>横纵轴仅列出当前保留计算的实际输入档位，格距不是数值间距。{matrix.entries.length} 个同固定条件快照；{matrix.excluded} 个其他口径或失效快照未纳入。未保存格子不代表零值。</p>
          <MatrixGrid matrix={matrix} x={xField} y={yField} selection={selection} onCell={pickCell}/>
          {(xField.key==='windFrom'||yField.key==='windFrom')&&<p className={s.note}>风向角度按原输入值排序，具有周期性；不将表格间距解释为实际角度距离。</p>}
          {(matrix.columns.length<2||matrix.rows.length<2)&&<Alert type="info" message="其中一个参数暂时只有一个已保存取值档位。可以先查看原结果，不推断未计算的组合。"/>}
          <div className={s.inspect}>
            <label className={s.field}>{cell?'查看当前组合的快照':'查看所有可比快照'}（重复组合须明确选择）<Select aria-label="矩阵快照选择" showSearch optionFilterProp="label"
              value={focus?.frame.id} placeholder={cell&&cell.entries.length>1?'此组合有多次计算，请选择其中一条':'点击有记录的格子或直接搜索快照'}
              options={(cell?cell.entries.map(entry=>({value:entry.frame.id,label:label(entry)})):runs)} onChange={pickFrame}/></label>
            {cell&&<Button size="small" onClick={clearFocus}>取消格子筛选，查看所有快照</Button>}
          </div>
          {focus&&<><FrameCard entry={focus} label="当前查看" x={xField} y={yField} unit={matrix.unit} projection={projection}/>
            <Space wrap><Button size="small" onClick={()=>slot('a',focus.frame.id)}>设为 A</Button><Button size="small" onClick={()=>slot('b',focus.frame.id)}>设为 B</Button></Space></>}
          <div className={s.compare}>
            <h5>两次计算对照</h5>
            <div className={s.two}>
              <label className={s.field}>快照 A<Select aria-label="矩阵快照 A" allowClear showSearch optionFilterProp="label" options={runs} value={a?.frame.id} onChange={id=>slot('a',id)} placeholder="选择 A"/></label>
              <label className={s.field}>快照 B<Select aria-label="矩阵快照 B" allowClear showSearch optionFilterProp="label" options={runs} value={b?.frame.id} onChange={id=>slot('b',id)} placeholder="选择 B"/></label>
            </div>
            {(a||b)&&<div className={s.two}>
              {a?<FrameCard entry={a} label="A" x={xField} y={yField} unit={matrix.unit} projection={projection}/>:<p className={s.note}>尚未选择 A</p>}
              {b?<FrameCard entry={b} label="B" x={xField} y={yField} unit={matrix.unit} projection={projection}/>:<p className={s.note}>尚未选择 B</p>}
            </div>}
            {comparison.kind==='single'&&comparison.metrics&&a&&b&&comparison.target?<div className={s.delta} role="status">
              <span>仅 {available.find(field=>field.key===comparison.target)?.label} 变化 · 图示峰值差（B − A，约）</span>
              <strong>{comparison.metrics.delta!==null&&comparison.metrics.delta>0?'+':''}{value(comparison.metrics.delta===null?null:Number(comparison.metrics.delta.toPrecision(8)),matrix.unit)}</strong>
              <Button size="small" onClick={()=>onCompare(a.frame,b.frame,comparison.target!)}>查看原单变量详细对照</Button>
            </div>:<p className={s.note} role="status">{messages[comparison.kind]??messages.unavailable}</p>}
            {(a||b)&&<Button size="small" onClick={clear}>清除选择</Button>}
          </div>
          <p className={s.note}>所有可用原计算图层共用固定观察视野，选择格子不改变视野；新增或淘汰保存快照才重新建立视野。图层、峰值和空白格仅用于课堂观察，不推断现场风险、最优参数或真实污染影响，不修改正式作答。</p>
        </>}
    </>)}
  </section>;
}
