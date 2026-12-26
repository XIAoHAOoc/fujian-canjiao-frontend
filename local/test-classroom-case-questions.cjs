const assert = require('node:assert/strict');
const { test } = require('node:test');
const { library } = require('./cases.cjs');
const { classroomCaseQuestionFor } = require('./classroom-case-questions.cjs');
const { sources, publicCaseMapPoints } = require('./public-case-sites.cjs');
const { publicCaseMaterials } = require('./public-case-materials.cjs');
const { verifiedCaseMapPoints } = require('./verified-case-map.cjs');
const { statSync } = require('node:fs');
const { join } = require('node:path');
const { withCaseTextbookQuestion } = require('./case-textbook-questions.cjs');
const { pxGloveChoice, withPxGloveTeaching } = require('./px-glove-teaching.cjs');
const { withCaseTeachingReview, wasteGlove } = require('./case-teaching-review.cjs');

for (const caseData of library.filter(item => item.eventId !== 1)) {
  test(`case ${caseData.eventId} has valid questions grounded in its published narrative`, () => {
    const actions = caseData.stages.flatMap(stage => stage.actions);
    const questions = actions.flatMap(action => {
      const question = classroomCaseQuestionFor(caseData, action);
      if (!question) return [];
      assert.ok(action.actionValue.includes(question.answer), action.eventAction);
      assert.ok(question.choices.length > question.expected.length, action.eventAction);
      assert.equal(question.choices.length, new Set(question.choices).size, action.eventAction);
      assert.equal(question.expected.length, new Set(question.expected).size, action.eventAction);
      assert.ok(question.expected.every(choice => question.choices.includes(choice)), action.eventAction);
      assert.equal(classroomCaseQuestionFor(caseData, {
        ...action, actionValue: action.actionValue.replaceAll(question.answer, '已修改的案例正文'),
      }), null, action.eventAction);
      return [question];
    });
    assert.deepEqual(questions.map(question => question.expected.length), [1, 1, 1, 1, 1, 1]);
    for (const { actions } of caseData.stages) {
      assert.ok(actions.length >= 3);
      // Report cases open each stage with a historical reading, then add two teaching cards.
      const cardActions = caseData.builtinSourceKey?.startsWith('public-') ? actions.slice(1) : actions;
      assert.ok(cardActions.every(action => action.infoName && action.infoContent));
      assert.equal(actions.filter(action => classroomCaseQuestionFor(caseData, action)).length, 1);
      assert.ok(classroomCaseQuestionFor(caseData, actions.at(-1)));
    }
  });
}

test('the fifth built-in case keeps its questions when it receives another database ID', () => {
  const caseData = library.find(item => item.eventId === 5);
  const action = caseData.stages[1].actions.find(item => item.eventAction === '管网污染证据核对');
  const remapped = { ...caseData, eventId: 37 };
  assert.ok(classroomCaseQuestionFor(remapped, action));
  assert.deepEqual(classroomCaseQuestionFor(remapped, action), classroomCaseQuestionFor(caseData, action));
  assert.equal(classroomCaseQuestionFor({ ...remapped, builtin: false }, action), null);
  assert.equal(classroomCaseQuestionFor({ eventId: 5, eventName: '普通案例' }, action), null);
});

test('each original case has one applied textbook question and preserves its original reveal span', () => {
  for (const caseData of library.filter(item => !item.builtinSourceKey?.startsWith('public-'))) {
    const upgraded = caseData.stages.flatMap(stage => stage.actions.flatMap(action => {
      // The port instrument quiz is defined in the playback component.
      const base = caseData.eventId === 1 && action.eventAction === '调用设备'
        ? { answer: '便携式测油仪', expected: ['便携式测油仪'] }
        : classroomCaseQuestionFor(caseData, action);
      const result = withCaseTextbookQuestion(caseData, action, base);
      if (!result?.textbook) return [];
      assert.equal(result.answer, base.answer);
      assert.ok(action.actionValue.includes(result.answer), action.eventAction);
      assert.equal(result.expected.length, 1);
      assert.equal(new Set(result.choices).size, 3);
      assert.ok(result.choices.includes(result.expected[0]));
      assert.match(result.textbook.source, /第\d+章.+第\d+/);
      assert.strictEqual(withCaseTextbookQuestion({ ...caseData, builtin: false }, action, base), base);
      return [result];
    }));
    assert.equal(upgraded.length, 1, caseData.eventName);
  }
});

test('built-in cases preserve public sources in normalized data', () => {
  const { validate } = require('./case-authoring.cjs');
  for (const caseData of library) {
    assert.equal(validate(caseData).sourceUrl, caseData.sourceUrl);
    assert.equal(caseData.stages.length, 6);
    assert.doesNotMatch(caseData.eventName, /^[FANG]省|^A市/);
  }
  assert.equal(validate(library[4]).supportingSourceUrl, library[4].supportingSourceUrl);
  assert.throws(() => validate({ ...library[0], sourceUrl: 'javascript:alert(1)' }), { status: 400 });
  assert.match(library[2].eventBackground, /24吨是车辆载量/);
});

test('requested investigation reports have distinct playable cases and sourced map points', () => {
  for (const source of [sources.luming, sources.jialing, sources.tianjin]) {
    const matches = library.filter(item => item.sourceUrl === source);
    assert.equal(matches.length, 1, source);
    const covers = new Set();
    for (const stage of matches[0].stages) {
      assert.ok(publicCaseMapPoints(source, stage).length > 0, stage.key);
      assert.equal(stage.actions.length, 4, stage.key);
      const [cover, evidence] = publicCaseMaterials[source][stage.key];
      assert.ok(statSync(join(__dirname, '../next/public', cover.path)).size > 0, cover.path);
      assert.ok(cover.source || cover.caption.startsWith('教学示意'));
      assert.deepEqual(verifiedCaseMapPoints(source, stage)[0].photos, [cover]);
      assert.equal(stage.actions.find(action => action.id.endsWith('.4')).infoContent, evidence);
      covers.add(cover.path);
    }
    assert.equal(covers.size, 6, source);
  }
});

test('normalization preserves the question and rejects an inconsistent answer', () => {
  const { validate } = require('./case-authoring.cjs');
  const draft = structuredClone(library[1]);
  const step = draft.stages[0].actions.at(-1);
  assert.deepEqual(validate(draft).stages[0].actions.at(-1).reviewQuestion, step.reviewQuestion);
  step.reviewQuestion.answer = step.reviewQuestion.choices[0];
  assert.throws(() => validate(draft), { status: 400 });
});

test('PX teaching correction updates old snapshots without assigning a compatibility claim to the legacy photo', () => {
  const rawActions = require('../next/components/mo-ni-fang-zhen/jiao-xue/emulation.json').data.list
    .filter(action => action.eventId === 2 && ['选择物资', '调用物资'].includes(action.eventAction));
  const original = { eventId: 2, stages: [{ actions: rawActions }] };
  const revised = withPxGloveTeaching(original);
  for (const action of revised.stages[0].actions) {
    assert.ok(action.actionValue.includes(pxGloveChoice));
    assert.doesNotMatch(JSON.stringify(action), /橡胶手套/);
  }
  assert.match(rawActions[0].actionValue, /橡胶手套/);
  assert.deepEqual(withPxGloveTeaching(revised), revised);
  const question = classroomCaseQuestionFor(revised, revised.stages[0].actions[0]);
  assert.ok(question.expected.includes(pxGloveChoice));
  assert.ok(!question.expected.some(choice => choice.includes('普通橡胶手套')));
  assert.match(question.explanation.text, /渗透突破时间与材料降解数据/);
});

test('legacy case text is corrected in playback without changing archives or teacher cases', () => {
  const originals = require('../next/components/mo-ni-fang-zhen/jiao-xue/emulation.json').data.list;
  const raw = eventId => ({ eventId, stages: [{ actions: originals.filter(action => action.eventId === eventId) }] });
  const find = (caseData, name) => caseData.stages.flatMap(stage => stage.actions).find(action => action.eventAction === name);
  const px = withCaseTeachingReview(raw(2));
  assert.match(find(px, '环境排查').actionValue, /PX装置区.*消防废水/);
  assert.doesNotMatch(find(px, '环境排查').actionValue, /码头|碳九/);
  assert.match(find(px, '确定响应级别').actionDetailsA, /G市/);

  const ammoniaRaw = raw(4);
  const ammonia = withCaseTeachingReview(ammoniaRaw);
  assert.match(find(ammonia, '影响范围分析').actionValue, /厂内雨污水管网.*500米/);
  assert.doesNotMatch(find(ammonia, '影响范围分析').actionValue, /甲醇|15吨|2公里/);
  assert.match(find(ammoniaRaw, '影响范围分析').actionValue, /甲醇/);
  assert.match(find(ammonia, '调用设备').actionValue, /水体重点监测氨氮/);
  assert.doesNotMatch(JSON.stringify(find(ammonia, '选择物资')), /防碱手套\.jpg/);
  assert.deepEqual(withCaseTeachingReview(ammonia), ammonia);
  const teacherDraft = { ...ammoniaRaw, builtin: false };
  assert.strictEqual(withCaseTeachingReview(teacherDraft), teacherDraft);

  const waste = withCaseTeachingReview({ ...require('./original-case-5.json'), eventId: 37 });
  assert.deepEqual(classroomCaseQuestionFor(waste, find(waste, '选择物资')).expected, [wasteGlove]);
  assert.doesNotMatch(find(waste, '开展处置').actionValue, /稀释排放/);
});
