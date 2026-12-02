const contourVersion = 'grid-contour-1.0';
const wrap = lon => ((lon + 540) % 360) - 180;

function splitAtDateLine(line) {
  const parts = [[line[0]]];
  for (let i = 1; i < line.length; i++) {
    const [lon, lat] = line[i - 1];
    const [nextLon, nextLat] = line[i];
    const current = parts.at(-1);
    if (Math.abs(nextLon - lon) <= 180) {
      current.push(line[i]);
      continue;
    }
    const step = wrap(nextLon - lon);
    const boundary = step > 0 ? 180 : -180;
    const crossing = lat + (nextLat - lat) * ((boundary - lon) / step);
    current.push([boundary, crossing]);
    parts.push([[-boundary, crossing], line[i]]);
  }
  return parts.map(part => part.filter((p, i) => !i || p[0] !== part[i - 1][0] || p[1] !== part[i - 1][1]))
    .filter(part => part.length >= 2);
}

function contourLines(grid, level) {
  const xs = [...new Set(grid.map(p => p.x))].sort((a, b) => a - b);
  const ys = [...new Set(grid.map(p => p.y))].sort((a, b) => a - b);
  const width = ys.length;
  const points = new Map(grid.map(p => [p.x + ':' + p.y, p]));
  const vertices = xs.flatMap(x => ys.map(y => points.get(x + ':' + y)));
  if (xs.length < 2 || ys.length < 2 || vertices.length !== grid.length ||
      vertices.some(p => !p || ![p.lon, p.lat, p.concentration].every(Number.isFinite))) {
    throw Object.assign(new Error('此计算没有完整的规则浓度网格'), { status: 422 });
  }
  const nodes = new Map();
  const high = i => vertices[i].concentration >= level;
  const crossing = (a, b) => {
    const [i, j] = a < b ? [a, b] : [b, a];
    const p = vertices[i], q = vertices[j];
    const fraction = (level - p.concentration) / (q.concentration - p.concentration);
    const id = fraction === 0 ? 'v' + i : fraction === 1 ? 'v' + j : i + '/' + j;
    if (!nodes.has(id)) nodes.set(id, {
      position: [wrap(p.lon + fraction * wrap(q.lon - p.lon)), p.lat + fraction * (q.lat - p.lat)],
      edges: new Set(),
    });
    return id;
  };
  const triangle = ids => {
    const cuts = [];
    for (let edge = 0; edge < 3; edge++) {
      const a = ids[edge], b = ids[(edge + 1) % 3];
      if (high(a) !== high(b)) cuts.push(crossing(a, b));
    }
    if (cuts.length !== 2 || cuts[0] === cuts[1]) return;
    const [a, b] = cuts;
    nodes.get(a).edges.add(b);
    nodes.get(b).edges.add(a);
  };
  for (let row = 0; row < xs.length - 1; row++) {
    for (let col = 0; col < width - 1; col++) {
      const a = row * width + col, b = a + 1, c = a + width, d = c + 1;
      // Use a fixed diagonal and linear interpolation on the two triangles.
      triangle([a, c, d]);
      triangle([a, d, b]);
    }
  }
  const lines = [];
  const visited = new Set();
  const edgeKey = (a, b) => a < b ? a + ':' + b : b + ':' + a;
  function walk(start, next) {
    const line = [nodes.get(start).position];
    let previous = start;
    while (next && !visited.has(edgeKey(previous, next))) {
      visited.add(edgeKey(previous, next));
      const node = nodes.get(next);
      line.push(node.position);
      if (node.edges.size !== 2) break;
      const following = [...node.edges].find(id => id !== previous);
      previous = next;
      next = following;
    }
    lines.push(...splitAtDateLine(line));
  }
  for (const [id, node] of nodes) {
    if (node.edges.size !== 2) for (const next of node.edges) if (!visited.has(edgeKey(id, next))) walk(id, next);
  }
  for (const [id, node] of nodes) {
    for (const next of node.edges) if (!visited.has(edgeKey(id, next))) walk(id, next);
  }
  const touchesBoundary = vertices.some((p, i) =>
    (i < width || i >= (xs.length - 1) * width || i % width === 0 || i % width === width - 1) && p.concentration >= level);
  return { lines, touchesBoundary };
}

function gasContour(result, source, level, label = '本地高斯烟羽') {
  if (!Array.isArray(result.grid) || result.unit !== 'mg/m³') {
    throw Object.assign(new Error('此计算没有可用于绘图的地面浓度网格'), { status: 422 });
  }
  const meta = {
    ...source, unit: result.unit, maximum: result.maximum, sourcePoint: { lon: result.input.lon, lat: result.input.lat },
    firstDistance: Math.min(...result.grid.map(p => p.x)), lastDistance: result.input.range,
    crossRange: result.input.crossRange, contourVersion, background: result.input.background ?? 0,
  };
  if (level === undefined) return meta;
  if (typeof level !== 'number' || !Number.isFinite(level) || level <= 0) {
    throw Object.assign(new Error('请输入大于 0 的有限浓度阈值（mg/m³）'), { status: 400 });
  }
  const { lines, touchesBoundary } = contourLines(result.grid, level);
  const description = `由${label}地面浓度网格作分片线性插值得到，仅用于教学。网格外未计算。`;
  const features = lines.flatMap(line => {
    // The shared KML parser accepts at most 1000 vertices per line. Keep adjoining parts connected.
    const parts = [];
    for (let i = 0; i < line.length - 1; i += 999) parts.push(line.slice(i, i + 1000));
    return parts;
  }).map((coordinates, i) => ({
    type: 'Feature',
    geometry: { type: 'LineString', coordinates },
    properties: {
      name: `${level} mg/m³ 等值线 ${i + 1}`, description,
      data: { '阈值（mg/m³）': String(level), '背景浓度（mg/m³）': String(meta.background), '浓度口径': '总浓度',
        '模型记录': source.id, '模型名称': source.name, '模型版本': source.version,
        '绘图版本': contourVersion, '是否触及网格边界': touchesBoundary ? '是' : '否' },
    },
  }));
  return { ...meta, level, features, touchesBoundary };
}

module.exports = { contourLines, gasContour };
