import {useMemo,useState,type ComponentProps} from 'react';
import {Button,Checkbox,Input,Space,Tag} from 'antd';
import {ReplayMap,type ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import type {ResourceEvidence} from './lab-resource-reference';
import type {ResourceCatalog,ResourceComparisonState} from './resource-comparison';
import {relationLabel,type Relation,type ModelSampleComparison} from './student-model-sample-comparison';
import s from '../../styles/student-resource-run-comparison.module.css';

const engine=require('../../../local/student-resource-run-comparison.cjs');
type Ref={id:string;token:string};
type Difference={key:string;before:number;after:number};
type Choice={frame:ReplayFrame;reference:Ref;index:number;changes:Difference[]};
export type ResourceRunState={scope:string;open:boolean;initialized:boolean;runRefs:Ref[];mapRef:Ref|null};
export type ResourceRunData={current:Choice;choices:Choice[];excluded:number};
type Cell={id:string;status:Relation;reason:string;distance?:number;change:'current'|'same'|'changed'|'unavailable'};
type Trial={status:'blank'|'valid'|'invalid'|'excess';milli:number|null;included:boolean};
type Row={id:string;token:string;resource:ResourceEvidence;position:[number,number]|null;selected:boolean;A:Trial;B:Trial;cells:Cell[]};
type Frame={frame:ReplayFrame;index:number;current:boolean;changes:Difference[];summary:ModelSampleComparison['summary'];kind:ModelSampleComparison['kind'];mapReady:boolean};
type View={frames:Frame[];rows:Row[];target:{id:string;point:Landmark;cells:Cell[]}|null;targetMissing:boolean;selectedId:string;active:'A'|'B';
  projection:ComponentProps<typeof ReplayMap>['projection'];overview:{changed:number;unavailable:number}};
type Props={id?:string;onReturn?:()=>void;scope:string;state:ResourceRunState;data:ResourceRunData|null;catalog:ResourceCatalog;resourceState:ResourceComparisonState;
  scenario:Scenario;fields:{key:string;label:string;unit:string}[];onState:(update:(previous:ResourceRunState)=>ResourceRunState)=>void;onPick:(token:string)=>void};
const frameName=(row:{index:number;current?:boolean})=>row.current?'本次保存计算':`历史 · 保留序号 ${row.index}`;
const amount=(trial:Trial,unit:string)=>trial.status==='blank'?'未填写':trial.status!=='valid'?'待修正':String((trial.milli??0)/1000)+' '+unit;
const PAGE_SIZE=6;
type Mode='all'|'changed'|'unavailable';
const modes:{id:Mode;name:string}[]=[{id:'all',name:'全部资源'},{id:'changed',name:'空间类别有变化'},{id:'unavailable',name:'含无法核对'}];

export default function StudentResourceRunComparison({id,onReturn,scope,state,data,catalog,resourceState,scenario,fields,onState,onPick}:Props){
  const page:ResourceRunState=engine.reconcile(state,scope,data);
  const [mode,setMode]=useState<Mode>('all'),[query,setQuery]=useState(''),[number,setNumber]=useState(1);
  const view:View|null=useMemo(()=>page.open?engine.build(data,page.runRefs,catalog,resourceState,scope,scenario):null,
    [page.open,data,page.runRefs,catalog,resourceState,scope,scenario]);
  const filtered:Row[]=useMemo(()=>engine.filter(view?.rows??[],mode,query),[view,mode,query]);
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)),visiblePage=Math.min(number,pages);
  const activeFrame=view?.frames.find(row=>row.frame.id===page.mapRef?.id)??view?.frames.at(-1);
  const current=view?.frames.at(-1);
  const changed=(difference:Difference)=>{
    const field=fields.find(field=>field.key===difference.key);
    return (field?.label??difference.key)+'：'+String(difference.before)+' → '+String(difference.after)+(field?.unit?' '+field.unit:'');
  };
  const cell=(value:Cell,frame:Frame)=><>
    <Tag color={value.status==='in-range'?'blue':undefined}>{relationLabel(value.status,frame.kind)}</Tag>
    {value.change==='changed'&&<span className={s.changed}>与本次类别不同</span>}
    {value.change==='unavailable'&&<span className={s.muted}>无法比较变化</span>}
    <small>{value.reason}</small>{value.distance!==undefined&&<small>原断面距离 {String(value.distance)} m</small>}
  </>;
  return <section id={id} tabIndex={-1} className={s.panel} aria-label="应急资源与多次扩散计算联动">
    <header className={s.head}><div><h4>资源位置与多次扩散计算</h4><p>复用当前 A/B 试选，观察资源原坐标及当前监测参照在不同保存结果中的关系。</p></div>
      <Space wrap>{onReturn&&<Button size="small" onClick={onReturn}>返回探索路线</Button>}<Button size="small" aria-expanded={page.open} onClick={()=>onState(previous=>engine.setOpen(previous,scope,data,!page.open))}>{page.open?'收起联动观察':'打开联动观察'}</Button></Space></header>
    {page.open&&<>
      <p className={s.note}>只比较当前阶段发布资料的原位置与历史计算几何，不代表历史库存、实际污染浓度、资源受损或现场部署。原方案用量和正式建议保持不变。</p>
      {!data?<p className={s.empty} role="status">暂无可核对的当前保存计算；请返回原扩散实验核对结果。</p>:<>
        <div className={s.picker}><strong>历史计算（{page.runRefs.length}/{engine.MAX_PRIOR}）</strong>
          <p className={s.note}>本次固定参与；只列出相同模型、计算/来源版本、单位、阈值和参数字段的保存结果。序号为保留顺序。</p>
          {data.choices.length?<div className={s.options} role="group" aria-label="资源联动的历史计算">
            {data.choices.map(choice=>{
              const checked=page.runRefs.some(ref=>ref.id===choice.reference.id);
              return <div className={s.option} key={choice.reference.id}><Checkbox checked={checked} disabled={!checked&&page.runRefs.length>=engine.MAX_PRIOR}
                onChange={event=>onState(prev=>engine.selectRun(prev,scope,data,choice.reference.id,event.target.checked))}>{frameName(choice)}</Checkbox>
                <small>{choice.changes.length?choice.changes.map(changed).join('；')+'（历史 → 本次）':'保存参数相同'}</small></div>;
            })}
          </div>:<p className={s.note}>暂无同口径历史结果，可先观察本次计算。</p>}
          {!!data.excluded&&<p className={s.note}>{data.excluded} 次历史结果因身份或口径不一致未纳入。</p>}
        </div>
        {!view?<p className={s.empty} role="status">原计算或发布资料已变化，无法核对所选快照。</p>:<>
          {current?.summary&&<p className={s.note}>共同课堂阈值：{String(current.summary.level)} {current.summary.unit} · {current.summary.model}。模型时间不是采样时间。</p>}
          {view.targetMissing&&<p className={s.notice} role="status">原监测参照已失效，请在上方资源比较区清除或重新选择；不自动替换。</p>}
          {!!activeFrame&&(view.rows.length>0||view.target)&&<>
            <div className={s.mapControls}><strong>在固定视野切换原计算图层</strong>
              <Space wrap role="group" aria-label="切换资源联动图层">{view.frames.map(row=><Button key={row.frame.id} size="small" type={activeFrame.frame.id===row.frame.id?'primary':'default'}
                aria-pressed={activeFrame.frame.id===row.frame.id} onClick={()=>onState(prev=>engine.selectMap(prev,scope,data,row.frame.id))}>{frameName(row)}</Button>)}</Space></div>
            {activeFrame.summary&&<p className={s.note}>{frameName(activeFrame)} · {activeFrame.summary.time.kind==='steady'?'稳态':String(activeFrame.summary.time.seconds)+' s'}
              {activeFrame.changes.length?' · '+activeFrame.changes.map(changed).join('；'):''}</p>}
            {view.projection&&activeFrame.mapReady?<ReplayMap projection={view.projection} frame={activeFrame.frame}
              resourceMarks={{history:true,selectedId:view.selectedId,included:view.rows.filter(row=>row[view.active].included).map(row=>row.id),targetId:view.target?.id??null,
                onSelect:id=>{const row=view.rows.find(row=>row.id===id);if(row)onPick(row.token);}}}/>
              :<p className={s.empty} role="status">原图层不完整或无法在同一视野绘制；保留下方可核对的空间类别，不重建图形。</p>}
            <p className={s.note}>紫色菱形为原发布资源坐标；绿色菱形为上方当前查看方案 {view.active} 的有效正用量资源，黄色外环为当前浏览资源；白环圆点为所选监测参照。青绿虚线为原计算网格边界，不是污染范围。</p>
          </>}
          {!view.rows.length&&!view.target?<p className={s.empty}>先在上方选择一项有效资源或填写方案正用量，亦可选择已有监测参照。</p>:<>
            {!!view.rows.length&&<><div className={s.filters} role="group" aria-label="筛选资源空间关系">
              {modes.map(item=><Button key={item.id} size="small" type={mode===item.id?'primary':'default'} aria-pressed={mode===item.id}
                onClick={()=>{setMode(item.id);setNumber(1);}}>{item.name} · {item.id==='all'?view.rows.length:view.overview[item.id]}</Button>)}</div>
              <Input size="small" value={query} onChange={event=>{setQuery(event.target.value);setNumber(1);}} allowClear aria-label="搜索联动资源" placeholder="搜索资源名称、编号或登记位置"/></>}
            <p className={s.note}>仅列 A/B 有效正用量资源及当前浏览资源；没有原坐标的资源仍列出，所选监测参照单独列示。符合筛选 {filtered.length} 项资源。</p>
            <div className={s.tableWrap} role="region" tabIndex={0} aria-label="资源及监测参照多次计算空间关系">
              <table className={s.table}><thead><tr><th scope="col">原发布位置</th><th scope="col">当前试选 A / B</th>{view.frames.map(row=><th scope="col" key={row.frame.id} data-current={row.current}>{frameName(row)}{row.summary&&<small>{row.summary.time.kind==='steady'?'稳态':String(row.summary.time.seconds)+' s'}</small>}</th>)}</tr></thead>
                <tbody>
                  {view.target&&<tr className={s.targetRow}><th scope="row">{view.target.point.properties.name}<small>当前监测参照 · 非资源</small></th><td>不计资源用量</td>{view.target.cells.map((value,i)=><td key={view.frames[i].frame.id} data-current={view.frames[i].current}>{cell(value,view.frames[i])}</td>)}</tr>}
                  {filtered.slice((visiblePage-1)*PAGE_SIZE,visiblePage*PAGE_SIZE).map(row=><tr key={row.id} data-selected={row.selected}>
                    <th scope="row"><Button size="small" type="link" aria-pressed={row.selected} onClick={()=>onPick(row.token)}>{row.resource.name}</Button>
                      <small>{row.position?row.position.join('°，')+'°':'无有效原坐标'}</small><small>来源：{row.resource.source}</small></th>
                    <td><span>A：{amount(row.A,row.resource.unit)}</span><small>B：{amount(row.B,row.resource.unit)}</small></td>
                    {row.cells.map((value,i)=><td key={view.frames[i].frame.id} data-current={view.frames[i].current}>{cell(value,view.frames[i])}</td>)}
                  </tr>)}
                </tbody>
              </table>
            </div>
            {!!view.rows.length&&!filtered.length&&<p className={s.empty}>没有符合当前筛选的资源。</p>}
            {pages>1&&<Space wrap><Button size="small" disabled={visiblePage===1} onClick={()=>setNumber(visiblePage-1)}>上一页</Button><span>{visiblePage} / {pages}</span>
              <Button size="small" disabled={visiblePage===pages} onClick={()=>setNumber(visiblePage+1)}>下一页</Button></Space>}
            <p className={s.note}>河流仅核对资源明确关联且原坐标完全相同的唯一课堂断面；没有原沿河距离时显示无法核对。类别变化只表示原图示范围关系不同，不表示风险变化或资源是否可用。</p>
          </>}
        </>}
      </>}
    </>}
  </section>;
}
