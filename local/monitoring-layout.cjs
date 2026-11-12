// Original point-placement frontend uses the Web Mercator map plane, not a dispersion model.
const earthRadius = 6378137;
const radians = Math.PI / 180;
const rings = [
  { radius: 500, color: '#f5222d' }, { radius: 1000, color: '#fa541c' },
  { radius: 2000, color: '#fadb14' }, { radius: 3000, color: '#52c41a' },
  { radius: 5000, color: '#a0d911' }
];
const compass = ['北','东北','东','东南','南','西南','西','西北'];
const normalizeLon = lon => (((lon + 180) % 360) + 360) % 360 - 180;
const maxCircleRadius = 1000000;
const maxLineVertices = 100;
function validSite(lon, lat) {
  return Number.isFinite(lon) && lon >= -180 && lon <= 180 && Number.isFinite(lat) && Math.abs(lat) <= 85;
}
function originalLayout(lon, lat) {
  if (!validSite(lon, lat)) return [];
  const y = earthRadius * Math.log(Math.tan(Math.PI / 4 + lat * radians / 2));
  return rings.flatMap(({radius}) => compass.map((direction, i) => {
    const bearing = i * 45;
    return {
      id: `${radius}-${bearing}`, radius, direction, bearing,
      lon: normalizeLon(lon + radius * Math.sin(bearing * radians) / (earthRadius * radians)),
      lat: (2 * Math.atan(Math.exp((y + radius * Math.cos(bearing * radians)) / earthRadius)) - Math.PI / 2) / radians
    };
  }));
}

// The original saved measurement view uses a sphere with radius 6,371 km.
function layoutDistance(from, to) {
  const latA = from.lat * radians;
  const latB = to.lat * radians;
  const halfLon = normalizeLon(to.lon - from.lon) * radians / 2;
  const h = Math.sin((latB - latA) / 2) ** 2 + Math.cos(latA) * Math.cos(latB) * Math.sin(halfLon) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function lineDistance(vertices) {
  return vertices.slice(1).reduce((total, point, index) => total + layoutDistance(vertices[index], point), 0);
}

module.exports = { rings, normalizeLon, validSite, originalLayout, layoutDistance, lineDistance, maxCircleRadius, maxLineVertices };
