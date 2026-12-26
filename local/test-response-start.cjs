const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const file = path.join(__dirname, '../next/components/local-operations/response-start-questions.ts');
const {outputText} = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
});
const sandbox = {exports: {}};
vm.runInNewContext(outputText, sandbox);
const {scenarios, tracks, questionsFor, warningLevels} = sandbox.exports;

assert.equal(scenarios.length, 9);
assert.equal(new Set(scenarios.map(scene => scene.id)).size, 9);
for (const group of ['企业', '园区', '区域']) {
  assert.equal(scenarios.filter(scene => scene.group === group).length, 3);
}
for (const scene of scenarios) {
  for (const {id} of tracks) {
    const questions = questionsFor(id, scene);
    assert.equal(questions.length, {warning: 5, grading: 2, reports: 6}[id]);
    for (const question of questions) {
      assert.ok(question.prompt && question.context && question.explanation);
      const choices = new Set(question.options.map(option => option.id));
      assert.equal(choices.size, question.options.length);
      assert.ok(question.answers.length > 0 && question.answers.length < choices.size);
      assert.equal(new Set(question.answers).size, question.answers.length);
      assert.ok(question.answers.every(answer => choices.has(answer)));
    }
  }
  const warning = questionsFor('warning', scene);
  const [before, after] = scene.watch;
  assert.equal(warning[0].answers[0], warningLevels[before].id);
  assert.equal(warning[3].answers[0], after > before ? 'up' : after < before ? 'down' : 'same');
  assert.equal(warning[4].answers[0], scene.canRelease ? 'release' : 'hold');
  const report = questionsFor('reports', scene);
  assert.equal(report.at(-1).answers[0], scene.canRelease ? '0' : '1');
}
console.log('PASS 9 个情景、3 类练习、117 道题及预警调整与解除判定');
