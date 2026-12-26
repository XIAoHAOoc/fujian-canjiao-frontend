// Display derivation only: the stored solver inputs, outputs and hashes stay intact.
const wrap = x => ((x + 540) % 360) - 180;
function clip(points, value, threshold) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const av = value(a), bv = value(b), insideA = av >= threshold, insideB = bv >= threshold;
    if (insideA) out.push(a);
    if (insideA !== insideB) {
      const f = (threshold - av) / (bv - av);
      out.push({ lon: a.lon + f * (b.lon - a.lon), lat: a.lat + f * (b.lat - a.lat), concentration: a.concentration + f * (b.concentration - a.concentration) });
    }
  }
  return out;
}
function rings(points) {
  if (points.length < 3) return [];
  const origin = points[0].lon;
  const unwrapped = points.map(p => ({ ...p, lon: origin + wrap(p.lon - origin) }));
  const out = [];
  for (const shift of [-360, 0, 360]) {
    let part = unwrapped.map(p => ({ ...p, lon: p.lon + shift }));
    part = clip(clip(part, p => p.lon, -180), p => -p.lon, -180);
    if (part.length < 3) continue;
    const ring = part.map(p => [p.lon, p.lat]).filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
    if (ring.length < 3) continue;
    const anchor = ring[0];
    const area = ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + (p[0] - anchor[0]) * (q[1] - anchor[1]) - (q[0] - anchor[0]) * (p[1] - anchor[1]); }, 0);
    if (Math.abs(area) < 1e-18) continue;
    if (ring[0][0] !== ring.at(-1)[0] || ring[0][1] !== ring.at(-1)[1]) ring.push([...ring[0]]);
    out.push(ring);
  }
  return out;
}
function concentrationFill(grid, level, source = {}, { upper, color = '#ff762f', opacity = .34 } = {}) {
  if (!Number.isFinite(level) || level <= 0 || !Array.isArray(grid) || grid.length > 10000) throw new Error('缺少有效浓度阈值或网格');
  const xs = [...new Set(grid.map(p => p.x))].sort((a, b) => a - b), ys = [...new Set(grid.map(p => p.y))].sort((a, b) => a - b);
  const points = new Map(grid.map(p => [p.x + ':' + p.y, p]));
  if (xs.length < 2 || ys.length < 2 || xs.length * ys.length !== grid.length || points.size !== grid.length ||
    grid.some(p => ![p.x, p.y, p.lon, p.lat, p.concentration].every(Number.isFinite) || Math.abs(p.lon) > 180 || Math.abs(p.lat) > 85)) throw new Error('浓度网格不完整');
  const features = [];
  for (let x = 0; x < xs.length - 1; x++) for (let y = 0; y < ys.length - 1; y++) {
    const a = points.get(xs[x] + ':' + ys[y]), b = points.get(xs[x] + ':' + ys[y + 1]), c = points.get(xs[x + 1] + ':' + ys[y]), d = points.get(xs[x + 1] + ':' + ys[y + 1]);
    // Same diagonal and piecewise-linear interpolation as gas-contours.cjs.
    for (const triangle of [[a, c, d], [a, d, b]]) {
      if (upper != null && triangle.every(p => p.concentration >= upper)) continue;
      const origin = triangle[0].lon;
      const local = triangle.map(p => ({ ...p, lon: origin + wrap(p.lon - origin) }));
      const above = clip(local, p => p.concentration, level);
      const band = upper == null ? above : clip(above, p => -p.concentration, -upper);
      for (const ring of rings(band)) features.push({
        type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] },
        properties: { name: `${upper == null ? `≥ ${level}` : `${level} 至 < ${upper}`} mg/m³ · 已计算网格内区域`,
          description: '按模型地面浓度网格逐三角形线性插值截取超阈值区域；不向网格外延伸。',
          style: { fill: true, outline: false, fillColor: color, fillOpacity: opacity, lineOpacity: 0 },
          data: { '模型记录': source.id || '', '阈值（mg/m³）': String(level), '绘图版本': 'grid-threshold-fill-1.0', '范围类别': '本次模型输出的网格内超阈值区域' } }
      });
    }
  }
  const clipped = grid.some(p => (p.x === xs[0] || p.x === xs.at(-1) || p.y === ys[0] || p.y === ys.at(-1)) && p.concentration >= level);
  return { features, clipped };
}
function diffusionDisplay(result) {
  if (!result || result.input?.mode !== 'calculation' || !result.source) return { features: [], fillCount: 0, note: result ? '旧圆形示意资料已停止作为扩散范围上图，请采用模型计算结果。' : '' };
  const boundaries = result.features || [];
  if (!['gas','gaussian-puff'].includes(result.source.model)) return { features: boundaries, fillCount: boundaries.filter(f => f.geometry.type === 'Polygon').length, note: `${result.input.model} 求解器输出的浓度阈值范围。源点、风向、阈值和时间口径见左侧求解记录。` };
  try {
    if (result.source.output.unit !== 'mg/m³') throw new Error('浓度单位不匹配');
    const fill = concentrationFill(result.source.output.grid, result.input.mapping?.level, result.source);
    const layerNote = fill.clipped ? '超阈值区域触及计算网格边缘，图层仅覆盖已计算部分。' : '范围来自本次浓度网格插值。';
    return { features: [...fill.features, ...boundaries], fillCount: fill.features.length, clipped: fill.clipped,
      note: `橙色为 ≥ ${result.input.mapping.level} mg/m³ 的地面浓度区域，黄色为等值线。${layerNote}` };
  } catch (error) { return { features: boundaries, fillCount: 0, note: `浓度填色不可用：${error.message}。仅显示已校验边界。` }; }
}

function classroomPlumeDisplay(result) {
  if (result?.input?.mode !== 'calculation' || result.source?.model !== 'gas' || result.source.output?.unit !== 'mg/m³') return null;
  const output = result.source.output;
  const level = result.input.mapping?.level;
  const firstBand = { lower: level, upper: level * 2, color: '#ffbd50', opacity: .52 };
  let base;
  try { base = concentrationFill(output.grid, level, result.source, firstBand); }
  catch { return null; }
  const { grid, input } = output;
  const peak = grid.reduce((a, b) => b.concentration > a.concentration ? b : a);
  const farthest = grid.reduce((last, p) => {
    if (p.concentration < level) return last;
    return !last || p.x > last.x || (p.x === last.x && Math.abs(p.y) < Math.abs(last.y)) ? p : last;
  }, null);
  const bands = [
    firstBand,
    { lower: level * 2, upper: level * 5, color: '#ff773e' },
    { lower: level * 5, color: '#e94859' },
  ].filter(band => peak.concentration >= band.lower);
  const features = [...base.features, ...bands.slice(1).flatMap(band =>
    concentrationFill(grid, band.lower, result.source, { ...band, opacity: .52 }).features)];
  const firstDistance = Math.min(...grid.map(p => p.x));
  const target = Math.min(input.range, 1.15 * Math.max(farthest?.x ?? 0, peak.x, firstDistance * 2));
  const end = grid.filter(p => p.y === 0).reduce((nearest, p) => Math.abs(p.x - target) < Math.abs(nearest.x - target) ? p : nearest);
  return { features: [...features, ...(result.features || [])], bands, level, peak, farthest,
    clipped: base.clipped, firstDistance, wind: input.wind, bearing: input.bearing,
    windLine: [[input.lon, input.lat], [end.lon, end.lat]] };
}
module.exports = { concentrationFill, diffusionDisplay, classroomPlumeDisplay };
