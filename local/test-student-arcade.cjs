const test=require('node:test');
const assert=require('node:assert/strict');
const arcade=require('./student-arcade.cjs');
const sandbox=require('./student-sandbox.cjs');
const growth=require('./student-growth.cjs');
const room=require('./student-room.cjs');
const specs=arcade.MODES.flatMap(mode=>arcade.LEVELS.map(level=>({mode:mode.id,level:level.id,seed:123456789})));
const start=(record,spec)=>{const r=arcade.transition(record,{type:'start',...spec});assert.ok(r.ok,r.message);return r.record;};
function tryMove(record,move,type='play',extra={}){
  const {mode,level,seed,actions}=record.active;
  return arcade.transition(record,{type,mode,level,seed,count:actions.length,move,...extra});
}
function play(record,move){const result=tryMove(record,move);assert.ok(result.ok,result.message);return result.record;}
function solve(record,spec){
  let next=start(record,spec),puzzle=arcade.generate(spec);
  if(spec.mode==='memory'){
    for(const id of new Set(puzzle.deck.map(item=>item.id))){
      const pair=puzzle.deck.map((item,index)=>item.id===id?index:-1).filter(index=>index>=0);
      next=play(next,{type:'flip',index:pair[0]});next=play(next,{type:'flip',index:pair[1]});
    }
  }else if(spec.mode==='logic')next=play(next,{type:'submit',order:puzzle.answer});
  else next=play(next,{type:'test',trial:puzzle.target});
  assert.equal(arcade.project(next).active.status,'complete');return next;
}
test('三种玩法、三个难度按种子生成可重复不同关卡，记忆牌仅包含成对图标',()=>{
  assert.equal(specs.length,9);assert.equal(arcade.generate({...specs[0],seed:0}),null);
  for(const [i,level] of arcade.LEVELS.entries()){
    const spec={mode:'memory',level:level.id,seed:918273};
    const p=arcade.generate(spec);assert.deepEqual(p,arcade.generate(spec));
    assert.equal(p.pairs,[4,6,8][i]);assert.equal(p.deck.length,2*p.pairs);
    for(const item of p.deck)assert.equal(p.deck.filter(other=>other.id===item.id).length,2);
    assert.notDeepEqual(p.deck,arcade.generate({...spec,seed:172938}).deck);
  }
});
test('对 240 个确定性逻辑题穷举排列，恰好一个解且难度对应 3/4/5 个展品',()=>{
  for(const [i,level] of arcade.LEVELS.entries())for(let s=1;s<=80;s++){
    const spec={mode:'logic',level:level.id,seed:(s*2654435761)>>>0},p=arcade.generate(spec);
    assert.equal(p.items.length,i+3);
    const solutions=arcade.permutations(p.items.map(item=>item.id)).filter(order=>p.clues.every(clue=>arcade.obey(order,clue)));
    assert.deepEqual(solutions,[p.answer]);assert.ok(p.clues.every(clue=>clue.text.length>0));
    if(i>0)assert.ok(p.clues.every(clue=>clue.type!=='position'));
    const publicView=arcade.project(start(null,spec)).active;
    assert.equal(Object.hasOwn(publicView,'answer'),false);
  }
});
test('虚拟颜料目标总能由合法参数还原，难度限制、随机变体与非默认目标正确',()=>{
  for(const [i,level] of arcade.LEVELS.entries())for(let s=1;s<=24;s++){
    const spec={mode:'paint',level:level.id,seed:(s*2724053)>>>0},p=arcade.generate(spec);
    assert.notDeepEqual(p.target,p.initial);
    assert.equal(p.controls.drift,i>0);assert.equal(p.controls.frame,i===2);
    const a=sandbox.simulate(p.target).current,b=p.goal;
    assert.deepEqual(a.grid,b.grid);assert.ok(Math.abs(a.mass-1)<1e-9);
    const active={...spec,actions:[{type:'test',trial:p.target}]};
    assert.equal(arcade.replay(active).status,'complete');
    const wrong={...p.target,direction:{east:'west',west:'east',north:'south',south:'north'}[p.target.direction]};
    assert.equal(arcade.replay({...spec,actions:[{type:'test',trial:wrong}]}).status,'active');
    if(i<2)assert.equal(arcade.replay({...spec,actions:[{type:'test',trial:{...p.target,frame:6}}]}),null);
  }
  const spec={mode:'paint',level:'easy',seed:123},p=arcade.generate(spec);
  assert.equal(arcade.replay({...spec,actions:[{type:'test',trial:{...p.target,drift:2}}]}),null);
  assert.equal(Object.hasOwn(arcade.project(start(null,spec)).active,'target'),false);
});
test('翻牌逐次保存且不公开未翻图案；不能重复翻牌、提前盖回、跳过不匹配或完成后再操作',()=>{
  const spec={mode:'memory',level:'easy',seed:82401},p=arcade.generate(spec);let r=start(null,spec);
  assert.ok(arcade.project(r).active.cards.every(card=>card.face===null));
  assert.equal(tryMove(r,{type:'cover'}).ok,false);
  r=play(r,{type:'flip',index:0});assert.equal(arcade.project(r).active.cards[0].face.id,p.deck[0].id);
  assert.equal(tryMove(r,{type:'flip',index:0}).ok,false);
  const different=p.deck.findIndex(item=>item.id!==p.deck[0].id);
  r=play(r,{type:'flip',index:different});const v=arcade.project(arcade.readRecord(JSON.stringify(r))).active;
  assert.equal(v.moves,1);assert.equal(v.pending,true);assert.equal(v.cards.filter(c=>c.face).length,2);
  assert.equal(tryMove(r,{type:'flip',index:1}).ok,false);r=play(r,{type:'cover'});assert.ok(arcade.project(r).active.cards.every(c=>c.face===null));
  const complete=solve(null,spec);assert.equal(tryMove(complete,{type:'flip',index:0}).ok,false);
});
test('提交错误顺序和颜料参数只增加尝试数，非法排列/越界参数与跨局陈旧操作拒绝',()=>{
  const spec={mode:'logic',level:'hard',seed:6523},p=arcade.generate(spec);let r=start(null,spec);
  assert.equal(arcade.transition(r,{type:'start',...spec,seed:1}).ok,false);
  assert.equal(tryMove(r,{type:'submit',order:Array(p.items.length).fill(p.items[0].id)}).ok,false);
  r=play(r,{type:'submit',order:[...p.answer].reverse()});assert.equal(arcade.project(r).active.moves,1);
  assert.equal(arcade.project(r).cleared,0);
  assert.equal(tryMove(r,{type:'submit',order:p.answer},'play',{count:0}).ok,false);
  assert.equal(tryMove(r,{type:'submit',order:p.answer},'play',{seed:1}).ok,false);
  r=play(r,{type:'submit',order:p.answer});assert.equal(arcade.project(r).active.stars,2);
  const abandoned=tryMove(r,undefined,'abandon');assert.ok(abandoned.ok);assert.equal(arcade.project(abandoned.record).active,null);assert.equal(arcade.project(abandoned.record).cleared,1);
  r=start(null,{mode:'paint',level:'hard',seed:20});
  const target=arcade.generate(r.active).target;
  assert.equal(tryMove(r,{type:'test',trial:{...target,frame:7}}).ok,false);
  r=play(r,{type:'test',trial:{...target,direction:target.direction==='east'?'west':'east'}});
  assert.equal(arcade.project(r).active.status,'active');
});
test('九个难度的通关凭证及特殊藏品去重，最佳尝试次数按真实回放保存',()=>{
  let r=null;for(const spec of specs)r=solve(r,spec);
  const v=arcade.project(r);assert.equal(v.cleared,9);assert.equal(v.rewards.length,10);
  assert.ok(v.rewards.some(item=>item.id==='puzzle:master'));assert.ok(Object.values(v.best).every(best=>best.stars===3));
  const spec=specs.find(s=>s.mode==='logic');r=start(r,spec);
  const p=arcade.generate(spec);r=play(r,{type:'submit',order:[...p.answer].reverse()});r=play(r,{type:'submit',order:p.answer});
  assert.equal(arcade.project(r).best['logic:'+spec.level].moves,1);
  assert.equal(arcade.project(r).rewards.length,10);assert.deepEqual(arcade.project(arcade.readRecord(JSON.stringify(r))).best,v.best);
});
test('损坏记录、伪造奖励、越界历史和 40 次尝试上限可安全处理',()=>{
  const spec={mode:'logic',level:'easy',seed:123},p=arcade.generate(spec),wrong={type:'submit',order:[...p.answer].reverse()};
  const raw={...arcade.empty(),active:{...spec,actions:[...Array(arcade.MAX_ATTEMPTS)].map(()=>wrong)},best:{'logic:easy':{...spec,actions:[]}},rewards:[{id:'puzzle:master'}]};
  assert.equal(arcade.project(raw).active.status,'exhausted');assert.equal(arcade.project(raw).cleared,0);assert.equal(arcade.project(raw).rewards.length,0);
  assert.equal(arcade.replay({...spec,actions:Array(arcade.MAX_ATTEMPTS+1).fill(wrong)}),null);
  assert.equal(arcade.replay({...spec,actions:Array(arcade.MAX_ACTIONS+1).fill(wrong)}),null);
  assert.equal(arcade.readRecord('broken'),null);assert.equal(arcade.readRecord({schema:555,best:{}}),null);
  const forged={...arcade.empty(),best:{'paint:hard':{...spec,actions:[{type:'submit',order:p.answer}]}}};
  assert.equal(arcade.project(forged).cleared,0);
});
test('账号独立、成长经验不变、益智藏品可布置，损坏记录不会影响其他收藏',()=>{
  const student='arcade:student',other='other',records=new Map(),get=k=>records.get(k)??null;
  const data=id=>growth.summarize(growth.readProgress([],id,get));
  assert.equal(data(student).arcade.cleared,0);
  const rec=solve(null,{mode:'paint',level:'easy',seed:123});
  records.set(arcade.recordKey(student),JSON.stringify(rec));
  let d=data(student);assert.equal(d.arcade.cleared,1);assert.equal(d.xp,0);assert.equal(d.badges.length,11);
  const reward=d.room.items.find(item=>item.id==='puzzle:paint:easy');assert.equal(reward.kind,'puzzle');
  const placed=room.transition(null,d,{type:'place',id:reward.id,slot:0});assert.ok(placed.ok);
  records.set(room.recordKey(student),JSON.stringify(placed.record));assert.equal(data(student).room.slots[0].item.id,reward.id);
  assert.equal(data(other).arcade.cleared,0);assert.equal(data(other).room.items.length,0);
  assert.notEqual(arcade.recordKey(student),arcade.recordKey('arcade%3Astudent'));assert.equal(arcade.recordKey(''),null);
  records.set(arcade.recordKey(student),'bad');d=data(student);assert.ok(d.arcade.issue);assert.equal(d.room.slots[0].item,null);assert.equal(d.room.hidden,1);
  records.set(arcade.recordKey(student),JSON.stringify(rec));assert.equal(data(student).room.slots[0].item.id,reward.id);
});
