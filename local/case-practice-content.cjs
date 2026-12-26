const { quangangMonitoringQuestion } = require('./case-textbook-questions.cjs');
const { blank, assess } = require('./harbor-reconstruction.cjs');

const media = { air: '空气', water: '水体' };
const fields = { time: '监测时段', method: '监测方法', reason: '选点理由' };
const bounds = [118.92, 25.13, 119.06, 25.24];
const emptyMedium = () => ({ point: null, time: '', method: '', reason: '' });
const emptyResponse = () => ({ answer: null, air: emptyMedium(), water: emptyMedium(), uncertainty: '', reconstruction: blank() });

function validPoint(point) {
  return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) &&
    point[0] >= bounds[0] && point[0] <= bounds[2] && point[1] >= bounds[1] && point[1] <= bounds[3];
}

function missingItems(response) {
  const missing = [];
  const result = assess(response.reconstruction);
  if (!result.source) missing.push('定位泄漏部位');
  if (!result.cause) missing.push('判明软管受力原因');
  if (!result.order.every(Boolean)) missing.push('还原三个事故节点');
  if (!result.amount) missing.push('核对调查认定的泄漏量');
  if (response.answer !== quangangMonitoringQuestion.correct) missing.push('答对教材研判题');
  for (const [key, label] of Object.entries(media)) {
    const value = response[key];
    if (!validPoint(value.point)) missing.push(`选择${label}监测点`);
    for (const [field, name] of Object.entries(fields)) {
      if (!value[field].trim()) missing.push(`填写${label}${name}`);
    }
  }
  if (!response.uncertainty.trim()) missing.push('填写一项待核实事项');
  return missing;
}

module.exports = { bounds, emptyResponse, fields, media, missingItems, validPoint };
