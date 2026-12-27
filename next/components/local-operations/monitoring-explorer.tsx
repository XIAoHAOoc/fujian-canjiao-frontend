import { useEffect, useMemo, useRef, useState } from 'react';
import {focusExperimentTarget} from './student-experiment-navigation';
import type {SampleRequest} from './student-sampling-overlay';
import type {DetailNavigation,SourceRequest,PairNavigation} from './student-exploration-source-link';
import { Alert, Button, Select } from 'antd';
import { LineChartOutlined } from '@ant-design/icons';
import type { ObservationEvidence, MonitoringBaseline } from './lab-monitoring-reference';
import type { Landmark } from './diffusion-lab-map';
import MonitoringLocationMap from './monitoring-location-map';
import MonitoringMultipoint from './monitoring-multipoint';
import { stamp } from './common';
import s from '../../styles/monitoring-explorer.module.css';

const engine=require('../../../local/monitoring-explorer.cjs');
const spatial=require('../../../local/monitoring-location.cjs');
const samplingEngine=require('../../../local/student-sampling-overlay.cjs');
const linkEngine=require('../../../local/student-exploration-source-link.cjs');
export type Entry={key:string;id:string;version:number;kind:'current'|'baseline';pointId:string|null;point:string;parameter:string;unit:string;value:number;measuredAt:string;time:number;source:string;phase:'initial'|'middle'|'late'|null;configVersion:number|null;lon:number|null;lat:number|null};
export type Series={id:string;point:string;pointId:string|null;parameter:string;unit:string;entries:Entry[];current:number};
type Projection={series:Series[];excluded:number};
type Comparison={delta:number;percent:number|null;direction:'increase'|'decrease'|'same';elapsedMs:number;unit:string};
type Plot={first:number;last:number;min:number;max:number;points:{key:string;x:number;y:number}[]};
const phases={initial:'事故初期',middle:'事故中期',late:'事故后期'};
const format=(n:number)=>Number(n.toPrecision(7)).toLocaleString('zh-CN',{maximumSignificantDigits:7,useGrouping:false});
const date=(time:number)=>stamp(new Date(time).toISOString());
const label=(entry:Entry)=>`${entry.kind==='current'?'本阶段':entry.phase?phases[entry.phase]:'较早阶段'} · ${stamp(entry.measuredAt)} · ${format(entry.value)} ${entry.unit} · ${entry.id} · v${entry.version}`;
const elapsed=(ms:number)=>{
  const minutes=ms/60000;
  return minutes>=1440?format(minutes/1440)+' 天':minutes>=60?format(minutes/60)+' 小时':minutes>=1?format(minutes)+' 分钟':format(ms/1000)+' 秒';
};
function RecordDetail({entry,currentPhase,version}:{entry:Entry;currentPhase:string;version:number}){
  return <div className={s.record}><div><span>{entry.kind==='current'?currentPhase:entry.phase?phases[entry.phase]:'较早阶段'} · 配置 v{entry.configVersion??version}</span><strong>{format(entry.value)} <small>{entry.unit}</small></strong></div>
    <dl><dt>记录编号</dt><dd>{entry.id}</dd><dt>采样时间</dt><dd>{stamp(entry.measuredAt)}</dd><dt>记录版本</dt><dd>v{entry.version}</dd><dt>记录坐标</dt><dd>{entry.lon==null||entry.lat==null?'未记录':entry.lon.toFixed(4)+'，'+entry.lat.toFixed(4)}</dd><dt>数据来源</dt><dd>{entry.source}</dd></dl></div>;
}

export default function MonitoringExplorer({records,baselines,phaseName,version,onUse,landmarks,onLocateLandmark,referenceRecords=records,sampleNavigation,sourceNavigation,pairNavigation,onReturnNote}:{records:ObservationEvidence[];baselines:MonitoringBaseline[];phaseName:string;version:number;onUse?:(recordId:string,baselineId?:string)=>void;landmarks?:Landmark[];onLocateLandmark?:(id:string)=>void;referenceRecords?:ObservationEvidence[];sourceNavigation?:DetailNavigation<SourceRequest>;pairNavigation?:PairNavigation;onReturnNote?:()=>void;sampleNavigation?:{scope:string;request:SampleRequest|null;onHandled:(sequence:number,located:boolean)=>void;canLocate:(entry:Entry)=>boolean;onLocate:(entry:Entry)=>void}}){
  const projection:Projection=useMemo(()=>engine.buildSeries(records,baselines),[records,baselines]);
  const pairRequest=pairNavigation?.request;
  const pair=useMemo(()=>pairRequest?linkEngine.resolveMonitoringPair(pairNavigation.scope,pairRequest,projection.series):null,[pairNavigation?.scope,pairRequest,projection.series]);
  const [seriesId,setSeriesId]=useState<string>(pair?.selection.seriesId),[currentId,setCurrentId]=useState<string>(pair?.selection.currentKey),[baselineId,setBaselineId]=useState<string>(pair?.selection.baselineKey);
  const [focusId,setFocusId]=useState<string>();
  const locationRef=useRef<HTMLDivElement>(null);
  const comparisonRef=useRef<HTMLDivElement>(null);
  const group=projection.series.find(item=>item.id===(pair?.selection.seriesId??seriesId))??projection.series[0];
  const current=group?.entries.find(item=>item.kind==='current'&&item.key===(pair?.selection.currentKey??currentId))??group?.entries.filter(item=>item.kind==='current').at(-1);
  const matching=group?.entries.filter(item=>engine.comparable(current,item))??[];
  const baseline=matching.find(item=>item.key===(pair?.selection.baselineKey??baselineId));
  const difference:Comparison|null=engine.compare(current,baseline);
  const focusKey=pair?(focusId===baseline?.key?baseline?.key:current?.key):group?.entries.some(item=>item.key===focusId)?focusId:current?.key;
  const unpairedFocus=group?.entries.find(entry=>entry.key===focusKey&&entry.kind==='baseline'&&entry.key!==baseline?.key);
  const positionRelation=baseline?spatial.positionRelation(current,baseline):null;
  const canReference=!!current&&referenceRecords.filter(item=>item.id===current.id).length===1&&(!baseline||!!difference&&baselines.filter(item=>item.id===baseline.id).length===1);
  const chart:Plot|null=group?engine.plot(group.entries):null;
  const chooseCurrent=(id:string)=>{setCurrentId(id);setBaselineId(undefined);setFocusId(id);};
  const chooseBaseline=(id?:string)=>{setBaselineId(id);setFocusId(id??current?.key);};
  const [notice,setNotice]=useState('');
  const chooseSeries=(id:string)=>{setSeriesId(id);setCurrentId(undefined);setBaselineId(undefined);setFocusId(undefined);setNotice('');};
  const chooseMapRecord=(key:string)=>{
    if(pairRequest){
      if(pair&&(key===pair.selection.currentKey||key===pair.selection.baselineKey)){setFocusId(key);setNotice('');}
      else setNotice('当前保留笔记中的两条原记录；如需选择其他记录，请先解除笔记对照。');
      return;
    }
    const selection=spatial.selectRecord(projection.series,key,current?.key);
    if(!selection)return;
    setSeriesId(selection.seriesId);setCurrentId(selection.currentKey);setBaselineId(selection.baselineKey);setFocusId(selection.focusKey);
    setNotice(selection.unpaired?'当前所选较早记录没有可直接配对的本阶段记录；仅查看该记录。':
      selection.baselineKey&&selection.currentKey!==current?.key?'已切换至可与该较早记录配对的本阶段采样记录。':'');
  };
  const handledRequest=useRef<{scope:string;sequence:number}|null>(null);
  const [pendingLocation,setPendingLocation]=useState<{scope:string;sequence:number;key:string;seriesId:string}|null>(null);
  useEffect(()=>{
    const req=sampleNavigation?.request;
    if(!req){setPendingLocation(previous=>previous?null:previous);return;}
    if(handledRequest.current?.scope===req.scope&&handledRequest.current.sequence===req.sequence)return;
    handledRequest.current={scope:req.scope,sequence:req.sequence};
    const entry=samplingEngine.resolveRequest(sampleNavigation.scope,samplingEngine.catalog(referenceRecords),projection.series,req);
    const selection=entry?spatial.selectRecord(projection.series,entry.key,undefined):null;
    if(entry&&selection){
      setSeriesId(selection.seriesId);setCurrentId(selection.currentKey);setBaselineId(undefined);setFocusId(selection.focusKey);
      setPendingLocation({scope:req.scope,sequence:req.sequence,key:entry.key,seriesId:selection.seriesId});setNotice('');
      return;
    }
    setPendingLocation(null);setNotice('原采样记录已不可用或不在当前列表内，请重新选择。');
    sampleNavigation.onHandled(req.sequence,false);
  },[sampleNavigation,referenceRecords,projection]);
  useEffect(()=>{
    const req=sampleNavigation?.request;
    if(!pendingLocation)return;
    if(!req||req.scope!==pendingLocation.scope||req.sequence!==pendingLocation.sequence){setPendingLocation(previous=>linkEngine.clearPending(previous,pendingLocation));return;}
    const handle=requestAnimationFrame(()=>{
      const entry=samplingEngine.resolveRequest(sampleNavigation.scope,samplingEngine.catalog(referenceRecords),projection.series,req);
      const located=!!entry&&entry.key===pendingLocation.key&&group?.id===pendingLocation.seriesId&&current?.key===pendingLocation.key&&focusKey===pendingLocation.key&&focusExperimentTarget(locationRef.current);
      setPendingLocation(previous=>linkEngine.clearPending(previous,pendingLocation));
      setNotice(located?'已定位所选原始采样记录；仅浏览，未更改正式引用。':'未能定位所选原采样记录，请重新选择。');
      sampleNavigation.onHandled(req.sequence,located);
    });
    return ()=>cancelAnimationFrame(handle);
  },[pendingLocation,sampleNavigation,referenceRecords,projection,group?.id,current?.key,focusKey]);
  const handledSource=useRef<{scope:string;sequence:number}|null>(null);
  const [pendingSource,setPendingSource]=useState<{scope:string;sequence:number;key:string;seriesId:string;currentKey:string;baselineKey?:string}|null>(null);
  useEffect(()=>{
    const req=sourceNavigation?.request;
    if(!req){setPendingSource(previous=>previous?null:previous);return;}
    if(handledSource.current?.scope===req.scope&&handledSource.current.sequence===req.sequence)return;
    handledSource.current={scope:req.scope,sequence:req.sequence};
    const target=req.mode==='pair'?linkEngine.resolveMonitoringPair(sourceNavigation.scope,req,projection.series):linkEngine.resolveMonitoring(sourceNavigation.scope,req,projection.series,current?.key);
    if(!target){
      setPendingSource(null);setNotice('原笔记监测资料已不可用或不再满足原对照条件，未替换为其他记录。');sourceNavigation.onHandled(req.sequence,false);return;
    }
    const selection=target.selection;
    setSeriesId(selection.seriesId);setCurrentId(selection.currentKey);setBaselineId(selection.baselineKey);setFocusId(selection.focusKey);
    setPendingSource({scope:req.scope,sequence:req.sequence,key:target.entry.key,seriesId:selection.seriesId,currentKey:selection.currentKey,baselineKey:selection.baselineKey});
    setNotice('');
  },[sourceNavigation?.scope,sourceNavigation?.request,projection]);
  useEffect(()=>{
    const req=sourceNavigation?.request;
    if(!pendingSource)return;
    if(!req||req.scope!==pendingSource.scope||req.sequence!==pendingSource.sequence){setPendingSource(previous=>linkEngine.clearPending(previous,pendingSource));return;}
    const handle=requestAnimationFrame(()=>{
      const target=req.mode==='pair'?linkEngine.resolveMonitoringPair(sourceNavigation.scope,req,projection.series):linkEngine.resolveMonitoring(sourceNavigation.scope,req,projection.series,current?.key);
      const located=!!target&&target.entry.key===pendingSource.key&&group?.id===pendingSource.seriesId&&(focusKey===pendingSource.key||req.mode==='pair'&&focusKey===pendingSource.baselineKey)&&
        current?.key===pendingSource.currentKey&&baseline?.key===pendingSource.baselineKey&&
        (req.mode==='pair'?!!difference&&target.selection.baselineKey===baseline?.key&&focusExperimentTarget(comparisonRef.current):focusExperimentTarget(locationRef.current));
      setPendingSource(previous=>linkEngine.clearPending(previous,pendingSource));
      setNotice(located?(req.mode==='pair'?'已载入笔记中的两条原监测记录；未更改正式引用。':target.selection.unpaired?'已定位笔记中的较早原记录；无可直接配对的本阶段记录，仅浏览。':'已定位笔记中的原监测记录及时间图；仅浏览，未更改正式引用。'):
        '原笔记监测记录未能定位，请返回笔记核对。');
      sourceNavigation.onHandled(req.sequence,located);
    });
    return ()=>cancelAnimationFrame(handle);
  },[pendingSource,sourceNavigation,projection,group?.id,current?.key,baseline?.key,focusKey]);
  if(pairRequest&&!pair)return <section className={s.explorer} aria-label="原笔记监测对照不可用">
    <Alert type="warning" showIcon message="原笔记监测对照已不可用或不再满足直接比较条件，未替换记录。"/>
    {onReturnNote&&<Button onClick={onReturnNote}>返回刚才的对照笔记</Button>}
    <Button onClick={pairNavigation.onDetach}>解除笔记对照，继续浏览</Button>
  </section>;
  return <section className={s.explorer} aria-label="监测数据交互判读">
    <div className={s.head}><LineChartOutlined/><div><h3>监测数据交互判读</h3><p>按同一监测点、项目和单位查看已开放记录。在点位图或时间图选择记录，核对采样位置、数值差异与来源。</p></div></div>
    {projection.excluded>0&&<Alert type="warning" message={`${projection.excluded} 条记录存在格式、质控或重复身份冲突，未纳入图表。原始资料仍可在记录表中核查。`}/>}
    {!group||!current||!chart?<><p className={s.empty}>本阶段暂无可绘制的有效监测记录。不会补造样例或估计采样值。</p>{notice&&<Alert type="info" message={notice}/>}</>:<>
      <div ref={locationRef} tabIndex={-1} aria-label="原始采样点位图">
        {onReturnNote&&<Button size="small" onClick={onReturnNote}>返回刚才的对照笔记</Button>}
        <MonitoringLocationMap series={projection.series} focusKey={focusKey} currentKey={current.key} baselineKey={baseline?.key}
          onSelect={chooseMapRecord} landmarks={landmarks} onLocateLandmark={onLocateLandmark}
          onLocateSample={sampleNavigation?.onLocate} canLocateSample={sampleNavigation?.canLocate}/>
      </div>
      <label className={s.seriesLabel}>监测序列<Select showSearch optionFilterProp="label" aria-label="选择监测点项目及单位" value={group.id} disabled={!!pairRequest}
        options={projection.series.map(item=>({value:item.id,label:`${item.point} · ${item.parameter}（${item.unit}）${item.pointId?' · 点位 '+item.pointId:' · 未记录点位标识'}`}))} onChange={chooseSeries}/></label>
      <div ref={comparisonRef} tabIndex={-1} aria-label="监测时间图与记录对照" className={s.workspace}>
        <div className={s.chartCard}>
          <div className={s.chartHead}><strong>{group.parameter}（{group.unit}）</strong><span>{group.entries.length} 条记录 · 按实际采样时间排列</span></div>
          <div className={s.chart}>
            <div className={s.yAxis}><span>{format(chart.max)}</span><span>{format(chart.min/2+chart.max/2)}</span><span>{format(chart.min)}</span></div>
            <div className={s.plotArea}>
              <div className={s.plot} aria-label="监测数据散点时间图">
                {group.entries.map(entry=>{
                  const point=chart.points.find(p=>p.key===entry.key)!;
                  return <button key={entry.key} type="button" className={s.point} data-kind={entry.kind} data-selected={entry.key===current.key||entry.key===baseline?.key} data-focus={entry.key===focusKey}
                    style={{left:`${Math.max(0,Math.min(100,point.x*100))}%`,top:`${Math.max(0,Math.min(100,point.y*100))}%`}}
                    aria-label={label(entry)} aria-pressed={entry.key===current.key||entry.key===baseline?.key} title={label(entry)} onClick={()=>chooseMapRecord(entry.key)}/>;
                })}
              </div>
            </div>
            <div className={s.xAxis}><span>{group.entries.length===1?stamp(group.entries[0].measuredAt):date(chart.first)}</span><span>{group.entries.length===1?'':date(chart.last)}</span></div>
          </div>
          <div className={s.legend}><span><i data-kind="current"/>本阶段记录</span><span><i data-kind="baseline"/>较早阶段记录</span><span>黄色外圈：已选记录；深色边线：当前查看</span></div>
          <p className={s.note}>图中仅显示离散采样值；没有连线插值。{pair?'解除笔记对照后可单独选择其他原记录。':'重叠或相同时间的记录可通过右侧选择框单独查看。'}</p>
        </div>
        <div className={s.controls}>
          {pair&&<>
          <Alert type="info" message="正在核对笔记中的两条原记录" description="本阶段 − 较早记录；可点击两条记录查看位置。"/>
          <Button size="small" onClick={pairNavigation.onDetach}>解除笔记对照，继续浏览</Button>
          {onReturnNote&&<Button size="small" onClick={onReturnNote}>返回刚才的对照笔记</Button>}
          </>}
          <label>本阶段采样记录<Select value={current.key} disabled={!!pairRequest} aria-label="选择本阶段采样记录" showSearch optionFilterProp="label"
            options={group.entries.filter(item=>item.kind==='current').map(item=>({value:item.key,label:label(item)}))} onChange={id=>{chooseCurrent(id);setNotice('');}}/></label>
          <label>较早对照记录<Select value={baseline?.key} allowClear aria-label="选择较早对照记录" placeholder={matching.length?'选择可以比较的较早记录':'暂无可直接配对记录'}
            options={matching.map(item=>({value:item.key,label:label(item)}))} onChange={id=>{chooseBaseline(id);setNotice('');}} disabled={!!pairRequest||!matching.length}/></label>
          {notice&&<Alert type="info" message={notice}/>}
          {!group.pointId&&<Alert type="info" message="缺少稳定的点位标识。只显示单条记录，不按名称推断为同一采样点。"/>}
          {group.pointId&&!matching.length&&<p className={s.note}>只有同一点位标识、同项目、同单位且实际采样时间更早的记录才可直接比较。</p>}
          {difference&&baseline&&<div className={s.difference} role="status"><span>本次 − 较早记录</span><strong>{difference.delta>0?'+':''}{format(difference.delta)} {difference.unit}</strong>
            <span>{difference.direction==='increase'?'本次读数较高':difference.direction==='decrease'?'本次读数较低':'两次读数相同'} · 相隔 {elapsed(difference.elapsedMs)}</span>
            <span>{difference.percent===null?'基准不为正值，不计算相对变化率。':`相对变化 ${difference.percent>0?'+':''}${format(difference.percent)}%`}</span></div>}
          {baseline&&positionRelation!=='same'&&<Alert type="info" message={positionRelation==='different'?'两次记录坐标不同；即使点位标识一致，也不能仅凭差值归因于时间变化。':'至少一条记录缺少有效坐标，无法核对两次采样位置。'}/>}
          {onUse&&!pairRequest&&!canReference&&<Alert type="warning" message="所选记录存在标识重复或差值不可计算，请重新选择后再用于实验。"/>}
          {onUse&&!pairRequest&&<Button type="primary" disabled={!canReference} onClick={()=>onUse(current.id,difference?baseline?.id:undefined)}>{baseline&&difference?'将这组记录用于实验':'将本阶段记录用于实验'}</Button>}
          <p className={s.note}>{onUse&&!pairRequest?"选择、浏览和比较均不修改正式实验。仅点击“用于实验”才会选用相应记录，学生仍需自行撰写解读。":"仅供查看和比较，不修改正式实验。"}</p>
        </div>
      </div>
      <div className={s.details}><RecordDetail entry={current} currentPhase={phaseName} version={version}/>{baseline&&<RecordDetail entry={baseline} currentPhase={phaseName} version={version}/>}
        {unpairedFocus&&<div><p className={s.note}>仅查看较早原记录（不参与差值计算）</p><RecordDetail entry={unpairedFocus} currentPhase={phaseName} version={version}/></div>}</div>
      <MonitoringMultipoint records={records} onLocate={key=>{chooseMapRecord(key);locationRef.current?.focus({preventScroll:true});locationRef.current?.scrollIntoView({block:'start'});}}/>
      <p className={s.note}>数值变化不等于完整污染趋势、来源认定、风险等级或处置成效；还需核对检测方法、条件和适用依据。本工具只读取实验已开放的教学记录，不判断实际风险。</p>
    </>}
  </section>;
}
