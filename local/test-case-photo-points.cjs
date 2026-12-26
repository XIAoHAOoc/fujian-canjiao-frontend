const assert=require('assert/strict');
const {library}=require('./cases.cjs');
const {validate}=require('./case-authoring.cjs');
const {sceneMapPoints,sceneSupplies}=require('./case-photo-points.cjs');
const {projectImagePath}=require('./media-paths.cjs');
const illustrations=require('./verified-case-illustrations.json');
const {verifiedCaseMapPoints,quangangActionText,quangangRoad,hasQuangangRoad,caseEvacuationEvidence}=require('./verified-case-map.cjs');
const {statSync}=require('node:fs');
const path=require('node:path');

const covers=new Set();
for(const [source,images] of Object.entries(illustrations)){
 const entry=library.find(item=>item.sourceUrl===source);
 assert.ok(entry);
 assert.deepEqual(Object.keys(images),entry.stages.map(stage=>stage.key));
 for(const pictures of Object.values(images)){
  assert.ok(pictures.length>0);
  covers.add(pictures[0]);
  for(const picture of pictures){
   assert.ok(projectImagePath(picture));
   assert.ok(statSync(path.join(__dirname,'../next/public',picture)).isFile());
  }
 }
}
assert.equal(covers.size,24);
console.log('PASS 四例24张不同的封面与步骤配图均使用有效本地素材路径');

const {publicCaseMapPoints,hasPublicCaseSites}=require('./public-case-sites.cjs');
const {publicCaseMaterials}=require('./public-case-materials.cjs');
const referenceLocations=new Map();
assert.equal(library.filter(c=>hasPublicCaseSites(c.sourceUrl)).length,5);
for(const entry of library){
 for(const stage of entry.stages){
  const points=verifiedCaseMapPoints(entry.sourceUrl,stage,stage.actions[0]);
  if(hasPublicCaseSites(entry.sourceUrl)){
   const reference=publicCaseMapPoints(entry.sourceUrl,stage);
   assert.ok(points.length>0);
   assert.deepEqual(points.map(p=>p.coordinate),reference.map(p=>p.coordinate));
   assert.ok(points.every(p=>p.kind==='地理参照'&&p.actions.length===0&&p.coordinate.every(Number.isFinite)));
   const material=publicCaseMaterials[entry.sourceUrl]?.[stage.key]?.[0];
   assert.deepEqual(points.flatMap(p=>p.photos),material?[material]:[]);
   if(material)assert.ok(statSync(path.join(__dirname,'../next/public',material.path)).isFile());
   continue;
  }
  if(entry.eventId===1){
   assert.deepEqual(points.find(point=>point.key==='donggangWharf').coordinate,[118.98072,25.18381]);
   for(const action of stage.actions){
    const portPoints=verifiedCaseMapPoints(entry.sourceUrl,stage,action);
    assert.ok(portPoints.every(point=>point.coordinate[0]>118.94&&point.coordinate[0]<119&&point.coordinate[1]>25.16&&point.coordinate[1]<25.21));
    assert.deepEqual(portPoints.flatMap(point=>point.photos.map(photo=>photo.path)),[...new Set(sceneMapPoints([action]).flatMap(point=>point.photos.map(photo=>photo.path)))]);
    assert.ok(portPoints.every(point=>point.actions.length===0));
    const ends=portPoints.filter(point=>point.kind.startsWith('课堂路线')).map(point=>point.coordinate);
    assert.deepEqual(ends,hasQuangangRoad(action)?[quangangRoad.locations[0],quangangRoad.locations.at(-1)]:[]);
    assert.ok(verifiedCaseMapPoints(entry.sourceUrl,stage,action,true).every(point=>!point.kind.startsWith('课堂路线')));
   }
   if(stage.key==='emergency'){
    assert.deepEqual(points.find(point=>point.key==='shangxi').coordinate,[118.973008,25.17135]);
    assert.deepEqual(points.find(point=>point.key==='fengqian').coordinate,[118.960603,25.170686]);
   }
   continue;
  }
  assert.ok(points.length>0,stage.name);
  assert.equal(new Set(points.map(point=>point.key)).size,points.length);
  for(const point of points){
   assert.ok(point.name&&point.kind&&point.locationNote&&point.note);
   assert.equal(new URL(point.source).protocol,'https:');
   assert.ok(point.photos.every(photo=>illustrations[entry.sourceUrl][stage.key].includes(photo.path)));
   assert.deepEqual(point.actions,[stage.actions[0]]);
   referenceLocations.set(point.key,point.coordinate);
  }
  const paths=points.flatMap(point=>point.photos.map(photo=>photo.path));
  assert.equal(new Set(paths).size,paths.length,`地图配图重复：${entry.eventName} / ${stage.name}`);
  assert.ok(verifiedCaseMapPoints(entry.sourceUrl,stage,stage.actions.at(-1)).every(point=>point.actions.length===0));
 }
}
assert.equal(referenceLocations.size,13);
assert.ok(referenceLocations.get('liede')[0]<referenceLocations.get('dashadi')[0]);
assert.deepEqual(verifiedCaseMapPoints('https://example.org/unknown',library[0].stages[0],library[0].stages[0].actions[0]),[]);
assert.ok(verifiedCaseMapPoints(library[1].sourceUrl,{key:'find'},undefined).length>0);
console.log('PASS 十例60幕提供公开地图参照，泉港六幕使用核实后的坐标并保留教学配图');
assert.ok(quangangRoad.locations.every(([lng,lat])=>lng>118.94&&lng<119&&lat>25.16&&lat<25.21));
assert.ok(quangangRoad.locations.length>30);
const roadLengthKm=quangangRoad.locations.slice(1).reduce((distance,[lng,lat],i)=>{
 const [prevLng,prevLat]=quangangRoad.locations[i];
 return distance+111.195*Math.hypot((lng-prevLng)*Math.cos(lat*Math.PI/180),lat-prevLat);
},0);
assert.ok(Math.abs(roadLengthKm-quangangRoad.distanceKm)<0.03);
assert.match(quangangActionText['4.2'],/现状道路比选示例/);
assert.doesNotMatch(quangangActionText['3.1'],/20吨|5公里/);
console.log('PASS 泉港现状道路沿记录坐标绘制，单独标明比选口径');

const [gulei,zaoyang,baoshan,guangzhou]=library.slice(1);
const [guleiEvidence,zaoyangEvidence,baoshanEvidence,guangzhouEvidence]=[gulei,zaoyang,baoshan,guangzhou].map(entry=>caseEvacuationEvidence[entry.sourceUrl]);
const evacuationStage=gulei.stages.find(stage=>stage.key==='evacuation');
const routeStepPoints=verifiedCaseMapPoints(gulei.sourceUrl,evacuationStage,evacuationStage.actions[1]);
assert.deepEqual(routeStepPoints.map(point=>[point.key,point.photos.map(photo=>photo.path)]),[
 ['guleiPlant',[illustrations[gulei.sourceUrl].evacuation[0]]],
 ['guleiTown',[illustrations[gulei.sourceUrl].evacuation[1]]],
 ['guleiGangkou',[]],
 ['guleiXilin',[]],
 ['guleiRoadStart',[]],
 ['duxunRoadEnd',[]],
]);
const guleiRoutes=evacuationStage.actions.map(action=>verifiedCaseMapPoints(gulei.sourceUrl,evacuationStage,action)
 .filter(point=>point.kind.startsWith('课堂路线')).map(point=>point.coordinate));
const {locations}=guleiEvidence.route;
assert.deepEqual(guleiRoutes,[[],[locations[0],locations.at(-1)],[locations[0],locations.at(-1)]]);
assert.ok(locations.every(([lng,lat])=>lng>117.61&&lng<117.64&&lat>23.84&&lat<23.96));
assert.deepEqual(zaoyangEvidence.diagram,['上风向警戒线（500 米）','槽罐车侧翻点','下风向警戒线（1000 米）']);
assert.ok(baoshanEvidence.diagram.includes('到集合点清点'));
assert.match(guangzhouEvidence.summary,/未给出人员撤离路线/);
assert.ok([zaoyangEvidence,baoshanEvidence,guangzhouEvidence].every(evidence=>!evidence.route));
assert.deepEqual(referenceLocations.get('baoshanCrossing'),[121.351541,31.311211]);
assert.deepEqual(verifiedCaseMapPoints(guangzhou.sourceUrl,{key:'evacuation'}).filter(point=>point.kind==='异味投诉地区').map(point=>point.key),['chebei','zhuji','yuancun']);
console.log('PASS 四例疏散资料区分现状道路、警戒方向、室内流程与异味排查');

const expectedPhotos=library.map(item=>item.eventId===1?[12,23]:[0,0]);
assert.equal(library.length,expectedPhotos.length);
for(const entry of library){
 let locations=0,photos=0;
 const normalized=validate(entry);
 for(const [i,stage] of entry.stages.entries()){
  const points=sceneMapPoints(stage.actions);
  const mapped=points.filter(point=>point.photos.length);
  locations+=mapped.length;
  photos+=mapped.reduce((total,point)=>total+point.photos.length,0);
  const signature=rows=>rows.map(({coordinate,photos,actions})=>[coordinate,photos,actions.map(a=>a.id)]);
  assert.deepEqual(signature(sceneMapPoints(normalized.stages[i].actions)),signature(points));
 }
 assert.deepEqual([locations,photos],expectedPhotos[entry.eventId-1],entry.eventName);
}
const firstCaseDiscovery=sceneMapPoints([library[0].stages[0].actions[1]]);
assert.deepEqual(firstCaseDiscovery.map(point=>point.photos.length),[1,2]);
assert.match(firstCaseDiscovery[0].photos[0].caption,/主图/);
console.log('PASS 泉港保留教学照片点，其余案例未套用旧案例坐标');

const a={id:'a',effectLocation:[0,0],effectImage:'/jiao-xue/主图.png',actionImageA:'/jiao-xue/同址图.png',imageLocationA:[0,0],
 actionImageB:['/local-media/11111111-1111-1111-1111-111111111111'],imageLocationB:[0,1],actionImageC:['/jiao-xue/无定位.png'],imageLocationC:'',
 actionImageD:['/jiao-xue/无效坐标.png'],imageLocationD:[181,0]};
const b={id:'b',actionImageA:['/jiao-xue/同址图.png','/jiao-xue/另一张.png'],imageLocationA:[0,0]};
const [same,other]=sceneMapPoints([a,b]);
assert.deepEqual(same.coordinate,[0,0]);
assert.deepEqual(same.actions.map(item=>item.id),['a','b']);
assert.deepEqual(same.photos.map(item=>item.path),['/jiao-xue/主图.png','/jiao-xue/同址图.png','/jiao-xue/另一张.png']);
assert.deepEqual(other.coordinate,[0,1]);
assert.deepEqual(other.actions.map(item=>item.id),['a']);
assert.equal(sceneMapPoints([{...a,effectLocation:null,imageLocationA:null,imageLocationB:[0,'1']}]).filter(item=>item.photos.length).length,0);
console.log('PASS 同址去重、独立图片点、零经纬度、无坐标或无效坐标跳过');

const def=structuredClone(library[0]);
const action=def.stages[0].actions[0];
action.actionImageD=['/jiao-xue/新附图.png'];
action.imageLocationD=[0,-90];
assert.deepEqual(validate(def).stages[0].actions[0].imageLocationD,[0,-90]);
for(const malformed of [[0],[0,91],['0',0],{lon:0,lat:0}]){
 action.imageLocationD=malformed;
 assert.throws(()=>validate(def),{status:400});
}
console.log('PASS 教师保存验证经纬度边界和格式');

const {actionGeometry}=require('./case-map-geometry.cjs');
const expected=library.map(item=>item.eventId===1?[21,22,77]:[0,0,0]);
for(const entry of library){
 const restored=[0,0,0];
 const normalized=validate(entry);
 for(const [i,stage] of entry.stages.entries()) for(const [j,item] of stage.actions.entries()){
  const shape=actionGeometry(item);
  assert.deepEqual(actionGeometry(normalized.stages[i].actions[j]),shape);
  restored[0]+=shape.circles.length;
  restored[1]+=shape.routes.reduce((count,route)=>count+route.locations.length,0);
  restored[2]+=shape.points.length;
 }
 assert.deepEqual(restored,expected[entry.eventId-1],entry.eventName);
}
const original=library[0].stages[3].actions[1];
assert.deepEqual(actionGeometry(original).routes[0].locations,original.line.map(item=>item.location));
assert.deepEqual(actionGeometry(original).circles[0].center,original.effectLocation);
const broken=structuredClone(library[0]);
broken.stages[3].actions[1].line[0].location=[181,0];
assert.throws(()=>validate(broken),{status:400});
console.log('PASS 泉港保留教学图层，四例复盘不显示未经核实的范围和路线；错误坐标禁止保存');

const steps=library.flatMap(entry=>entry.stages.flatMap(stage=>stage.actions)).map(action=>sceneSupplies(action)).filter(list=>list.length);
assert.equal(steps.length,3);
assert.equal(steps.flat().length,18);
assert.deepEqual(steps[0].map(item=>item.label),['防苯耐油手套','防护眼镜','防静电工作服','自吸过滤式防毒面具']);
console.log('PASS 物资和设备选图与现场坐标照片分开');

const {caseMapViewport,rangesFollowNarration}=require('./case-map-geometry.cjs');
assert.deepEqual(caseMapViewport(1000,600,{left:600,top:100}),{left:20,top:94,right:582,bottom:570});
assert.deepEqual(caseMapViewport(600,600,{left:20,top:230}),{left:20,top:94,right:580,bottom:218});
assert.equal(rangesFollowNarration('影响范围分析'),true);
assert.equal(rangesFollowNarration('疏散和撤离范围分析'),true);
assert.equal(rangesFollowNarration('确定隔离点和疏散路线'),false);
console.log('PASS 地图目标避开桌面/窄屏说明栏，范围时序区分分析与路线动作');

// Exercise the real rendering controller without requiring a canvas.
const ts=require('typescript'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../next/components/local-operations/case-playback.tsx'),'utf8');
const moduleContext={exports:{},require:name=>name.endsWith('case-map-geometry.cjs')?require('./case-map-geometry.cjs'):{},
 window:{clearInterval(){},setInterval(){throw new Error('No pulsing points in this fixture');}}};
vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS}}).outputText,moduleContext);
const shapes=[],players=[];
class TestShape{
 constructor(){this.visible=true;shapes.push(this);}
 hide(){this.visible=false;}
 show(){this.visible=true;}
 updateSymbol(){}
 getExtent(){return {xmax:120,ymax:27};}
 animate(){const player={playState:'running',finish(){this.playState='finished';}};players.push(player);return player;}
}
const controller=moduleContext.exports.drawCaseGeometry({Circle:TestShape,Marker:TestShape},{addGeometry(){}},
 {circles:[{center:[119,26],kilometre:1}],routes:[],points:[]},'/app','影响范围分析',true);
assert.ok(shapes.every(shape=>!shape.visible));
controller.play();
assert.ok(shapes.every(shape=>!shape.visible));
controller.revealRanges(true);
assert.ok(shapes.every(shape=>shape.visible));
assert.equal(players.length,1);
controller.revealRanges(true);
assert.equal(players.length,1);
controller.stop();
assert.equal(players[0].playState,'finished');
console.log('PASS 范围圈及标注等待正文，显示后仅播放一次且退出时结束动画');
