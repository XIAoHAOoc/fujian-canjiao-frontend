const assert=require('assert/strict');
const {library}=require('./cases.cjs');
const {validate}=require('./case-authoring.cjs');
const {sceneMapPoints,sceneSupplies}=require('./case-photo-points.cjs');

const expectedPhotos=[[12,23],[12,22],[13,15],[13,18],[14,23]];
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
console.log('PASS 五例逐幕共 64 处照片点、101 张按点去重的主图与附图，分属不同坐标的照片同时保留');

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
const expected=[[21,22,77],[21,18,71],[21,6,83],[13,20,39],[1,10,49]];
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
console.log('PASS 五例原始范围圈、路线拐点和专业点位分步保留；错误路线坐标禁止保存');

const steps=library.flatMap(entry=>entry.stages.flatMap(stage=>stage.actions)).map(action=>sceneSupplies(action)).filter(list=>list.length);
assert.equal(steps.length,15);
assert.equal(steps.reduce((n,items)=>n+items.length,0),82);
assert.deepEqual(steps[0].map(item=>item.label),['防苯耐油手套','防护眼镜','防静电工作服','自吸过滤式防毒面具']);
console.log('PASS 五例 15 个物资和设备选择动作，现场坐标照片未混入选择题');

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
