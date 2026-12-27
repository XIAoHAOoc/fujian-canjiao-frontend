import {useMemo,type ReactNode} from 'react';
import {Alert,Button,Input,Popconfirm,Select,Space,Tag} from 'antd';
import {ReplayMap,type ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import type {ObservationEvidence,MonitoringBaseline,ReferencePoint} from './lab-monitoring-reference';
import type {Entry} from './monitoring-explorer';
import s from '../../styles/monitoring-placement.module.css';
import MonitoringStrategy,{type StrategyData,type StrategyState} from './monitoring-strategy';

const engine=require('../../../local/student-monitoring-placement.cjs');
const replay=require('../../../local/diffusion-replay.cjs');
const evidenceReview=require('../../../local/student-evidence-review.cjs');
export type PlacementState={scope:string;open:boolean;items:{id:string;token:string;reviewToken:string;note:string}[];
  notice:'added'|'duplicate'|'full'|'unavailable'|null};
type Point={id:string;token:string;point:Landmark;current:Entry[];earlier:Entry[];plans:ReferencePoint[];
  relation:{distance:number;bearing:number|null};modelAngle:number|null;riverDistance:number|null};
export type PlacementCatalog={frameToken:string;items:Point[];points:Landmark[]};
type Row={item:PlacementState['items'][number];point:Point|null;reviewed:boolean};
const number=(n:number|null|undefined,unit='')=>typeof n==='number'&&Number.isFinite(n)?
  n.toLocaleString('zh-CN',{maximumFractionDigits:1})+(unit?' '+unit:''):'未记录';
const phases={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const notices={added:'已加入一个备选位置。',duplicate:'该位置已在备选列表中。',full:'最多比较 4 个备选位置，请先移除一个。',unavailable:'该位置已经不可用，请重新选择。'};
const empty='未记录';

function PlacementFacts({point,phaseName,version,river}:{point:Point;phaseName:string;version:number;river:boolean}){
  const coordinates=point.point.geometry.coordinates;
  return <>
    <div className={s.metrics}>
      <div><span>起点至此点的地表直线距离（约）</span><strong>{number(point.relation.distance,'m')}</strong></div>
      <div><span>起点至此点方位（正北顺时针）</span><strong>{number(point.relation.bearing,'°')}</strong></div>
      <div><span>{river?'原记录沿河距离':'与模型方向的最小夹角'}</span><strong>{number(river?point.riverDistance:point.modelAngle,river?'m':'°')}</strong></div>
    </div>
    <p className={s.note}>原始坐标：{String(coordinates[0])}°，{String(coordinates[1])}°。{point.point.properties.description||''}</p>
    <div className={s.evidence}>
      <div><span>同名且原坐标唯一匹配的本阶段记录</span><strong>{point.current.length} 条</strong></div>
      <div><span>可直接配对的较早记录</span><strong>{point.earlier.length} 条</strong></div>
      <div><span>同名且坐标唯一匹配的发布时参考布点</span><strong>{point.plans.length} 项</strong></div>
    </div>
    {point.current.length+point.earlier.length>0?<details className={s.details}>
      <summary>核对原始记录及来源</summary>
      <ul className={s.records}>{[...point.current,...point.earlier].map(record=><li key={record.key}>
        <strong>{record.parameter} · {String(record.value)} {record.unit}</strong>
        <span>{record.kind==='current'?phaseName:record.phase?phases[record.phase]:'较早阶段'} · 配置 v{record.configVersion??version} · 记录 v{record.version}</span>
        <span>{record.measuredAt} · 来源：{record.source}</span>
        <span>原始坐标：{record.lon}°，{record.lat}°</span>
      </li>)}</ul>
    </details>:<p className={s.note}>暂无符合匹配条件的原始监测资料，不代表此处没有污染或不需要核查。</p>}
    {point.plans.length>0&&<details className={s.details}><summary>核对既有参考布点（不是实测资料）</summary>
      <ul className={s.records}>{point.plans.map(plan=><li key={plan.id}>
        <strong>{plan.parameter||empty} · {plan.unit||empty}</strong>
        <span>发布时方法：{plan.method||empty} · 频次：{Number.isFinite(plan.frequencyMinutes)&&plan.frequencyMinutes>0?'每 '+plan.frequencyMinutes+' 分钟':empty}</span>
        <span>参考坐标：{plan.lon}°，{plan.lat}°</span>
      </li>)}</ul>
    </details>}
  </>;
}

export default function MonitoringPlacement({id,scope,state,catalog,scenario,frame,records,baselines,phaseName,version,
  selectedId,formalId,onSelect,onState,onLocate,onEvidence,onAdopt,strategyData,strategyState,onStrategyState,canRunStrategy=false,planComparison,onReturn}:{
  id:string;scope:string;state:PlacementState;catalog:PlacementCatalog;scenario:Scenario;frame:ReplayFrame;
  records:ObservationEvidence[];baselines:MonitoringBaseline[];phaseName:string;version:number;
  selectedId:string;formalId:string;onSelect:(id:string)=>void;onState:(update:(previous:PlacementState)=>PlacementState)=>void;
  onLocate:(id:string)=>void;onEvidence?:(id:string)=>void;onAdopt?:(id:string)=>void;
  strategyData?:StrategyData|null;strategyState?:StrategyState;canRunStrategy?:boolean;onStrategyState?:(update:(previous:StrategyState)=>StrategyState)=>void;
  planComparison?:ReactNode;onReturn?:()=>void;
}){
  const page:PlacementState=engine.current(state,scope),rows:Row[]=engine.view(page,scope,catalog);
  const selected=catalog.items.find(item=>item.id===selectedId);
  const added=!!selected&&rows.some(row=>row.item.id===selected.id);
  const timeline=useMemo(()=>page.open?evidenceReview.monitoringTimeline(records,baselines):null,[page.open,records,baselines]);
  const projection=useMemo(()=>page.open&&timeline?replay.mapProjection([frame],scenario,catalog.points,timeline.locations):null,[page.open,frame,scenario,catalog.points,timeline]);
  const spacing:{first:string;second:string;distance:number}[]=engine.spacing(rows);
  const marked=rows.flatMap((row,index)=>row.point?[{id:row.point.id,number:index+1}]:[]);
  const name=(pointId:string)=>catalog.items.find(item=>item.id===pointId)?.point.properties.name??'失效位置';
  return <section id={id} tabIndex={-1} className={s.panel} aria-label="自主布点比较">
    <div className={s.header}>
      <div><h3>自主布点比较</h3><p>{rows.length?('已暂存 '+rows.length+' 个备选位置。'):'选择原地图中的课堂参照点，比较位置和已有证据。'}</p></div>
      <Space wrap>{onReturn&&<Button size="small" onClick={onReturn}>返回探索路线</Button>}<Button size="small" type={page.open?'default':'primary'} aria-expanded={page.open} onClick={()=>onState(previous=>engine.setOpen(previous,scope,!page.open))}>
        {page.open?'收起布点比较':'打开布点比较'}
      </Button></Space>
    </div>
    {page.open&&<>
      <p className={s.note}>最多暂存 {engine.MAX_POINTS} 个原有地标。备选不是新增监测站；观察和笔记仅本页保留，不替你填写正式布点理由。</p>
      {!catalog.items.length&&<Alert type="warning" message="当前没有有效参照点" description="保留本页已有笔记；不能加入或选用失效位置。"/>}
      <div className={s.picker}>
        <label>选择备选位置<Select aria-label="选择备选布点位置" showSearch optionFilterProp="label" placeholder="点击地图标记或选择课堂参照点"
          value={selected?.id} onChange={onSelect} options={catalog.items.map(item=>({value:item.id,label:[item.point.properties.name,item.point.properties.kind].filter(Boolean).join(' · ')}))}/></label>
        <Button type="primary" disabled={!selected||added||rows.length>=engine.MAX_POINTS}
          onClick={()=>{if(selected)onState(previous=>engine.add(previous,scope,catalog,selected.id));}}>{added?'已在备选列表':'加入备选'}</Button>
      </div>
      <ReplayMap projection={projection} frame={frame} showSamples
        placement={{marked,selectedId,onSelect}}/>
      <p className={s.note}>带编号白环：已加入的备选；黄色外环：正在查看的点。编号与下方卡片一致。方形为原始采样坐标，不是可新增的站点。可在列表中选择重叠标记。</p>
      {page.notice&&<p className={s.note} role="status">{notices[page.notice]}</p>}
      {rows.length===0?<div className={s.empty}>从图上或列表中选一个参照点，再加入备选。可比较多个位置的实际差异，而不是由系统选出答案。</div>:
        <div className={s.candidates}>{rows.map((row,index)=>{
          const point=row.point;
          return <article key={row.item.id} className={s.candidate} data-selected={point?.id===selectedId}>
            <div className={s.cardHead}><div><span className={s.number}>{index+1}</span>
              <h4>{point?point.point.properties.name:'原备选位置已不可用'}</h4></div>
              {point?.id===formalId&&<Tag color="cyan">当前正式拟布点</Tag>}</div>
            {!point?<Alert type="warning" message="原地标身份或坐标已改变/不可用" description="不显示旧位置或证据；仅保留你的笔记，请移除后重新选择。"/>:<>
              {point.point.properties.kind&&<span className={s.note}>{point.point.properties.kind}</span>}
              <PlacementFacts point={point} phaseName={phaseName} version={version} river={!!frame.result.river}/>
              {!row.reviewed&&<Alert type="warning" message="个人计算已经更新" description="下方自己的原笔记仍保留，但需结合新图层重新观察，再考虑是否选为正式拟布点。"/>}
            </>}
            <label className={s.noteField}>我的观察与布点考虑
              <Input.TextArea aria-label={'备选 '+(index+1)+' 的观察与布点考虑'} rows={3} maxLength={engine.MAX_NOTE}
                value={row.item.note} onChange={event=>onState(previous=>engine.edit(previous,scope,row.item.id,event.target.value))}
                placeholder="记录为什么想观察此位置、还需核实哪些资料。"/>
            </label>
            <Space wrap>
              {point&&<Button size="small" onClick={()=>onLocate(point.id)}>定位正式地图</Button>}
              {point&&point.current.length>0&&onEvidence&&<Button size="small" onClick={()=>onEvidence(point.id)}>查看该点监测时间图</Button>}
              {point&&!row.reviewed&&<Button size="small" onClick={()=>onState(previous=>engine.recheck(previous,scope,catalog,point.id))}>已按新计算复核位置</Button>}
              {point&&onAdopt&&point.id!==formalId&&<Popconfirm title="仅将此地标选为正式拟布点？"
                description="原布点理由与监测引用会保留，请返回正式表单自行核对。"
                okText="选用" cancelText="取消" onConfirm={()=>onAdopt(point.id)}>
                <Button type="primary" size="small" disabled={!row.reviewed}>选为正式拟布点</Button>
              </Popconfirm>}
              <Popconfirm title="移除此备选位置及本页笔记？" okText="移除" cancelText="保留"
                onConfirm={()=>onState(previous=>engine.remove(previous,scope,row.item.id))}>
                <Button size="small" danger>移除</Button>
              </Popconfirm>
            </Space>
          </article>;
        })}</div>}
      {spacing.length>0&&<details className={s.details}><summary>对比备选之间的地表直线距离（约）</summary>
        <ul className={s.spacing}>{spacing.map(pair=><li key={JSON.stringify([pair.first,pair.second])}><span>{name(pair.first)} ↔ {name(pair.second)}</span><strong>{number(pair.distance,'m')}</strong></li>)}</ul>
        <p className={s.note}>不等于沿河距离、通行路线、监测覆盖或安全距离。</p>
      </details>}
      {strategyData&&strategyState&&onStrategyState&&<MonitoringStrategy scope={scope} state={strategyState} data={strategyData}
        scenario={scenario} samples={timeline?.locations??[]} onState={onStrategyState} canRun={canRunStrategy}/>}
      {planComparison}
      {!onAdopt&&<p className={s.note}>当前没有可写的正式监测作答。可在本页观察和整理个人笔记，不修改已提交结果。</p>}
      <p className={s.note}>位置距离、夹角、样例数据数量及图层重叠只用于课堂观察，不代表点位优劣、实际浓度、污染风险或现场布点方案。参考布点与实测记录分别显示。</p>
    </>}
  </section>;
}
