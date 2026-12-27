const test=require('node:test');
const assert=require('node:assert/strict');
const board=require('./student-evidence-board.cjs');
const nb=require('./student-exploration-notebook.cjs');
const scope='student:case:phase:config:lab';
const record=(id,patch={})=>({id,version:1,pointId:'p1',point:'课堂点',parameter:'氨氮',unit:'mg/L',value:0.23,
  measuredAt:'2026-01-02T10:00:00Z',source:'原检测资料',quality:'accepted',lon:119,lat:26,...patch});
const frame=(id,wind)=>({id,parameters:{level:1,wind},result:{id,
  input:{model:'本地高斯烟羽',mapping:{level:1},mode:'calculation'},source:{model:'原模型',version:'v1'},version:'v2',unit:'mg/m³',
  maximum:2,features:[],clipped:false}});
const input=(patch={})=>({phaseName:'事故中期',version:2,caseVersion:'v1',fields:[{key:'wind',label:'风速',value:3,unit:'m/s',source:'原来源',editable:true}],
  records:[record('r1'),record('r2',{value:0.35,measuredAt:'2026-01-02T11:00:00Z'})],
  frames:[frame('c1',3),frame('c2',5)],...patch});
const ref=e=>({key:e.key,token:e.token});
const setup=(patch={})=>{
  const c=board.catalog(input(patch)),b=board.addSources(board.fresh(),c.entries.map(ref),c.entries);
  const rows=board.view(b,c.entries),choices=nb.choices(rows);
  return {c,b,rows,choices,record:choices.find(x=>x.evidence.kind==='monitoring'),calc:choices.find(x=>x.evidence.kind==='calculation')};
};
const create=f=>nb.create(nb.fresh(scope),scope,f.rows,f.record.ref,f.calc.ref);
const only=(s,rows)=>nb.view(s,scope,rows)[0];
const write=(s,rows,id=1)=>{
  for(const [field,value] of [['question','风速变化是否与采样观察有关？'],['observation','两次原资料的口径不同。'],['nextCheck','核对模型参数与原采样时间。']])s=nb.edit(s,scope,rows,id,field,value);
  return s;
};
test('只有既有证据板中的两项不同有效原证据可建立笔记，保留精确引用而不复制原值',()=>{
  const f=setup(),before=structuredClone(f),s=create(f);
  assert.equal(s.notes.length,1);
  assert.deepEqual(s.notes[0].links,[f.record.ref,f.calc.ref]);
  assert.deepEqual(Object.keys(s.notes[0]).sort(),['id','links','nextCheck','observation','question','reviewed']);
  assert.equal(s.notes[0].observation,'');assert.equal(s.notes[0].reviewed,false);
  assert.deepEqual(f,before);
  assert.equal(only(s,f.rows).sources[0].evidence.details.find(x=>x.label==='原始读数').value,'0.23 mg/L');
  assert.equal(only(s,f.rows).sources[1].evidence.details.find(x=>x.label==='参数 · 风速').value,'3 m/s');
});
test('拒绝未收录、伪造 token、同卡两次以及来源冲突',()=>{
  const f=setup(),s=nb.fresh(scope);
  assert.equal(nb.create(s,scope,f.rows,f.record.ref,f.record.ref),s);
  assert.equal(nb.create(s,scope,f.rows,{...f.record.ref,token:'forged'},f.calc.ref),s);
  assert.equal(nb.create(s,scope,f.rows,{...f.record.ref,cardId:999},f.calc.ref),s);
  const duplicate=[...f.rows,f.rows.find(row=>row.item.id===f.record.ref.cardId)];
  assert.equal(nb.resolve(duplicate,f.record.ref),null);
  assert.equal(nb.create(s,scope,duplicate,f.record.ref,f.calc.ref),s);
});
test('现有两项交接可预选但只匹配本范围的完整原引用，且不新增卡片或笔记',()=>{
  const f=setup(),before=structuredClone(f),refs=[ref(f.record.evidence),ref(f.calc.evidence)],request={scope,sequence:8,refs};
  assert.deepEqual(nb.handoffChoices(f.rows,request,scope),[f.record.ref,f.calc.ref]);
  assert.equal(nb.handoffChoices(f.rows,{...request,scope:'other'},scope),null);
  assert.equal(nb.handoffChoices(f.rows,{...request,sequence:0},scope),null);
  assert.equal(nb.handoffChoices(f.rows,{...request,refs:[refs[0],refs[0]]},scope),null);
  assert.equal(nb.handoffChoices(f.rows,{...request,refs:[refs[0],{...refs[1],token:'old'}]},scope),null);
  assert.equal(nb.handoffChoices(f.rows.filter(row=>row.item.id!==f.calc.ref.cardId),request,scope),null);
  assert.deepEqual(f,before);
});
test('只有本人写入的三段文本，固定长度，不拷贝或修改板上单证据笔记',()=>{
  const f=setup(),original=structuredClone(f.b),initial=create(f);
  const s=write(initial,f.rows);
  assert.equal(s.notes[0].question,'风速变化是否与采样观察有关？');
  assert.equal(initial.notes[0].question,'');
  assert.equal(nb.edit(s,scope,f.rows,1,'reviewed','true'),s);
  assert.equal(nb.edit(s,scope,f.rows,1,'__proto__','bad'),s);
  assert.equal(nb.edit(s,scope,f.rows,1,'observation','字'.repeat(900)).notes[0].observation.length,800);
  assert.deepEqual(f.b,original);
});
test('问题提示区分模型和实测，不生成自动比较结果、结论或风险判断',()=>{
  const f=setup(),s=create(f);
  assert.match(only(s,f.rows).prompt,/采样时刻与模型时长.*采样点读数与计算域最大值/);
  assert.match(nb.pairPrompt(f.calc.evidence,f.calc.evidence),/实际参数.*阈值/);
  assert.match(nb.pairPrompt(f.record.evidence,f.record.evidence),/点位标识.*原单位.*采样时间/);
  assert.match(nb.pairPrompt(f.c.entries[0],f.record.evidence),/来源、版本与适用边界/);
  assert.equal(nb.pairPrompt(null,f.record.evidence),'');
});
test('可选个人复看须两项有效引用及三段本人文字，编辑后重新复看',()=>{
  const f=setup(),initial=create(f);
  assert.equal(nb.markReviewed(initial,scope,f.rows,1,true),initial);
  let s=write(initial,f.rows);
  assert.equal(only(s,f.rows).canReview,true);
  s=nb.markReviewed(s,scope,f.rows,1,true);assert.equal(only(s,f.rows).reviewed,true);
  assert.equal(nb.edit(s,scope,f.rows,1,'question',s.notes[0].question),s);
  s=nb.edit(s,scope,f.rows,1,'observation','修改文字');assert.equal(only(s,f.rows).reviewed,false);
  s=nb.edit(s,scope,f.rows,1,'nextCheck','   ');assert.equal(only(s,f.rows).canReview,false);
});
test('原记录版本或值改变后不显示旧资料，保留个人文本并撤销复看',()=>{
  const f=setup(),s=nb.markReviewed(write(create(f),f.rows),scope,f.rows,1,true);
  const c=board.catalog(input({records:[record('r1',{version:2,value:10}),record('r2',{value:0.35,measuredAt:'2026-01-02T11:00:00Z'})]}));
  const rows=board.view(f.b,c.entries),v=only(s,rows);
  assert.equal(v.sources[0],null);assert.equal(v.ready,false);assert.equal(v.reviewed,false);
  assert.equal(v.note.observation,s.notes[0].observation);
  const n=nb.reconcile(s,scope,rows);assert.equal(n.notes[0].links[0].lost,true);
  assert.equal(n.notes[0].reviewed,false);
  assert.equal(only(n,f.rows).sources[0],null,'一旦失效，原卡资料回来也不静默恢复');
  assert.equal(nb.reconcile(n,scope,f.rows),n);
});
test('原计算移出历史范围、参数或原峰值改变也使旧计算引用失效',()=>{
  const f=setup(),s=create(f);
  for(const frames of [[frame('c2',5)],[frame('c1',9),frame('c2',5)],[{...frame('c1',3),result:{...frame('c1',3).result,maximum:3}},frame('c2',5)]]){
    const rows=board.view(f.b,board.catalog(input({frames})).entries);
    assert.equal(only(s,rows).sources[1],null);assert.equal(only(s,rows).sources[0].evidence.kind,'monitoring');
  }
});
test('重新选择必须明确；移除后同一来源新卡不能自动继承旧卡或复看标记',()=>{
  const f=setup(),s=nb.markReviewed(write(create(f),f.rows),scope,f.rows,1,true);
  const removed=board.remove(f.b,f.record.ref.cardId),rows=board.view(removed,f.c.entries),lost=nb.reconcile(s,scope,rows);
  assert.equal(lost.notes[0].links[0].lost,true);
  const added=board.addSources(removed,[ref(f.record.evidence)],f.c.entries),newRows=board.view(added,f.c.entries);
  assert.equal(only(lost,newRows).sources[0],null);
  const choice=nb.choices(newRows).find(item=>item.evidence.key===f.record.evidence.key);
  assert.notEqual(choice.ref.cardId,f.record.ref.cardId);
  assert.equal(nb.changeLink(lost,scope,newRows,1,0,f.calc.ref),lost);
  const next=nb.changeLink(lost,scope,newRows,1,0,choice.ref);
  assert.equal(only(next,newRows).ready,true);
  assert.equal(next.notes[0].observation,s.notes[0].observation);
  assert.equal(next.notes[0].reviewed,false);
});
test('证据板上下移不改变卡片身份与复看，独立笔记删除不改证据板',()=>{
  const f=setup(),origin=structuredClone(f.b),s=nb.markReviewed(write(create(f),f.rows),scope,f.rows,1,true);
  const moved=board.move(f.b,f.record.ref.cardId,1),rows=board.view(moved,f.c.entries);
  assert.equal(nb.reconcile(s,scope,rows),s);assert.equal(only(s,rows).reviewed,true);
  assert.equal(nb.remove(s,scope,1).notes.length,0);assert.deepEqual(f.b,origin);
});
test('清空原板使引用失效而不清空对照笔记，重新加卡也不自动恢复',()=>{
  const f=setup(),s=write(create(f),f.rows),removed=board.clear(f.b);
  const lost=nb.reconcile(s,scope,board.view(removed,f.c.entries));
  assert.equal(lost.notes.length,1);assert.equal(lost.notes[0].observation,s.notes[0].observation);
  assert.ok(lost.notes[0].links.every(ref=>ref.lost));
  const readd=board.addSources(removed,[ref(f.record.evidence),ref(f.calc.evidence)],f.c.entries);
  assert.ok(only(lost,board.view(readd,f.c.entries)).sources.every(x=>x===null));
});
test('六条个人笔记容量限制和独立删改，不复用历史笔记编号',()=>{
  const f=setup();let s=nb.fresh(scope);
  for(let i=0;i<nb.MAX_NOTES;i++)s=nb.create(s,scope,f.rows,f.record.ref,f.calc.ref);
  const capped=nb.create(s,scope,f.rows,f.record.ref,f.calc.ref);
  assert.equal(capped,s);
  s=nb.remove(s,scope,1);
  s=nb.create(s,scope,f.rows,f.record.ref,f.calc.ref);
  assert.equal(s.notes.length,nb.MAX_NOTES);assert.equal(s.notes[0].id,7);
});
test('个人实验范围改变不沿用旧笔记，过期回调不能修改新范围',()=>{
  const f=setup(),s=write(create(f),f.rows),other='new-student:phase:lab';
  const next=nb.current(s,other);
  assert.deepEqual(next,nb.fresh(other));assert.deepEqual(nb.view(s,other,f.rows),[]);
  assert.equal(nb.create(next,scope,f.rows,f.record.ref,f.calc.ref),next);
  assert.equal(nb.edit(next,scope,f.rows,1,'question','old'),next);
  assert.equal(nb.remove(next,scope,1),next);
  assert.equal(nb.markReviewed(next,scope,f.rows,1,true),next);
});

const predictionRequest=(f,sequence=12)=>{
  const computed=f.choices.filter(item=>item.evidence.kind==='calculation');
  return {scope,sequence,refs:computed.map(item=>ref(item.evidence)),prediction:{target:'wind',label:'风速',
    expectation:'decrease',reason:'我认为原固定条件下风速增加可能降低峰值。',reflection:'我的观察文字\n还有条件要检查。'}};
};
test('预测交接预览不创建笔记；明确接受后保存原 A/B 与学生自己的预测文字，不写结论',()=>{
  const f=setup(),req=predictionRequest(f),initial=nb.fresh(scope),before=structuredClone({f,req,initial});
  const draft=nb.predictionDraft(initial,scope,f.rows,req);
  assert.equal(draft.links.length,2);assert.deepEqual(initial.notes,[]);
  const next=nb.createFromPrediction(initial,scope,f.rows,req),note=next.notes[0];
  assert.deepEqual(note.links,draft.links);
  assert.deepEqual(note.prediction,{target:'wind',label:'风速',expectation:'decrease',reason:req.prediction.reason,detached:false});
  assert.equal(note.observation,req.prediction.reflection);assert.equal(note.question,'');assert.equal(note.nextCheck,'');assert.equal(note.reviewed,false);
  assert.equal(only(next,f.rows).canReview,false);assert.deepEqual({f,req,initial},before);
  const edited=nb.edit(next,scope,f.rows,note.id,'observation','修改本人观察');
  assert.equal(edited.notes[0].observation,'修改本人观察');assert.equal(req.prediction.reflection,before.req.prediction.reflection);
  assert.equal(edited.notes[0].prediction.reason,req.prediction.reason);
});
test('新预测笔记只接收本范围已实际加入的两条计算，缺失、篡改、混合及冲突原卡不部分创建',()=>{
  const f=setup(),req=predictionRequest(f),initial=nb.fresh(scope);
  const removed=f.rows.filter(row=>row.item.key!==req.refs[0].key);
  const conflict=[...f.rows,f.rows.find(row=>row.item.key===req.refs[1].key)];
  for(const rows of [removed,conflict,[]]){
    assert.equal(nb.predictionDraft(initial,scope,rows,req),null);
    assert.equal(nb.createFromPrediction(initial,scope,rows,req),initial);
  }
  const invalid=[{...req,scope:'other'},{...req,sequence:0},{...req,refs:[req.refs[0],req.refs[0]]},
    {...req,refs:[req.refs[0],ref(f.record.evidence)]},{...req,refs:[req.refs[0],{...req.refs[1],token:'changed'}]},
    {...req,prediction:{...req.prediction,expectation:'invalid'}}];
  for(const bad of invalid)assert.equal(nb.createFromPrediction(initial,scope,f.rows,bad),initial);
  assert.equal(nb.createFromPrediction(initial,'different',f.rows,req),initial);
});
test('同次交接仅可明确接受一次，重复、删除后旧请求及后来的陈旧请求不能重复生成笔记',()=>{
  const f=setup(),req=predictionRequest(f),initial=nb.fresh(scope);
  const next=nb.createFromPrediction(initial,scope,f.rows,req);
  assert.equal(nb.createFromPrediction(next,scope,f.rows,req),next);
  const removed=nb.remove(next,scope,next.notes[0].id);
  assert.equal(nb.createFromPrediction(removed,scope,f.rows,req),removed);
  const newer=nb.createFromPrediction(removed,scope,f.rows,predictionRequest(f,13));
  assert.equal(newer.notes.length,1);assert.equal(newer.notes[0].id,2);
  assert.equal(nb.createFromPrediction(newer,scope,f.rows,req),newer);
});
test('原笔记和单卡文字不覆盖；六条容量满时不创建预测笔记，也不消费交接',()=>{
  const f=setup(),req=predictionRequest(f),original=write(create(f),f.rows),copy=structuredClone(original);
  const next=nb.createFromPrediction(original,scope,f.rows,req);
  assert.deepEqual(next.notes.find(n=>n.id===1),original.notes[0]);assert.deepEqual(original,copy);
  let full=original;
  while(full.notes.length<nb.MAX_NOTES)full=nb.create(full,scope,f.rows,f.record.ref,f.calc.ref);
  assert.equal(nb.predictionDraft(full,scope,f.rows,req),null);
  assert.equal(nb.createFromPrediction(full,scope,f.rows,req),full);
  const freed=nb.remove(full,scope,1);
  assert.ok(nb.predictionDraft(freed,scope,f.rows,req));
  assert.equal(nb.createFromPrediction(freed,scope,f.rows,req).notes.length,nb.MAX_NOTES);
});
test('原预测两项引用失效或显式更换后，旧个人文字保留，预测上下文永久与新资料分离',()=>{
  const f=setup(),req=predictionRequest(f),s=nb.createFromPrediction(nb.fresh(scope),scope,f.rows,req),note=s.notes[0];
  const lostRows=f.rows.filter(row=>row.item.id!==note.links[0].cardId);
  const lost=nb.reconcile(s,scope,lostRows);
  assert.equal(lost.notes[0].prediction.detached,true);
  assert.equal(lost.notes[0].observation,note.observation);
  assert.equal(lost.notes[0].prediction.reason,note.prediction.reason);
  assert.equal(only(lost,f.rows).sources[0],null);
  const restored=nb.changeLink(lost,scope,f.rows,note.id,0,note.links[0]);
  assert.equal(only(restored,f.rows).ready,true);
  assert.equal(restored.notes[0].prediction.detached,true);
  const changed=nb.changeLink(s,scope,f.rows,note.id,0,f.record.ref);
  assert.equal(changed.notes[0].prediction.detached,true);
  assert.equal(changed.notes[0].observation,note.observation);
  assert.equal(s.notes[0].prediction.detached,false);
});
