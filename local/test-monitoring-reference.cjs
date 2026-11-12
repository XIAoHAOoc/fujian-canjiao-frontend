const assert = require('node:assert/strict');
const { reference, methodsForProject, containersForProject, addReferenceRows, methodCandidates } = require('./monitoring-reference.cjs');

assert.equal(reference.projects.length, 17);
assert.equal(reference.methods.length, 72);
assert.equal(reference.containers.length, 27);
assert.deepEqual(reference.projects.filter(row => row.pollutant === '锰渣').map(row => row.project), ['Mn', 'pH', '溶解氧', '总氮']);
assert.deepEqual(methodsForProject(' pH ').map(row => row.method), ['pH试纸', 'pH计', 'PH检测试剂']);
assert.deepEqual(containersForProject('DO').map(row => row.container), ['溶解氧瓶']);
assert.deepEqual(containersForProject('溶解氧'), [], '保留原站项目名，避免把相似名称直接合并');

const manual = { project: 'pH', method: '教师已填写的方法', reference: '教师核定' };
const blank = { project: 'COD', lowerLimit: 2 };
const drafts = [manual, blank];
const additions = [{ project: 'pH', method: 'pH计' }, { project: 'COD', method: '快速回流法' }, { project: 'Mn', method: '新方法' }];
const result = addReferenceRows(drafts, additions, ['project'], 'method');
assert.deepEqual(result.rows, [manual, { ...blank, method: '快速回流法' }, additions[2]]);
assert.equal(result.changed, 2);
assert.deepEqual(drafts, [manual, blank]);
assert.equal(addReferenceRows(result.rows, additions, ['project'], 'method').changed, 0);

const pair = { medium: '地表水', pollutant: '锰渣', project: 'pH' };
const merged = addReferenceRows([{ ...pair, unit: '无量纲' }], [pair, { ...pair, medium: '地下水' }], ['medium', 'pollutant', 'project']);
assert.deepEqual(merged.rows, [{ ...pair, unit: '无量纲' }, { ...pair, medium: '地下水' }]);
assert.equal(addReferenceRows(Array.from({ length: 100 }, (_, i) => ({ project: `项目${i}` })), [{ project: 'pH' }], ['project']).overflow, true);
console.log('PASS 原站监测关联、容器精确匹配、候选填入去重及保留已填草稿');
const localMethods=[{id:'local-a',title:'课堂标准',version:3,data:{monitoringProject:'pH',monitoringWay:'教师pH方法',reference:'课堂标准版本3'}},
 {id:'other-project',data:{monitoringProject:'COD',monitoringWay:'其他项目方法'}}];
const candidates=methodCandidates(' pH ',localMethods);
assert.equal(candidates.length,4);
assert.equal(candidates[3].reference,'课堂标准版本3');
assert.ok(candidates.slice(0,3).every(row=>row.id.startsWith('original-')));
assert.equal(methodCandidates('pH',[{id:'old',title:'旧方法',version:2,data:{monitoringProject:'pH',monitoringWay:'旧名称'}}]).at(-1).reference,'检测方法资料《旧方法》（版本 2）');
console.log('PASS 方法候选按项目合并原站与本地资料，保留标准依据及旧资料版本来源');
