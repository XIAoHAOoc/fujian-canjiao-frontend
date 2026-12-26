const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const study=require('./student-study.cjs');
const challenge=require('./case-challenge.cjs');
const atlas=require('./case-exploration.cjs');
const {publicTeachingCases}=require('./public-teaching-cases.cjs');
const definitions=publicTeachingCases([['find','发现事故'],['control','控制源头'],['response','应急响应'],['evacuation','疏散撤离'],['site','现场处置'],['emergency','应急监测']]).map(item=>({...item,definitionVersion:1}));
test('学习档案基于可访问案例去重，展示真实可用练习',()=>{
  const sample=definitions[0],before=structuredClone(definitions);
  const rows=study.catalog([...definitions,{...sample,definitionVersion:sample.definitionVersion+1},{eventId:0,definitionVersion:1,eventName:'invalid'}]);
  assert.equal(rows.length,definitions.length);
  assert.equal(rows.find(x=>x.id===sample.eventId).version,sample.definitionVersion+1);
  assert.ok(rows.every(x=>x.challenge&&x.deck.length>0));
  assert.deepEqual(definitions,before);
});
test('仅读取当前账号、当前案例版本的研判及地理记录，历史娱乐存档不访问',()=>{
  const rows=study.catalog(definitions),first=rows[0],m=new Map(),reads=[];
  m.set(challenge.recordKey('student',first.id,first.version),JSON.stringify({schema:1,plays:1,best:{total:5,firstTry:3,bestStreak:2}}));
  m.set(atlas.recordKey('student',first.id,first.version),JSON.stringify({schema:1,signature:atlas.signature(first.deck),completed:first.deck.length}));
  m.set('fjcj:student-arcade:v1:student','untouched');
  const entries=[...m];
  const result=study.read(rows,'student',k=>{reads.push(k);return m.get(k);});
  assert.equal(result.metrics.cases.count,1);assert.equal(result.metrics.challenge.count,1);assert.equal(result.metrics.map.count,first.deck.length);
  assert.equal(result.cases[0].complete,true);assert.equal(result.cases[1].started,false);
  assert.equal(reads.length,rows.length*2);
  assert.ok(reads.every(k=>k.startsWith('fjcj:case-challenge:v1:student:')||k.startsWith('fjcj:map-exploration:v1:student:')));
  assert.deepEqual([...m],entries);
  assert.equal(study.read(rows,'other',k=>m.get(k)).metrics.cases.count,0);
  assert.equal(study.read([{...first,version:first.version+1}],'student',k=>m.get(k)).metrics.cases.count,0);
});
test('缺少练习或存储不可访问时不伪造进度',()=>{
  assert.deepEqual(study.read([],'student',()=>null).metrics.cases,{count:0,total:0});
  const rows=study.catalog(definitions);
  assert.equal(study.read(rows,'student',()=>{throw Error('blocked');}),null);
  assert.equal(study.read(rows,'',()=>null),null);
  assert.equal(study.read(rows,'\ud800',()=>null),null);
  assert.equal(study.read(rows,'student',()=>'{invalid').metrics.cases.count,0);
});
test('学生入口不再挂载通用游戏和虚构剧情，原专业入口仍存在',()=>{
  const root=path.join(__dirname,'../next/components/local-operations');
  for(const file of ['student-growth.tsx','case-library.tsx','original-cases.tsx','student-diffusion-lab.tsx']){
    const source=fs.readFileSync(path.join(root,file),'utf8');
    assert.doesNotMatch(source,/from ['"]\.\/(?:case-story|student-sandbox|student-arcade|student-room|student-expedition)['"]/);
  }
  assert.match(fs.readFileSync(path.join(root,'student-diffusion-lab.tsx'),'utf8'),/<MonitoringExplorer/);
  assert.match(fs.readFileSync(path.join(root,'student-growth.tsx'),'utf8'),/专业学习档案/);
});
