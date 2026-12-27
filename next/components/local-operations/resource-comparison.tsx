import {useMemo,type ReactNode} from 'react';
import {Alert,Button,Input,Popconfirm,Radio,Select,Space,Tag} from 'antd';
import {ReplayMap,type ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import {resourceVersionLabel,type ResourceEvidence} from './lab-resource-reference';
import type {ObservationEvidence,MonitoringBaseline} from './lab-monitoring-reference';
import s from '../../styles/resource-comparison.module.css';

const engine=require('../../../local/student-resource-comparison.cjs');
const replay=require('../../../local/diffusion-replay.cjs');
const review=require('../../../local/student-evidence-review.cjs');
type PlanKey='A'|'B';
type Position=[number,number];
type Relation={distance:number;bearing:number|null};
type Resource={id:string;token:string;resource:ResourceEvidence;availableMilli:number;position:Position|null;sourceRelation:Relation|null;landmarkId:string|null;recordCount:number};
type Target={id:string;token:string;point:Landmark;recordCount:number};
export type ResourceCatalog={frameToken:string;token:string;items:Resource[];points:Landmark[];targets:Target[];excluded:number;mapResources:{id:string;name:string;coordinate:Position}[]};
type Plan={rows:{token:string;raw:string}[];note:string;reviewToken:string|null;retired:number};
export type ResourceComparisonState={scope:string;open:boolean;active:PlanKey;selectedToken:string|null;targetToken:string|null;plans:Record<PlanKey,Plan>};
type Row=Resource&{raw:string;status:'blank'|'valid'|'invalid'|'excess';milli:number|null;remaining:number|null;targetRelation:Relation|null};
type PlanView={rows:Row[];note:string;retired:number;invalid:number;positiveCount:number;canReview:boolean;reviewed:boolean};
type View={active:PlanKey;selected:Resource|null;target:Target|null;plans:Record<PlanKey,PlanView>;comparison:{item:Resource;a:Row;b:Row;delta:number|null}[];
  targetMissing:boolean;selectionMissing:boolean};
const keys:PlanKey[]=['A','B'];
const quantity=(n:number|null)=>{
  if(n===null)return '—';
  const abs=Math.abs(n),fraction=String(abs%1000).padStart(3,'0').replace(/0+$/,'');
  return (n<0?'−':'')+String(Math.floor(abs/1000))+(fraction?'.'+fraction:'');
};
const distance=(relation:Relation|null)=>relation?(relation.distance/1000).toLocaleString('zh-CN',{maximumFractionDigits:3})+' km':'未定位';
const relative=(row:Row)=>row.status==='invalid'?'请输入非负数，最多三位小数。':row.status==='excess'?'超过发布时可用量。':
  row.status==='blank'?'未填写':row.milli===0?'明确不选用':'假设剩余 '+quantity(row.remaining)+' '+row.resource.unit;

export default function ResourceComparison({id,scope,state,catalog,scenario,frame,records,baselines,formalId,onState,onLocate,onEvidence,onAdopt,runComparison,onReturn}:{
  id:string;scope:string;state:ResourceComparisonState;catalog:ResourceCatalog;scenario:Scenario;frame:ReplayFrame;
  records:ObservationEvidence[];baselines:MonitoringBaseline[];formalId:string;
  onState:(update:(previous:ResourceComparisonState)=>ResourceComparisonState)=>void;
  onLocate:(id:string)=>void;onEvidence?:(id:string)=>void;onAdopt?:(plan:PlanKey,token:string)=>void;
  runComparison?:ReactNode;onReturn?:()=>void;
}){
  const page:ResourceComparisonState=engine.current(state,scope),v:View=engine.view(page,scope,catalog);
  const active=v.plans[page.active],selected=v.selected;
  const timeline=useMemo(()=>page.open?review.monitoringTimeline(records,baselines):null,[page.open,records,baselines]);
  const projection=useMemo(()=>page.open&&timeline?replay.mapProjection([frame],scenario,catalog.points,timeline.locations,catalog.mapResources):null,
    [page.open,frame,scenario,catalog.points,catalog.mapResources,timeline]);
  const included=active.rows.filter(r=>r.status==='valid'&&(r.milli??0)>0).map(r=>r.id);
  const pick=(token:string)=>onState(previous=>engine.selectResource(previous,scope,catalog,token));
  const detail=selected?active.rows.find(row=>row.token===selected.token):null;
  return <section id={id} tabIndex={-1} className={s.panel} aria-label="自主资源组合比较">
    <div className={s.heading}><div><h3>自主资源组合比较</h3>
      <p>{v.plans.A.positiveCount||v.plans.B.positiveCount?`方案 A：${v.plans.A.positiveCount} 项 · 方案 B：${v.plans.B.positiveCount} 项（已填正用量）`:'使用本阶段发布的资源，比较两种自己的课堂设想。'}</p></div>
      <Space wrap>{onReturn&&<Button size="small" onClick={onReturn}>返回探索路线</Button>}<Button size="small" type={page.open?'default':'primary'} aria-expanded={page.open} onClick={()=>onState(previous=>engine.setOpen(previous,scope,!page.open))}>
        {page.open?'收起资源比较':'打开资源比较'}
      </Button></Space>
    </div>
    {page.open&&<>
      <p className={s.note}>A、B 是互相独立的假设方案，使用同一份发布时可用量，不相互扣减，不改真实库存。输入量仅作课堂数量比较，不代表资源需求、适用性、处置效果或安全部署。</p>
      {catalog.excluded>0&&<Alert type="warning" message={catalog.excluded+' 项发布资料的身份、版本或可用量无效，暂不进入个人比较。'}/>}
      {!catalog.items.length?<Alert type="info" message="当前没有可比较的有效资源" description="原有个人方案笔记保留，不显示失效资源资料。"/>:<>
        <div className={s.controls}>
          <label>地图中的试选方案<Radio.Group aria-label="地图中的试选方案" value={page.active} optionType="button"
            options={keys.map(key=>({label:'方案 '+key,value:key}))} onChange={event=>onState(previous=>engine.selectPlan(previous,scope,event.target.value))}/></label>
          <label>查看发布资源<Select aria-label="查看发布资源" value={selected?.token} showSearch optionFilterProp="label" placeholder="选择资源"
            options={catalog.items.map(item=>({value:item.token,label:item.resource.name}))} onChange={pick}/></label>
          <label>比较距监测备选/正式拟布点的直线距离<Select aria-label="选择已有监测参照" value={v.target?.token} allowClear showSearch optionFilterProp="label"
            placeholder={catalog.targets.length?'可选已有备选或正式拟布点':'暂无已选监测参照'}
            options={catalog.targets.map(item=>({value:item.token,label:item.point.properties.name}))}
            onChange={token=>onState(previous=>engine.selectTarget(previous,scope,catalog,token??null))}/></label>
        </div>
        {v.targetMissing&&<Alert type="warning" message="先前选择的监测参照已失效" description="请选择另一个有效参照，或清除目标后再核对方案。"
          action={<Button size="small" onClick={()=>onState(previous=>engine.selectTarget(previous,scope,catalog,null))}>清除目标</Button>}/>}
        {v.selectionMissing&&<Alert type="info" message="原查看资源已失效，请从有效资源中重新选择。"/>}
        <ReplayMap projection={projection} frame={frame} showSamples resourceMarks={{selectedId:selected?.id??'',included,targetId:v.target?.id??null,
          onSelect:rid=>{const item=catalog.items.find(r=>r.id===rid);if(item)pick(item.token);}}}/>
        <p className={s.note}>紫色菱形：原始发布资源坐标；绿色菱形：当前查看方案已填写有效正用量；黄色外环：正在查看的资源；白环圆点：所选监测参照。无坐标资源仍在下方表格，重叠标记可通过列表选择。坐标不补填，采样与资源位置独立。</p>
        {v.target&&<div className={s.target}><strong>当前监测参照：{v.target.point.properties.name}</strong>
          <Space wrap><Button size="small" onClick={()=>onLocate(v.target!.id)}>在正式地图定位</Button>
            {onEvidence&&v.target.recordCount>0&&<Button size="small" onClick={()=>onEvidence(v.target!.id)}>查看该点原监测记录（{v.target.recordCount} 条）</Button>}</Space>
        </div>}
        {selected&&detail&&<div className={s.detail}>
          <div className={s.detailTitle}><strong>{selected.resource.name}</strong>
            {selected.resource.id===formalId&&<Tag color="cyan">正式建议已选择</Tag>}
            <Tag>{resourceVersionLabel(selected.resource)}</Tag></div>
          <div className={s.facts}>
            <div><span>发布时可用量</span><strong>{quantity(selected.availableMilli)} {selected.resource.unit}</strong></div>
            <div><span>距事故起点（约）</span><strong>{distance(selected.sourceRelation)}</strong></div>
            {v.target&&<div><span>距所选监测参照（约）</span><strong>{distance(detail.targetRelation)}</strong></div>}
          </div>
          <p className={s.note}>位置：{selected.resource.location||'未登记'}；原始坐标：{selected.position?selected.position.join('°，')+'°':'未记录有效坐标'}</p>
          <p className={s.note}>来源：{selected.resource.source}</p>
          {selected.landmarkId&&<Space wrap><Button size="small" onClick={()=>onLocate(selected.landmarkId!)}>定位原关联地标</Button>
            {selected.recordCount>0&&onEvidence&&<Button size="small" onClick={()=>onEvidence(selected.landmarkId!)}>查看该地标的原监测记录（{selected.recordCount} 条）</Button>}</Space>}
        </div>}
        <div className={s.matrix} tabIndex={0} role="region" aria-label="资源方案用量对照">
          <table><thead><tr><th scope="col">资源 / 发布时可用量</th><th scope="col">方案 A 试选用量</th><th scope="col">方案 B 试选用量</th><th scope="col">B − A<br/>（同一资源）</th></tr></thead>
            <tbody>{v.comparison.map(row=><tr key={row.item.token} data-selected={selected?.id===row.item.id}>
              <th scope="row"><button type="button" className={s.resourceName} aria-pressed={selected?.id===row.item.id} onClick={()=>pick(row.item.token)}>{row.item.resource.name}</button>
                <small>{quantity(row.item.availableMilli)} {row.item.resource.unit}</small></th>
              {keys.map(key=>{
                const cell=key==='A'?row.a:row.b,invalid=cell.status==='invalid'||cell.status==='excess';
                return <td key={key}><Input value={cell.raw} maxLength={engine.MAX_INPUT} inputMode="decimal" placeholder="未填写"
                  aria-label={'方案 '+key+' '+row.item.resource.name+' 试选用量'} aria-invalid={invalid||undefined}
                  status={invalid?'error':undefined} onChange={event=>onState(previous=>engine.changeQuantity(previous,scope,catalog,key,row.item.token,event.target.value))}/>
                  <small className={invalid?s.error:s.cellNote}>{relative(cell)}</small></td>;
              })}
              <td><strong className={s.delta}>{row.delta!==null?(row.delta>0?'+':'')+quantity(row.delta)+' '+row.item.resource.unit:'—'}</strong></td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className={s.note}>输入 0 表示明确不选用，空白表示暂未填写；最多三位小数，不能超过该资源发布时可用量。仅当两方案均填写有效用量时计算同一资源差值，不将不同资源或单位相加，也不把距离当成运输时间或安全距离。</p>
      </>}
      {runComparison}
      <div className={s.plans}>{keys.map(key=>{
        const plan=v.plans[key];
        return <article className={s.plan} data-active={key===page.active} key={key}>
          <div className={s.planTitle}><h4>方案 {key}</h4><Tag color={plan.reviewed?'cyan':undefined}>{plan.reviewed?'已按当前资料核对':'待核对'}</Tag></div>
          <p className={s.note}>已填正用量：{plan.positiveCount} 项{plan.invalid>0&&` · ${plan.invalid} 项输入需修正`}</p>
          {!!plan.retired&&<Alert type="warning" message={plan.retired+' 项资源原试选已失效并移除'} description="原资源身份、数量或版本已改变；不显示旧用量，保留方案笔记。请结合有效资料重新填写。"/>}
          <label className={s.noteField}>我的方案考虑与待核实问题
            <Input.TextArea rows={3} maxLength={engine.MAX_NOTE} aria-label={'方案 '+key+' 个人比较笔记'} value={plan.note}
              onChange={event=>onState(previous=>engine.editNote(previous,scope,key,event.target.value))}
              placeholder="为什么组合这些资源？原始记录能支持什么？还需核对哪些限制？"/>
          </label>
          <Space wrap>
            <Button size="small" disabled={!plan.canReview||plan.reviewed}
              onClick={()=>onState(previous=>engine.confirmReview(previous,scope,catalog,key))}>已核对本次图层与方案用量</Button>
            <Popconfirm title={'清空方案 '+key+' 的个人用量和笔记？'} okText="清空" cancelText="保留" onConfirm={()=>onState(previous=>engine.clearPlan(previous,scope,key))}>
              <Button danger size="small">清空方案</Button>
            </Popconfirm>
          </Space>
          {onAdopt&&plan.reviewed&&plan.rows.some(row=>row.status==='valid'&&(row.milli??0)>0&&row.id!==formalId)&&<div className={s.choices}>
            <span>正式表单仍只接受一项资源。明确选择后只更新资源字段：</span>
            {plan.rows.filter(row=>row.status==='valid'&&(row.milli??0)>0&&row.id!==formalId).map(row=><Popconfirm key={row.token}
              title={'将 '+row.resource.name+' 选为正式单项资源建议？'}
              description="不填入试选用量或个人笔记，保留原正式说明并提示复核。" okText="选用" cancelText="取消"
              onConfirm={()=>onAdopt(key,row.token)}><Button size="small" type="primary" aria-label={'将 ' + row.resource.name + ' 选为正式单项资源建议'}>{row.resource.name}</Button></Popconfirm>)}
          </div>}
        </article>;
      })}</div>
      {!onAdopt&&<p className={s.note}>当前不能修改正式资源作答，可继续比较和记录个人课堂观察。</p>}
      <p className={s.note}>两种方案及笔记仅在本页个人实验范围内保留；新计算、资源或监测参照变化后须重新核对。无自动推荐、调度、路线、成本、效果评分或正式作答。</p>
    </>}
  </section>;
}
