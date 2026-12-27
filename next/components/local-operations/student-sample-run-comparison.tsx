import {useEffect,useMemo,useState,type ComponentProps} from 'react';
import {Button,Checkbox,Tag} from 'antd';
import {ReplayMap,type ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import type {Entry} from './monitoring-explorer';
import type {SampleCatalog,SampleRef} from './student-sampling-overlay';
import {relationLabel,type Relation,type ModelSampleComparison} from './student-model-sample-comparison';
import s from '../../styles/student-sample-run-comparison.module.css';

const engine=require('../../../local/student-sample-run-comparison.cjs');
type RunRef={id:string;token:string};
type Change={key:string;before:number;after:number};
type RunChoice={frame:ReplayFrame;reference:RunRef;index:number;changes:Change[]};
type RunCatalog={current:RunChoice|null;choices:RunChoice[];excluded:number};
type Summary=NonNullable<ModelSampleComparison['summary']>;
type RunRow={frame:ReplayFrame;index:number;current:boolean;changes:Change[];summary:Summary|null;kind:ModelSampleComparison['kind'];
  mapReady:boolean;relation:{status:Relation;reason:string;distance?:number};change:'current'|'same'|'changed'|'unavailable'};
type View={entry:Entry;reference:SampleRef;number:number;rows:RunRow[];projection:ComponentProps<typeof ReplayMap>['projection']};
type Props={frames:ReplayFrame[];currentId:string;catalog:SampleCatalog;selected:SampleRef|null;scenario:Scenario;landmarks:Landmark[];
  fields:{key:string;label:string;unit:string}[];locked:boolean};
type ChoiceState={anchor:string|null;refs:RunRef[]};
const emptyRefs:RunRef[]=[];
const runLabel=(index:number,current=false)=>current?`本次计算（保留序号 ${index}）`:`历史计算 · 保留序号 ${index}`;
const changeLabel=(change:RunRow['change'])=>change==='current'?'本次参照':change==='same'?'与本次空间类别相同':change==='changed'?'与本次空间类别不同':'无法与本次核对';
const sameRefs=(a:RunRef[],b:RunRef[])=>a.length===b.length&&a.every((ref,i)=>ref.id===b[i].id&&ref.token===b[i].token);

export default function StudentSampleRunComparison({frames,currentId,catalog,selected,scenario,landmarks,fields,locked}:Props){
  const data:RunCatalog=useMemo(()=>engine.catalog(frames,currentId),[frames,currentId]);
  const currentToken=data.current?.reference.token??null;
  const [open,setOpen]=useState(false);
  const [choiceState,setChoiceState]=useState<ChoiceState>(()=>({anchor:currentToken,refs:engine.defaultSelection(data)}));
  const refs=choiceState.anchor===currentToken?choiceState.refs:emptyRefs;
  const choices:RunChoice[]=useMemo(()=>engine.resolved(data,refs),[data,refs]);
  const chosenIds=new Set(choices.map(choice=>choice.reference.id));
  // When the actual saved snapshot changes or a prior snapshot disappears, do
  // not silently select a replacement or restore an expired choice.
  useEffect(()=>setChoiceState(prev=>{
    const next:RunRef[]=prev.anchor===currentToken?engine.resolved(data,prev.refs).map((choice:RunChoice)=>choice.reference):[];
    return prev.anchor===currentToken&&sameRefs(prev.refs,next)?prev:{anchor:currentToken,refs:next};
  }),[data,currentToken]);
  const updateChoice=(id:string,enabled:boolean)=>setChoiceState(prev=>({anchor:currentToken,
    refs:engine.select(data,prev.anchor===currentToken?prev.refs:emptyRefs,id,enabled)}));
  const view:View|null=useMemo(()=>open&&selected&&choices.length?engine.build(data,refs,catalog,selected,landmarks,scenario):null,
    [open,selected,choices.length,data,refs,catalog,landmarks,scenario]);
  const newest=view?.rows.at(-1);
  const fieldName=(key:string)=>fields.find(field=>field.key===key)?.label??key;
  const fieldUnit=(key:string)=>fields.find(field=>field.key===key)?.unit??'';
  return <section className={s.panel} aria-label="同一采样记录的多次计算对照">
    <header className={s.header}><div><h5>同一采样记录的多次计算对照</h5><p>把同一原采样坐标放在不同保存图层上观察。</p></div>
      <Button size="small" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>{open?'收起多次计算对照':'展开多次计算对照'}</Button></header>
    {open&&<>
      {!data.current?<p className={s.note} role="status">没有可核对的本次个人计算快照，不能建立历史对照。</p>:<>
        <p className={s.note}>本次计算固定为参照。仅列出同一模型、计算版本、来源版本、原单位、参数字段和课堂阈值一致的历史保存结果。序号是当前保留的保存顺序，不是实际采样时间或事故演进时间。</p>
        {data.excluded>0&&<p className={s.note}>{data.excluded} 次历史结果因身份、参数字段或计算口径不一致未列入；不会强行对齐。</p>}
        {data.choices.length?<div className={s.options}>
          <strong>选择历史计算（{choices.length}/{engine.MAX_PRIOR}）</strong>
          <div className={s.optionList} role="group" aria-label="选择用于空间对照的历史保存计算">
            {data.choices.map(choice=>{
              const checked=chosenIds.has(choice.reference.id);
              return <div className={s.option} key={choice.reference.id}><Checkbox checked={checked} disabled={!checked&&choices.length>=engine.MAX_PRIOR}
                onChange={event=>updateChoice(choice.reference.id,event.target.checked)}>{runLabel(choice.index)}</Checkbox>
                <small>{choice.changes.length?choice.changes.map(change=>fieldName(change.key)).join('、')+' 与本次不同':'参数与本次相同'}</small></div>;
            })}
          </div>
        </div>:<p className={s.empty} role="status">暂无可用于同口径对照的历史结果。{locked?'当前实验仍可浏览已保存资料。':'可通过原参数区调整已开放的参数并保存计算，保持课堂阈值不变，然后重新打开观察层。'}</p>}
        {data.choices.length>0&&(!selected?<p className={s.empty}>先在上方选择一条确切的原始采样记录。同坐标有多条资料时不会自动合并。</p>:
          !choices.length?<p className={s.empty}>请选择至少一次历史保存计算。</p>:
          !view?<p className={s.empty} role="status">当前原记录或快照身份已变化，请重新选择，不展示过期对照。</p>:<>
            <div className={s.sample}><div><span>全部图层使用同一条原采样记录</span><strong>采样 {view.number} · {view.entry.point} · {view.entry.parameter}</strong>
              <small>{view.entry.id} v{view.entry.version} · {view.entry.lon}°，{view.entry.lat}°</small><small>{view.entry.measuredAt} · {view.entry.source}</small></div>
              <div><span>监测原值</span><strong>{String(view.entry.value)} {view.entry.unit}</strong><small>不当作模型点位预测值</small></div></div>
            {newest?.summary&&<p className={s.note}>共同口径：{newest.summary.model} · 课堂阈值 {String(newest.summary.level)} {newest.summary.unit} · 计算版本 {newest.summary.version} · 来源版本 {newest.summary.sourceVersion}</p>}
            {view.projection?<div className={s.legend}><span><i className={s.marker}/>黄色方形：同一原采样坐标</span>{newest?.kind==='gas'&&<span><i className={s.domain}/>青绿虚线：原气体计算网格</span>}<span>所有可绘制图层共用同一观察范围。</span></div>:
              <p className={s.note} role="status">原图层无法组成可靠的共同坐标视野（可能缺少几何或跨反经线）。下方仍保留逐次原空间核对。</p>}
            <div className={s.cards}>
              {view.rows.map(row=><article key={row.frame.id} className={s.run} data-current={row.current}>
                <div className={s.runTitle}><strong>{runLabel(row.index,row.current)}</strong>{row.current&&<Tag color="blue">本次参照</Tag>}</div>
                <small className={s.note}>原计算 ID：{row.frame.id}</small>
                {row.mapReady&&view.projection?.frames.some(layer=>layer.id===row.frame.id)?<ReplayMap projection={view.projection} frame={row.frame} showSamples
                  selectedSample={view.reference.position}/>:
                  <p className={s.empty}>该次原图层无法可靠绘制，不补造轮廓。</p>}
                <div className={s.result}><Tag color={row.relation.status==='in-range'?'blue':undefined}>{relationLabel(row.relation.status,row.kind)}</Tag>
                  {!row.current&&<span className={s.change}>{changeLabel(row.change)}</span>}<p>{row.relation.reason}</p>
                  {row.relation.distance!==undefined&&<small>原课堂断面距离 {String(row.relation.distance)} m</small>}</div>
                {row.summary&&<div className={s.metrics}><div><span>模型时间口径</span><strong>{row.summary.time.kind==='steady'?'稳态':String(row.summary.time.seconds)+' s'}</strong></div>
                  <div><span>原计算域峰值（非点值）</span><strong>{String(row.summary.maximum)} {row.summary.unit}</strong></div></div>}
                {row.summary?.clipped&&<p className={s.note}>原结果标明触及计算边界。</p>}
                {!row.current&&<div className={s.parameters}><strong>{row.changes.length?String(row.changes.length)+' 项保存参数不同':'保存参数相同'}</strong>
                  {row.changes.length>0&&<dl>{row.changes.map(change=><div key={change.key}><dt>{fieldName(change.key)}</dt><dd>{String(change.before)} → {String(change.after)} {fieldUnit(change.key)}</dd></div>)}</dl>}
                  <small>{row.changes.length>1?'多项参数变化，不能单独归因。':row.changes.length===1?'仅这一项参数数值不同，不自动判定原因。':'独立保存的计算仍需核对原结果。'}</small></div>}
              </article>)}
            </div>
            <p className={s.note}>空间类别相同或不同只表示存储图层与原采样坐标的关系；计算保存顺序与模型时长均不代表真实采样时间。不估计浓度误差、污染风险或模型准确率，不自动评价实验结论。</p>
          </>)}
      </>}
    </>}
  </section>;
}
