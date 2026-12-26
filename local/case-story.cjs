// Student-only fictional editorial investigation. Choices affect a teaching
// story, never historical events, real emergency operations or formal grades.
const REVISION='editorial-v1';
const CARDS={
  provenance:{title:'来源凭证',description:'已核对模拟记录的出处、版本及原始材料编号。'},
  comparison:{title:'可比凭证',description:'已区分模拟记录的对象、时段及记录条件。'},
  scope:{title:'边界凭证',description:'已注明模拟材料的适用范围及尚未覆盖的事项。'},
};
const ENDINGS=[
  {id:'archive',title:'完整档案',description:'三份凭证齐全，你完成了可追溯、可复核且有范围说明的模拟展稿。',tip:'可尝试另一条调查路线，比较收集凭证的顺序。'},
  {id:'open',title:'待续调查',description:'你保留了尚未确认的部分，并将展稿作为待核版本归档。',tip:'保留不确定性也是有价值的决定。下次可以试着补齐全部凭证。'},
  {id:'revision',title:'退回修订',description:'编辑发现展稿的表述超出了已有凭证能够支持的范围。',tip:'回看决策记录，补齐缺失的凭证，并在文字中描述证据边界。'},
];
const cardIds=Object.keys(CARDS);
const clean=value=>typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,120):'';
const option=(id,label,description,feedback,grants=[],next='exchange')=>({id,label,description,feedback,grants,next});

function buildStory(definition){
  const caseName=clean(definition?.eventName);
  if(!caseName)return null;
  const subject=clean(definition.pollutantName)||clean(definition.eventType)||'环境事件';
  // The subject label comes from the case. Everything else is an explicitly
  // invented dossier-review activity with no numeric or location assertions.
  const medium=clean(definition.pollutionType)+' '+clean(definition.eventType);
  const scene=/水|河|尾矿/.test(medium)?'展柜里有两份虚构的水环境观察记录。':
    /气|烟|空气/.test(medium)?'展柜里有两份虚构的空气环境观察记录。':
    '展柜里有两份虚构的环境观察记录。';
  const nodes={
    inbox:{title:'未完成的展柜',story:`围绕「${subject}」主题，学生展厅收到一个尚未审校的模拟展稿。${scene} 一份转述、一张对比卡和读者留言都需要核对。你想先从哪条线索入手？`,options:[
      option('source-route','翻找原始材料','进入资料室，确认记录的来历。','你接下了资料室的核对任务。',[],'source'),
      option('compare-route','打开对照台','查看两份记录是否能够直接比较。','你接下了对照台的核对任务。',[],'compare'),
      option('scope-route','阅读观众留言','确认展稿描述的适用边界。','你接下了观众留言的核对任务。',[],'scope'),
    ]},
    source:{title:'资料室的两份版本',story:'模拟材料附有来源编号，但转述版本与原件的表述不完全一致。封面没有说明某些内容的适用范围。',options:[
      option('source-cross','比对原件并追问范围','核对来源与范围说明，先不比较两份观察记录。','获得来源、边界凭证；对照条件还需要复查。',['provenance','scope']),
      option('source-only','先完成原件核对','保留原始出处和版本差异，把其余疑问留给下一位同伴。','获得来源凭证；比较条件及范围仍待核对。',['provenance']),
    ]},
    compare:{title:'对照台的两张卡片',story:'模拟记录分别对应不同的观察对象和时段。对照台有原始编号，但没有足够的背景说明来解释两者差异。',options:[
      option('compare-cross','核对条件并追溯编号','将对象、时段与原始记录关联，不把差异直接解释成趋势。','获得可比、来源凭证；读者适用范围仍待核对。',['comparison','provenance']),
      option('compare-only','先整理比较条件','保留记录之间的差异，暂不判断趋势或来源。','获得可比凭证；来源及范围仍待核对。',['comparison']),
    ]},
    scope:{title:'观众的一个疑问',story:'一位虚构观众询问：展稿中的观察能否推广到所有对象？模拟材料只描述特定样本。你发现另一份记录的背景条件也不完全相同。',options:[
      option('scope-cross','标注范围并核对条件','区分观察对象、时段和未覆盖部分。','获得边界、可比凭证；原始出处仍待核对。',['scope','comparison']),
      option('scope-only','先标明适用边界','回应观众疑问，保留还没有核实的来源和比较条件。','获得边界凭证；来源及比较条件仍待核对。',['scope']),
    ]},
    exchange:{title:'同伴交换站',story:'其他调查小组愿意协助核对一份尚未完成的材料。你可以补齐其中一项，也可以带着已记录的疑问进入编辑室。',options:[]},
    editorial:{title:'最后一页展稿',story:'模拟展厅即将开放。现在由你决定展稿如何归档。不同的表述将产生不同结局；没有倒计时，可以先看看已收集的凭证。',options:[
      option('publish','提交完整审校稿','说明出处、比较条件和适用范围，并附上凭证。','编辑检查了支持这份展稿的凭证。',[],'finish'),
      option('pending','提交待核版本','逐项标注尚未核实的部分，不把疑问写成结论。','编辑接受带有明确保留意见的版本。',[],'finish'),
      option('overstate','省略限制，直接写成定论','将模拟观察扩大为没有边界说明的结论。','编辑发现结论超出了材料支持范围。',[],'finish'),
    ]},
  };
  return {revision:REVISION,caseName,subject,nodes};
}

function optionsFor(story,state){
  const node=story?.nodes[state?.node];
  if(!node)return [];
  if(state.node!=='exchange')return node.options;
  return [
    ...cardIds.filter(id=>!state.cards.includes(id)).map(id=>option('check-'+id,'交换'+CARDS[id].title,
      CARDS[id].description,'同伴完成了这份模拟材料的核对。',[id],'editorial')),
    option('keep-gaps','保留当前疑问','将未核对的项目留待下一轮调查。','你带着当前已有的凭证进入编辑室。',[],'editorial'),
  ];
}
function newSession(){return {node:'inbox',cards:[],path:[],journal:[],ending:null};}
function applyChoice(story,state,choiceId){
  if(!story||!state||state.ending||state.path.length>=4)return state;
  const choice=optionsFor(story,state).find(item=>item.id===choiceId);
  if(!choice)return state;
  const cards=[...new Set([...state.cards,...choice.grants])];
  const ending=choice.next==='finish'?(choice.id==='pending'?'open':choice.id==='publish'&&cards.length===cardIds.length?'archive':'revision'):null;
  return {node:choice.next,cards,path:[...state.path,choiceId],ending,
    journal:[...state.journal,{node:state.node,title:story.nodes[state.node].title,label:choice.label,feedback:choice.feedback,grants:choice.grants}]};
}
function replay(story,path){
  if(!story||!Array.isArray(path)||path.length>4||path.some(id=>typeof id!=='string'))return null;
  let session=newSession();
  for(const id of path){
    const next=applyChoice(story,session,id);
    if(next===session)return null;
    session=next;
  }
  return session;
}
function recordKey(userId,caseId,version){
  if(typeof userId!=='string'||!userId||!Number.isSafeInteger(caseId)||caseId<=0||!Number.isSafeInteger(version)||version<=0)return null;
  return ['fjcj:case-story:v1',encodeURIComponent(userId),caseId,version].join(':');
}
function emptyRecord(){return {schema:1,revision:REVISION,path:[],routes:{}};}
function readRecord(raw,story){
  if(!raw||!story)return null;
  let value;
  try{value=JSON.parse(raw);}catch{return null;}
  if(value?.schema!==1||value.revision!==story.revision||!value.routes||typeof value.routes!=='object'||Array.isArray(value.routes))return null;
  const current=replay(story,value.path);
  if(!current)return null;
  const routes={};
  for(const {id} of ENDINGS){
    const route=replay(story,value.routes[id]);
    if(route?.ending===id)routes[id]=route.path;
  }
  if(current.ending)routes[current.ending]=current.path;
  return {...emptyRecord(),path:current.path,routes};
}
function updateRecord(previous,story,path,other){
  const current=replay(story,path);
  if(!current)return null;
  const routes={};
  for(const {id} of ENDINGS){
    for(const value of [previous,other]){
      const route=replay(story,value?.routes?.[id]);
      if(route?.ending===id)routes[id]=route.path;
    }
  }
  if(current.ending)routes[current.ending]=current.path;
  return {...emptyRecord(),path:current.path,routes};
}
module.exports={CARDS,ENDINGS,buildStory,optionsFor,newSession,applyChoice,replay,recordKey,emptyRecord,readRecord,updateRecord};
