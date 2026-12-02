// Classroom map screening only. A drawn threshold polygon is not a measured
// exposure, and points outside the plotted domain cannot be declared safe.
function onSegment(point, a, b) {
  const cross = (point[0] - a[0]) * (b[1] - a[1]) - (point[1] - a[1]) * (b[0] - a[0]);
  return Math.abs(cross) < 1e-10 && point[0] >= Math.min(a[0], b[0]) - 1e-10 && point[0] <= Math.max(a[0], b[0]) + 1e-10 && point[1] >= Math.min(a[1], b[1]) - 1e-10 && point[1] <= Math.max(a[1], b[1]) + 1e-10;
}
function inRing(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (onSegment(point, a, b)) return true;
    if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function inPolygon(point, rings) {
  return Array.isArray(rings) && rings.length > 0 && inRing(point, rings[0]) && !rings.slice(1).some(ring => inRing(point, ring));
}
function contains(point, geometry) {
  if (geometry?.type === 'Polygon') return inPolygon(point, geometry.coordinates);
  if (geometry?.type === 'MultiPolygon') return geometry.coordinates.some(rings => inPolygon(point, rings));
  return false;
}
function receptorStatus(point, result) {
  if (!result || result.input?.mode !== 'calculation') return {state:'unavailable', matched:0};
  const polygons = (result.features || []).filter(f => f.geometry?.type === 'Polygon' || f.geometry?.type === 'MultiPolygon');
  if (!polygons.length) return {state:'unavailable', matched:0};
  const matched = polygons.reduce((count, f) => count + Number(contains(point, f.geometry)), 0);
  return {state:matched ? 'inside' : 'outside', matched};
}
module.exports = {contains, receptorStatus};
