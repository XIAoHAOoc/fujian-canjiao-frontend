// Optional student-only case puzzle. It uses the displayed teaching material,
// never formal practice answers, grades or emergency-action instructions.
const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g,' ') : '';
const shuffle = (items, random) => {
  const result = [...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
};
function generator(seed){
  let n=Number(seed)>>>0;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
function buildDeck(definition, seed=0){
  const stages=Array.isArray(definition?.stages)?definition.stages:[];
  const random=generator(seed), archive=[], evidence=[];
  const names=stages.map(stage=>clean(stage?.name));
  const usableNames=names.length>=2&&names.length<=8&&names.every(Boolean)&&new Set(names).size===names.length;
  const labels=new Map();
  const entries=stages.flatMap((stage,stageIndex)=>(Array.isArray(stage?.actions)?stage.actions:[]).flatMap((action,actionIndex)=>{
    const title=clean(action?.eventAction),card=clean(action?.infoName);
    if(!title)return [];
    const label=card&&card!==title?`${title} · ${card}`:title;
    const entry={action,actionIndex,stageIndex,label,title};
    if(!action.reviewQuestion){
      if(!labels.has(label))labels.set(label,new Set());
      labels.get(label).add(stageIndex);
    }
    return [entry];
  }));
  if(usableNames){
    stages.forEach((_,stageIndex)=>{
      // Never ask the learner to choose between two acts that share the same clue.
      const candidates=entries.filter(entry=>entry.stageIndex===stageIndex&&!entry.action.reviewQuestion&&
        entry.label.length<=100&&labels.get(entry.label)?.size===1);
      if(!candidates.length)return;
      const {actionIndex,label,title}=shuffle(candidates,random)[0];
      archive.push({
        id:`archive:${stageIndex}:${actionIndex}`,kind:'archive',prompt:'这份线索在案例演示中属于哪一幕？',clue:label,
        choices:shuffle(names.map((name,index)=>({id:'stage:'+index,label:name})),random),correct:'stage:'+stageIndex,
        hint:`回忆案例演示目录中的第 ${stageIndex+1} 幕。`,source:`第 ${stageIndex+1} 幕 · ${names[stageIndex]} · ${title}`,
        explanation:`教学资料中的「${label}」归档在「${names[stageIndex]}」。这是案例编排，不代表真实现场的处置顺序。`,
      });
    });
  }
  for(const {action,stageIndex,actionIndex,title} of entries){
    const q=action.reviewQuestion;
    if(!q||!Array.isArray(q.choices)||q.choices.length<2||q.choices.length>6)continue;
    const prompt=clean(q.prompt),answer=clean(q.answer),choices=q.choices.map(clean);
    // Only reuse explicitly authored, unambiguous single-answer questions.
    if(!prompt||prompt.length>600||!answer||choices.some(choice=>!choice||choice.length>600)||
      new Set(choices).size!==choices.length||!choices.includes(answer))continue;
    evidence.push({
      id:`evidence:${stageIndex}:${actionIndex}`,kind:'evidence',prompt,clue:'',
      choices:shuffle(choices.map((label,index)=>({id:'choice:'+index,label})),random),correct:'choice:'+choices.indexOf(answer),
      hint:`回到第 ${stageIndex+1} 幕「${names[stageIndex]||'案例资料'}」的研判资料寻找依据。`,
      source:`第 ${stageIndex+1} 幕 · ${names[stageIndex]||'案例资料'} · ${title}`,
      explanation:'这道题的结论来自案例中已有的研判题；可回看对应信息卡了解理由。',
    });
  }
  // Up to six archive rounds plus authored evidence checks (more when archives are sparse).
  // The mix varies with the case material and does not invent new correct answers.
  return shuffle([...archive.slice(0,6),...shuffle(evidence,random).slice(0,Math.max(2,6-archive.length))],random).slice(0,8);
}
function newSession(deck){
  return {index:0,rounds:deck.map(()=>({wrong:[],hintUsed:false,solved:false}))};
}
function withRound(session,round){
  return {...session,rounds:session.rounds.map((item,index)=>index===session.index?round:item)};
}
function choose(deck,session,choiceId){
  const question=deck[session.index],round=session.rounds[session.index];
  if(!question||!round||round.solved||round.wrong.includes(choiceId)||!question.choices.some(option=>option.id===choiceId))return session;
  return withRound(session,choiceId===question.correct?{...round,solved:true}:{...round,wrong:[...round.wrong,choiceId]});
}
function hint(deck,session){
  const round=session.rounds[session.index];
  return !deck[session.index]||!round||round.solved||round.hintUsed?session:withRound(session,{...round,hintUsed:true});
}
function advance(deck,session){
  return session.index<deck.length&&session.rounds[session.index]?.solved?{...session,index:session.index+1}:session;
}
function result(deck,session){
  let solved=0,firstTry=0,streak=0,bestStreak=0;
  for(const round of session.rounds){
    if(!round.solved){if(round.hintUsed||round.wrong.length)streak=0;break;}
    solved++;
    if(!round.hintUsed&&!round.wrong.length){firstTry++;streak++;bestStreak=Math.max(bestStreak,streak);}
    else streak=0;
  }
  const complete=deck.length>0&&session.index===deck.length&&solved===deck.length;
  return {total:deck.length,solved,firstTry,streak,bestStreak,complete};
}
function achievement(summary){
  if(!summary.complete)return '';
  if(summary.firstTry===summary.total)return '完美档案';
  return summary.firstTry/summary.total>=.75?'敏锐探员':'线索收藏家';
}
const integer=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
function readRecord(raw){
  try{
    const record=typeof raw==='string'?JSON.parse(raw):raw;
    const best=record?.best;
    if(record?.schema!==1||!integer(record.plays,1,100000)||!integer(best?.total,1,8)||
       !integer(best.firstTry,0,best.total)||!integer(best.bestStreak,0,best.firstTry))return null;
    return {schema:1,plays:record.plays,best:{total:best.total,firstTry:best.firstTry,bestStreak:best.bestStreak}};
  }catch{return null;}
}
function updateRecord(previous,summary){
  const valid=readRecord(previous);
  if(!summary.complete||!integer(summary.total,1,8)||!integer(summary.firstTry,0,summary.total)||
    !integer(summary.bestStreak,0,summary.firstTry))return valid;
  const next={total:summary.total,firstTry:summary.firstTry,bestStreak:summary.bestStreak};
  const old=valid?.best;
  const better=!old||next.firstTry*old.total>old.firstTry*next.total||
    (next.firstTry*old.total===old.firstTry*next.total&&next.bestStreak>old.bestStreak);
  return {schema:1,plays:Math.min(100000,(valid?.plays||0)+1),best:better?next:old};
}
function recordKey(userId,caseId,version){
  if(typeof userId!=='string'||!userId||!Number.isSafeInteger(caseId)||caseId<=0||!Number.isSafeInteger(version)||version<=0)return null;
  return ['fjcj:case-challenge:v1',encodeURIComponent(userId),caseId,version].join(':');
}
module.exports={buildDeck,newSession,choose,hint,advance,result,achievement,readRecord,updateRecord,recordKey};
