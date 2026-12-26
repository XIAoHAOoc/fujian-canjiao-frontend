// Shared by the first case only. Stable codes keep drafts independent of the
// wording and ordering of the alternatives displayed in a class.
const equipment = [
  { key: 'shore', code: 'A', label: '岸侧法兰' },
  { key: 'hose', code: 'B', label: '软管管壁' },
  { key: 'ship', code: 'C', label: '船侧法兰' },
  { key: 'valve', code: 'D', label: '岸侧阀组' },
];
const causes = [
  { key: 'joint', label: '两侧法兰垫片老化，接头松脱' },
  { key: 'lift', label: '涨潮抬高船端，软管继续弯曲' },
  { key: 'strain', label: '退潮叠加吃水加深，船端下移，软管两端系固导致受拉' },
];
const moments = [
  { time: 58.56, label: '00:58 许' },
  { time: 63.72, label: '01:13' },
  { time: 74.1, label: '01:21' },
];
const events = [
  { key: 'respond', label: '发现泄漏，停泵关阀' },
  { key: 'stop', label: '停止外泄' },
  { key: 'break', label: '软管破裂，开始泄漏' },
];
const amounts = [
  { key: 'initial', label: '6.97 吨' },
  { key: 'waste', label: '102.36 吨' },
  { key: 'verified', label: '69.1 吨' },
];
const blank = () => ({ source: null, cause: null, events: moments.map(() => null), amount: null });
const correct = { source: 'hose', cause: 'strain', events: ['break', 'respond', 'stop'], amount: 'verified' };

function normalizeReconstruction(input, check) {
  if (input == null) return blank(); // A draft started before this module was introduced.
  check(typeof input === 'object' && !Array.isArray(input), '事故还原填写格式无效');
  function option(value, options, label) {
    check(value == null || options.some(item => item.key === value), label + '选项无效');
    return value ?? null;
  }
  check(Array.isArray(input.events) && input.events.length === moments.length, '请填写三个事故节点');
  return {
    source: option(input.source, equipment, '泄漏部位'),
    cause: option(input.cause, causes, '受力原因'),
    events: moments.map((m, index) => option(input.events[index], events, m.label)),
    amount: option(input.amount, amounts, '核定泄漏量'),
  };
}

function assess(value) {
  const data = value || blank();
  const source = data.source === correct.source;
  const cause = data.cause === correct.cause;
  const order = correct.events.map((key, index) => key === data.events?.[index]);
  const amount = data.amount === correct.amount;
  const survey = source && cause;
  const timeline = order.every(Boolean) && amount;
  return { source, cause, order, amount, survey, timeline, complete: survey && timeline };
}

module.exports = { equipment, causes, moments, events, amounts, blank, correct, normalizeReconstruction, assess };
