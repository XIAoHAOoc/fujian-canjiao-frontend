// Versioned analytical teaching models. Concentrations are computed, never synthesized.
const VERSION = 'analytical-1.0';
const GAS_VERSION = 'analytical-1.1';
const decayReference = {
  name: 'EPA AERMOD 使用手册：指数衰减系数与背景浓度（参数参考）',
  url: 'https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P101CL8E.TXT'
};
const sources = [
  { name: 'EPA CAP88-PC: Gaussian plume equation with ground reflection', url: 'https://www.epa.gov/sites/default/files/2015-05/documents/pepcourse-equations1-2.pdf' },
  { name: 'USDA: Exact analytical solutions for contaminant transport in rivers', url: 'https://www.ars.usda.gov/arsuserfiles/20361500/pdf_pubs/P2405.pdf' }
];
function number(input, key, min, max, fallback) {
  const value = input[key] == null || input[key] === '' ? fallback : input[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    const err = new Error(`${key}须为${min}～${max}之间的数值`); err.status = 400; throw err;
  }
  return value;
}
function gasConcentration({ rate, wind, horizontalDiffusion, verticalDiffusion, height, background = 0, decayRate = 0 }, x, y, z = 0) {
  if (x <= 0) return background;
  const sy = Math.sqrt(2 * horizontalDiffusion * x / wind);
  const sz = Math.sqrt(2 * verticalDiffusion * x / wind);
  const plume = rate * 1000 / (2 * Math.PI * wind * sy * sz) * Math.exp(-y * y / (2 * sy * sy)) *
    (Math.exp(-((z - height) ** 2) / (2 * sz * sz)) + Math.exp(-((z + height) ** 2) / (2 * sz * sz)));
  return background + plume * Math.exp(-decayRate * x / wind);
}
function riverConcentration({ mass, velocity, diffusion, area, time, background = 0 }, x) {
  return background + mass * 1000 / (area * Math.sqrt(4 * Math.PI * diffusion * time)) *
    Math.exp(-((x - velocity * time) ** 2) / (4 * diffusion * time));
}
function aftoxPuffConcentration({ mass, wind, sigmaX, sigmaY, sigmaZ, height, elapsed, background = 0 }, x, y, z) {
  if (elapsed <= 0 || mass <= 0) return background;
  const centre = wind * elapsed, sx = Math.max(sigmaX, 0.001), sy = Math.max(sigmaY, 0.001), sz = Math.max(sigmaZ, 0.001);
  return background + mass * 1e6 / (((2 * Math.PI) ** 1.5) * sx * sy * sz) * Math.exp(-((x - centre) ** 2) / (2 * sx * sx) - y * y / (2 * sy * sy)) *
    (Math.exp(-((z - height) ** 2) / (2 * sz * sz)) + Math.exp(-((z + height) ** 2) / (2 * sz * sz)));
}
function runAftoxScreening(input) {
  const p = { release: input.release === 'continuous' ? 'continuous' : 'instantaneous', mass: number(input, 'mass', 0.000001, 1e9), duration: number(input, 'duration', 0, 86400, 0), wind: number(input, 'wind', 0.1, 100),
    sigmaX: number(input, 'sigmaX', 0.1, 1e6), sigmaY: number(input, 'sigmaY', 0.1, 1e6), sigmaZ: number(input, 'sigmaZ', 0.1, 1e6), height: number(input, 'height', 0, 2000), elapsed: number(input, 'elapsed', 0.001, 86400), receptorX: number(input, 'receptorX', 0, 1e6), receptorY: number(input, 'receptorY', -1e6, 1e6), receptorZ: number(input, 'receptorZ', 0, 2000), threshold: number(input, 'threshold', 0.000001, 1e9), background: number(input, 'background', 0, 1e9, 0), range: number(input, 'range', 10, 1e6, 10000), step: number(input, 'step', 1, 10000, 50) };
  const effectiveMass = p.release === 'continuous' ? p.mass * Math.min(p.duration || p.elapsed, p.elapsed) : p.mass, q = { ...p, mass: effectiveMass };
  const pointConcentration = aftoxPuffConcentration(q, p.receptorX, p.receptorY, p.receptorZ);
  const profile = Array.from({ length: Math.min(2000, Math.floor(p.range / p.step) + 1) }, (_, i) => { const distance = Math.min(p.range, i * p.step); return { distance, concentration: aftoxPuffConcentration(q, distance, 0, p.receptorZ) }; });
  const max = profile.reduce((best, row) => row.concentration > best.concentration ? row : best, profile[0]), hazard = profile.filter(row => row.concentration >= p.threshold);
  const contour = Array.from({ length: 31 }, (_, yi) => Array.from({ length: 61 }, (_, xi) => { const x = p.range * xi / 60, y = p.range * .2 * (yi - 15) / 15; return { x, y, concentration: aftoxPuffConcentration(q, x, y, p.receptorZ) }; })).flat();
  return { category: 'professional-dispersion', engine: 'aftox-screening', version: 'aftox-screening-1.0', name: 'AFTOX 教学复核（高斯烟团近似）', input: p, unit: 'mg/m³', pointConcentration, profile, maximum: max.concentration, maximumDistance: max.distance, hazardDistance: hazard.length ? hazard[hazard.length - 1].distance : 0, contour,
    formula: 'C=C₀+[M/(2π)^(3/2)σxσyσz]·exp(−(x−ut)²/(2σx²)−y²/(2σy²))·[exp(−(z−H)²/(2σz²))+exp(−(z+H)²/(2σz²))]。连续释放按有效时段的等效质量做课堂复核。',
    scope: '教学用高斯烟团近似：平坦地形、恒定风速和给定扩散尺度、无化学反应/沉降/建筑物下洗/复杂地形。它覆盖 AFTOX 原版的指定点、最大值和阈值范围学习目标，但不等价于 AFTOX 4.1，不能作为正式风险评价或替代原程序输出。', sources: [{ name: 'EPA SCRAM AFTOX 说明（原版功能范围）', url: 'https://www.epa.gov/scram/air-quality-dispersion-modeling-alternative-models' }], note: '本记录为独立的高斯烟团近似，不写成AFTOX原生结果。需要原程序气体计算时，请使用AFTOX原程序入口，并另行核定参数和适用范围。' };
}
function destination(lon, lat, metres, bearing) {
  const rad = Math.PI / 180, distance = metres / 6371008.8, b = bearing * rad, a = lat * rad;
  const latitude = Math.asin(Math.sin(a) * Math.cos(distance) + Math.cos(a) * Math.sin(distance) * Math.cos(b));
  const longitude = lon * rad + Math.atan2(Math.sin(b) * Math.sin(distance) * Math.cos(a), Math.cos(distance) - Math.sin(a) * Math.sin(latitude));
  return [((longitude / rad + 540) % 360) - 180, latitude / rad];
}
function runModel(model, input) {
  if (model === 'meteorology-summary') return require('./meteorology.cjs').runMeteorology(input);
  if (require('./risk-models.cjs').kinds.includes(model)) return require('./risk-models.cjs').runRiskModel(model,input);
  if (!input || typeof input !== 'object' || Array.isArray(input)) { const e = new Error('请填写模型参数'); e.status = 400; throw e; }
  if (model === 'gas') {
    const p = { rate: number(input, 'rate', 0.000001, 1e6), wind: number(input, 'wind', 0.1, 100),
      horizontalDiffusion: number(input, 'horizontalDiffusion', 0.001, 1e6), verticalDiffusion: number(input, 'verticalDiffusion', 0.001, 1e6),
      height: number(input, 'height', 0, 2000, 0), background: number(input, 'background', 0, 1e9, 0), decayRate: number(input, 'decayRate', 0, 1, 0),
      range: number(input, 'range', 100, 50000, 5000),
      crossRange: number(input, 'crossRange', 50, 20000, 1000), lon: number(input, 'lon', -180, 180, 119.3), lat: number(input, 'lat', -85, 85, 26.08),
      bearing: number(input, 'bearing', 0, 360, 90) };
    const grid = [];
    for (let i = 1; i <= 40; i++) for (let j = -20; j <= 20; j++) {
      const x = p.range * i / 40, y = p.crossRange * j / 20;
      const centre = destination(p.lon, p.lat, x, p.bearing);
      const coordinate = destination(centre[0], centre[1], Math.abs(y), p.bearing + (y >= 0 ? 90 : -90));
      grid.push({ x, y, lon: coordinate[0], lat: coordinate[1], concentration: gasConcentration(p, x, y) });
    }
    const profile = Array.from({ length: 100 }, (_, i) => ({ distance: p.range * (i + 1) / 100, concentration: gasConcentration(p, p.range * (i + 1) / 100, 0) }));
    return { version: GAS_VERSION, name: '恒定扩散系数高斯烟羽', unit: 'mg/m³', input: p, grid, profile,
      maximum: Math.max(...grid.map(p => p.concentration)), formula: 'σy=√(2Dy·x/u)，σz=√(2Dz·x/u)。总浓度 C=C₀+[1000Q/(2πuσyσz)]·exp(−y²/2σy²)·[exp(−(z−H)²/2σz²)+exp(−(z+H)²/2σz²)]·exp(−λx/u)。Q 用 g/s，C₀ 和 C 用 mg/m³，λ 用 s⁻¹，网格为地面 z=0。衰减作用于烟羽增量。',
      scope: '稳态连续点源、恒定风速和扩散系数、平坦地形、地面反射；可叠加恒定背景并按一阶衰减系数进行课堂复核。扩散系数由使用者明确给定，不采用稳定度经验表；不包含重气沉降、干湿沉积、建筑物下洗、复杂化学反应、地形及非稳态效应。', sources: [sources[0], decayReference] };
  }
  if (model === 'river') {
    const p = { mass: number(input, 'mass', 0.000001, 1e9), velocity: number(input, 'velocity', 0, 30), diffusion: number(input, 'diffusion', 0.001, 1e6),
      area: number(input, 'area', 0.01, 1e8), time: number(input, 'time', 1, 2592000), background: number(input, 'background', 0, 1e9, 0),
      range: number(input, 'range', 10, 1e7, 10000) };
    const profile = Array.from({ length: 201 }, (_, i) => ({ distance: p.range * i / 200, concentration: riverConcentration(p, p.range * i / 200) }));
    return { version: VERSION, name: '一维河流瞬时脉冲对流扩散', unit: 'mg/L', input: p, profile,
      centreDistance: p.velocity * p.time, centreConcentration: riverConcentration(p, p.velocity * p.time),
      maximum: Math.max(...profile.map(p => p.concentration)), formula: 'C(x,t)=C₀+1000M/[A√(4πDt)]·exp[−(x−ut)²/(4Dt)]。M为kg，A为m²，D为m²/s，u为m/s，t为秒，C为mg/L。',
      scope: '无限长、横断面完全混合的一维河流；瞬时释放、恒定流速/断面/扩散系数、保守溶质。未包含支流、潮汐、衰减和吸附。曲线仅绘制选定的非负下游距离范围。', sources: [sources[1]] };
  }
  if (model === 'aftox-screening') return runAftoxScreening(input);
  const error = new Error('此模型未实现；请选择气体高斯烟羽或河流一维对流扩散模型'); error.status = 422; throw error;
}
module.exports = { VERSION, sources, gasConcentration, riverConcentration, aftoxPuffConcentration, runAftoxScreening, runModel, destination };
