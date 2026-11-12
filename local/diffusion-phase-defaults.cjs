const phases = ['initial', 'middle', 'late'];
const phaseNames = { initial: '事故初期', middle: '事故中期', late: '事故后期' };

const clone = value => JSON.parse(JSON.stringify(value));

function field(label, value, source, key) {
  return { key: key || label, label, value, source };
}

function plan(name, model, status, note, basis, parameters, fields) {
  return { name, model, status, note, basis, parameters, fields };
}

const plans = {
  'ach-hcn': {
    initial: plan(
      phaseNames.initial,
      'AFTOX',
      'original',
      '原案例资料中的液池蒸发工况。进入模型实验后可直接按这些背景值核对求解输入。',
      '原案例资料：氰化氢液池蒸发；PAC-1/PAC-2/PAC-3 阈值为 2.2/7.8/17 mg/m³；原站建议采用 AFTOX。',
      {
        source: 'ACH 装置区氰化氢生产线；氢氰酸凝液罐泄漏；液池蒸发情景。',
        weather: '环境气压 1 atm；大气稳定度 D 级；地表粗糙度 3.0 cm；风速 1.47 m/s；相对湿度 79.51%；地表类型为水泥；环境温度 18 ℃。',
        release: '液体泄漏量 300 kg；液池平均深度 5 cm；液池面积 8.83 m²；释放高度 5 m；温度 18 ℃；质量蒸发速率原案例结果为 4.1743×10⁻³ kg/s。'
      },
      [
        field('污染物', '氰化氢', '原案例资料', 'pollutant'),
        field('阶段时间', '事故发生后 0–10 min', '教学分段规则', 'elapsed'),
        field('事故规模', '液体泄漏量 300 kg', '原案例资料', 'mass'),
        field('源项', '液池蒸发，质量蒸发速率 4.1743×10⁻³ kg/s', '原案例结果文字', 'sourceRate'),
        field('气象', '风速 1.47 m/s；D 级；粗糙度 3.0 cm', '原案例资料', 'weather'),
        field('阈值', 'PAC-1 2.2；PAC-2 7.8；PAC-3 17 mg/m³', '原案例资料', 'threshold')
      ]
    ),
    middle: plan(
      phaseNames.middle,
      'AFTOX',
      'teaching',
      '原始资料没有给出按时间拆分的中期快照。本阶段使用可追溯的课堂假设，帮助学生比较事故持续后的范围变化。',
      '教学假设：在初期 300 kg 和原案例蒸发速率基础上，按剩余量 150 kg、源项速率减半进行阶段演示；仍使用原案例气象与 PAC 阈值。',
      {
        source: '同一 ACH 氰化氢液池蒸发情景；剩余物料量课堂取 150 kg（初始 300 kg 的 50%）。',
        weather: '沿用原案例：1 atm；D 级；粗糙度 3.0 cm；风速 1.47 m/s；相对湿度 79.51%；地表为水泥；18 ℃。',
        release: '教学阶段源项速率取 2.08715×10⁻³ kg/s（原案例速率的 50%）；阶段时间为事故后 10–30 min；PAC 阈值仍为 2.2/7.8/17 mg/m³。'
      },
      [
        field('污染物', '氰化氢', '原案例资料', 'pollutant'),
        field('阶段时间', '事故发生后 10–30 min', '教学分段规则', 'elapsed'),
        field('剩余物料', '150 kg（初始量的 50%）', '教学假设', 'mass'),
        field('源项', '2.08715×10⁻³ kg/s（初期速率的 50%）', '教学假设', 'sourceRate'),
        field('气象', '风速 1.47 m/s；D 级；粗糙度 3.0 cm', '沿用原案例资料', 'weather'),
        field('阈值', 'PAC-1 2.2；PAC-2 7.8；PAC-3 17 mg/m³', '沿用原案例资料', 'threshold')
      ]
    ),
    late: plan(
      phaseNames.late,
      'AFTOX',
      'teaching',
      '原始资料没有给出按时间拆分的后期快照。本阶段使用低剩余量的课堂假设，不代表真实事故监测结论。',
      '教学假设：在初期 300 kg 和原案例蒸发速率基础上，按剩余量 30 kg、源项速率取原值 10% 进行阶段演示；气象和阈值沿用原案例。',
      {
        source: '同一 ACH 氰化氢液池蒸发情景；剩余物料量课堂取 30 kg（初始 300 kg 的 10%）。',
        weather: '沿用原案例：1 atm；D 级；粗糙度 3.0 cm；风速 1.47 m/s；相对湿度 79.51%；地表为水泥；18 ℃。',
        release: '教学阶段源项速率取 4.1743×10⁻⁴ kg/s（原案例速率的 10%）；阶段时间为事故后 30 min 以后；PAC 阈值仍为 2.2/7.8/17 mg/m³。'
      },
      [
        field('污染物', '氰化氢', '原案例资料', 'pollutant'),
        field('阶段时间', '事故发生后 30 min 以后', '教学分段规则', 'elapsed'),
        field('剩余物料', '30 kg（初始量的 10%）', '教学假设', 'mass'),
        field('源项', '4.1743×10⁻⁴ kg/s（初期速率的 10%）', '教学假设', 'sourceRate'),
        field('气象', '风速 1.47 m/s；D 级；粗糙度 3.0 cm', '沿用原案例资料', 'weather'),
        field('阈值', 'PAC-1 2.2；PAC-2 7.8；PAC-3 17 mg/m³', '沿用原案例资料', 'threshold')
      ]
    )
  },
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
  if (id === 'ach-hcn') {
    return { sourceType: 'liquid', chemicalId: 75, release: 'instantaneous', mass: phase === 'initial' ? 300 : phase === 'middle' ? 150 : 30, poolArea: 8.83, poolTemperature: 18, temperature: 18, wind: 1.47, roughness: 3, height: 0, averageMinutes: 10, elapsedMinutes: phase === 'initial' ? 10 : phase === 'middle' ? 20 : 40, receptorZ: 0, elevation: 0, windHeight: 10, windFrom: 270, levels: [2.2, 7.8, 17] };
  }
  if (id === 'trichloroethylene') {
    return { idspl: 1, ncalc: 1, wms: .13134, cps: 666.2236, tbp: 360.25, cmed0: 0, dhe: 237576.4, cpsl: 955.5189, rhosl: 1460, spb: -1, spc: 0, ts: 291.15, qs: phase === 'initial' ? .8333333 : phase === 'middle' ? .4166667 : .0833333, as: 342.47, tsd: 600, qtis: 0, hs: 0, tav: 600, xffm: 5000, zp1: 0, zp2: 0, zp3: 0, zp4: 0 };
  }
  return {};
}

function phasePlanFor(id) {
  const known = plans[id];
  if (!known) return Object.fromEntries(phases.map(phase => [phase, pendingPlan(phase)]));
  return Object.fromEntries(phases.map(phase => [phase, { ...clone(known[phase]), solverDefaults: solverDefaultsFor(id, phase) }]));
}

module.exports = { phases, phaseNames, phasePlanFor };
