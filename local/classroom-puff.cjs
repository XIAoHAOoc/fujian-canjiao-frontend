const { aftoxPuffConcentration, destination } = require('./models.cjs');

const version = 'classroom-gaussian-puff-1.0';
const scope = '将虚构的惰性示踪物视为一次性释放，使用恒定风场、给定的扩散尺度和地面反射。图层表示所选时刻的地面浓度，覆盖烟团中心周围四倍水平标准差的计算网格。模型未计入重气、反应、沉降或建筑物影响。';

function calculatePuff(values, scenario, bearing) {
  const { mass, elapsed, wind, sigmaX, sigmaY, sigmaZ, height } = values;
  const { lon, lat } = scenario;
  const parameters = { mass, elapsed, wind, sigmaX, sigmaY, sigmaZ, height };
  const centreDistance = wind * elapsed;
  const grid = [];
  for (let row = -20; row <= 20; row++) {
    const x = centreDistance + row / 5 * sigmaX;
    const centre = destination(lon, lat, x, bearing);
    for (let column = -20; column <= 20; column++) {
      const y = column / 5 * sigmaY;
      const position = destination(...centre, y, bearing + 90);
      grid.push({ x, y, lon:position[0], lat:position[1], concentration:aftoxPuffConcentration(parameters,x,y,0) });
    }
  }
  return {
    version, scope, unit:'mg/m³',
    input:{...parameters,lon,lat,bearing,range:centreDistance + 4 * sigmaX,crossRange:4 * sigmaY},
    centreDistance, grid, maximum:Math.max(...grid.map(point=>point.concentration))
  };
}

module.exports = { calculatePuff, scope };
