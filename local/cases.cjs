const { withCaseTeachingReview } = require('./case-teaching-review.cjs');
const { withVerifiedCaseFacts } = require('./verified-case-facts.cjs');
const { publicTeachingCases } = require('./public-teaching-cases.cjs');
const events = require('../next/components/mo-ni-fang-zhen/jiao-xue/event.json').data.list;
const sceneSource = require('../next/components/mo-ni-fang-zhen/jiao-xue/scene.json').data.list;
const actionSource = require('../next/components/mo-ni-fang-zhen/jiao-xue/emulation.json').data.list;
const stages = [['find', '发现事故'], ['control', '控制源头'], ['response', '应急响应'], ['evacuation', '疏散撤离'], ['site', '现场处置'], ['emergency', '应急监测']];
const legacyCases = events.map(event => {
  const scene = sceneSource.find(s => s.eventId === event.eventId);
  const correctedPollutant = event.eventId === 4 && event.cas === '7664-41-7' && event.pollutantName === '甲醇';
  return { ...event, ...(correctedPollutant ? { pollutantName: '液氨' } : {}), source: '原项目内置案例资料', sourceNote: (scene.eventName !== event.eventName ? '原始场景标题与案例名称不一致；按案例编号关联，正文保留原文。' : '') + (correctedPollutant ? ' 原文件物质名称笔误，按CAS编号及原站显示校正为液氨。' : ''),
    stages: stages.map(([key, name], index) => ({ key, name, description: scene[key], actions: actionSource.filter(a => a.eventId === event.eventId && a.eventLink === name).map((a, i) => ({ ...a, id: `${index + 1}.${i + 1}` })) })) };
}).map(withCaseTeachingReview);
const library = [...legacyCases, withCaseTeachingReview({...require('./original-case-5.json'),builtinSourceKey:'scet-case-5'})]
  .map(definition => withVerifiedCaseFacts(definition, stages))
  .concat(publicTeachingCases(stages));
function registerCases(app,ctx){return require('./case-authoring.cjs').register(app,ctx);}
module.exports = { registerCases, library };
