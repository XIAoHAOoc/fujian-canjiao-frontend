const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./student-monitoring-strategy.cjs');
const placement=require('./student-monitoring-placement.cjs');
const replay=require('./diffusion-replay.cjs');
const source={lon:116,lat:24};
const point=(id,lon=116.1,lat=24)=>({id,geometry:{type:'Point',coordinates:[lon,lat]},properties:{name:'参照'+id,kind:'课堂参照'}});
const landmarks=[point('a'),point('b',116.2),point('c',116.3),point('d',116.4)];
const puff='本地高斯烟团',river='河流一维对流扩散',plume='本地高斯烟羽';
const frame=(id,time=60,params={},result={},model=puff)=>{
 const field=model===puff?'elapsed':model===river?'time':null;
 const parameters={control:3,level:1,...(field?{[field]:time}:{}),...params};
 return {id,parameters,result:{id,input:{model,mapping:{level:parameters.level}},version:'v1',source:{model:'fixture',version:'v1'},
   unit:model===river?'mg/L':'mg/m³',maximum:4,features:[],bearing:90,...(model===river?{river:{range:100}}:{}),...result}};
};
const prep=(frames,ids=['a','b'],points=landmarks,prior)=>{
 const c=placement.catalog({scenario:source,frame:frames.at(-1),landmarks:points});
 let p=prior??placement.fresh('lesson');if(!prior)for(const id of ids)p=placement.add(p,'lesson',c,id);
 return {data:e.series(frames,c,placement.view(p,'lesson',c)),catalog:c,placement:p};
};
const setup=()=>prep([frame('first',60),frame('middle',120),frame('last',180)]);
const set=(s,d,fi,pi,patch)=>e.change(s,'lesson',d,d.frames[fi].token,d.points[pi].token,patch);
const current=(d,s)=>e.view(s,'lesson',d);
test('同条件已保存时刻按实际模型秒数排序，当前结果不必是最大秒数，重复时刻取最近保存，不改输入',()=>{
 const frames=[frame('old',180),frame('one',60),frame('one-replaced',60),frame('current',120)];
 const before=structuredClone(frames),{data}=prep(frames);
 assert.equal(data.timeKey,'elapsed');assert.deepEqual(data.frames.map(f=>[f.frame.id,f.time,f.isCurrent]),[['one-replaced',60,false],['current',120,true],['old',180,false]]);
 assert.deepEqual(data.points.map(p=>[p.id,p.number]),[['a',1],['b',2]]);assert.deepEqual(frames,before);
});
test('混合模型、源版本、计算版本、单位、阈值、参数及非法时间均不得参与时间推演',()=>{
 const frames=[frame('other-control',20,{control:4}),frame('threshold',30,{level:2}),frame('source',40,{}, {source:{model:'fixture',version:'old'}}),
  frame('version',50,{}, {version:'old'}),frame('unit',60,{}, {unit:'mg/L'}),frame('other-model',70,{}, {},river),
  frame('invalid',0),frame('invalid-features',80,{}, {features:null}),frame('good',90),frame('current',120)];
 assert.deepEqual(prep(frames).data.frames.map(f=>f.frame.id),['good','current']);
});
test('必须与当前目录的保存快照完全匹配，拒绝重复 ID 与无效当前结果',()=>{
 const frames=[frame('one'),frame('now',120)],{catalog,placement:p}=prep(frames),rows=placement.view(p,'lesson',catalog);
 assert.equal(e.series([frame('different',120)],catalog,rows),null);
 assert.equal(e.series([...frames,frame('now',120)],catalog,rows),null);
 assert.equal(e.series([],catalog,rows),null);assert.equal(e.series(frames,null,rows),null);
 assert.equal(e.series([frame('now',120,{}, {maximum:NaN})],catalog,rows),null);
 const d=prep([frame('repeat',30),frame('repeat',40),frame('current',60)]).data;
 assert.deepEqual(d.frames.map(f=>f.frame.id),['current']);
});
test('河流按原 time 参数，稳态烟羽没有多时刻计划；缺少河流结果不纳入',()=>{
 const d=prep([frame('old',20,{}, {},river),frame('bad',30,{}, {river:null},river),frame('now',40,{}, {},river)]).data;
 assert.equal(d.timeKey,'time');assert.deepEqual(d.frames.map(f=>f.time),[20,40]);
 const steady=prep([frame('old',60,{}, {},plume),frame('now',60,{}, {},plume)]).data;
 assert.equal(steady.timeKey,null);assert.deepEqual(steady.frames,[]);assert.equal(current(steady,e.fresh('lesson')).available,false);
});
test('只使用当前目录仍有效的已有备选，失效卡片不占用标记编号也不冒用新位置',()=>{
 const {placement:p}=setup(),newPoints=[point('a',117),point('b'),point('c')];
 // Keep b's exact original identity; moved a cannot be silently replaced.
 newPoints[1]=landmarks[1];
 const {data}=prep([frame('first'),frame('now',120)],[],newPoints,p);
 assert.deepEqual(data.points.map(p=>[p.id,p.number]),[['b',2]]);
 assert.equal(current(data,e.fresh('lesson')).point.id,'b');
});
test('选择与编辑仅依赖明确有效时刻及点位，不会自动写入标记或修改正式布点',()=>{
 const {data:d}=setup(),empty=e.fresh('lesson');
 assert.equal(current(d,empty).frame.time,60);assert.equal(current(d,empty).point.id,'a');assert.equal(current(d,empty).cell,null);
 const selected=e.selectCell(empty,'lesson',d,d.frames[1].token,d.points[1].token);
 assert.equal(current(d,selected).frame.time,120);assert.equal(current(d,selected).point.id,'b');assert.equal(selected.entries.length,0);
 const changed=set(selected,d,1,1,{intent:'focus',note:'观察轮廓位置'});
 assert.equal(current(d,changed).cell.intent,'focus');assert.equal(current(d,changed).cell.note,'观察轮廓位置');
 assert.equal(empty.entries.length,0);assert.equal(selected.entries.length,0);
 assert.equal(e.selectFrame(changed,'lesson',d,'missing'),changed);
 assert.equal(e.selectPoint(changed,'lesson',d,'missing'),changed);
 assert.equal(e.change(changed,'lesson',d,'missing',d.points[0].token,{intent:'later'}),changed);
 assert.equal(e.change(changed,'lesson',d,d.frames[0].token,'missing',{note:'错误'}),changed);
});
test('分别保存时刻与备选安排，切换不丢笔记，未标记与暂不安排严格区分',()=>{
 const {data:d}=setup();let s=e.fresh('lesson');
 s=set(s,d,0,0,{intent:'focus'});s=set(s,d,0,0,{note:'首帧依据'});
 s=set(s,d,1,0,{intent:'later'});s=set(s,d,1,1,{note:'待核对'});
 assert.equal(s.entries.length,3);
 s=e.selectCell(s,'lesson',d,d.frames[1].token,d.points[1].token);
 assert.equal(current(d,s).cell.intent,null);assert.equal(current(d,s).cell.note,'待核对');
 s=e.selectFrame(s,'lesson',d,d.frames[0].token);s=e.selectPoint(s,'lesson',d,d.points[0].token);
 assert.equal(current(d,s).cell.intent,'focus');assert.equal(current(d,s).cell.note,'首帧依据');
 s=set(s,d,0,0,{intent:null});assert.equal(current(d,s).cell.note,'首帧依据');
 s=set(s,d,0,0,{note:''});assert.equal(current(d,s).cell,null);assert.equal(s.entries.length,2);
});
test('少于两个有效时刻或者没有备选时不能新增安排，切换范围不显示旧笔记',()=>{
 const {data:d}=setup(),s=set(e.fresh('lesson'),d,0,0,{intent:'focus',note:'原范围'});
 assert.equal(e.view(s,'other',d).active.length,0);
 assert.equal(e.reconcile(s,'other',d).scope,'other');
 assert.deepEqual(e.reconcile(s,'other',null).entries,[]);
 const one=prep([frame('first')]).data;
 assert.equal(e.change(e.fresh('lesson'),'lesson',one,one.frames[0].token,one.points[0].token,{intent:'focus'}).entries.length,0);
 assert.equal(e.view(s,'lesson',prep([frame('first'),frame('last',180)],[]).data).available,false);
});
test('新条件及替换快照使原选择与安排失效，不自动换帧或恢复旧计划，临时参数草稿不归档',()=>{
 const {data:d,placement:p}=setup();
 let s=set(e.selectCell(e.fresh('lesson'),'lesson',d,d.frames[0].token,d.points[0].token),d,0,0,{intent:'focus',note:'原计算笔记'});
 assert.equal(e.reconcile(s,'lesson',null),s);
 const changed=prep([frame('first'),frame('middle',120),frame('new',180,{control:4})],[],landmarks,p).data;
 assert.equal(current(changed,s).frameMissing,true);assert.equal(current(changed,s).cell,null);
 assert.equal(current(changed,s).archived.length,1);
 s=e.reconcile(s,'lesson',changed);assert.equal(s.entries[0].archived,true);
 assert.equal(current(d,s).active.length,0);assert.equal(current(d,s).archived[0].note,'原计算笔记');
 const again=set(s,d,0,0,{intent:'contrast',note:'重新观察'});
 assert.equal(current(d,again).active[0].note,'重新观察');assert.equal(current(d,again).archived[0].note,'原计算笔记');
 assert.equal(e.reconcile(again,'lesson',d),again);
});
test('移除/变更备选及同秒重算归档原记录，剩余有效点和选择不受影响',()=>{
 const {data:d,placement:p}=setup();let s=set(e.fresh('lesson'),d,0,0,{intent:'focus',note:'a'});s=set(s,d,1,1,{intent:'later',note:'b'});
 s=e.selectPoint(s,'lesson',d,d.points[0].token);
 const moved=prep([frame('first'),frame('middle',120),frame('last',180)],[],[point('a',116.9),landmarks[1]],p).data;
 assert.equal(current(moved,s).pointMissing,true);assert.equal(current(moved,s).active.length,1);
 s=e.reconcile(s,'lesson',moved);assert.equal(s.entries[0].archived,true);
 const replaced=prep([frame('first'),frame('middle',120),frame('last',180),frame('middle-new',120)],[],landmarks,p).data;
 assert.deepEqual(replaced.frames.map(f=>f.frame.id),['first','middle-new','last']);
 s=e.reconcile(s,'lesson',replaced);assert.equal(current(replaced,s).active.length,0);assert.equal(current(replaced,s).archived.length,2);
 assert.equal(e.remove(s,'lesson',s.entries[0].id).entries.length,1);
});
test('前后时刻的安排变化仅来自学生均明确标记的不同意图，不把空白当作变更',()=>{
 const {data:d}=setup();let s=set(e.fresh('lesson'),d,0,0,{intent:'focus'});
 s=set(s,d,1,0,{intent:'contrast'});s=set(s,d,2,0,{intent:'contrast'});
 s=set(s,d,0,1,{note:'仅笔记'});s=set(s,d,1,1,{intent:'focus'});s=set(s,d,2,1,{intent:'later'});
 const result=e.transitions(s,'lesson',d);
 assert.deepEqual(result.map(pair=>[pair.from,pair.to,pair.changes.map(x=>[x.name,x.from,x.to])]),[[60,120,[['参照a','focus','contrast']]],[120,180,[['参照b','focus','later']]]]);
 assert.deepEqual(e.transitions(s,'other',d),[]);
});
test('容量与笔记上限，拒绝非法意图与非文本；不因刷新旧快照自动复制记录',()=>{
 const frames=Array.from({length:10},(_,i)=>frame('f'+i,(i+1)*60)),{data:d}=prep(frames,['a','b','c','d']);
 let s=e.fresh('lesson');
 assert.equal(set(s,d,0,0,{intent:'bad'}),s);assert.equal(set(s,d,0,0,{note:5}),s);
 for(let i=0;i<10;i++)for(let j=0;j<4;j++)s=set(s,d,i,j,{note:'字'.repeat(300)});
 assert.equal(s.entries.length,40);assert.equal(s.entries[0].note.length,e.MAX_NOTE);
 const newer=prep([...frames.slice(1),frame('f10',660)],['a','b','c','d']).data;
 s=e.reconcile(s,'lesson',newer);assert.equal(s.entries.filter(e=>e.archived).length,4);
 const full=set(s,newer,9,0,{intent:'focus'});assert.equal(full.notice,'full');assert.equal(full.entries.length,e.MAX_ENTRIES);
 const cleaned=e.remove(full,'lesson',full.entries[0].id);assert.equal(set(cleaned,newer,9,0,{intent:'focus'}).entries.length,40);
});
test('同一规划系列所有原图层和候选、采样坐标固定投影，不产生中间结果',()=>{
 const {data:d}=setup(),samples=[{id:'sample',coordinate:[116.4,24.1],count:1}];
 const map=replay.mapProjection(d.frames.map(f=>f.frame),source,d.points.map(p=>p.point),samples);
 assert.deepEqual(map.frames.map(f=>f.id),['first','middle','last']);assert.equal(map.landmarks.length,2);assert.equal(map.samples.length,1);
 assert.deepEqual(map,replay.mapProjection(d.frames.map(f=>f.frame),source,d.points.map(p=>p.point),samples));
});
