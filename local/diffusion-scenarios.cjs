const reference = require('./diffusion-scenarios.json');
const maps = require('./diffusion-scenario-maps.json');

function scenarioDraft(id) {
  const item = reference.items.find(item => item.id === id);
  if (!item) throw Object.assign(new Error('原版演示情景不存在'), {status:400});
  const [lon,lat] = item.location.split(',').map(Number);
  const source = '原前端演示资料，参数与结果文本需教师复核。来源 ' + reference.source + '；情景 ' + item.name;
  const map = maps.items.find(map=>map.id===id);
  if (!map) throw Object.assign(new Error('该教学案例无原版示意图层，请在模拟扩散运行模型'), {status:400});
  return {
    source: {name:'原前端内置扩散演示情景',detail:source+'。图层出处 '+maps.source+'?kind='+map.kind+'。'+maps.matching},
    map: {
      filename:item.name+'原版图层.kml',
      content:require('./map-files.cjs').toKml(map.features.map(feature=>({...feature,properties:{
        ...feature.properties,data:{...feature.properties.data,'资料来源':maps.source+'?kind='+map.kind,
          '取得时间':maps.capturedAt,'情景':item.name,'匹配说明':maps.matching}
      }})),item.name)
    },
    data: {
      incident: {
        name:item.name,pollutantType:'大气污染物',pollutant:item.monName,location:item.location,
        lon,lat,occurredAt:'2022-10-20T18:00',scale:item.scale
      },
      'initial-selection': {airModel:item.modelType,waterModel:'不使用',
        basis:'沿用原前端演示情景的模型选择。请结合原演示源项、密度和结果范围重新核对。'},
      'initial-parameters': {
        source:`风险源\n${item.risk}\n泄漏情景\n${item.scene}\n物质性质\n${item.material}\n资料来源\n${source}`,
        airParameters:`环境参数\n${item.environmental}\n污染物基本参数\n${item.basicPollutants}\n泄漏参数\n${item.leakage}`
      },
      'initial-results': {airResult:item.modelResult+'\n资料来源\n'+source}
    }
  };
}

module.exports = {scenarioDraft};
