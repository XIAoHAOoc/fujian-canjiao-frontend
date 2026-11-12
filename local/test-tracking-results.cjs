const assert = require('node:assert/strict');
const { trackingSummary } = require('./tracking-summary.cjs');

const rows = trackingSummary({ laboratory: { results: [
  { resultType: '定性', detection: '未检出', qualitativeLimit: 0.02, detectionUnit: 'mg/L' },
  { resultType: '半定量', estimateType: '范围', rangeLow: 1, rangeHigh: 3, unit: 'mg/L' },
  { resultType: '定量', value: 6, detectionLimit: 0.01, unit: 'mg/L', compareLimit: '按上限比较', upperLimit: 2, standard: '课堂标准' },
  { resultType: '定量', value: 2, detectionLimit: 0.01, unit: 'mg/L', compareLimit: '按上限比较', upperLimit: 2, standard: '课堂标准' },
  { value: 0, unit: 'mg/L' }
] } }).rows;

assert.equal(rows[0].resultText, '未检出');
assert.equal(rows[0].detectionText, '0.02 mg/L');
assert.equal(rows[1].resultText, '1 ～ 3 mg/L');
assert.equal(rows[1].assessmentText, undefined);
assert.equal(rows[2].assessmentText, '超标 2 倍');
assert.equal(rows[3].assessmentText, '未超过上限');
assert.equal(rows[4].resultText, '0 mg/L');
console.log('PASS 三类实验室结果、检出限、超标倍数及旧记录零值显示');

const airMode='纳入大气浓度样本均值';
const waterMode='纳入污水日均规则试算';
const day='2026-11-05';
const sample=(sampleId,point='断面 A',sampleTime=day+'T10:00')=>({sampleId,point,sampleTime,project:'污染物 A'});
const result=(sampleId,statsMode,value,unit='mg/L',extra={})=>({
  sampleId,project:'污染物 A',method:'课堂方法',statsMode,resultType:'定量',detectionLimit:0.2,value,unit,quality:'课堂质控复核',...extra
});
const stats = trackingSummary({
  sampling: {
    waterSamples:[sample('W1'),sample('W2'),sample('W3'),sample('W4'),sample('W5','断面 B'),sample('W6','断面 A','2026-11-06T10:00'),sample('W7'),sample('W8'),sample('W9')],
    airSamples:[sample('A1'),sample('A2'),sample('A3'),sample('A4')]
  },
  laboratory:{results:[
    result('W1',waterMode,4),result('W2',waterMode,undefined,undefined,{resultType:'定性',detection:'未检出',qualitativeLimit:0.4,detectionUnit:'mg/L'}),
    result('W3',waterMode,0),result('W4',null,100),result('W5',waterMode,0.2),result('W6',waterMode,6),
    result('W7',waterMode,10,'μg/L'),result('W8',waterMode,6,'mg/L',{method:'其他方法'}),
    result('W9',waterMode,undefined,undefined,{resultType:'定性',detection:'未检出',detectionUnit:'mg/L'}),
    result('A1',airMode,2,'mg/m³'),result('A2',airMode,4,'mg/m³'),
    result('A3',airMode,0.1,'mg/m³'),result('A4',waterMode,4)
  ]}
});
const { groups, issues } = stats.statistics;
assert.equal(groups.length,6);
assert.equal(groups[0].mean, (4+0.2+0.1)/3);
assert.deepEqual(groups[0].entries.map(({sampleId,value,substituted})=>[sampleId,value,substituted]),[['W1',4,false],['W2',0.2,true],['W3',0.1,true]]);
assert.equal(groups[1].entries[0].substituted,false);
assert.equal(groups[5].mean,3);
assert.deepEqual(issues.map(issue=>issue.sampleId),['W9','A3','A4']);
assert.equal(stats.rows[1].resultText,'未检出');
assert.equal(stats.rows[2].value,0);
console.log('PASS 大气算术均值、污水检出限替代、日期/点位/方法/单位分组、无效选样与原始值保留');

const names=['分项 A','分项 B','分项 C'];
const totalSpec={sampleId:'W10',name:'课堂污染物组',basis:'虚构课堂分项清单，经质控复核',projects:names.map(project=>({project}))};
const componentSamples=names.map(project=>({...sample('W10'),project}));
const componentResults=[
  result('W10',null,3,'mg/L',{project:names[0]}),
  result('W10',null,undefined,undefined,{project:names[1],resultType:'定性',detection:'未检出',qualitativeLimit:0.4,detectionUnit:'mg/L'}),
  result('W10',null,0.2,'mg/L',{project:names[2]})
];
const calculate=(results=componentResults,waterSamples=componentSamples,specs=[totalSpec])=>
  trackingSummary({sampling:{waterSamples},laboratory:{results,componentTotals:specs}}).componentTotals;
let totals=calculate();
assert.equal(totals.issues.length,0);
assert.equal(totals.groups[0].resultText,'3.2 mg/L');
assert.deepEqual(totals.groups[0].entries.map(e=>e.contribution),[3,0,0.2]);
assert.equal(totals.groups[0].entries[1].resultText,'未检出');
const belowAll=componentResults.map(row=>row.resultType==='定量'?{...row,value:0}:row);
totals=calculate(belowAll);
assert.equal(totals.groups[0].resultText,'未检出');
assert.deepEqual(totals.groups[0].entries.map(e=>e.contribution),[null,null,null]);
assert.deepEqual(totals.groups[0].entries.map(e=>e.detectionText),['0.2 mg/L','0.4 mg/L','0.2 mg/L']);
assert.match(calculate([belowAll[0],belowAll[1],componentResults[2]]).issues[0].message,/恰等于检出限/);
assert.match(calculate(componentResults.slice(0,2)).issues[0].message,/分项 C.*缺少/);
assert.match(calculate([componentResults[0],{...componentResults[1],detectionUnit:'μg/L'},componentResults[2]]).issues[0].message,/单位不一致/);
assert.match(calculate(componentResults,[componentSamples[0],{...componentSamples[1],sampleTime:day+'T11:00'},componentSamples[2]]).issues[0].message,/同一采样点和采样时间/);
assert.match(calculate(componentResults,componentSamples,[totalSpec,totalSpec]).issues[0].message,/重复/);
console.log('PASS 同一样品分项合计、低于检出限计零、全未检出及不完整或不可比的分项拦截');

const periods = ['10:00','11:00','12:00','13:00'].map(time => `${day}T${time}`);
const dischargePeriods = [
  { sampleId:'D1', project:'污染物 A', start:periods[0], end:periods[1], volume:100, basis:'同期流量计累计差值' },
  { sampleId:'D2', project:'污染物 A', start:periods[1], end:periods[2], volume:300, basis:'同期流量计累计差值' },
  { sampleId:'D3', project:'污染物 A', start:periods[2], end:periods[3], volume:50, basis:'同期流量计累计差值' }
];
const dischargeSamples = dischargePeriods.map(({sampleId,start})=>sample(sampleId,'课堂排口',start));
const dischargeResults = [
  result('D1',null,2),
  result('D2',null,6000,'μg/L'),
  result('D3',null,undefined,undefined,{resultType:'定性',detection:'未检出',qualitativeLimit:0.4,detectionUnit:'mg/L'})
];
const discharge = (entries=dischargePeriods, results=dischargeResults, samples=dischargeSamples) =>
  trackingSummary({sampling:{waterSamples:samples},laboratory:{results,dischargePeriods:entries}}).discharge;
const load = discharge();
assert.equal(load.issues.length,0);
assert.equal(load.groups[0].mass,2);
assert.equal(load.groups[0].weightedMean,5);
assert.equal(load.groups[0].volume,450);
assert.equal(load.groups[0].includedVolume,400);
assert.equal(load.groups[0].entries[2].mass,null);
const excluded = discharge(dischargePeriods.slice(2));
assert.equal(excluded.groups[0].mass,null);
assert.equal(excluded.groups[0].weightedMean,null);
assert.match(discharge([{...dischargePeriods[0],volume:0}]).issues[0].message,/排水体积/);
assert.match(discharge([{...dischargePeriods[0],start:periods[1],end:periods[2]}]).issues[0].message,/采样时间/);
const overlap = discharge([{...dischargePeriods[0],end:periods[2]},dischargePeriods[1]]);
assert.match(overlap.issues[0].message,/重叠/);
assert.equal(overlap.groups.length,0);
assert.match(discharge([dischargePeriods[0],dischargePeriods[0]]).issues[0].message,/重复/);
assert.match(discharge(dischargePeriods,dischargeResults.slice(0,2)).issues[0].message,/实验室结果/);
console.log('PASS 排放量单位换算、排水体积加权、检出限排除与时段校验');
