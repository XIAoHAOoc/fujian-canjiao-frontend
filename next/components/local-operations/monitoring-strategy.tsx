import {useMemo} from 'react';
import {Alert,Button,Input,Popconfirm,Radio,Space,Tag} from 'antd';
import {ReplayMap,type ReplayFrame} from './diffusion-replay';
import type {Landmark,Scenario} from './diffusion-lab-map';
import s from '../../styles/monitoring-strategy.module.css';

const engine=require('../../../local/student-monitoring-strategy.cjs');
const replay=require('../../../local/diffusion-replay.cjs');
type Intent='focus'|'contrast'|'later';
type Entry={id:number;frameToken:string;pointToken:string;intent:Intent|null;note:string;archived:boolean};
type Moment={frame:ReplayFrame;token:string;time:number;isCurrent:boolean};
type Candidate={id:string;token:string;point:Landmark;name:string;number:number};
export type StrategyData={timeKey:'elapsed'|'time'|null;frames:Moment[];points:Candidate[]};
export type StrategyState={scope:string;open:boolean;frameToken:string|null;pointToken:string|null;entries:Entry[];sequence:number;notice:'full'|null};
type StrategyView={frame:Moment|null;point:Candidate|null;active:Entry[];archived:Entry[];cell:Entry|null;available:boolean;frameMissing:boolean;pointMissing:boolean};
type Samples={id:string;coordinate:[number,number];count:number}[];
const labels:Record<Intent,string>={focus:'重点观察',contrast:'对照观察',later:'暂不安排'};
const value=(n:number)=>n.toLocaleString('zh-CN',{maximumSignificantDigits:8,useGrouping:false});
const label=(entry:Entry|undefined)=>entry?.intent?labels[entry.intent]:entry?.note?'仅笔记':'未标记';

export default function MonitoringStrategy({scope,state,data,scenario,samples,onState,canRun}:{scope:string;state:StrategyState;data:StrategyData;
  scenario:Scenario;samples:Samples;canRun:boolean;onState:(apply:(previous:StrategyState)=>StrategyState)=>void}){
  const current:StrategyState=engine.current(state,scope),v:StrategyView=engine.view(current,scope,data);
  const frame=v.frame,point=v.point,cell=v.cell;
  const projection=useMemo(()=>current.open&&data.frames.length>=2&&data.points.length?
    replay.mapProjection(data.frames.map(f=>f.frame),scenario,data.points.map(p=>p.point),samples):null,
    [current.open,data,scenario,samples]);
  const selectFrame=(token:string)=>onState(previous=>engine.selectFrame(previous,scope,data,token));
  const selectPoint=(token:string)=>onState(previous=>engine.selectPoint(previous,scope,data,token));
  const chooseCell=(f:Moment,p:Candidate)=>onState(previous=>engine.selectCell(previous,scope,data,f.token,p.token));
  const change=(patch:{intent?:Intent|null;note?:string})=>{
    if(frame&&point)onState(previous=>engine.change(previous,scope,data,frame.token,point.token,patch));
  };
  const frameIndex=data.frames.findIndex(f=>f.token===frame?.token);
  const entryAt=(f:Moment,p:Candidate)=>v.active.find(e=>e.frameToken===f.token&&e.pointToken===p.token);
  const changes:{from:number;to:number;changes:{pointToken:string;name:string;from:Intent;to:Intent}[]}[]=engine.transitions(current,scope,data);
  const marked=data.points.map(p=>({id:p.id,number:p.number}));
  return <section className={s.panel} aria-label="多时刻监测计划">
    <div className={s.heading}><div><h4>多时刻监测计划</h4>
      <p>{v.active.length?('已记录 '+v.active.length+' 项个人观察安排'):'比较已保存计算时刻，自己决定各备选位置的观察安排。'}</p></div>
      <Button size="small" aria-expanded={current.open} onClick={()=>onState(previous=>engine.setOpen(previous,scope,!current.open))}>
        {current.open?'收起多时刻计划':'打开多时刻计划'}
      </Button></div>
    {current.open&&<>
      <p className={s.note}>仅使用本人当前实验的已保存计算，除模型时长外其他参数、计算版本、单位、课堂阈值均一致。模型秒数不是监测采样时间，不生成中间帧或现场监测方案。</p>
      {!data.timeKey?<Alert type="info" message="当前为稳态模型，不提供多时刻推演" description="可以继续使用上方的自主布点比较和现有空间图层对照。"/>:
        data.frames.length<2?<Alert type="info" message="需要至少两个不同的同条件保存计算时刻" description={canRun?'可在原参数表中仅调整模型时长并成功保存计算；不会替你调整或运行参数。':'当前没有足够的同条件时刻，仍可查看与保留已有个人笔记。'}/>:
        !data.points.length?<Alert type="info" message="先在上方加入至少一个有效备选参照点"/>:<>
          <div className={s.timeline} role="group" aria-label="已保存计算时刻">
            <Space wrap>
              <Button size="small" disabled={frameIndex<=0} onClick={()=>selectFrame(data.frames[frameIndex-1].token)}>前一帧</Button>
              <Button size="small" disabled={frameIndex<0||frameIndex>=data.frames.length-1} onClick={()=>selectFrame(data.frames[frameIndex+1].token)}>后一帧</Button>
              <Button size="small" disabled={!!frame?.isCurrent} onClick={()=>{const f=data.frames.find(item=>item.isCurrent);if(f)selectFrame(f.token);}}>当前保存结果</Button>
            </Space>
            <div className={s.times}>{data.frames.map(f=><button key={f.token} type="button" className={s.time}
              aria-pressed={f.token===frame?.token} onClick={()=>selectFrame(f.token)}>
              <strong>{value(f.time)} s</strong><small>{f.isCurrent?'当前结果':'保留快照'}</small>
            </button>)}</div>
          </div>
          {v.frameMissing&&<Alert type="warning" message="原查看快照已失效" description="请选择仍有效的时刻；不会自动切换或复用旧安排。"/>}
          {frame&&<><div className={s.frameInfo}><span>模型时长 <strong>{value(frame.time)} s</strong></span>
            <span>计算域最大值 <strong>{value(frame.frame.result.maximum)} {frame.frame.result.unit}</strong></span>
            {frame.isCurrent?<Tag color="cyan">当前保存结果</Tag>:<Tag>历史计算快照</Tag>}
          </div>
          <ReplayMap projection={projection} frame={frame.frame} showSamples placement={{marked,selectedId:point?.id??'',onSelect:id=>{
            const p=data.points.find(item=>item.id===id);if(p)selectPoint(p.token);
          },history:true}}/>
          <p className={s.note}>地图始终共用全部可用计算、备选位置和原采样坐标的视野。点击编号或下方表格可选位置；域最大值不是该点的模拟浓度。</p></>}
          <div className={s.matrix} role="region" aria-label="备选位置与计算时刻计划表" tabIndex={0}>
            <table><thead><tr><th scope="col">备选位置</th>{data.frames.map(f=><th key={f.token} scope="col">{value(f.time)} s{f.isCurrent&&<small>当前</small>}</th>)}</tr></thead>
              <tbody>{data.points.map(p=><tr key={p.token}><th scope="row">{p.number}. {p.name}</th>{data.frames.map(f=>{
                const entry=entryAt(f,p),selected=f.token===frame?.token&&p.token===point?.token;
                return <td key={f.token}><button type="button" className={s.cell} data-intent={entry?.intent??'none'}
                  aria-pressed={selected} aria-label={p.name+'，'+value(f.time)+' 秒，'+label(entry)}
                  onClick={()=>chooseCell(f,p)}>{label(entry)}{entry?.note&&entry.intent&&<small>有笔记</small>}</button></td>;
              })}</tr>)}</tbody></table>
          </div>
          {v.pointMissing&&<Alert type="warning" message="原查看备选位置已不可用" description="请从有效备选重新选择。"/>}
          {frame&&point&&v.available&&<div className={s.editor}>
            <strong>{point.number}. {point.name} · {value(frame.time)} s</strong>
            <Radio.Group aria-label="个人观察安排" value={cell?.intent??'none'} onChange={event=>change({intent:event.target.value==='none'?null:event.target.value})}>
              <Space wrap><Radio value="focus">重点观察</Radio><Radio value="contrast">对照观察</Radio><Radio value="later">暂不安排</Radio><Radio value="none">未标记</Radio></Space>
            </Radio.Group>
            <label>我的观察依据与待核实问题
              <Input.TextArea aria-label="本时刻与位置的观察依据" value={cell?.note??''} onChange={event=>change({note:event.target.value})}
                maxLength={engine.MAX_NOTE} rows={3} placeholder="我观察到图层发生了什么变化？为什么保留或改变安排？"/>
            </label>
            {cell&&<Popconfirm title="清除此位置在所选时刻的安排和笔记？" okText="清除" cancelText="保留"
              onConfirm={()=>onState(previous=>engine.remove(previous,scope,cell.id))}><Button size="small" danger>清除本格</Button></Popconfirm>}
          </div>}
          {changes.length>0&&<details className={s.changes}><summary>回顾我在相邻保存时刻间的安排变化</summary>
            <ul>{changes.map(pair=><li key={pair.from+'-'+pair.to}>
              <strong>{value(pair.from)} s → {value(pair.to)} s</strong>
              {pair.changes.map(item=><span key={item.pointToken}>{item.name}：{labels[item.from]} → {labels[item.to]}</span>)}
            </li>)}</ul><p className={s.note}>仅回顾你明确填写的标记变化，不评价安排优劣或推断污染风险。</p>
          </details>}
        </>}
      {!v.available&&v.active.length>0&&<details className={s.changes}><summary>剩余有效时刻的个人安排（只读）</summary>
        <p className={s.note}>当前同条件序列不足，保留仍有效的记录，不新增或修改安排。</p>
        <ul>{v.active.map(entry=>{
          const f=data.frames.find(item=>item.token===entry.frameToken),p=data.points.find(item=>item.token===entry.pointToken);
          return f&&p?<li key={entry.id}><strong>{p.name} · {value(f.time)} s · {label(entry)}</strong>
            {entry.note&&<span>{entry.note}</span>}
            <Popconfirm title="清除这项个人安排及笔记？" okText="清除" cancelText="保留"
              onConfirm={()=>onState(previous=>engine.remove(previous,scope,entry.id))}><Button size="small" danger>清除</Button></Popconfirm>
          </li>:null;
        })}</ul>
      </details>}
      {current.notice==='full'&&<Alert type="warning" message="本页最多保留40项安排和失效笔记，请先清除不需要的记录。"/>}
      {v.archived.length>0&&<details className={s.archive}><summary>{v.archived.length} 项已失效安排（仅保留个人笔记）</summary>
        <p className={s.note}>对应备选或计算已不在当前同条件系列；不显示旧位置、计算值或旧安排，不会自动恢复。需要重新选择并填写。</p>
        <ul>{v.archived.map(entry=><li key={entry.id}><span>{entry.note||'未填写个人笔记'}</span>
          <Popconfirm title="移除该失效记录及个人笔记？" okText="移除" cancelText="保留" onConfirm={()=>onState(previous=>engine.remove(previous,scope,entry.id))}>
            <Button size="small" danger>移除</Button>
          </Popconfirm></li>)}</ul>
      </details>}
      <p className={s.note}>所有标记仅供个人课堂观察，当前页内存保留，不作为实际监测部署、风险判断或正式布点答案，不计分。</p>
    </>}
  </section>;
}
