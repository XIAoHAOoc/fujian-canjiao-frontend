const valid = (p: any) => p && typeof p.lon === 'number' && typeof p.lat === 'number' && Number.isFinite(p.lon) && Number.isFinite(p.lat) && Math.abs(p.lon) <= 180 && Math.abs(p.lat) <= 90;
export function resourceDistanceKm(a: any, b: any): number | null {
  if (!valid(a) || !valid(b)) return null;
  const rad = Math.PI / 180, dlat = (a.lat - b.lat) * rad, dlon = (a.lon - b.lon) * rad;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dlon / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(Math.min(1, h)), Math.sqrt(Math.max(0, 1 - h)));
}
export function filterResources(list: any[], query: any) {
  if (!query) return list;
  return list.filter(r => {
    const distance = resourceDistanceKm(r.data, query);
    return (!query.kind || r.kind === query.kind) && distance !== null && distance <= query.radius;
  });
}
