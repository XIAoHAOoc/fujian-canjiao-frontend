import {useMemo} from 'react';
import {Button,Checkbox,Input,Popconfirm,Space,Tag} from 'antd';
import type {Landmark} from './diffusion-lab-map';
import type {ReplayFrame} from './diffusion-replay';
import {relationLabel,type Relation,type ModelSampleComparison} from './student-model-sample-comparison';
import s from '../../styles/student-sampling-plan-comparison.module.css';

const engine=require('../../../local/student-sampling-plan-comparison.cjs');
const keys=['A','B'] as const;
type PlanKey=typeof keys[number];
type Ref={id:string;token:string};
type RunChoice={frame:ReplayFrame;reference:Ref;index:number;changes:{key:string;before:number;after:number}[]};
type Point={id:string;token:string;number:number;point:Landmark;name:string};
type Plan={refs:Ref[];note:string;reviewed:boolean;removed:number};
export type SamplingPlanState={scope:string;open:boolean;initialized:boolean;anchor:Ref|null;runRefs:Ref[];plans:Record<PlanKey,Plan>};
export type SamplingPlanData={runs:{current:RunChoice;choices:RunChoice[];excluded:number};points:Point[]};
type Cell={id:string;status:Relation;reason:string;distance?:number};
type Frame={id:string;index:number;current:boolean;summary:ModelSampleComparison['summary'];kind:ModelSampleComparison['kind'];changes:RunChoice['changes']};
type Row=Point&{cells:Cell[]};
type TableData={frames:Frame[];rows:Row[]};
type PlanView=Plan&{members:Row[];counts:{id:string;values:Record<Relation,number>}[]};
type View={plans:Record<PlanKey,PlanView>;shared:Row[];onlyA:Row[];onlyB:Row[]};
type Props={id?:string;onReturn?:()=>void;scope:string;state:SamplingPlanState;data:SamplingPlanData|null;onState:(update:(previous:SamplingPlanState)=>SamplingPlanState)=>void;
  fields:{key:string;label:string;unit:string}[];onLocate:(id:string)=>void};
const statuses:Relation[]=engine.STATUSES;
const frameName=(frame:{index:number;current?:boolean})=>frame.current?'本次保存计算':`历史 · 保留序号 ${frame.index}`;
const same=(a:Ref,b:Ref)=>a.id===b.id&&a.token===b.token;
const names=(rows:Row[])=>rows.length?rows.map(p=>p.number+' · '+p.name).join('、'):'无';
const isMember=(plan:Plan,row:Row)=>plan.refs.some(ref=>same(ref,row));
export default function StudentSamplingPlanComparison({id,onReturn,scope,state,data,onState,fields,onLocate}:Props){
  const page:SamplingPlanState=engine.reconcile(state,scope,data);
  const table:TableData|null=useMemo(()=>page.open?engine.matrix(data,page.runRefs):null,[page.open,data,page.runRefs]);
  const view:View=engine.describe(page,scope,data,table);
  const fieldName=(key:string)=>fields.find(field=>field.key===key)?.label??key;
  const changeText=(change:RunChoice['changes'][number])=>{
    const unit=fields.find(field=>field.key===change.key)?.unit;
    return fieldName(change.key)+'：'+String(change.before)+' → '+String(change.after)+(unit?' '+unit:'');
  };
  const chosenIds=new Set(page.runRefs.map(ref=>ref.id));
  const both=!!view.plans.A.members.length&&!!view.plans.B.members.length;
  return <section id={id} tabIndex={-1} className={s.panel} aria-label="采样方案 A B 对照">
    <header className={s.head}><div><h4>采样方案 A/B 对照</h4><p>组合已加入的课堂备选，在不同保存计算下核对位置关系。</p></div>
      <Space wrap>{onReturn&&<Button size="small" onClick={onReturn}>返回探索路线</Button>}<Button size="small" aria-expanded={page.open} onClick={()=>onState(previous=>engine.setOpen(previous,scope,data,!page.open))}>
        {page.open?'收起方案对照':'打开方案对照'}</Button></Space></header>
    {page.open&&<>
      <p className={s.note}>两方案可独立选择相同或不同备选。只对原课堂参照的坐标和原计算范围进行核对；没有采样站、浓度预测、覆盖率或最优方案评分。</p>
      {!data?<p className={s.empty} role="status">暂无可核对的当前计算，个人方案笔记保留，请返回原实验核对保存结果。</p>:<>
        <div className={s.framePicker}>
          <strong>选择用于对照的历史计算（{page.runRefs.length}/{engine.MAX_PRIOR}）</strong>
          <p className={s.note}>本次计算始终参与；只列出相同模型、原单位、计算/来源版本、阈值和参数字段集合的历史结果。保留序号是计算保存顺序。</p>
          {data.runs.choices.length?<div className={s.frameOptions} role="group" aria-label="方案对照的历史保存计算">
            {data.runs.choices.map(choice=>{
              const checked=chosenIds.has(choice.reference.id);
              return <div key={choice.reference.id} className={s.frameOption}><Checkbox checked={checked} disabled={!checked&&page.runRefs.length>=engine.MAX_PRIOR}
                onChange={event=>onState(prev=>engine.selectRun(prev,scope,data,choice.reference.id,event.target.checked))}>{frameName(choice)}</Checkbox>
                <small>{choice.changes.length?choice.changes.map(changeText).join('；')+'（历史 → 本次）':'保存参数相同'}</small></div>;
            })}
          </div>:<p className={s.note}>暂无同口径历史结果，也可先在本次计算上比较两个组合。</p>}
          {data.runs.excluded>0&&<p className={s.note}>{data.runs.excluded} 次历史计算身份或参数口径不一致，未纳入对照。</p>}
        </div>
        {table?.frames.at(-1)?.summary&&<p className={s.note}>共同课堂阈值：{String(table.frames.at(-1)!.summary!.level)} {table.frames.at(-1)!.summary!.unit} · {table.frames.at(-1)!.summary!.model}。模型时间及域峰值并非采样时间及点值。</p>}
        {!data.points.length?<p className={s.empty}>请先在上方原自主布点比较中加入有效的课堂备选，最多四个。已有方案笔记仍可编辑。</p>:
          !table?<p className={s.empty} role="status">原计算图层已变化或无法核对，请重新选择保存结果。</p>:
          <div className={s.tableWrap}><table className={s.table} aria-label="候选位置与方案成员及各保存计算空间关系">
            <thead><tr><th scope="col">原备选位置</th><th scope="col">方案 A</th><th scope="col">方案 B</th>
              {table.frames.map(frame=><th key={frame.id} scope="col" data-current={frame.current}>{frameName(frame)}
                {frame.summary&&<small>{frame.summary.time.kind==='steady'?'稳态':String(frame.summary.time.seconds)+' s'}</small>}
                {frame.changes.length>0&&<small>{frame.changes.map(changeText).join('；')}</small>}</th>)}</tr></thead>
            <tbody>{table.rows.map(row=><tr key={row.id}><th scope="row"><Button size="small" type="link" onClick={()=>onLocate(row.id)}>{row.number} · {row.name}</Button>
                <small>{row.point.geometry.coordinates[0]}°，{row.point.geometry.coordinates[1]}°</small></th>
              {keys.map(key=><td key={key} className={s.check}><Checkbox aria-label={row.name+' 加入方案 '+key} checked={isMember(page.plans[key],row)}
                onChange={event=>onState(prev=>engine.toggle(prev,scope,data,key,{id:row.id,token:row.token},event.target.checked))}/></td>)}
              {row.cells.map((cell,i)=><td key={table.frames[i].id} data-current={table.frames[i].current}><Tag color={cell.status==='in-range'?'blue':undefined}>{relationLabel(cell.status,table.frames[i].kind)}</Tag>
                <small>{cell.reason}</small>{cell.distance!==undefined&&<small>原沿河 {String(cell.distance)} m</small>}</td>)}</tr>)}</tbody>
          </table></div>}
      </>}
      <div className={s.plans}>
        {keys.map(key=>{
          const plan=view.plans[key],draft=page.plans[key];
          return <article key={key} className={s.plan}><div className={s.planTitle}><strong>方案 {key}</strong>{plan.reviewed&&<Tag color="cyan">个人已复核</Tag>}</div>
            <p className={s.note}>当前有效候选：{plan.members.length} 个{table?' · '+names(plan.members):''}</p>
            {draft.removed>0&&<p className={s.notice} role="status">有 {draft.removed} 项原备选已失效并移除；未恢复旧位置，保留你的笔记。</p>}
            <label className={s.noteField}>我的选择依据与待核实问题
              <Input.TextArea aria-label={'方案 '+key+' 个人依据'} rows={3} value={draft.note} maxLength={engine.MAX_NOTE} showCount
                placeholder="为什么选择这些备选？还需要核查什么原始资料？"
                onChange={event=>onState(prev=>engine.edit(prev,scope,key,event.target.value))}/></label>
            <Space wrap><Button size="small" type={plan.reviewed?'default':'primary'} disabled={!table||!plan.members.length||!draft.note.trim()||plan.reviewed}
              onClick={()=>onState(prev=>engine.recheck(prev,scope,data,key))}>{plan.reviewed?'已核对本组合':'已按当前图层复核'}</Button>
              <Popconfirm title={'清空方案 '+key+' 的选择和个人笔记？'} okText="清空" cancelText="保留" onConfirm={()=>onState(prev=>engine.clear(prev,scope,key))}>
                <Button size="small" disabled={!draft.refs.length&&!draft.note&&!draft.removed}>清空方案</Button></Popconfirm></Space>
            {!plan.reviewed&&draft.note.trim()&&<p className={s.note}>个人笔记尚待复核；计算、选择或笔记变化后需重新确认。</p>}
          </article>;
        })}
      </div>
      {table&&both&&<>
        <div className={s.membership}><div><strong>共同候选 · {view.shared.length}</strong><span>{names(view.shared)}</span></div>
          <div><strong>仅 A · {view.onlyA.length}</strong><span>{names(view.onlyA)}</span></div><div><strong>仅 B · {view.onlyB.length}</strong><span>{names(view.onlyB)}</span></div></div>
        <h5 className={s.subhead}>各次计算下的空间类别计数</h5>
        <div className={s.countRows}>{table.frames.map((frame,i)=><div className={s.countRow} key={frame.id} data-current={frame.current}>
          <strong>{frameName(frame)}</strong>
          {keys.map(key=><div key={key}><span>方案 {key} · {view.plans[key].members.length} 个候选</span>
            <div className={s.chips}>{statuses.filter(status=>view.plans[key].counts[i].values[status]>0).map(status=>
              <Tag key={status} color={status==='in-range'?'blue':undefined}>{relationLabel(status,frame.kind)}：{view.plans[key].counts[i].values[status]}</Tag>)}</div></div>)}
        </div>)}</div>
        <p className={s.note}>计数仅表示课堂候选条数，不等于实际覆盖范围、监测能力、风险或方案好坏；相同位置可以同时属于 A/B，分别计数。</p>
      </>}
      {table&&!both&&<p className={s.note}>为 A 和 B 各勾选至少一个候选，即可查看两组合的成员差异及空间类别计数。</p>}
      <p className={s.note}>方案和复核标记仅在个人实验当前页面保留，不选用正式拟布点、不修改监测引用、结论、提交或评分。</p>
    </>}
  </section>;
}
