import { useMemo, useState } from 'react';
import { Alert, Button, Modal, Popconfirm, Progress, Space } from 'antd';
import { ApartmentOutlined, BookOutlined, BranchesOutlined, BulbOutlined, CameraOutlined, CheckCircleFilled, ClockCircleOutlined, CompassOutlined, ExperimentOutlined, FlagOutlined, GlobalOutlined, KeyOutlined, QuestionOutlined, ReloadOutlined, SketchOutlined, StarFilled, TrophyOutlined } from '@ant-design/icons';
import s from '../../styles/student-arcade.module.css';
const sandbox=require('../../../local/student-sandbox.cjs');
type Mode='memory'|'logic'|'paint';
type Level='easy'|'normal'|'hard';
type Symbol={id:string;title:string};
type Trial={direction:'east'|'west'|'north'|'south';drift:number;spread:number;frame:number;sensor:'A'};
type Heat={grid:number[];mx:number;my:number;radius:number;peak:number};
type Move={type:'flip';index:number}|{type:'cover'}|{type:'submit';order:string[]}|{type:'test';trial:Trial};
type RoundBase={mode:Mode;level:Level;seed:number;count:number;moves:number;status:'active'|'complete'|'exhausted';stars:number;feedback:string};
type Memory=RoundBase&{mode:'memory';pairs:number;found:number;pending:boolean;cards:{index:number;matched:boolean;face:Symbol|null}[]};
type Logic=RoundBase&{mode:'logic';items:Symbol[];clues:string[];last:string[]|null};
type Paint=RoundBase&{mode:'paint';initial:Trial;controls:{drift:boolean;frame:boolean};goal:Heat;last:Trial|null};
export type ArcadeRound=Memory|Logic|Paint;
export type ArcadeView={modes:{id:Mode;title:string;description:string}[];levels:{id:Level;title:string}[];best:Record<string,{moves:number;stars:number}>;rewards:{id:string;title:string;detail:string;icon:string}[];cleared:number;total:number;active:ArcadeRound|null;issue:boolean};
export type ArcadeAction={type:'start';mode:Mode;level:Level;seed:number}|{type:'play'|'abandon';mode:Mode;level:Level;seed:number;count:number;move?:Move};
export type ArcadeResult={ok:boolean;message:string};
const modeIcons={memory:BookOutlined,logic:ApartmentOutlined,paint:ExperimentOutlined};
const symbols:Record<string,typeof TrophyOutlined>={compass:CompassOutlined,book:BookOutlined,globe:GlobalOutlined,flask:ExperimentOutlined,flag:FlagOutlined,star:StarFilled,leaf:BranchesOutlined,key:KeyOutlined,clock:ClockCircleOutlined,camera:CameraOutlined,bulb:BulbOutlined,diamond:SketchOutlined};
const symbolTone:Record<string,string>={compass:'#2e7779',book:'#87544a',globe:'#346fa5',flask:'#8a61ad',flag:'#aa6b28',star:'#967522',leaf:'#51845f',key:'#956635',clock:'#50658c',camera:'#746596',bulb:'#a76b28',diamond:'#6d6cab'};
const seed=()=>{const bytes=new Uint32Array(1);if(typeof window!=='undefined'&&window.crypto?.getRandomValues)window.crypto.getRandomValues(bytes);else bytes[0]=Math.floor(Math.random()*0xffffffff);return bytes[0]||1;};
function Stars({count}:{count:number}){return <span className={s.stars} aria-label={count+' 星'}>{[1,2,3].map(n=><StarFilled key={n} data-lit={n<=count}/>)}</span>;}
function Glyph({item}:{item:Symbol}){const Icon=symbols[item.id]??QuestionOutlined;return <span className={s.glyph} style={{color:symbolTone[item.id]??'#48717f'}} aria-hidden="true"><Icon/></span>;}

function MemoryGame({round,play}:{round:Memory;play:(move:Move)=>void}){
  return <div className={s.gameBody}>
    <div className={s.gameStats}><strong>已配对 {round.found}/{round.pairs}</strong><span>尝试 {round.moves} 次</span></div>
    <Progress percent={Math.round(100*round.found/round.pairs)} showInfo={false} strokeColor="#258a80"/>
    <div className={s.cards} data-pairs={round.pairs} aria-label="记忆翻牌棋盘">
      {round.cards.map(card=><button key={card.index} type="button" className={s.card} data-revealed={!!card.face} data-matched={card.matched}
        disabled={round.status!=='active'||card.matched||!!card.face||round.pending} aria-label={`第 ${card.index+1} 张卡片${card.face?'：'+card.face.title:'，未翻开'}${card.matched?'，已配对':''}`}
        onClick={()=>play({type:'flip',index:card.index})}>{card.face?<><Glyph item={card.face}/><strong>{card.face.title}</strong>{card.matched&&<CheckCircleFilled className={s.matched}/>}</>:<><QuestionOutlined/><small>{card.index+1}</small></>}</button>)}
    </div>
    <div className={s.actionLine}><span role="status">{round.feedback||'依次翻开两张档案卡。'}</span>{round.pending&&round.status==='active'&&<Button type="primary" onClick={()=>play({type:'cover'})}>盖回这两张</Button>}</div>
  </div>;
}
function LogicGame({round,play}:{round:Logic;play:(move:Move)=>void}){
  const [order,setOrder]=useState<string[]>(round.last??[]);
  const items=round.items,disabled=round.status!=='active';
  return <div className={s.gameBody}>
    <div className={s.gameStats}><strong>按从左到右的顺序归档</strong><span>提交 {round.moves} 次</span></div>
    <div className={s.logicLayout}>
      <div className={s.clueSheet}><h3><BookOutlined/> 档案员的线索</h3><ul>{round.clues.map((clue,i)=><li key={i}>{clue}</li>)}</ul></div>
      <div className={s.arrange}><h3>点击展品，依次放入空格</h3><div className={s.tokens}>{items.map(item=><button type="button" key={item.id} className={s.token}
        disabled={disabled||order.includes(item.id)} onClick={()=>setOrder(old=>old.includes(item.id)?old:[...old,item.id])}><Glyph item={item}/>{item.title}</button>)}</div>
        <div className={s.order} style={{gridTemplateColumns:`repeat(${items.length},minmax(0,1fr))`}} aria-label="当前排列">{items.map((_,index)=>{
          const item=items.find(item=>item.id===order[index]);return <div key={index} className={s.position}><small>{index+1}</small>{item?<><Glyph item={item}/><strong>{item.title}</strong></>:<span>空</span>}</div>;
        })}</div>
        <Space wrap><Button size="small" disabled={disabled||!order.length} onClick={()=>setOrder(old=>old.slice(0,-1))}>撤回</Button>
          <Button size="small" disabled={disabled||!order.length} onClick={()=>setOrder([])}>清空</Button>
          <Button type="primary" disabled={disabled||order.length!==items.length} onClick={()=>play({type:'submit',order})}>核对排列</Button></Space>
      </div>
    </div>
    <div className={s.feedback} role="status">{round.feedback||'每局线索只有一个满足所有条件的答案。'}</div>
  </div>;
}
function HeatMap({heat,title}:{heat:Heat;title:string}){
  return <div className={s.heatPanel}><h3>{title}</h3><div className={s.heatGrid} role="img" aria-label={title+'：虚拟 15×15 颜料格，中心横向 '+heat.mx.toFixed(2)+'，纵向 '+heat.my.toFixed(2)+'，分布半径 '+heat.radius.toFixed(2)}>
    {heat.grid.map((value,index)=><i key={index} style={{backgroundColor:`rgba(57,38,148,${Math.min(1,Math.sqrt(Math.max(0,value))*1.8)})`}}/>)}</div>
    <div className={s.heatMetrics}><span>中心 ({heat.mx.toFixed(2)}, {heat.my.toFixed(2)})</span><span>半径 {heat.radius.toFixed(2)}</span><span>峰值 {heat.peak.toFixed(3)}</span></div></div>;
}
function PaintGame({round,play}:{round:Paint;play:(move:Move)=>void}){
  const [trial,setTrial]=useState<Trial>(round.last??round.initial);
  const current:Heat=useMemo(()=>sandbox.simulate(trial).current,[trial]);
  const disabled=round.status!=='active';
  const update=(field:keyof Trial,value:string|number)=>setTrial(old=>({...old,[field]:value}));
  const control=(field:keyof Trial,label:string,values:{value:string|number;label:string}[],fixed=false)=><div className={s.control}><strong>{label}</strong><div role="group" aria-label={label}>{values.map(v=><button type="button" key={v.value} disabled={disabled||fixed} aria-pressed={trial[field]===v.value} onClick={()=>update(field,v.value)}>{v.label}</button>)}</div></div>;
  return <div className={s.gameBody}>
    <div className={s.gameStats}><strong>比对两幅虚拟颜料图</strong><span>验证 {round.moves} 次</span></div>
    <div className={s.heatPair}><HeatMap heat={round.goal} title="目标图案"/><HeatMap heat={current} title="我的还原"/></div>
    <div className={s.legend}><span>低</span><i/><span>高</span><small>同一固定颜色映射 · 无量纲</small></div>
    <div className={s.controls}>
      {control('direction','流动方向',[{value:'north',label:'↑ 上'},{value:'east',label:'→ 右'},{value:'south',label:'↓ 下'},{value:'west',label:'← 左'}])}
      {control('drift',round.controls.drift?'流动强度':'流动强度（固定）',[{value:1,label:'弱'},{value:2,label:'强'}],!round.controls.drift)}
      {control('spread','散开程度',[{value:0,label:'低'},{value:1,label:'中'},{value:2,label:'高'}])}
      {control('frame',round.controls.frame?'观察步数':'观察步数（固定）',[2,3,4,5,6].map(value=>({value,label:String(value)})),!round.controls.frame)}
    </div>
    <div className={s.actionLine}><span role="status">{round.feedback||'调整参数，预览实时变化，尽量与目标一致。'}</span><Button type="primary" disabled={disabled} onClick={()=>play({type:'test',trial})}>检验图案</Button></div>
    <small className={s.note}>使用独立的虚拟颜料网格，不预测真实污染物扩散，也不改变实验沙盒原有参数或发现。</small>
  </div>;
}
export function ArcadePlay({round,play}:{round:ArcadeRound;play:(move:Move)=>void}){
  return <>
    {round.mode==='memory'?<MemoryGame round={round} play={play}/>:round.mode==='logic'?<LogicGame round={round} play={play}/>:<PaintGame round={round} play={play}/>}
    {round.status==='complete'&&<div className={s.victory}><TrophyOutlined/><div><h3>挑战完成！ <Stars count={round.stars}/></h3><p>已获得通关藏品，可在探索小屋展柜中摆放。共尝试 {round.moves} 次。</p></div></div>}
    {round.status==='exhausted'&&<Alert type="info" showIcon message="本局达到练习操作上限，可重新挑战。历史收藏不会减少。"/>}
  </>;
}
export default function StudentArcade({view,dispatch}:{view:ArcadeView;dispatch:(action:ArcadeAction)=>ArcadeResult}){
  const [open,setOpen]=useState(false),[notice,setNotice]=useState<ArcadeResult|null>(null);
  const round=view.active,active=round?.status==='active';
  const title=view.modes.find(m=>m.id===round?.mode)?.title,levelTitle=view.levels.find(l=>l.id===round?.level)?.title;
  const run=(action:ArcadeAction)=>{const result=dispatch(action);setNotice(result);return result;};
  const start=(mode:Mode,level:Level)=>{if(run({type:'start',mode,level,seed:seed()}).ok)setOpen(true);};
  const act=(type:'play'|'abandon',move?:Move)=>{if(round){const result=run({type,move,mode:round.mode,level:round.level,seed:round.seed,count:round.count});if(result.ok&&type==='abandon')setOpen(false);}};
  return <section className={s.arcade} aria-label="校园益智馆">
    <header className={s.header}><div><h2>校园益智馆</h2><p>三种玩法，每种三个难度。不限时挑战，通关收藏随时摆进探索小屋。</p></div><div className={s.collection}><TrophyOutlined/><strong>{view.cleared}/{view.total}</strong><span>难度已通关</span></div></header>
    <Progress percent={Math.round(100*view.cleared/view.total)} showInfo={false} strokeColor="#b48b39" trailColor="#e6ecec"/>
    {view.issue&&<Alert type="warning" message="本机益智馆记录格式异常；可重新开始，其他探索收藏不受影响。"/>}
    {round&&<div className={s.continue}><div><strong>{title} · {levelTitle}</strong><p>{active?'进行中，已尝试 '+round.moves+' 次':round.status==='complete'?'上次挑战已完成':'上次挑战已结束'}</p></div>
      <Space wrap><Button type="primary" onClick={()=>{setNotice(null);setOpen(true);}}>{active?'继续挑战':'查看结果'}</Button>
        {active&&<Popconfirm title="结束当前挑战？" description="本局未完成的操作将清除，历史通关和最佳记录保留。" okText="结束本局" cancelText="继续" onConfirm={()=>act('abandon')}><Button>换个挑战</Button></Popconfirm>}</Space></div>}
    <div className={s.modes}>{view.modes.map(mode=>{const Icon=modeIcons[mode.id];return <article className={s.mode} key={mode.id} data-mode={mode.id}>
      <div className={s.modeTop}><div className={s.modeIcon}><Icon/></div><h3>{mode.title}</h3></div><p>{mode.description}</p>
      <div className={s.levels}>{view.levels.map(level=>{const best=view.best[mode.id+':'+level.id];return <button type="button" key={level.id} disabled={active} onClick={()=>start(mode.id,level.id)} aria-label={mode.title+' '+level.title+(best?'，最佳 '+best.moves+' 次':'，开始挑战')}>
        <strong>{level.title}</strong><Stars count={best?.stars??0}/><small>{best?'最佳 '+best.moves+' 次':'开始挑战'}</small></button>;})}</div>
    </article>;})}</div>
    {view.cleared===view.total&&<div className={s.master}><TrophyOutlined/> 九宫解谜师 · 九个难度全部通关，特殊藏品已收录</div>}
    {!open&&notice&&!notice.ok&&<Alert type="warning" message={notice.message} showIcon closable onClose={()=>setNotice(null)}/>}
    <Modal open={open&&!!round} title={title&&levelTitle?title+' · '+levelTitle:'校园益智馆'} width={round?.mode==='paint'?880:760} footer={null} maskClosable={false} destroyOnClose onCancel={()=>setOpen(false)}>
      {round&&<div className={s.modalBody}>
        {notice&&!notice.ok&&<Alert type="warning" showIcon message={notice.message} closable onClose={()=>setNotice(null)}/>}
        <ArcadePlay key={round.mode+':'+round.level+':'+round.seed} round={round} play={move=>act('play',move)}/>
        <div className={s.modalFoot}><small>翻牌及已提交的排列/参数挑战自动保存；未提交的编辑仅在本次打开时保留。</small><Space wrap>
          <Button onClick={()=>setOpen(false)}>{active?'保存并返回':'返回益智馆'}</Button>
          {!active&&<Button type="primary" icon={<ReloadOutlined/>} onClick={()=>start(round.mode,round.level)}>再玩一局</Button>}</Space></div>
      </div>}
    </Modal>
    <small className={s.note}>每局随机生成原创谜题。藏品和最佳纪录保存在当前学生的本机浏览器，不额外增加经验或正式成绩。</small>
  </section>;
}
