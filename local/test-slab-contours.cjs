const assert=require('assert/strict'),fs=require('fs'),path=require('path');
const {parameters,sliceContour,slabContours}=require('./slab-contours.cjs');
const slab=require('./slab.cjs'),{runtime}=require('./install-slab.cjs');
const {parseKml,toKml}=require('./map-files.cjs');
const base={weatherIndex:0,planeIndex:0,lon:119.3,lat:26,windFrom:180,unit:'fraction',levels:[.5],basis:'虚构课堂阈值；坐标与风向仅用于独立数值复核，平均时间取1秒。'};
const provenance={inputSha256:'input-test',predictSha256:'output-test',postprocessorVersion:'native-test'},source={id:'test-record',name:'独立复核',version:'test'};
const row=(distance,halfWidth,c)=>({distance,halfWidth,concentrations:[c,c*.8,c*.4,0,0,0],time:10,duration:20});
const plane={requestedHeight:0,height:0,averageTime:1,profile:[row(0,10,0),row(100,20,1),row(200,30,0)]};
const calculate=(p=base,selected=plane)=>sliceContour({averageTime:1},selected,parameters(p),source,provenance);
const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);
const result=calculate();
assert.equal(result.levels[0].reach,150);assert.equal(result.levels[0].touchesBoundary,false);assert.equal(result.levels[0].features.length,1);
const line=result.features[0].geometry.coordinates;assert.deepEqual(line[0],line.at(-1));assert.equal(result.lateralCount,11);
// On the x=100 m row, c(.5 bbc)=.8 and c(1 bbc)=.4; c=.5 crosses at |y|=17.5 m.
const target=require('./models.cjs').destination(base.lon,base.lat,Math.hypot(100,17.5),Math.atan2(17.5,100)*180/Math.PI);
assert.ok(line.some(point=>Math.hypot(point[0]-target[0],point[1]-target[1])<1e-9));
const mirrored=require('./models.cjs').destination(base.lon,base.lat,Math.hypot(100,17.5),Math.atan2(-17.5,100)*180/Math.PI);
assert.ok(line.some(point=>Math.hypot(point[0]-mirrored[0],point[1]-mirrored[1])<1e-9));
console.log('PASS 独立变半宽网格手算：150m最远交点、17.5m横向交点、镜像及闭合线');

const clipped=calculate({...base,levels:[.5,.25]}, {...plane,profile:[row(0,10,1),row(100,20,.75),row(200,30,.5)]});
assert.equal(clipped.levels[0].reachesLastDistance,true);assert.equal(clipped.levels[0].reach,200);assert.equal(clipped.levels[0].boundary.first,true);
assert.ok(clipped.features.length);assert.ok(clipped.features.every(f=>JSON.stringify(f.geometry.coordinates[0])!==JSON.stringify(f.geometry.coordinates.at(-1))));
const allHigh=calculate(base,{...plane,profile:plane.profile.map(row=>({...row,concentrations:[1,1,1,1,1,1]}))});
assert.deepEqual(allHigh.features,[]);assert.equal(allHigh.levels[0].touchesBoundary,true);assert.equal(allHigh.levels[0].boundary.lateral,true);
const isolated=calculate({...base,levels:[1]});assert.deepEqual(isolated.features,[]);assert.equal(isolated.levels[0].reach,100);
const absent=calculate(base,{...plane,profile:plane.profile.map(row=>({...row,concentrations:[0,0,0,0,0,0]}))});
assert.equal(absent.levels[0].reach,null);assert.deepEqual(absent.features,[]);
console.log('PASS 起始/最远/横向边界识别、开放线保持、整域达标与孤立峰值不虚构等值线');

const ppm=calculate({...base,unit:'ppmv',levels:[500000]});
assert.deepEqual(ppm.features.map(f=>f.geometry),result.features.map(f=>f.geometry));assert.equal(ppm.maximum,1e6);
const rotated=calculate({...base,windFrom:270});assert.equal(rotated.downwindBearing,90);
const north0=calculate({...base,windFrom:0}),north360=calculate({...base,windFrom:360});assert.deepEqual(north0.features.map(f=>f.geometry),north360.features.map(f=>f.geometry));
const wrapped=calculate({...base,lon:179.999,windFrom:270});
assert.ok(wrapped.features.length>1);assert.ok(wrapped.features.every(f=>f.geometry.coordinates.every((p,i)=>!i||Math.abs(p[0]-f.geometry.coordinates[i-1][0])<=180)));
const saved=parseKml(toKml(ppm.features));assert.deepEqual(saved.features.map(f=>f.geometry),ppm.features.map(f=>f.geometry));
assert.equal(saved.features[0].properties.data['输出SHA-256'],'output-test');assert.equal(saved.features[0].properties.data['浓度单位'],'ppmv');
assert.equal(saved.features[0].properties.data['阈值及定位依据'],base.basis);
console.log('PASS ppmv量纲等价、气象来向、360度等价、日期变更线切分和KML来源往返');
const evidence=require('./contour-evidence.cjs').contourEvidence([...ppm.features,...ppm.features]);
assert.equal(evidence.filter(b=>b.table).length,1);assert.ok(evidence.some(b=>b.table&&b.rows.some(row=>row[0]==='阈值及定位依据'&&row[1]===base.basis)));
assert.deepEqual(require('./contour-evidence.cjs').contourEvidence([{properties:{data:{}}}]),[]);

for(const change of [{levels:[0]},{levels:[NaN]},{levels:[.1,.1]},{levels:[.1,.2,.3]},{levels:[Number.MIN_VALUE],unit:'ppmv'},{unit:'mg/m³'},{weatherIndex:.5},{planeIndex:-1},{lon:181},{lat:90},{windFrom:-1},{basis:'过短'}])assert.throws(()=>parameters({...base,...change}),{status:400});
assert.throws(()=>calculate(base,{...plane,profile:[row(1,1,1),row(1,2,.5)]}),{status:422});
assert.throws(()=>calculate(base,{...plane,profile:[row(1,0,1),row(2,2,.5)]}),{status:422});
console.log('PASS 无效/重复/下溢阈值、单位、坐标、索引、来源不足和退化网格拦截');

let count=0;
for(let i=1;i<=4;i++){
  const inputRaw=fs.readFileSync(path.join(runtime,'INPR'+i),'ascii'),predict=fs.readFileSync(path.join(runtime,'OUTPR'+i),'ascii');
  const input=slab.decode(inputRaw),output={engine:'slab',input,artifact:{input:inputRaw,predict,inputSha256:slab.hash(inputRaw),predictSha256:slab.hash(predict)}};
  const native=slab.nativeResults(output);
  native.runs.forEach((r,weatherIndex)=>r.planes.forEach((p,planeIndex)=>{
    const level=p.maximum>0?p.maximum*.3:.5,rendered=slabContours(output,source,{...base,weatherIndex,planeIndex,levels:[level]});
    assert.equal(rendered.maximum,p.maximum);assert.equal(rendered.rowCount,61);assert.equal(rendered.requestedHeight,p.requestedHeight);
    assert.equal(rendered.averageTime,p.averageTime);assert.equal(rendered.firstDistance,p.profile[0].distance);assert.equal(rendered.lastDistance,p.profile.at(-1).distance);
    assert.equal(rendered.inputSha256,slab.hash(inputRaw));assert.equal(rendered.predictSha256,slab.hash(predict));
    assert.ok(rendered.features.every(f=>f.geometry.coordinates.every(([lon,lat])=>Number.isFinite(lon)&&Math.abs(lon)<=180&&Number.isFinite(lat)&&Math.abs(lat)<=90)));
    const corrupt={...output,artifact:{...output.artifact,predict:predict.replace('time averaged','time tampered')}};
    assert.throws(()=>slabContours(corrupt,source,{...base,weatherIndex,planeIndex,levels:[level]}),{status:422});
    count++;
  }));
  assert.throws(()=>slabContours(output,source,{...base,weatherIndex:3}),{status:422});
  assert.throws(()=>slabContours(output,source,{...base,planeIndex:3}),{status:422});
}
near(count,6);console.log('PASS 四组官方输出六高度平面、原文件哈希、负起始距离、全部工况及缺失工况/高度');
