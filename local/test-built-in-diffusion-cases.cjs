const assert = require('node:assert/strict');
const {catalog, run, verify} = require('./event-diffusion.cjs');
const {gasTeachingDefaults, teachingMapping} = require('./dispersion-teaching-defaults.cjs');
const {runModel} = require('./models.cjs');
const {landmarks} = require('./case-teaching-landmarks.cjs');

async function main() {
  const allCases = catalog().items;
  assert.equal(allCases.length, 6);
  const placements = new Set();
  for (const {scenario, locationBasis} of allCases) {
    assert.ok(locationBasis);
    const points = landmarks(scenario.id);
    assert.equal(points.length, 12);
    assert.deepEqual(points.map(point => point.properties.placement),
      ['陆地','陆地','陆地','陆地','陆地','陆地','岸边','水域','陆地','陆地','陆地','陆地']);
    points.forEach((point, index) => {
      const {coordinates} = point.geometry;
      const {assumed, distance, bearing, source} = point.properties;
      assert.equal(point.id, `teaching-${scenario.id}-${index}`);
      assert.ok(assumed && coordinates.every(Number.isFinite));
      assert.ok(!placements.has(coordinates.join(',')));
      placements.add(coordinates.join(','));
      assert.match(source, /卫星底图/);
      assert.ok(distance > 0 && distance < 3000);
      assert.ok(Number.isInteger(bearing) && bearing >= 0 && bearing < 360);
    });
    const [lon, lat] = points[0].geometry.coordinates;
    const reanchored = landmarks(scenario.id, {lon,lat})[0];
    assert.deepEqual(reanchored.geometry, points[0].geometry);
    assert.equal(reanchored.properties.distance, 0);
    assert.deepEqual(landmarks(scenario.id, scenario), points);
  }
  assert.deepEqual(landmarks('unknown'), []);
  const ids = ['port-wind-shift','yard-source-control','elevated-vent','boundary-monitoring'];
  const cases = allCases.filter(item => ids.includes(item.scenario.id));
  assert.equal(cases.length, ids.length);
  const compounds = ['丙酮','异丙醇','乙酸乙酯','二氧化碳'];
  assert.deepEqual(cases.map(item => item.scenario.pollutant), compounds);
  for (const {scenario, phases, model} of cases) {
    assert.ok(scenario.name.includes(scenario.pollutant));
    assert.equal(model, '本地高斯烟羽');
    const outlines = new Set();
    for (const phase of ['initial','middle','late']) {
      const plan = phases[phase];
      assert.ok(plan.fields.some(field => field.key==='pollutant'&&field.value.includes(scenario.pollutant)));
      assert.ok(plan.parameters.source.includes(scenario.pollutant));
      assert.match(plan.basis,/背景浓度之上的增量/);
      assert.ok(plan.fields.every(field => field.source.includes('教学')));
      const {input} = gasTeachingDefaults(scenario, phase);
      assert.deepEqual(input, plan.solverDefaults);
      assert.equal(input.lon, scenario.lon);
      assert.equal(input.lat, scenario.lat);
      const mapping = teachingMapping(model, plan);
      const output = runModel('gas', input);
      const id = '00000000-0000-4000-8000-000000000001';
      const result = await run({scenario,phase,model,mode:'calculation',parameters:plan.parameters,modelId:id,mapping},
        async () => ({id,name:scenario.name,model:'gas',version:output.version,output}));
      assert.ok(result.features.length, `${scenario.id} ${phase} 缺少计算边界`);
      await verify(result);
      outlines.add(JSON.stringify(result.features.map(feature => feature.geometry)));
    }
    assert.equal(outlines.size, 3);
    await assert.rejects(run({scenario,phase:'initial',model,mode:'reference',
      parameters:cases.find(item => item.scenario.id===scenario.id).parameters}), {status:400});
  }
  const {scenario, phases, model} = cases.find(item => item.scenario.id === 'elevated-vent');
  const historicalScenario = {...scenario, lon:118.125, lat:24.56};
  const plan = phases.initial;
  const output = runModel('gas', {...plan.solverDefaults, lon:historicalScenario.lon, lat:historicalScenario.lat});
  const historicalId = '00000000-0000-4000-8000-000000000002';
  const historical = await run({scenario:historicalScenario, phase:'initial', model, mode:'calculation',
    parameters:plan.parameters, modelId:historicalId, mapping:teachingMapping(model, plan)},
    async () => ({id:historicalId, name:scenario.name, model:'gas', version:output.version, output}));
  await verify(historical);
  assert.equal(historical.input.scenario.lon, 118.125);
  assert.notEqual(historical.input.scenario.lon, scenario.lon);
  console.log('PASS 6 个案例、72 个地标、12 个阶段计算与历史源点校验');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
