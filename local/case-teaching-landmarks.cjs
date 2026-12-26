// Fictional classroom landmarks placed individually against the satellite basemap.
const cases = require('./diffusion-scenarios.json').items;
const templates = [
  ['residenceA', '假设居民区 A', '居住区', '识别附近可能受影响的人群。'],
  ['residenceB', '假设居民区 B', '居住区', '比较距离和风向对关注次序的影响。'],
  ['school', '假设学校', '学校', '练习识别需要重点关注的敏感受体。'],
  ['clinic', '假设卫生站', '医疗', '讨论医疗资源的位置与联络。'],
  ['fireStaging', '假设消防集结点', '应急资源', '讨论队伍集结位置与风向的关系。'],
  ['roadEntry', '假设道路入口', '交通', '练习讨论交通管控范围。'],
  ['outfall', '假设污水排口', '水环境', '识别可能需要核查的水环境通道。', '岸边'],
  ['waterSample', '假设水体监测点', '水环境', '练习选择水环境监测位置。', '水域'],
  ['airSampleA', '假设监测点 A', '监测点', '结合本次风向判断是否适合作为对照点。'],
  ['airSampleB', '假设监测点 B', '监测点', '结合本次风向判断是否位于下风向。'],
  ['siteBoundary', '假设企业边界', '企业', '练习判断厂界附近的潜在受体。'],
  ['supplies', '假设应急物资点', '应急资源', '讨论资源布设与转移路线。'],
];

// WGS84 [longitude, latitude]. Keep template order stable for saved student records.
const positions = {
  'ach-hcn': {
    residenceA: [117.62311, 23.78515],
    residenceB: [117.62695, 23.78063],
    school: [117.62787, 23.78527],
    clinic: [117.62778, 23.78234],
    fireStaging: [117.61487, 23.78381],
    roadEntry: [117.61944, 23.78264],
    outfall: [117.62952, 23.78291],
    waterSample: [117.63137, 23.78185],
    airSampleA: [117.61328, 23.78397],
    airSampleB: [117.6242, 23.78413],
    siteBoundary: [117.62184, 23.78148],
    supplies: [117.6166, 23.78743],
  },
  'trichloroethylene': {
    residenceA: [117.62742, 23.80525],
    residenceB: [117.62474, 23.78014],
    school: [117.63521, 23.79465],
    clinic: [117.6336, 23.79159],
    fireStaging: [117.61534, 23.79177],
    roadEntry: [117.61746, 23.79408],
    outfall: [117.63295, 23.80017],
    waterSample: [117.63609, 23.79995],
    airSampleA: [117.6165, 23.79718],
    airSampleB: [117.6266, 23.79695],
    siteBoundary: [117.62514, 23.79552],
    supplies: [117.62521, 23.80215],
  },
  'port-wind-shift': {
    residenceA: [117.59257, 23.77238],
    residenceB: [117.60115, 23.77034],
    school: [117.59369, 23.77295],
    clinic: [117.59351, 23.77172],
    fireStaging: [117.59538, 23.77144],
    roadEntry: [117.59667, 23.7727],
    outfall: [117.59442, 23.77398],
    waterSample: [117.59266, 23.77488],
    airSampleA: [117.59457, 23.77602],
    airSampleB: [117.60124, 23.77543],
    siteBoundary: [117.60027, 23.77645],
    supplies: [117.59733, 23.779],
  },
  'yard-source-control': {
    residenceA: [119.31247, 26.03808],
    residenceB: [119.31987, 26.03186],
    school: [119.30727, 26.02925],
    clinic: [119.31903, 26.03461],
    fireStaging: [119.30826, 26.02719],
    roadEntry: [119.30957, 26.03326],
    outfall: [119.30468, 26.04766],
    waterSample: [119.30386, 26.04855],
    airSampleA: [119.30594, 26.03691],
    airSampleB: [119.31376, 26.03265],
    siteBoundary: [119.31094, 26.03452],
    supplies: [119.31376, 26.03581],
  },
  'elevated-vent': {
    residenceA: [118.10204, 24.53504],
    residenceB: [118.10545, 24.53381],
    school: [118.10313, 24.53629],
    clinic: [118.10125, 24.53403],
    fireStaging: [118.09711, 24.53606],
    roadEntry: [118.09348, 24.53473],
    outfall: [118.08844, 24.53731],
    waterSample: [118.08788, 24.53853],
    airSampleA: [118.09318, 24.53887],
    airSampleB: [118.09775, 24.53295],
    siteBoundary: [118.09547, 24.53557],
    supplies: [118.09189, 24.53527],
  },
  'boundary-monitoring': {
    residenceA: [119.53136, 25.95343],
    residenceB: [119.54945, 25.95455],
    school: [119.5382, 25.95208],
    clinic: [119.54324, 25.95264],
    fireStaging: [119.53352, 25.95343],
    roadEntry: [119.53784, 25.95137],
    outfall: [119.53189, 25.95502],
    waterSample: [119.53144, 25.95575],
    airSampleA: [119.53646, 25.95031],
    airSampleB: [119.54084, 25.95037],
    siteBoundary: [119.53904, 25.95021],
    supplies: [119.54022, 25.95137],
  },
};

function relativeToSource([sourceLon, sourceLat], [lon, lat]) {
  const degreesToRadians = Math.PI / 180;
  const fromLat = sourceLat * degreesToRadians;
  const toLat = lat * degreesToRadians;
  const deltaLat = toLat - fromLat;
  const deltaLon = (lon - sourceLon) * degreesToRadians;
  const haversine = Math.sin(deltaLat / 2) ** 2
    + Math.cos(fromLat) * Math.cos(toLat) * Math.sin(deltaLon / 2) ** 2;
  const distance = 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(haversine)));
  const bearing = Math.atan2(
    Math.sin(deltaLon) * Math.cos(toLat),
    Math.cos(fromLat) * Math.sin(toLat) - Math.sin(fromLat) * Math.cos(toLat) * Math.cos(deltaLon),
  ) / degreesToRadians;
  return {distance: Math.round(distance), bearing: (Math.round(bearing) + 360) % 360};
}

function landmarks(id, origin) {
  const item = cases.find(item => item.id === id);
  if (!item || !positions[id]) return [];
  const source = origin ? [origin.lon, origin.lat] : item.location.split(',').map(Number);
  if (!source.every(Number.isFinite)) return [];
  return templates.map(([key, name, kind, description, placement = '陆地'], index) => {
    const coordinates = positions[id][key];
    return {
      type: 'Feature',
      id: `teaching-${id}-${index}`,
      geometry: {type: 'Point', coordinates},
      properties: {
        name, kind, description, placement, caseName: item.name,
        source: '教学假设：参照 Esri 卫星底图按案例布点',
        assumed: true,
        ...relativeToSource(source, coordinates),
      },
    };
  });
}

module.exports = {landmarks};
