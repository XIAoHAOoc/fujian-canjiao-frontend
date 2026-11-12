const airMeanMode = '纳入大气浓度样本均值';
const waterMeanMode = '纳入污水日均规则试算';
const sewageStandardUrl = 'https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/jcffbz/201912/t20191227_751689.shtml';
const statisticsNote = '仅统计已确认有效且适用的样品，按采样日期、点位、项目、方法、单位和规则分组。大气使用算术均值；污水按 HJ 91.1—2019 第 9.7 a）以一半方法检出限代入低于检出限的有效结果。结果为所选样品的课堂统计，采样代表性、频次及是否需加权仍需核实。';
const statisticNumber = value => String(Number(value.toPrecision(6)));
const waterConcentrationUnit = /^(?:g|mg|[μµu]g|ng)\/[Ll]$/;
const componentTotalsNote = '按 HJ 91.1—2019 第 9.7 c）处理同一污水样品的有效分项。全部低于检出限时报告未检出，并保留每项检出限。有分项高于检出限时计算合计，低于检出限的分项计零。若仅有等于检出限和低于检出限的结果，请先复核分析方法的报出规则。';
const dischargeStandardUrl = 'https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/jcffbz/200301/W020111021374806971544.pdf';
const dischargeNote = '仅用于同一污水排口、同一项目和方法的监测时段试算。确认样品能代表对应时段，填写同期计量排水体积。时段排放量（kg）= 浓度（mg/L）× 排水体积（m³）÷ 1000。按 HJ/T 92—2002 第 10.5 节，低于检出限的结果不参与排放量核定。加权浓度仅覆盖纳入计算的水量。未覆盖时段、未检出时段和全年排放量需另行核实。时段时间按北京时间填写。';
const toMilligramsPerLitre = new Map([['g',1000],['mg',1],['μg',.001],['µg',.001],['ug',.001],['ng',.000001]]);

function laboratoryConcentration(row) {
  const belowByReport = row.resultType === '定性' && row.detection === '未检出';
  const limit = belowByReport ? row.qualitativeLimit : row.detectionLimit;
  const unit = (belowByReport ? row.detectionUnit : row.unit)?.trim();
  const quantitative = row.resultType === '定量' && Number.isFinite(row.value);
  const below = belowByReport || (quantitative && row.value < limit);
  const hasLimit = Number.isFinite(limit) && limit > 0;
  return { belowByReport, limit, unit, quantitative, below, hasLimit };
}

function trackingStatistics(rows) {
  const groups = new Map();
  const issues = [];
  for (const row of rows) {
    if (!row.statsMode) continue;
    const water = row.statsMode === waterMeanMode;
    const date = row.sampleTime?.match(/^(\d{4}-\d{2}-\d{2})T/)?.[1];
    const { belowByReport, limit, unit, quantitative, below, hasLimit } = laboratoryConcentration(row);
    let message;
    if (row.medium !== (water ? '水质' : '大气')) message = '统计规则与采样介质不符';
    else if (!date || !row.point || !row.project || !row.method || !row.quality) message = '请核对采样日期、点位、项目、方法及质控记录';
    else if (!water && (!quantitative || !hasLimit || below)) message = '大气样本均值需要不低于检出限的定量结果';
    else if (water && ((!quantitative && !belowByReport) || !hasLimit)) message = '污水规则需要定量结果或带方法检出限的未检出结果';
    else if (!(water ? waterConcentrationUnit : /^(?:(?:g|mg|[μµu]g|ng)\/m[³3]|ppm|ppb)$/).test(unit || '')) message = '请填写适用的浓度单位，各组使用相同写法';
    if (message) {
      issues.push({ sampleId: row.sampleId, project: row.project, message });
      continue;
    }

    const key = JSON.stringify([row.statsMode, date, row.point, row.project, row.method, unit]);
    if (!groups.has(key)) groups.set(key, { key, mode: row.statsMode, date, point: row.point, project: row.project, method: row.method, unit, entries: [] });
    groups.get(key).entries.push({ sampleId: row.sampleId, value: below ? limit / 2 : row.value, substituted: below, limit });
  }
  return {
    groups: [...groups.values()].map(group => ({
      ...group,
      mean: group.entries.reduce((sum, entry) => sum + entry.value, 0) / group.entries.length,
      substitutedCount: group.entries.filter(entry => entry.substituted).length
    })),
    issues
  };
}

function calculateComponentGroup(spec, rows, samples) {
  const projects = (spec.projects || []).map(row => row.project);
  if (!spec.sampleId || !spec.name || !spec.basis) return { message: '请填写污水样品、污染物类别和汇总依据' };
  if (projects.length < 2 || projects.some(project => !project)) return { message: '请选择至少两个分项项目' };
  if (new Set(projects).size !== projects.length) return { message: '同组分项项目不能重复' };
  const entries = [];
  for (const project of projects) {
    const matchesSample = row => row.sampleId === spec.sampleId && row.project === project;
    const sampling = samples.filter(matchesSample);
    if (sampling.length !== 1 || sampling[0].medium !== '水质') return { message: `${project}须对应一条水质采样记录` };
    const matchingResults = rows.filter(matchesSample);
    if (matchingResults.length !== 1) return { message: `${project}缺少唯一的实验室结果` };
    const row = matchingResults[0];
    const { belowByReport, limit, unit, quantitative, below, hasLimit } = laboratoryConcentration(row);
    if ((!belowByReport && !quantitative) || !hasLimit || !row.method || !row.quality) {
      return { message: `${project}需要经质控复核的定量结果或带检出限的未检出结果` };
    }
    if (!waterConcentrationUnit.test(unit || '')) return { message: `${project}须填写水样质量浓度单位` };
    entries.push({ project, method: row.method, point: row.point, sampleTime: row.sampleTime, unit, below, limit,
      rawValue: row.value, resultText: row.resultText, detectionText: row.detectionText });
  }

  const { unit, point, sampleTime } = entries[0];
  if (!point || !sampleTime || entries.some(entry => entry.point !== point || entry.sampleTime !== sampleTime)) {
    return { message: '各分项须来自同一采样点和采样时间' };
  }
  if (entries.some(entry => entry.unit !== unit)) return { message: '分项浓度单位不一致，请先核对并统一单位' };
  const allBelow = entries.every(entry => entry.below);
  if (!allBelow && !entries.some(entry => !entry.below && entry.rawValue > entry.limit)) {
    return { message: '有分项恰等于检出限且无高于检出限的分项，请复核分析方法报出规则' };
  }
  const details = entries.map(entry => ({ ...entry, contribution: allBelow ? null : entry.below ? 0 : entry.rawValue }));
  const resultText = allBelow ? '未检出' : `${statisticNumber(details.reduce((sum, entry) => sum + entry.contribution, 0))} ${unit}`;
  return { point, sampleTime, unit, entries: details, resultText };
}

function trackingComponentTotals(specs, rows, samples) {
  const groups = [];
  const issues = [];
  const seen = new Set();
  for (const [index, spec] of specs.entries()) {
    const key = JSON.stringify([spec.sampleId, spec.name]);
    const result = seen.has(key) ? { message: '同一样品的污染物类别不能重复汇总' } : calculateComponentGroup(spec, rows, samples);
    seen.add(key);
    const identity = { index, sampleId: spec.sampleId, name: spec.name };
    if (result.message) issues.push({ ...identity, message: result.message });
    else groups.push({ ...identity, ...result, basis: spec.basis });
  }
  return { groups, issues };
}

function componentContribution(entry) {
  if (entry.contribution === null) return '全部分项低于检出限';
  if (entry.below) return `0 ${entry.unit}（低于检出限）`;
  return `${statisticNumber(entry.contribution)} ${entry.unit}（原定量值）`;
}

function dischargeTime(value, allowOffset=false) {
  const match = typeof value === 'string' && value.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2}(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/);
  if (!match || (match[3] && !allowOffset)) return NaN;
  const local = Date.parse(match[1] + (match[2] || '') + 'Z');
  if (!Number.isFinite(local) || new Date(local).toISOString().slice(0,16) !== match[1]) return NaN;
  return Date.parse(match[1] + (match[2] || '') + (match[3] || '+08:00'));
}

function trackingDischarge(periods, rows) {
  const buckets = new Map();
  const issues = [];
  const used = new Set();
  for (const [index, period] of periods.entries()) {
    const { sampleId, project, start, end, volume, basis } = period;
    const first = dischargeTime(start);
    const last = dischargeTime(end);
    const matching = rows.filter(row => row.sampleId === sampleId && row.project === project);
    const row = matching[0];
    const time = dischargeTime(row?.sampleTime,true);
    const sampleKey = JSON.stringify([sampleId,project]);
    let message;
    if (!sampleId || !project || !basis?.trim()) message = '请选择样品和项目，并填写排水量及代表性依据';
    else if (!(first < last)) message = '请输入有效时段，结束时间须晚于开始时间';
    else if (!Number.isFinite(volume) || volume <= 0) message = '排水体积须大于零';
    else if (matching.length !== 1 || row.medium !== '水质') message = '缺少对应水质采样记录及唯一实验室结果';
    else if (!row.point || !row.method || !row.quality) message = '请核对点位、分析方法与质控记录';
    else if (!(first <= time && time <= last)) message = '采样时间须落在所填代表时段内';
    else if (used.has(sampleKey)) message = '同一样品及项目不能重复用于排放量试算';
    else {
      const { belowByReport, unit, quantitative, below, hasLimit } = laboratoryConcentration(row);
      if ((!belowByReport && !quantitative) || !hasLimit || !waterConcentrationUnit.test(unit || '')) {
        message = '需要带方法检出限及质量浓度单位的定量或未检出结果';
      } else {
        const key = JSON.stringify([row.point, project, row.method]);
        if (!buckets.has(key)) buckets.set(key, { key, point: row.point, project, method: row.method, entries: [] });
        const concentration = below ? null : row.value * toMilligramsPerLitre.get(unit.split('/')[0]);
        buckets.get(key).entries.push({ ...period, index, first, last, concentration, mass: below ? null : concentration * volume / 1000,
          resultText: row.resultText, detectionText: row.detectionText });
        used.add(sampleKey);
      }
    }
    if (message) issues.push({ index, message });
  }

  // Check each point and pollutant across methods before reporting any subtotals for it.
  const byOutlet = new Map();
  for (const group of buckets.values()) {
    const key = JSON.stringify([group.point,group.project]);
    if (!byOutlet.has(key)) byOutlet.set(key, []);
    byOutlet.get(key).push(...group.entries);
  }
  const conflicting = new Set();
  for (const [key, entries] of byOutlet) {
    entries.sort((a,b)=>a.first-b.first);
    const overlap = entries.find((entry,index)=>index>0&&entry.first<entries[index-1].last);
    if (overlap) {
      conflicting.add(key);
      issues.push({ index:overlap.index, message:'同一排口和项目的统计时段不能重叠' });
    }
  }
  const groups = [...buckets.values()].filter(group=>!conflicting.has(JSON.stringify([group.point,group.project]))).map(group=>{
    const included = group.entries.filter(entry=>entry.mass!==null);
    const volume = group.entries.reduce((sum,entry)=>sum+entry.volume,0);
    const includedVolume = included.reduce((sum,entry)=>sum+entry.volume,0);
    const mass = included.length ? included.reduce((sum,entry)=>sum+entry.mass,0) : null;
    return { ...group, volume, includedVolume, mass, weightedMean: mass===null ? null : mass*1000/includedVolume };
  });
  return { groups, issues };
}

function dischargeGroupText(group) {
  const load = group.mass === null ? '所选时段均低于检出限，无纳入结果' : `纳入时段排放量 ${statisticNumber(group.mass)} kg，水量加权浓度 ${statisticNumber(group.weightedMean)} mg/L`;
  return `${load}。已选水量 ${statisticNumber(group.volume)} m³，纳入水量 ${statisticNumber(group.includedVolume)} m³。`;
}

function dischargeEntryText(entry) {
  return entry.mass === null ? '低于检出限，排除该时段' : `${statisticNumber(entry.concentration)} mg/L × ${statisticNumber(entry.volume)} m³ ÷ 1000 = ${statisticNumber(entry.mass)} kg`;
}

function laboratoryResultDisplay(row) {
  const quantity = (value, unit) => value == null ? undefined : [value, unit].filter(part => part != null && part !== '').join(' ');
  let resultText = quantity(row.value, row.unit);
  let detectionText;
  let assessmentText;
  if (row.resultType === '定性') {
    resultText = row.detection;
    detectionText = quantity(row.qualitativeLimit, row.detectionUnit);
  }
  if (row.resultType === '半定量') {
    resultText = row.estimateType === '范围'
      ? row.rangeLow != null && row.rangeHigh != null ? quantity(`${row.rangeLow} ～ ${row.rangeHigh}`, row.unit) : undefined
      : quantity(row.estimatedValue, row.unit);
  }
  if (row.resultType === '定量') {
    detectionText = quantity(row.detectionLimit, row.unit);
    if (Number.isFinite(row.value) && row.compareLimit === '按上限比较' && row.upperLimit > 0 && row.unit?.trim() && row.standard?.trim()) {
      const exceedance = row.value / row.upperLimit - 1;
      assessmentText = row.value > row.upperLimit
        ? Number.isFinite(exceedance) ? `超标 ${Number(exceedance.toPrecision(6))} 倍` : '超标倍数超出计算范围'
        : '未超过上限';
    }
  }
  return { resultText, detectionText, assessmentText, upperLimitText: assessmentText ? quantity(row.upperLimit, row.unit) : undefined };
}

function trackingSummary(data) {
  const sampling = data.sampling || {};
  const samples = [
    ...(sampling.airSamples || []).map(sample => ({ ...sample, medium: '大气' })),
    ...(sampling.waterSamples || []).map(sample => ({ ...sample, medium: '水质' }))
  ];
  const results = data.laboratory?.results || [];
  const key = row => JSON.stringify([row.sampleId, row.project]);
  const resultKeys = new Set(results.map(key));
  const pending = samples.filter(sample => !resultKeys.has(key(sample)));
  const rows = results.map((result, index) => {
    const sample = samples.find(sample => key(sample) === key(result));
    return { ...result, ...laboratoryResultDisplay(result), key: String(index), point: sample?.point, sampleTime: sample?.sampleTime, medium: sample?.medium };
  });
  const sampleCount = new Set(samples.map(sample => sample.sampleId).filter(Boolean)).size;
  const pointCount = new Set(samples.map(sample => sample.point).filter(Boolean)).size;
  const work = `本记录保存了 ${sampleCount} 个样品编号、${samples.length} 条样品与项目记录，涉及 ${pointCount} 个采样点位。已填写 ${results.length} 条实验室结果，另有 ${pending.length} 条样品与项目记录尚未填写结果。`;
  return { samples, rows, pending, work, statistics: trackingStatistics(rows),
    componentTotals: trackingComponentTotals(data.laboratory?.componentTotals || [], rows, samples),
    discharge: trackingDischarge(data.laboratory?.dischargePeriods || [],rows) };
}

module.exports = { trackingSummary, laboratoryResultDisplay, airMeanMode, waterMeanMode, sewageStandardUrl, statisticsNote, statisticNumber,
  componentTotalsNote, componentContribution, dischargeStandardUrl, dischargeNote, dischargeGroupText, dischargeEntryText };
