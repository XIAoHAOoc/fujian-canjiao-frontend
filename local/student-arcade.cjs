// Original offline puzzles. Seed + bounded legal action history is the
// record; all results and rewards are reconstructed, never stored as balances.
const sandbox=require('./student-sandbox.cjs');
const SCHEMA=1,MAX_ACTIONS=320,MAX_ATTEMPTS=40;
const MODES=[
  {id:'memory',title:'档案配对',description:'翻开档案卡，记住图案位置，找到每一对相同的收藏。',reward:'记忆'},
  {id:'logic',title:'展品逻辑阵',description:'根据档案员留下的相对位置线索，把展品排列成唯一正确的顺序。',reward:'推理'},
  {id:'paint',title:'颜料还原局',description:'调整虚拟颜料模型的方向、强度、散开和步数，复现目标图案。',reward:'颜料'},
];
const LEVELS=[{id:'easy',title:'入门'},{id:'normal',title:'进阶'},{id:'hard',title:'大师'}];
const SYMBOLS=[
  {id:'compass',title:'罗盘'},{id:'book',title:'档案册'},{id:'globe',title:'地球仪'},{id:'flask',title:'颜料瓶'},
  {id:'flag',title:'印章'},{id:'star',title:'星徽'},{id:'leaf',title:'叶片'},{id:'key',title:'钥匙'},
  {id:'clock',title:'时钟'},{id:'camera',title:'相机'},{id:'bulb',title:'灯泡'},{id:'diamond',title:'晶石'},
];
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const rank=level=>LEVELS.findIndex(item=>item.id===level);
const key=(mode,level)=>mode+':'+level;
const validSpec=v=>!!v&&MODES.some(m=>m.id===v.mode)&&rank(v.level)>=0&&integer(v.seed,1,0xffffffff);
function recordKey(studentId){
  if(typeof studentId!=='string'||!studentId)return null;
  try{return 'fjcj:student-arcade:v1:'+encodeURIComponent(studentId);}catch{return null;}
}
function random(seed){let n=seed>>>0;return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296;};}
function shuffle(values,rand){
  const out=[...values];for(let i=out.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;
}
function permutations(items){
  if(items.length===0)return [[]];
  return items.flatMap((item,i)=>permutations(items.filter((_,j)=>j!==i)).map(rest=>[item,...rest]));
}
function obey(order,clue){
  const a=order.indexOf(clue.a),b=order.indexOf(clue.b);
  if(a<0)return false;
  return clue.type==='position'?a===clue.index:clue.type==='before'?a<b:
    clue.type==='next'?b===a+1:clue.type==='near'?Math.abs(a-b)===1:Math.abs(a-b)>1;
}
function describeClue(clue,items){
  const title=id=>items.find(item=>item.id===id)?.title;
  const a=title(clue.a),b=title(clue.b);
  return clue.type==='position'?a+'位于第 '+(clue.index+1)+' 格。':clue.type==='before'?a+'在'+b+'的左边。':
    clue.type==='next'?a+'紧挨着'+b+'的左边。':clue.type==='near'?a+'和'+b+'相邻。':a+'和'+b+'不相邻。';
}
function generate(spec){
  if(!validSpec(spec))return null;
  const rand=random(spec.seed),difficulty=rank(spec.level);
  if(spec.mode==='memory'){
    const pairs=[4,6,8][difficulty],symbols=shuffle(SYMBOLS,rand).slice(0,pairs);
    return {mode:'memory',pairs,deck:shuffle(symbols.flatMap(item=>[item,item]),rand)};
  }
  if(spec.mode==='logic'){
    const items=shuffle(SYMBOLS,rand).slice(0,3+difficulty),answer=shuffle(items.map(item=>item.id),rand);
    let options=[];
    for(let i=0;i<answer.length;i++){
      if(difficulty===0)options.push({type:'position',a:answer[i],index:i});
      for(let j=i+1;j<answer.length;j++){
        options.push({type:'before',a:answer[i],b:answer[j]});
        if(j===i+1)options.push({type:'next',a:answer[i],b:answer[j]},{type:'near',a:answer[i],b:answer[j]});
        else options.push({type:'apart',a:answer[i],b:answer[j]});
      }
    }
    let candidates=permutations(items.map(item=>item.id)),clues=[];
    options=shuffle(options,rand);
    // Pick informative constraints until precisely one permutation remains.
    // Every true pairwise "before" clue belongs to the pool, ensuring
    // termination and uniqueness even when exact positions are unavailable.
    while(candidates.length>1){
      const optionsByValue=options.map(clue=>({clue,remaining:candidates.filter(order=>obey(order,clue))}))
        .filter(item=>item.remaining.length<candidates.length).sort((a,b)=>a.remaining.length-b.remaining.length);
      const best=optionsByValue[Math.floor(rand()*Math.min(3,optionsByValue.length))];
      if(!best)throw Error('Logic generator failed uniqueness invariant');
      clues.push(best.clue);candidates=best.remaining;options=options.filter(clue=>clue!==best.clue);
    }
    return {mode:'logic',items,answer,clues:clues.map(clue=>({...clue,text:describeClue(clue,items)}))};
  }
  const pick=values=>values[Math.floor(rand()*values.length)];
  let direction=pick(Object.keys(sandbox.DIRECTIONS));const drift=difficulty===0?1:pick([1,2]),spread=pick([0,1,2]);
  const frame=difficulty===2?pick([2,3,4,5,6]):[3,4][difficulty];
  const initial={direction:'east',drift:1,spread:1,frame:difficulty===2?3:frame,sensor:'A'};
  if(direction===initial.direction&&drift===initial.drift&&spread===initial.spread&&frame===initial.frame)direction='west';
  const target={direction,drift,spread,frame,sensor:'A'};
  return {mode:'paint',target,initial,controls:{drift:difficulty>0,frame:difficulty===2},goal:sandbox.simulate(target).current};
}
const sameGrid=(a,b)=>a.length===b.length&&a.every((value,i)=>Math.abs(value-b[i])<1e-9);
function paintTrial(raw,puzzle){
  const trial=sandbox.validateTrial(raw);
  if(!trial||trial.sensor!=='A'||trial.drift===0||trial.frame<2||
    !puzzle.controls.drift&&trial.drift!==puzzle.initial.drift||!puzzle.controls.frame&&trial.frame!==puzzle.initial.frame)return null;
  return trial;
}
function canonical(raw,puzzle){
  if(!raw||typeof raw!=='object')return null;
  if(puzzle.mode==='memory'){
    if(raw.type==='cover')return {type:'cover'};
    if(raw.type==='flip'&&integer(raw.index,0,puzzle.deck.length-1))return {type:'flip',index:raw.index};
  }
  if(puzzle.mode==='logic'&&raw.type==='submit'&&Array.isArray(raw.order)&&raw.order.length===puzzle.items.length&&
    Array.from(raw.order).every(id=>puzzle.items.some(item=>item.id===id))&&new Set(raw.order).size===raw.order.length)return {type:'submit',order:[...raw.order]};
  if(puzzle.mode==='paint'&&raw.type==='test'){
    const trial=paintTrial(raw.trial,puzzle);if(trial)return {type:'test',trial};
  }
  return null;
}
function replay(raw){
  if(!validSpec(raw)||!Array.isArray(raw.actions)||raw.actions.length>MAX_ACTIONS)return null;
  const puzzle=generate(raw),actions=[];
  const matched=new Set();let open=[],moves=0,done=false,feedback='',last=null;
  for(const value of Array.from(raw.actions)){
    if(done||moves>=MAX_ATTEMPTS&&puzzle.mode!=='memory')return null;
    const action=canonical(value,puzzle);if(!action)return null;
    if(puzzle.mode==='memory'){
      if(action.type==='cover'){
        if(open.length!==2)return null;open=[];feedback='已盖回卡片。';
      }else{
        if(open.length===2||matched.has(action.index)||open.includes(action.index))return null;
        open.push(action.index);feedback='';
        if(open.length===2){
          moves++;
          if(puzzle.deck[open[0]].id===puzzle.deck[open[1]].id){
            open.forEach(index=>matched.add(index));open=[];feedback='配对成功！';done=matched.size===puzzle.deck.length;
          }else feedback='这两张不同，再记一记位置。';
        }
      }
    }else if(puzzle.mode==='logic'){
      moves++;last=action.order;
      const count=last.filter((id,i)=>id===puzzle.answer[i]).length;
      done=count===last.length;feedback=done?'排列正确，展品归位！':count+'/'+last.length+' 个位置正确，继续核对线索。';
    }else{
      moves++;last=action.trial;
      const current=sandbox.simulate(last).current;
      done=sameGrid(current.grid,puzzle.goal.grid);
      feedback=done?'目标图案已还原！':'图案仍有差异，比较中心位移、分布半径和亮度。';
    }
    actions.push(action);
  }
  const status=done?'complete':actions.length>=MAX_ACTIONS||puzzle.mode!=='memory'&&moves>=MAX_ATTEMPTS?'exhausted':'active';
  const par=puzzle.mode==='memory'?puzzle.pairs:1;
  const stars=done?(moves<=par+(puzzle.mode==='memory'?1:0)?3:moves<=par+(puzzle.mode==='memory'?Math.ceil(puzzle.pairs/2)+1:2)?2:1):0;
  return {record:{mode:raw.mode,level:raw.level,seed:raw.seed,actions},puzzle,matched,open,moves,status,stars,feedback,last};
}
function publicRound(round){
  if(!round)return null;
  const {record,puzzle,matched,open,moves,status,stars,feedback,last}=round;
  const result={mode:record.mode,level:record.level,seed:record.seed,count:record.actions.length,moves,status,stars,feedback,last};
  if(puzzle.mode==='memory')return {...result,pairs:puzzle.pairs,found:matched.size/2,pending:open.length===2,
    cards:puzzle.deck.map((item,index)=>({index,matched:matched.has(index),face:matched.has(index)||open.includes(index)?item:null}))};
  if(puzzle.mode==='logic')return {...result,items:puzzle.items,clues:puzzle.clues.map(clue=>clue.text)};
  const {grid,mx,my,radius,peak}=puzzle.goal;
  return {...result,initial:puzzle.initial,controls:puzzle.controls,goal:{grid,mx,my,radius,peak}};
}
function empty(){return {schema:SCHEMA,active:null,best:{}};}
function readRecord(raw){
  try{
    const value=typeof raw==='string'?JSON.parse(raw):raw;
    if(value?.schema!==SCHEMA||!value.best||typeof value.best!=='object'||Array.isArray(value.best))return null;
    const record=empty();
    if(value.active!==null){const round=replay(value.active);if(round)record.active=round.record;}
    for(const mode of MODES)for(const level of LEVELS){
      const id=key(mode.id,level.id),round=replay(value.best[id]);
      if(round?.status==='complete'&&round.record.mode===mode.id&&round.record.level===level.id)record.best[id]=round.record;
    }
    const active=replay(record.active);
    if(active?.status==='complete'){const id=key(active.record.mode,active.record.level),previous=replay(record.best[id]);if(!previous||active.moves<previous.moves)record.best[id]=active.record;}
    return record;
  }catch{return null;}
}
function project(raw,issue=false){
  const record=readRecord(raw)??empty(),best={},rewards=[];
  for(const mode of MODES)for(const level of LEVELS){
    const id=key(mode.id,level.id),round=replay(record.best[id]);
    if(round?.status==='complete'){
      best[id]={moves:round.moves,stars:round.stars};
      rewards.push({id:'puzzle:'+id,title:mode.reward+level.title+'徽章',detail:mode.title+' · '+level.title+'通关',icon:mode.id});
    }
  }
  if(rewards.length===MODES.length*LEVELS.length)rewards.push({id:'puzzle:master',title:'九宫解谜师',detail:'三种玩法的全部九个难度通关',icon:'master'});
  return {modes:MODES,levels:LEVELS,best,rewards,cleared:Object.keys(best).length,total:9,active:publicRound(replay(record.active)),issue};
}
function transition(raw,action){
  const record=readRecord(raw)??empty(),active=replay(record.active);
  const fail=message=>({ok:false,record,message}),success=(next,message)=>({ok:true,record:next,message});
  if(action?.type==='start'){
    if(active?.status==='active')return fail('已有未完成的挑战，请继续或先结束本局。');
    if(!validSpec(action))return fail('游戏或难度不可用。');
    return success({...record,active:{mode:action.mode,level:action.level,seed:action.seed,actions:[]}},'新挑战已开始。');
  }
  if(!active||active.record.mode!==action?.mode||active.record.level!==action.level||active.record.seed!==action.seed||active.record.actions.length!==action.count)
    return fail('本局状态已变化，请刷新后再操作。');
  if(action.type==='abandon')return success({...record,active:null},'已结束本局，历史最佳和藏品保留。');
  if(action.type!=='play'||active.status!=='active')return fail('当前挑战已结束。');
  const next=replay({...active.record,actions:[...active.record.actions,action.move]});
  if(!next)return fail('该操作暂不可用，请检查当前棋盘。');
  const best={...record.best};
  if(next.status==='complete'){
    const id=key(next.record.mode,next.record.level),previous=replay(best[id]);
    if(!previous||next.moves<previous.moves)best[id]=next.record;
  }
  return success({...record,active:next.record,best},next.status==='complete'?'挑战完成，通关藏品已收录！':next.status==='exhausted'?'本局已达到练习操作上限，可以重新开局。':next.feedback||'已保存本局进度。');
}
module.exports={SCHEMA,MAX_ACTIONS,MAX_ATTEMPTS,MODES,LEVELS,SYMBOLS,recordKey,random,generate,permutations,obey,empty,readRecord,replay,publicRound,project,transition};
