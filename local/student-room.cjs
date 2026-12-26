// Local presentation preferences only. All entitlements are derived from
// validated growth data; no currency, new scores, or persisted unlock flags.
const SCHEMA=1;
const MAX_SLOTS=4;
const THEMES=[
  {id:'studio',title:'晨光书房',requirement:'初始开放',need:null},
  {id:'atlas',title:'海蓝地图室',requirement:'解锁地图漫游者',need:'atlas'},
  {id:'lab',title:'琥珀实验室',requirement:'解锁实验发现家',need:'lab-master'},
  {id:'museum',title:'星夜展馆',requirement:'解锁档案馆策展人',need:'curator'},
];
const AVATARS=[
  {id:'compass',title:'罗盘',requirement:'初始开放',need:null},
  {id:'detective',title:'侦探',requirement:'解锁初级侦探',need:'detective'},
  {id:'map',title:'地图家',requirement:'解锁地图漫游者',need:'atlas'},
  {id:'scientist',title:'实验员',requirement:'解锁实验新星',need:'lab'},
  {id:'curator',title:'策展人',requirement:'解锁档案馆策展人',need:'curator'},
];
const ORNAMENTS=[
  {id:'books',title:'档案册',requirement:'初始开放',need:null},
  {id:'globe',title:'地球仪',requirement:'解锁地标收藏家',need:'map-master'},
  {id:'flask',title:'颜料瓶',requirement:'解锁实验发现家',need:'lab-master'},
  {id:'trophy',title:'远征奖杯',requirement:'解锁档案馆策展人',need:'curator'},
];
const styles={theme:THEMES,avatar:AVATARS,ornament:ORNAMENTS};
const safeId=value=>typeof value==='string'&&value.length>0&&value.length<=240;
function recordKey(studentId){
  if(typeof studentId!=='string'||!studentId)return null;
  try{return 'fjcj:student-room:v1:'+encodeURIComponent(studentId);}catch{return null;}
}
function initial(){return {schema:SCHEMA,theme:THEMES[0].id,avatar:AVATARS[0].id,ornament:ORNAMENTS[0].id,slots:Array(MAX_SLOTS).fill(null)};}
function readRecord(raw){
  try{
    const v=typeof raw==='string'?JSON.parse(raw):raw;
    if(v?.schema!==SCHEMA||!Object.entries(styles).every(([kind,items])=>items.some(item=>item.id===v[kind]))||
      !Array.isArray(v.slots)||v.slots.length!==MAX_SLOTS||
      !Array.from(v.slots).every(id=>id===null||safeId(id))||new Set(v.slots.filter(Boolean)).size!==v.slots.filter(Boolean).length)return null;
    return {schema:SCHEMA,theme:v.theme,avatar:v.avatar,ornament:v.ornament,slots:[...v.slots]};
  }catch{return null;}
}
function inventory(data){
  const list=[],seen=new Set();
  const add=(id,kind,title,detail='',icon=kind)=>{
    if(safeId(id)&&typeof title==='string'&&title&&!seen.has(id)){seen.add(id);list.push({id,kind,title,detail,icon});}
  };
  for(const b of data.badges??[])if(b.unlocked)add('badge:'+b.id,'badge',b.title,b.description,b.id);
  if(data.expedition?.case){
    const {id,version,name}=data.expedition.case;
    for(const chapter of data.expedition.chapters)if(chapter.state==='complete')
      add('seal:'+id+':'+version+':'+chapter.id,'seal',chapter.seal,name+' · v'+version,'seal');
  }
  for(const reward of data.arcade?.rewards??[])add(reward.id,'puzzle',reward.title,reward.detail,reward.icon);
  for(const d of data.discoveries??[])if(d.found)add('lab:'+d.id,'lab',d.title,'自由实验沙盒','lab');
  for(const c of data.cases??[]){
    const prefix='case:'+c.id+':'+c.version+':',detail=c.name+' · v'+c.version;
    if(c.challenge.complete)add(prefix+'index','case','侦探索引',detail,'detective');
    for(const m of c.map.landmarks)if(m.found)add(prefix+'map:'+m.id,'case',m.title,detail+' · 地理参照','map');
    for(const s of c.story.endings)add(prefix+'story:'+s.id,'case',s.title,detail+' · 虚构剧情','story');
  }
  return list;
}
function project(raw,data,issue=false){
  const record=readRecord(raw)??initial();
  const unlocked=new Set((data.badges??[]).filter(b=>b.unlocked).map(b=>b.id));
  const wardrobe=Object.fromEntries(Object.entries(styles).map(([kind,items])=>[kind,items.map(({id,title,requirement,need})=>({id,title,requirement,unlocked:need===null||unlocked.has(need)}))]));
  const equipped={};
  let hidden=0;
  for(const kind of Object.keys(styles)){
    const available=wardrobe[kind].find(item=>item.id===record[kind]&&item.unlocked);
    equipped[kind]=(available??wardrobe[kind][0]).id;
    if(!available)hidden++;
  }
  const items=inventory(data),byId=new Map(items.map(item=>[item.id,item]));
  const capacity=data.level.number>=3?4:data.level.number>=2?3:2;
  const slots=record.slots.map((id,index)=>{
    const locked=index>=capacity,item=!locked&&id?byId.get(id)??null:null;
    if(id&&!item)hidden++;
    return {index,locked,item,hidden:!!id&&!item,requirement:index===2?'达到 Lv. 2':index===3?'达到 Lv. 3':''};
  });
  return {equipped,wardrobe,items,capacity,slots,hidden,issue,rank:capacity===4?'四席展厅':capacity===3?'三席收藏室':'双席书房',
    displayed:slots.filter(slot=>slot.item).length};
}
function transition(raw,data,action){
  const record=readRecord(raw)??initial(),view=project(record,data);
  const fail=message=>({ok:false,record,message});
  const success=(next,message)=>({ok:true,record:next,message});
  if(action?.type==='reset')return success(initial(),'已恢复初始布置，全部探索收藏保留。');
  if(Object.hasOwn(styles,action?.type??'')){
    const kind=action.type,choice=view.wardrobe[kind].find(item=>item.id===action.id);
    if(!choice?.unlocked)return fail('这一装扮尚未解锁，继续探索即可获得。');
    return success({...record,[kind]:choice.id},'装扮已保存。');
  }
  const index=action?.slot;
  if(!Number.isInteger(index)||index<0||index>=view.capacity)return fail('这个展示位尚不可用。');
  if(action.type==='clear'){
    const slots=[...record.slots];slots[index]=null;
    return success({...record,slots},'已移出展品，收藏仍保留。');
  }
  if(action.type!=='place')return fail('不支持的布置操作。');
  const item=view.items.find(item=>item.id===action.id);
  if(!item)return fail('该藏品尚未获得或已失去访问权限。');
  const slots=[...record.slots],from=slots.indexOf(item.id);
  // A selected exhibit is unique. If already on a visible shelf, swap with
  // the destination; if reserved in a closed shelf, move it without copying.
  if(from>=0&&from!==index)slots[from]=from<view.capacity&&view.slots[index].item?slots[index]:null;
  slots[index]=item.id;
  return success({...record,slots},from>=0&&from!==index?'展品位置已调整。':'展品已放入展柜。');
}
module.exports={SCHEMA,MAX_SLOTS,THEMES,AVATARS,ORNAMENTS,recordKey,initial,readRecord,inventory,project,transition};
