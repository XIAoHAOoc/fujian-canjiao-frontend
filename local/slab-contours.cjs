const { nativeResults, decode } = require('./slab.cjs');
const { contourLines } = require('./gas-contours.cjs');
const { destination } = require('./models.cjs');
const contourVersion = 'slab-native-grid-contour-1.0';
const scope = '固定高度的原生时间平均浓度表：61个下风距离、左右镜像的11档横向位置。各距离的达峰时刻可能不同，表示采样峰值包络，不是同一时刻的污染云团。单元内作分片线性插值，仅保留原生采样范围；不外推、补零或强行闭合。阈值需核定单位、平均时间及来源，不直接等同于安全距离或疏散边界。';
const need = (value, message, status = 400) => { if (!value) throw Object.assign(new Error(message), { status }); };
function scalar(value, label, min, max, integer = false) {
  need(typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value)), `${label}须为${min}～${max}的${integer ? '整数' : '有限数值'}`);
  return value;
}
function parameters(input) {
  need(input && typeof input === 'object' && !Array.isArray(input), '请填写绘图参数');
  const unit = input.unit;
  need(['fraction', 'ppmv'].includes(unit), '请选择体积分数或 ppmv；质量浓度需先核定换算依据');
  const factor = unit === 'ppmv' ? 1e6 : 1;
  need(Array.isArray(input.levels) && input.levels.length >= 1 && input.levels.length <= 2, '请填写一至两个浓度阈值');
  const levels = input.levels.map(value => scalar(value, '阈值', Number.MIN_VALUE, factor));
  need(levels.every(value => value / factor > 0), '阈值过小，无法表示为有效体积分数');
  need(new Set(levels).size === levels.length, '两个阈值不能重复');
  need(typeof input.basis === 'string' && input.basis.trim().length >= 10 && input.basis.length <= 1000, '请填写10～1000字的阈值、风向、坐标来源及平均时间核对依据');
  return {
    weatherIndex: scalar(input.weatherIndex, '气象索引', 0, 3, true),
    planeIndex: scalar(input.planeIndex, '固定高度索引', 0, 3, true),
    lon: scalar(input.lon, '源点经度', -180, 180), lat: scalar(input.lat, '源点纬度', -85, 85),
    windFrom: scalar(input.windFrom, '风向来向', 0, 360),
    levels, unit, factor, basis: input.basis.trim(),
  };
}
function sliceContour(run, plane, p, source, provenance) {
  const profile = plane.profile;
  need(profile.length >= 2 && profile.every((row, i) =>
    [row.distance, row.halfWidth].every(Number.isFinite) && row.halfWidth > 0 && (!i || row.distance > profile[i - 1].distance) &&
    row.concentrations.length === 6 && row.concentrations.every(c => Number.isFinite(c) && c >= 0 && c <= 1)),
  '固定高度表的距离重复、半宽为零或浓度无效，不能生成二维等值线；请核对原生输出', 422);
  const downwind = (p.windFrom + 180) % 360;
  const grid = profile.flatMap(row => Array.from({ length: 11 }, (_, j) => {
    const ratio = (j - 5) * .5, y = ratio * row.halfWidth;
    const [lon, lat] = destination(p.lon, p.lat, Math.hypot(row.distance, y), downwind + Math.atan2(y, row.distance) * 180 / Math.PI);
    return { x: row.distance, y: ratio, lon, lat, concentration: row.concentrations[Math.abs(j - 5)] };
  }));
  const maximum = Math.max(...profile.flatMap(row => row.concentrations));
  const firstDistance = profile[0].distance, lastDistance = profile.at(-1).distance;
  const results = p.levels.map((value, index) => {
    const fraction = value / p.factor, { lines, touchesBoundary } = contourLines(grid, fraction);
    let reach = null;
    // Extent of the piecewise-linear sampled field. Include isolated equal-threshold nodes.
    for (let j = 0; j < profile.length; j++) {
      const row = profile[j], c = Math.max(...row.concentrations);
      if (c >= fraction) reach = row.distance;
      if (j + 1 < profile.length) {
        const next = profile[j + 1], n = Math.max(...next.concentrations);
        if (c >= fraction && n < fraction) reach = row.distance + (next.distance - row.distance) * (fraction - c) / (n - c);
      }
    }
    const boundary = {
      first: profile[0].concentrations.some(c => c >= fraction),
      last: profile.at(-1).concentrations.some(c => c >= fraction),
      lateral: profile.some(row => row.concentrations[5] >= fraction),
    };
    const features = lines.flatMap(line => {
      const parts = [];
      for (let j = 0; j < line.length - 1; j += 999) parts.push(line.slice(j, j + 1000));
      return parts;
    }).map((coordinates, j) => ({
      type: 'Feature', geometry: { type: 'LineString', coordinates },
      properties: {
        name: `SLAB 阈值${index + 1} · ${value} ${p.unit === 'ppmv' ? 'ppmv' : '体积分数'} · ${j + 1}`,
        description: scope,
        data: {
          '模型记录': source.id, '模型名称': source.name, '模型版本': source.version,
          '绘图版本': contourVersion, '气象序号': String(p.weatherIndex + 1), '固定高度(m)': String(plane.requestedHeight),
          '平均时间(s)': String(plane.averageTime), '浓度阈值': String(value), '浓度单位': p.unit === 'ppmv' ? 'ppmv' : '体积分数(m³/m³)',
          '采样场最远x(m)': reach === null ? '未达到' : String(reach), '最远边缘仍达阈值': boundary.last ? '是' : '否',
          '原生体积分数阈值': String(fraction), '风向来向(度)': String(p.windFrom),
          '阈值序号': String(index + 1),
          '源点经度': String(p.lon), '源点纬度': String(p.lat), '采样边缘仍达阈值': touchesBoundary ? '是' : '否',
          '阈值及定位依据': p.basis, '输入SHA-256': provenance.inputSha256, '输出SHA-256': provenance.predictSha256,
        },
      },
    }));
    return { level: value, fraction, features, touchesBoundary, boundary, reach, reachesLastDistance: boundary.last };
  });
  return {
    ...source, contourVersion, postprocessorVersion: provenance.postprocessorVersion, input: p, scope,
    inputSha256: provenance.inputSha256, predictSha256: provenance.predictSha256,
    sourcePoint: { lon: p.lon, lat: p.lat }, downwindBearing: downwind,
    requestedHeight: plane.requestedHeight, printedHeight: plane.height, averageTime: plane.averageTime,
    firstDistance, lastDistance, maxCrossDistance: Math.max(...profile.map(row => row.halfWidth * 2.5)),
    rowCount: profile.length, lateralCount: 11, maximum: maximum * p.factor,
    unit: p.unit === 'ppmv' ? 'ppmv' : '体积分数', weather: { index: p.weatherIndex, averageTime: run.averageTime },
    levels: results, features: results.flatMap(r => r.features),
  };
}
function slabContours(result, source, input) {
  const p = parameters(input), native = nativeResults(result), run = native.runs[p.weatherIndex];
  need(run, '该计算没有所选气象工况', 422);
  const plane = run.planes[p.planeIndex];
  need(plane, '该计算没有所选固定高度，不能使用高度可变的中轴最大值绘制平面', 422);
  const nativeInput = decode(result.artifact.input, result.input.basis, false);
  return { ...sliceContour(run, plane, p, source, native), weather: { ...nativeInput.meteorology[p.weatherIndex], index: p.weatherIndex, averageTime: run.averageTime } };
}
module.exports = { parameters, sliceContour, slabContours, contourVersion, scope };
