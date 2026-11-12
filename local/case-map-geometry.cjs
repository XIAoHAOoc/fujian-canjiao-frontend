const {caseCoordinate}=require('./case-photo-points.cjs');

const pointIcons={'处置点':'paicha','排查点':'paicha','气布点1':'qi1','气布点2':'qi2','气布点3':'qi3','水布点1':'shui1','水布点2':'shui2','水布点3':'shui3'};
const validRange=item=>item&&Number.isFinite(item.kilometre)&&item.kilometre>0&&item.kilometre<=100&&typeof item.description==='string'&&item.description.length<=300;
const validVertex=item=>item&&caseCoordinate(item.location)&&Number.isInteger(item.type)&&item.type>0&&item.type<=200;
const validPoint=item=>item&&caseCoordinate(item.location)&&Object.hasOwn(pointIcons,item.name);

const rangesFollowNarration=actionName=>actionName==='影响范围分析'||actionName==='疏散和撤离范围分析';

function caseMapViewport(width,height,panel){
 const left=20,top=Math.min(94,height*.18);
 const sideBySide=panel&&panel.left>width*.4;
 const right=sideBySide?panel.left-18:width-20;
 const bottom=panel&&!sideBySide?Math.max(top+55,panel.top-12):height-30;
 return {left,top,right:Math.max(left+1,right),bottom:Math.max(top+1,bottom)};
}

function actionGeometry(action){
 const routes=new Map();
 for(const item of Array.isArray(action?.line)?action.line.filter(validVertex):[]){
  if(!routes.has(item.type))routes.set(item.type,[]);
  routes.get(item.type).push(item.location);
 }
 return {
  circles:caseCoordinate(action?.effectLocation)&&Array.isArray(action.circle)?action.circle.filter(validRange).map(item=>({...item,center:action.effectLocation})).sort((a,b)=>b.kilometre-a.kilometre):[],
  routes:[...routes].filter(([,locations])=>locations.length>=2).map(([id,locations])=>({id,locations})),
  points:Array.isArray(action?.coordinate)?action.coordinate.filter(validPoint).map(item=>({...item,icon:pointIcons[item.name]})):[]
 };
}

function normalizeGeometry(action,fail){
 const result={};
 for(const [key,test,label,limit,convert] of [
  ['circle',validRange,'影响范围',20,({kilometre,description})=>({kilometre,description})],
  ['line',validVertex,'疏散路线',500,({type,location})=>({type,location})],
  ['coordinate',validPoint,'处置和监测点',500,({name,location})=>({name,location})]
 ]){
  const list=action[key];
  if(list==null||list==='')continue;
  if(!Array.isArray(list)||list.length>limit||!list.every(test))fail(`${label}数据格式无效`);
  if(key==='circle'&&list.length&&!caseCoordinate(action.effectLocation))fail('设置影响范围时需要动作位置作为中心');
  result[key]=list.map(convert);
 }
 return result;
}

module.exports={actionGeometry,normalizeGeometry,caseMapViewport,rangesFollowNarration};
