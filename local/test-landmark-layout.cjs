const test = require('node:test');
const assert = require('node:assert/strict');
const { landmarkAnchors, layoutLandmarks } = require('./landmark-layout.cjs');
const { features } = require('./original-region-map.json');

const measure = name => name.length * 13;
const dimensions = { width:1440, height:780 };
function assertSeparate(names) {
  for (const [index, label] of names.entries()) {
    const [x, y, r, b] = label.bounds;
    assert.ok(x >= 0 && y >= 0 && r <= dimensions.width && b <= dimensions.height);
    for (const { bounds:[x2,y2,r2,b2] } of names.slice(index+1)) {
      assert.ok(x >= r2 || y >= b2 || x2 >= r || y2 >= b, label.name);
    }
  }
}

test('shared location keeps all features and prioritises the selected name', () => {
  const anchors=landmarkAnchors(['一车间','二车间','三车间','医院','四车间','五车间'].map((name,i)=>({
    id:'item-'+i, properties:{ name }, geometry:{ type:'Point', coordinates:[100,30] }
  })));
  const opts={ ...dimensions, measure, project:()=>({x:500,y:200}) };
  const initial=layoutLandmarks(anchors,opts);
  assert.equal(initial[0].name,'医院');
  assert.equal(initial.length,4);
  assertSeparate(initial);
  const selected=layoutLandmarks(anchors,{...opts,selectedId:'item-5'});
  assert.equal(selected[0].name,'五车间');
  assertSeparate(selected);
  assert.equal(anchors.length,6);
  assert.deepEqual(layoutLandmarks(anchors,{ ...opts,project:()=>({x:-1,y:20}) }),[]);
});

test('small maps use a compact source label without changing the case title', () => {
  const source = { source:true, anchor:[118,24], name:'课堂案例标题', priority:4,
    feature:{id:'source',geometry:{type:'Point'}} };
  const opts={ ...dimensions, measure, project:()=>({x:180,y:150}) };
  assert.equal(layoutLandmarks([source],{ ...opts,width:390 })[0].name,'事故点');
  assert.equal(layoutLandmarks([source],opts)[0].name,'课堂案例标题');
});

test('polygon names appear on zoom or selection and malformed areas are skipped', () => {
  const anchors=landmarkAnchors([[[[0,0],[0,2],[2,2],[2,0],[0,0]]],[]].map((coordinates,id)=>({
    id, properties:{ name:'厂区' }, geometry:{ type:'Polygon', coordinates }
  })));
  const opts={ ...dimensions, measure, project:()=>({x:250,y:30}) };
  assert.deepEqual(layoutLandmarks(anchors,opts),[]);
  assert.equal(layoutLandmarks(anchors,{ ...opts,areas:true }).length,1);
  assert.equal(layoutLandmarks(anchors,{ ...opts,selectedId:0 })[0].name,'厂区');
});

for(const [region, count, lon, lat, zoom] of [['福江区',201,119.308455,26.027602,14],['近海区',456,117.61,23.82,11]]){
  test(region + ' labels stay inside the map at overview and detail zoom', () => {
    const anchors=landmarkAnchors(features.filter(f=>f.properties.folder[0]===region));
    assert.equal(anchors.length,count);
    const mercator = y => Math.asinh(Math.tan(y * Math.PI / 180)) * 180 / Math.PI;
    for(const level of [zoom,15,16,18]){
      const scale=256 * 2**level / 360;
      const project=([x,y])=>({x:720+(x-lon)*scale,y:390+(mercator(lat)-mercator(y))*scale});
      const names=layoutLandmarks(anchors,{...dimensions,measure,project,areas:level>=15});
      if (level===zoom) assert.ok(names.length>0 && names.length<count);
      assertSeparate(names);
    }
  });
}
