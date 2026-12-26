const { labelPoint } = require('./landmark-label-point.cjs');

// Compute polygon anchors once per data set, independently of the map camera.
function landmarkAnchors(features) {
  return features.map(feature => {
    const { type, coordinates } = feature.geometry;
    const anchor = type === 'Polygon' ? labelPoint(coordinates)
      : type === 'LineString' ? coordinates[Math.floor(coordinates.length / 2)] : coordinates;
    const name = (feature.properties?.name || '').trim();
    const important = /事故|医院|卫生|学校|中学|小学|公安|消防|应急/.test(name);
    return { feature, anchor, name, priority: type === 'Point' ? (important ? 2 : 1) : 0 };
  });
}

// Work in CSS pixels. Only the names are culled. Features stay on their own
// layer so an obscured facility remains searchable, clickable and exportable.
function layoutLandmarks(anchors, { project, measure, width, height, areas, selectedId }) {
  const points = [];
  const occupied = [];
  for (const item of anchors) {
    const { feature, anchor, name } = item;
    const selected = feature.id === selectedId;
    if (!anchor || (!selected && feature.geometry.type !== 'Point' &&
        !(areas && feature.geometry.type === 'Polygon'))) continue;
    const { x, y } = project(anchor);
    if (!(x >= 0 && x <= width && y >= 0 && y <= height)) continue;
    occupied.push([x - 8, y - 8, x + 8, y + 8]);
    if (name) points.push({ ...item, selected, x, y });
  }
  points.sort((a, b) => Number(b.selected) - Number(a.selected) || b.priority - a.priority);
  const labels = [];
  for (const item of points) {
    const { x, y, selected } = item;
    // The full case title is also shown in the toolbar. Keep the source
    // identifiable on a small map without covering the nearby receptors.
    const name = item.source && width < 640 ? '事故点' : item.name;
    const half = Math.ceil(measure(name) / 2) + 5;
    const offsets = [[0, -20], [0, 20], [half + 10, 0], [-half - 10, 0]];
    let placement;
    for (const [dx, dy] of offsets) {
      const left = x + dx - half, top = y + dy - 10, right = x + dx + half, bottom = y + dy + 10;
      if (left < 0 || top < 0 || right > width || bottom > height) continue;
      const bounds = [left, top, right, bottom];
      // A selected name may cover a neighbouring dot in a very tight cluster,
      // but it always has priority over other names.
      if (selected && !placement) placement = { dx, dy, bounds };
      if (!occupied.some(([l, t, r, b]) => left < r && top < b && right > l && bottom > t)) {
        placement = { dx, dy, bounds };
        break;
      }
    }
    if (placement) {
      occupied.push(placement.bounds);
      labels.push({ ...item, name, ...placement });
    }
  }
  return labels;
}

module.exports = { landmarkAnchors, layoutLandmarks };
