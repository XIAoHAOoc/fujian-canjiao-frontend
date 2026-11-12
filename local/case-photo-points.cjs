const {pattern,projectImagePath}=require('./media-paths.cjs');

const photoGroups=['A','B','C','D'].map(group=>({group,images:`actionImage${group}`,location:`imageLocation${group}`}));
const caseCoordinate=point=>Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)&&Math.abs(point[0])<=180&&Math.abs(point[1])<=90;
const imagePaths=value=>[].concat(value||[]).filter(path=>typeof path==='string'&&(pattern.test(path)||projectImagePath(path)));

function sceneSupplies(action){
 if(!/物资|调用设备/.test(action?.eventAction||''))return [];
 const paths=photoGroups.flatMap(({images,location})=>caseCoordinate(action[location])?[]:imagePaths(action[images]));
 return [...new Set(paths)].map((path,i)=>({path,label:path.startsWith('/local-media/')?`项目 ${i+1}`:path.split('/').at(-1).replace(/\.[^.]+$/,'')}));
}

function sceneMapPoints(actions){
 const locations=new Map();
 function at(coordinate,action){
  const key=coordinate.join(',');
  if(!locations.has(key))locations.set(key,{key,coordinate,actions:new Map(),photos:new Map()});
  const point=locations.get(key);
  point.actions.set(action.id,action);
  return point;
 }
 for(const action of actions){
  if(caseCoordinate(action.effectLocation)){
   const point=at(action.effectLocation,action);
   for(const path of imagePaths(action.effectImage)){
    if(!point.photos.has(path))point.photos.set(path,{path,caption:`${action.eventAction} · 主图`});
   }
  }
  for(const group of photoGroups){
   const coordinate=action[group.location];
   if(!caseCoordinate(coordinate))continue;
   const paths=imagePaths(action[group.images]);
   if(!paths.length)continue;
   const point=at(coordinate,action);
   for(const path of paths){
    if(!point.photos.has(path))point.photos.set(path,{path,caption:action.eventAction});
   }
  }
 }
 return [...locations.values()].map(point=>({...point,actions:[...point.actions.values()],photos:[...point.photos.values()]}));
}

module.exports={photoGroups,caseCoordinate,sceneMapPoints,sceneSupplies};
