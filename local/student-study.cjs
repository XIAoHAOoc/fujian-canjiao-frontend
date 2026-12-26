// Student professional-study projection. Keep the existing per-case
// record keys and validation; retired entertainment saves are never read,
// migrated, overwritten or erased by this view.
const challenge=require('./case-challenge.cjs');
const atlas=require('./case-exploration.cjs');
const {caseDisplay}=require('./case-display.cjs');
const positive=n=>Number.isSafeInteger(n)&&n>0;
function catalog(definitions){
  const unique=new Map();
  for(const value of Array.isArray(definitions)?definitions:[]){
    if(!positive(value?.eventId)||!positive(value?.definitionVersion)||typeof value.eventName!=='string'||!value.eventName.trim())continue;
    if(!unique.has(value.eventId)||unique.get(value.eventId).definitionVersion<value.definitionVersion)unique.set(value.eventId,value);
  }
  return [...unique.values()].map(raw=>{
    const definition=caseDisplay(raw),sites=atlas.explorationSites(definition),deck=atlas.missionDeck(sites);
    return {id:definition.eventId,version:definition.definitionVersion,name:definition.eventName,definition,sites,deck,challenge:challenge.buildDeck(definition,0).length>0};
  });
}
function read(items,studentId,getItem){
  if(typeof studentId!=='string'||!studentId||typeof getItem!=='function')return null;
  try{
    if(!challenge.recordKey(studentId,1,1)||!atlas.recordKey(studentId,1,1))return null;
    const cases=items.map(item=>{
      const caseKey=engine=>engine.recordKey(studentId,item.id,item.version);
      const question=item.challenge?challenge.readRecord(getItem(caseKey(challenge))):null;
      const map=item.deck.length?atlas.readRecord(getItem(caseKey(atlas)),item.deck):null;
      const total=item.deck.length,count=map?.completed??0;
      return {id:item.id,version:item.version,name:item.name,challenge:{available:item.challenge,complete:!!question,best:question?.best??null},
        map:{total,count,landmarks:item.deck.slice(0,count).map(m=>({id:m.id,title:m.site.name}))}};
    });
    const eligible=cases.filter(row=>row.challenge.available||row.map.total);
    const complete=row=>(row.challenge.available||row.map.total>0)&&(!row.challenge.available||row.challenge.complete)&&row.map.count===row.map.total;
    const metrics={challenge:{count:cases.filter(row=>row.challenge.complete).length,total:cases.filter(row=>row.challenge.available).length},
      map:{count:cases.reduce((n,row)=>n+row.map.count,0),total:cases.reduce((n,row)=>n+row.map.total,0)},
      cases:{count:eligible.filter(complete).length,total:eligible.length}};
    return {cases:cases.map(row=>({...row,complete:complete(row),started:row.challenge.complete||row.map.count>0})),metrics};
  }catch{return null;}
}
module.exports={catalog,read};
