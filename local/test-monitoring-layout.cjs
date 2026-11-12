const assert = require('node:assert/strict');
const { originalLayout, lineDistance } = require('./monitoring-layout.cjs');

// Compare with the original loop's east-based projected offsets at a real project latitude.
const rad = Math.PI / 180;
const radiusEarth = 6378137;
const origin = [119.30845466, 26.02760201];
const xy = (lon, lat) => [radiusEarth * lon * rad, radiusEarth * Math.asinh(Math.tan(lat * rad))];
const [x, y] = xy(...origin);
const points = originalLayout(...origin);
assert.equal(points.length, 40);
assert.equal(new Set(points.map(p => p.id)).size, 40);
for (const radius of [500, 1000, 2000, 3000, 5000]) {
  const ring = points.filter(p => p.radius === radius);
  assert.equal(ring.length, 8);
  for (let angle = 0; angle < 360; angle += 45) {
    const p = ring.find(p => p.bearing === (450 - angle) % 360);
    const [px, py] = xy(p.lon, p.lat);
    assert.ok(Math.abs(px - (x + Math.cos(angle * rad) * radius)) < 1e-6);
    assert.ok(Math.abs(py - (y + Math.sin(angle * rad) * radius)) < 1e-6);
  }
}
assert.ok(originalLayout(179.999, 26).some(p => p.lon < -179.99), 'normalizes antimeridian coordinates');
assert.deepEqual(originalLayout(119, 89), []);
console.log('PASS 原站五档 40 个点与东起每隔 45° 的墨卡托投影偏移一致，含日期变更线与异常坐标');
const vertices = [{ lon: 179, lat: 0 }, { lon: -179, lat: 0 }, { lon: -179, lat: 1 }];
assert.ok(Math.abs(lineDistance(vertices) - 6371000 * 3 * rad) < 1e-6);
console.log('PASS 多段测距累加各段球面距离并正确跨越日期变更线');
