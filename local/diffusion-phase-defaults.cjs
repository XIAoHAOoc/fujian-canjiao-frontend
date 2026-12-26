const phases = ['initial', 'middle', 'late'];
const phaseNames = { initial: '事故初期', middle: '事故中期', late: '事故后期' };
const classroomCases = require('./diffusion-scenarios.json').items.filter(item => item.classroom);

const clone = value => JSON.parse(JSON.stringify(value));

function field(label, value, source, key) {
  return { key: key || label, label, value, source };
}

function plan(name, model, status, note, basis, parameters, fields) {
  return { name, model, status, note, basis, parameters, fields };
}

const hcnInputs = {
  initial: { mass: 300, elapsedMinutes: 10 },
  middle: { mass: 150, elapsedMinutes: 20 },
  late: { mass: 30, elapsedMinutes: 40 }
};
const hcnBaselineArea = 8.83;
const hcnLevels = [2.2, 7.8, 17];

function hcnSolverDefaults(phase) {
  const {mass, elapsedMinutes} = hcnInputs[phase];
  const poolArea = Number((hcnBaselineArea * mass / hcnInputs.initial.mass).toFixed(3));
  return {sourceType:'liquid',chemicalId:75,release:'instantaneous',mass,poolArea,elapsedMinutes,
    poolTemperature:18,temperature:18,wind:1.47,roughness:3,height:0,averageMinutes:10,
    receptorZ:0,elevation:0,windHeight:10,windFrom:270,levels:[...hcnLevels]};
}

function hcnPlan(phase) {
  const {mass,poolArea,elapsedMinutes,wind,windFrom,temperature,roughness,averageMinutes,receptorZ,levels} = hcnSolverDefaults(phase);
  const baseline = phase==='initial';
  const source = baseline?'原案例资料':'控源教学假设';
  const weather = `风速 ${wind} m/s；气温 ${temperature} ℃；粗糙度 ${roughness} cm；风向来向 ${windFrom}° 为教学补充。`;
  const release = `液体质量 ${mass} kg；有效液池面积 ${poolArea} m²；从本工况释放开始计时 ${elapsedMinutes} min；平均时间输入 ${averageMinutes} min；受体高度 ${receptorZ} m。蒸发速率由 AFTOX 求解。`;
  const threshold = levels.join(' / ')+' mg/m³';
  return plan(phaseNames[phase],'AFTOX',baseline?'original':'teaching',
    baseline?'以原案例的液体质量和液池面积建立基准工况。':'假设控源后仍参与蒸发的液体量减少，按相同的近似液层厚度，以质量比例缩减有效液池面积。',
    '各阶段是独立液池工况，阶段时间从各自的释放开始计。气象与阈值保持一致，便于比较。蒸发速率和实际平均时间以原程序报告为准。',
    {source:'氰化氢液池蒸发。模型预设采用地面液池。',weather,release},
    [
      field('液池液体质量', `${mass} kg`, source, 'mass'),
      field('有效液池面积', `${poolArea} m²`, source, 'poolArea'),
      field('本工况计算时刻', `${elapsedMinutes} min`, '教学时刻设定', 'elapsed'),
      field('气象与风向', weather, '原案例资料与教学补充', 'weather'),
      field('平均时间与受体高度', `${averageMinutes} min / ${receptorZ} m`, '求解器教学预设', 'receptor'),
      field('对比阈值', threshold, '原案例标注，课堂对比口径', 'threshold')
    ]);
}

const plans = {
  'ach-hcn': Object.fromEntries(phases.map(phase => [phase, hcnPlan(phase)])),
  trichloroethylene: {
    initial: plan(
      phaseNames.initial,
      'SLAB',
      'original',
      '原案例资料中的三氯乙烯液池蒸发工况。阶段卡片保留原站 173.41 kg/s 结果文字；SLAB 表单沿用已核验的 500 kg/600 s 教学等效源，避免把互相矛盾的源强直接混用。',
      '原案例资料：三氯乙烯液池蒸发；PAC-1/PAC-2/PAC-3 阈值为 700/2400/20000 mg/m³；原站建议采用 SLAB。求解器预填为教学等效源 0.8333333 kg/s，不能宣称复算原站 173.41 kg/s。',
      {
        source: '三氯乙烯成品罐区管道连接处法兰泄漏；液池蒸发情景。',
        weather: '环境气压 1 atm；大气稳定度 D 级；地表粗糙度 3.0 cm；风速 1.47 m/s；相对湿度 79.51%；地表类型为水泥；环境温度 18 ℃。',
        release: '液体泄漏量 500 kg；液池平均深度 1 m；液池面积 342.47 m²；温度 18 ℃；质量蒸发速率原案例结果为 173.41 kg/s。'
      },
      [
        field('污染物', '三氯乙烯', '原案例资料', 'pollutant'),
        field('阶段时间', '事故发生后 0–10 min', '教学分段规则', 'elapsed'),
        field('事故规模', '液体泄漏量 500 kg；液池深度 1 m', '原案例资料', 'mass'),
        field('源项', '原案例结果文字：173.41 kg/s；SLAB 表单预填 0.8333333 kg/s（500 kg ÷ 600 s）', '原案例结果文字 + 教学默认值', 'sourceRate'),
        field('气象', '风速 1.47 m/s；D 级；粗糙度 3.0 cm', '原案例资料', 'weather'),
        field('阈值', 'PAC-1 700；PAC-2 2400；PAC-3 20000 mg/m³', '原案例资料', 'threshold')
      ]
    ),
    middle: plan(
      phaseNames.middle,
      'SLAB',
      'teaching',
      '原始资料没有给出按时间拆分的中期快照。本阶段采用剩余量和等效源项的课堂假设，便于学生观察重质气体扩散趋势。',
      '教学假设：剩余量取 250 kg；用 600 s 教学时间窗折算等效源项 0.4167 kg/s；气象、物性和阈值沿用原案例。',
      {
        source: '同一三氯乙烯液池蒸发情景；剩余物料量课堂取 250 kg（初始 500 kg 的 50%）。',
        weather: '沿用原案例：1 atm；D 级；粗糙度 3.0 cm；风速 1.47 m/s；相对湿度 79.51%；地表为水泥；18 ℃。',
        release: '教学阶段等效源项取 0.4167 kg/s（250 kg ÷ 600 s）；阶段时间为事故后 10–30 min；PAC 阈值仍为 700/2400/20000 mg/m³。'
      },
      [
        field('污染物', '三氯乙烯', '原案例资料', 'pollutant'),
        field('阶段时间', '事故发生后 10–30 min', '教学分段规则', 'elapsed'),
        field('剩余物料', '250 kg（初始量的 50%）', '教学假设', 'mass'),
        field('源项', '0.4167 kg/s（250 kg ÷ 600 s 的教学等效值）', '教学假设', 'sourceRate'),
        field('气象', '风速 1.47 m/s；D 级；粗糙度 3.0 cm', '沿用原案例资料', 'weather'),
        field('阈值', 'PAC-1 700；PAC-2 2400；PAC-3 20000 mg/m³', '沿用原案例资料', 'threshold')
      ]
    ),
    late: plan(
      phaseNames.late,
      'SLAB',
      'teaching',
      '原始资料没有给出按时间拆分的后期快照。本阶段采用低剩余量的课堂假设，不代表真实事故监测结论。',
      '教学假设：剩余量取 50 kg；用 600 s 教学时间窗折算等效源项 0.0833 kg/s；气象、物性和阈值沿用原案例。',
      {
        source: '同一三氯乙烯液池蒸发情景；剩余物料量课堂取 50 kg（初始 500 kg 的 10%）。',
        weather: '沿用原案例：1 atm；D 级；粗糙度 3.0 cm；风速 1.47 m/s；相对湿度 79.51%；地表为水泥；18 ℃。',
        release: '教学阶段等效源项取 0.0833 kg/s（50 kg ÷ 600 s 的教学等效值）；阶段时间为事故后 30 min 以后；PAC 阈值仍为 700/2400/20000 mg/m³。'
      },
      [
        field('污染物', '三氯乙烯', '原案例资料', 'pollutant'),
        field('阶段时间', '事故发生后 30 min 以后', '教学分段规则', 'elapsed'),
        field('剩余物料', '50 kg（初始量的 10%）', '教学假设', 'mass'),
        field('源项', '0.0833 kg/s（50 kg ÷ 600 s 的教学等效值）', '教学假设', 'sourceRate'),
        field('气象', '风速 1.47 m/s；D 级；粗糙度 3.0 cm', '沿用原案例资料', 'weather'),
        field('阈值', 'PAC-1 700；PAC-2 2400；PAC-3 20000 mg/m³', '沿用原案例资料', 'threshold')
      ]
    )
  }
};

function pendingPlan(phase) {
  return plan(
    phaseNames[phase],
    '待选择',
    'pending',
    '这是教师新建的事故案例，原始资料没有提供本阶段参数。请由教师填写后再运行模型。',
    '待教师填写：请补充源项、气象、阶段时间和阈值的资料来源。',
    {
      source: '待教师填写：风险源、污染物、物性和事故情景。',
      weather: '待教师填写：环境温度、风速、风向、稳定度、粗糙度和湿度。',
      release: '待教师填写：泄漏量、泄漏/蒸发速率、液池或释放高度、阶段时间和浓度阈值。'
    },
    [
      field('阶段时间', '待教师填写', '待教师填写', 'elapsed'),
      field('源项', '待教师填写', '待教师填写', 'sourceRate'),
      field('气象', '待教师填写', '待教师填写', 'weather'),
      field('阈值', '待教师填写', '待教师填写', 'threshold')
    ]
  );
}

function solverDefaultsFor(id, phase) {
  if (id === 'ach-hcn') return hcnSolverDefaults(phase);
  if (id === 'trichloroethylene') {
    return { idspl: 1, ncalc: 1, wms: .13134, cps: 666.2236, tbp: 360.25, cmed0: 0, dhe: 237576.4, cpsl: 955.5189, rhosl: 1460, spb: -1, spc: 0, ts: 291.15, qs: phase === 'initial' ? .8333333 : phase === 'middle' ? .4166667 : .0833333, as: 342.47, tsd: 600, qtis: 0, hs: 0, tav: 600, xffm: 5000, zp1: 0, zp2: 0, zp3: 0, zp4: 0 };
  }
  return {};
}

function classroomPlanFor(id, phase) {
  const item = classroomCases.find(item => item.id === id);
  const stage = item?.classroom.stages[phase];
  if (!stage) return undefined;
  const {height, horizontalDiffusion, verticalDiffusion, level, formula} = item.classroom;
  const {rate, wind, windFrom} = stage;
  const [lon, lat] = item.location.split(',').map(Number);
  const bearing = (windFrom + 180) % 360;
  const weather = `风速 ${wind} m/s；风从 ${windFrom}° 来，向 ${bearing}° 输送。`;
  const release = `${item.monName}进入空气的等效排放速率 ${rate} g/s；有效排放高度 ${height} m；课堂浓度增量阈值 ${level} mg/m³。`;
  const basis = `${item.monName}在三个独立稳态工况下按稀释后的被动扩散处理。模型给出背景浓度之上的增量。阈值 ${level} mg/m³ 为课堂判图设定，不能用作安全限值。`;
  const source = '内置案例教学假设';
  return {
    ...plan(phaseNames[phase], '本地高斯烟羽', 'teaching', item.scene, basis,
      {source:`${item.risk}。${item.material}`, weather, release},
      [
        field('化合物', `${item.monName}（${formula}）`, '化合物名称与分子式；采用情景为教学假设', 'pollutant'),
        field('阶段工况', phaseNames[phase], source, 'elapsed'),
        field('排放速率', `${rate} g/s`, source, 'sourceRate'),
        field('有效排放高度', `${height} m`, source, 'height'),
        field('风场', weather, source, 'weather'),
        field('扩散系数', `横向 ${horizontalDiffusion} m²/s；垂直 ${verticalDiffusion} m²/s`, source, 'diffusion'),
        field('地面增量阈值', `${level} mg/m³`, source, 'threshold')
      ]),
    teachingThreshold: level,
    solverDefaults: {rate,wind,height,bearing,horizontalDiffusion,verticalDiffusion,background:0,decayRate:0,range:2400,crossRange:600,lon,lat}
  };
}

function phasePlanFor(id) {
  if (classroomCases.some(item => item.id === id)) {
    return Object.fromEntries(phases.map(phase => [phase, classroomPlanFor(id, phase)]));
  }
  const known = plans[id];
  if (!known) return Object.fromEntries(phases.map(phase => [phase, pendingPlan(phase)]));
  return Object.fromEntries(phases.map(phase => [phase, { ...clone(known[phase]), solverDefaults: solverDefaultsFor(id, phase) }]));
}

module.exports = { phases, phaseNames, phasePlanFor, classroomPlanFor };
