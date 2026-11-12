const assert = require('assert/strict');
const { contourLines, gasContour } = require('./gas-contours.cjs');
const { runModel } = require('./models.cjs');
const { parseKml, toKml } = require('./map-files.cjs');

const grid = (n, value, longitude = x => 119 + x * .01) =>
  Array.from({length:n}, (_, x) => Array.from({length:n}, (_, y) => ({
    x, y, lon:longitude(x), lat:26 + y * .01, concentration:value(x, y),
  }))).flat();
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

const plane = contourLines(grid(3, x => x).reverse(), .5);
assert.equal(plane.lines.length, 1);
assert.equal(plane.touchesBoundary, true);
plane.lines[0].forEach(([lon]) => near(lon, 119.005));
near(Math.min(...plane.lines[0].map(p => p[1])), 26);
near(Math.max(...plane.lines[0].map(p => p[1])), 26.02);
const exact = contourLines(grid(3, x => x), 1);
assert.equal(exact.lines.length, 1);
exact.lines[0].forEach(([lon]) => near(lon, 119.01));
console.log('PASS linear interpolation, stitched edges, exact grid-node crossing and open boundary');

const hill = grid(3, (x,y) => x === 1 && y === 1 ? 2 : 0);
const loop = contourLines(hill, 1);
assert.equal(loop.lines.length, 1);
assert.equal(loop.touchesBoundary, false);
assert.deepEqual(loop.lines[0][0], loop.lines[0].at(-1));
assert.deepEqual(contourLines(hill, 2).lines, []);
assert.deepEqual(contourLines(hill, 3), {lines:[],touchesBoundary:false});
assert.deepEqual(contourLines(grid(2, () => 2), 1), {lines:[],touchesBoundary:true});
assert.throws(() => contourLines(hill.slice(1), 1), {status:422});
console.log('PASS closed contour, isolated peak, all-high domain and incomplete grid rejection');

const wrapping = contourLines(grid(2, (_, y) => y, x => x ? -179.99 : 179.99), .5);
assert.equal(wrapping.lines.length, 2);
assert.ok(wrapping.lines.some(line => line.some(p => p[0] === 180)));
assert.ok(wrapping.lines.some(line => line.some(p => p[0] === -180)));
assert.ok(wrapping.lines.every(line => line.every((point, i) => !i || Math.abs(point[0] - line[i - 1][0]) <= 180)));
console.log('PASS longitude interpolation and safe antimeridian split');

const result = runModel('gas', {rate: 1, wind: 2, horizontalDiffusion: 2, verticalDiffusion: 1, range:5000, crossRange:1000});
const source = {id:'source-id', name:'课堂网格', version:result.version};
const plotted = gasContour(result, source, .05);
assert.ok(plotted.features.length > 0);
assert.equal(plotted.firstDistance, 125);
assert.equal(plotted.lastDistance, 5000);
const saved = parseKml(toKml(plotted.features));
assert.deepEqual(saved.features.map(f => f.geometry), plotted.features.map(f => f.geometry));
assert.equal(saved.features[0].properties.data['模型记录'], 'source-id');
assert.equal(saved.features[0].properties.data['阈值（mg/m³）'], '0.05');
assert.equal(saved.features[0].properties.data['浓度口径'], '总浓度');
const legacy = {...result, input:{...result.input}, version:'analytical-1.0'};
delete legacy.input.background;
delete legacy.input.decayRate;
const legacyContour = gasContour(legacy, {...source,version:legacy.version}, .05);
assert.equal(legacyContour.background, 0);
assert.deepEqual(legacyContour.features.map(f => f.geometry), plotted.features.map(f => f.geometry));
for (const level of [0, -1, Infinity, NaN, '0.1']) assert.throws(() => gasContour(result, source, level), {status:400});
console.log('PASS real Gaussian grid, units, KML round trip, source provenance and invalid levels');
