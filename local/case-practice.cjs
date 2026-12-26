const { quangangMonitoringQuestion } = require('./case-textbook-questions.cjs');
const { emptyResponse, fields, media, missingItems, validPoint } = require('./case-practice-content.cjs');
const { normalizeReconstruction } = require('./harbor-reconstruction.cjs');

function normalize(input, check, text) {
  check(input && typeof input === 'object' && !Array.isArray(input), '实训填写格式无效');
  const response = emptyResponse();
  const { answer } = input;
  check(answer == null || Number.isInteger(answer) && answer >= 0 && answer < quangangMonitoringQuestion.choices.length, '教材题选项无效');
  response.answer = answer ?? null;
  response.reconstruction = normalizeReconstruction(input.reconstruction, check);
  const note = (value, label) => {
    text(value, label, 600, true);
    check(value == null || value.length <= 600, `${label}最多600个字符`);
    return value ?? '';
  };
  response.uncertainty = note(input.uncertainty, '待核实事项');
  for (const [key, label] of Object.entries(media)) {
    const value = input[key];
    check(value && typeof value === 'object' && !Array.isArray(value), `${label}填写格式无效`);
    check(value.point == null || validPoint(value.point), `${label}点位须在本案例实训区域内`);
    response[key].point = value.point?.map(coordinate => Number(coordinate.toFixed(6))) ?? null;
    for (const [field, name] of Object.entries(fields)) response[key][field] = note(value[field], label + name);
  }
  return response;
}

function register(app, { pool, route, tx, rows, one, check, text, parse, teacher }) {
  const base = '/local-api/ops/cases/:id/practice';
  async function getCase(db, id) {
    check(/^\d+$/.test(id), '案例编号无效');
    const found = await one(db, `SELECT id,version FROM operation_case
      WHERE id=? AND builtin_source_key='scet-case-1' AND builtin=1 AND published=1 AND archived=0`, [id]);
    check(found, '该案例没有自主实训', 404);
    return found;
  }
  const find = (db, userId, item) => one(db, `SELECT * FROM operation_case_practice
    WHERE user_id=? AND case_id=? AND case_version=?`, [userId, item.id, item.version]);
  const view = (record, caseVersion) => ({
    caseVersion, version: record?.version ?? 0, response: record ? parse(record.response_json) : emptyResponse(),
    updatedAt: record?.updated_at ?? null, submittedAt: record?.submitted_at ?? null,
  });
  const student = user => check(user.role === 'student', '请从学生端操作自主实训', 403);

  app.get(base, route(async (req, res) => {
    student(req.localUser);
    const item = await getCase(pool, req.params.id);
    res.json(view(await find(pool, req.localUser.id, item), item.version));
  }));

  app.put(base, route(async (req, res) => {
    student(req.localUser);
    const { version, caseVersion, submit, response: input } = req.body || {};
    check(typeof submit === 'boolean', '保存方式无效');
    const response = normalize(input, check, text);
    const record = await tx(async db => {
      const userId = req.localUser.id;
      await one(db, 'SELECT id FROM teaching_user WHERE id=? FOR UPDATE', [userId]);
      const item = await getCase(db, req.params.id);
      check(caseVersion === item.version, '案例已更新，请重新打开实训', 409);
      const before = await find(db, userId, item);
      const unchanged = before && JSON.stringify(parse(before.response_json)) === JSON.stringify(response);
      if (unchanged && Boolean(before.submitted_at) === submit) return view(before, item.version);
      check(!before?.submitted_at, '实训已经提交，请重新打开查看', 409);
      check(version === (before?.version ?? 0), '草稿已在其他窗口更新，请重新打开实训', 409);
      if (submit) {
        const missing = missingItems(response);
        check(!missing.length, `请先${missing.join('、')}`);
      }
      await rows(db, `INSERT INTO operation_case_practice(user_id,case_id,case_version,response_json,submitted_at)
        VALUES(?,?,?,?,IF(?,UTC_TIMESTAMP(),NULL)) ON DUPLICATE KEY UPDATE
        response_json=VALUES(response_json),submitted_at=VALUES(submitted_at),version=version+1`,
      [userId, item.id, item.version, JSON.stringify(response), submit]);
      return view(await find(db, userId, item), item.version);
    });
    res.json(record);
  }));

  app.get(`${base}/submissions`, route(async (req, res) => {
    teacher(req.localUser);
    const item = await getCase(pool, req.params.id);
    const completed = await rows(pool, `SELECT p.*,u.display_name,u.username FROM operation_case_practice p
      JOIN teaching_user u ON u.id=p.user_id WHERE p.case_id=? AND p.submitted_at IS NOT NULL
      ORDER BY p.submitted_at DESC,p.user_id,p.case_version`, [item.id]);
    res.json(completed.map(record => ({ ...view(record, record.case_version),
      userId: record.user_id, displayName: record.display_name, username: record.username })));
  }));
}

module.exports = { register };
