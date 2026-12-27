// Practice template keys use stable built-in source IDs, never database row IDs.
// Keep shipped template versions immutable so historic responses remain interpretable.
const harbor = { kind: 'harbor', id: 'harbor', version: 1, title: '港区案例自主实训' };
const tailings = {
  kind: 'guided', id: 'tailings-evidence', version: 1, title: '尾矿库泄漏案例 · 水环境证据实训',
  introduction: '先阅读案例六幕及公开资料，再用自己的话完成证据判读。以下为教学任务，不是现场应急操作指令。',
  questions: [
    { id: 'medium', type: 'single', label: '这个案例的主要监测介质是什么？', options: [
      { id: 'water', label: '水体及相关水环境' }, { id: 'noise', label: '环境噪声' }, { id: 'light', label: '光照强度' }
    ], correct: ['water'] },
    { id: 'evidence', type: 'multiple', label: '对照两次监测结果时，应核对哪些信息？', options: [
      { id: 'time', label: '采样时刻' }, { id: 'unit', label: '监测项目及单位' },
      { id: 'location', label: '监测点位及数据来源' }, { id: 'color', label: '页面主题颜色' }
    ], correct: ['time', 'unit', 'location'] },
    { id: 'basis', type: 'text', label: '从你阅读的案例资料中选取两项证据，说明它们支持的判断。注明出处。', maxLength: 1200 },
    { id: 'limits', type: 'text', label: '写出一项仍需核实的信息，并解释为什么不能仅凭现有材料得出结论。', maxLength: 1200 }
  ]
};
// Snapshot the existing public-case-sites.cjs classroom reference points here.
// A later update to the case map must not change a previously answered question.
const tailingsV2 = {
  ...tailings, version: 2,
  questions: [
    ...tailings.questions.slice(0, 2),
    { id: 'mapReference', type: 'map', label: '在经纬网中选择一处地理参照，用于对照案例调查资料。', options: [
      { id: 'tieli', label: '铁力城区', coordinate: [128.0257, 46.9842], source: 'https://mapcarta.com/16414558', note: '沿河城市与供水保护的区域参照。' },
      { id: 'lanxi', label: '兰西城区', coordinate: [126.2814, 46.2536], source: 'https://mapcarta.com/16418130', note: '调查报告提及兰西河段的跟踪监测；标记为城区。' }
    ], evidenceSource: 'https://www.mee.gov.cn/ywgz/hjyj/yjxy/202105/t20210520_833709.shtml' },
    { id: 'mapReason', type: 'text', label: '说明所选地理参照与调查资料的关系，并指出为何不能把城区参照直接视为实际采样点。', maxLength: 1200 },
    ...tailings.questions.slice(2)
  ]
};
const templates = { 'scet-case-1': [harbor], 'public-luming-tailings-2020': [tailings, tailingsV2] };
function practiceTemplate(key, version) {
  const versions = Object.hasOwn(templates, key) ? templates[key] : null;
  return (version === undefined ? versions?.at(-1) : versions?.find(template => template.version === version)) ?? null;
}
const publicTemplate = template => {
  if (template.kind === 'harbor') return { ...template };
  return { ...template, questions: template.questions.map(({ correct, ...question }) => question) };
};
const emptyGuided = template => ({ templateVersion: template.version, answers: Object.fromEntries(template.questions.map(q => [q.id, q.type === 'text' ? '' : []])) });
function normalizeGuided(template, input, check) {
  check(input && typeof input === 'object' && !Array.isArray(input) && input.templateVersion === template.version, '实训模板版本不一致，请重新打开');
  check(input.answers && typeof input.answers === 'object' && !Array.isArray(input.answers), '作答格式无效');
  check(Object.keys(input.answers).every(key => template.questions.some(q => q.id === key)), '包含未知题目');
  const result = emptyGuided(template);
  for (const q of template.questions) {
    const value = input.answers[q.id] ?? result.answers[q.id];
    if (q.type === 'text') {
      check(typeof value === 'string' && value.length <= q.maxLength, q.label + '：作答过长或格式无效');
      result.answers[q.id] = value;
    } else {
      check(Array.isArray(value) && value.length <= (q.type === 'single' || q.type === 'map' ? 1 : q.options.length)
        && new Set(value).size === value.length && value.every(id => q.options.some(option => option.id === id)), q.label + '：选项无效');
      result.answers[q.id] = q.options.filter(option => value.includes(option.id)).map(option => option.id);
    }
  }
  return result;
}
const missingGuided = (template, response) => template.questions.filter(q => {
  const value = response.answers[q.id];
  return q.type === 'text' ? !value.trim() : !value.length;
}).map(q => q.label);
function objectiveResults(template, response) {
  if (template.kind !== 'guided') return [];
  return template.questions.filter(q => q.correct).map(q => ({
    id: q.id, correct: q.correct.every(id => response.answers[q.id].includes(id)) && q.correct.length === response.answers[q.id].length
  }));
}
module.exports = { practiceTemplate, publicTemplate, emptyGuided, normalizeGuided, missingGuided, objectiveResults };
