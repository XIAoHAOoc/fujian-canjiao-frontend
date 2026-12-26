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

const { practiceTemplate, publicTemplate, emptyGuided, normalizeGuided, missingGuided, objectiveResults } = require('./case-practice-templates.cjs');

function practiceStatus(record, review) {
  if (!record) return 'draft';
  if (review && review.review_version === record.version) return review.action === 'return' ? 'returned' : 'reviewed';
  if (record.submitted_at) return 'submitted';
  return review?.action === 'return' ? 'returned' : 'draft';
}
const reviewView = review => review ? { action: review.action, score: review.score, feedback: review.feedback, reviewedAt: review.reviewed_at } : null;
function validateReview(input, check) {
  check(input && ['grade', 'return'].includes(input.action), '评阅方式无效');
  check(Number.isInteger(input.version) && input.version > 0, '实训版本无效');
  const feedback = typeof input.feedback === 'string' ? input.feedback.trim() : '';
  check(feedback.length > 0 && feedback.length <= 2000, '请填写1～2000字的评阅反馈');
  check(input.action === 'return' ? input.score == null : Number.isInteger(input.score) && input.score >= 0 && input.score <= 100, '评分须为0～100整数，退回不计分');
  return { action: input.action, score: input.action === 'grade' ? input.score : null, feedback };
}

function register(app, { pool, route, tx, rows, one, check, text, parse, teacher, audit, excel }) {
  const base = '/local-api/ops/cases/:id/practice';
  async function getCase(db, id) {
    check(/^\d+$/.test(String(id)), '案例编号无效');
    const found = await one(db, `SELECT id,version,builtin_source_key FROM operation_case
      WHERE id=? AND builtin=1 AND published=1 AND archived=0`, [id]);
    const template = found && practiceTemplate(found.builtin_source_key);
    check(template, '该案例没有自主实训', 404);
    return { ...found, template };
  }
  const find = (db, userId, item) => one(db, `SELECT * FROM operation_case_practice
    WHERE user_id=? AND case_id=? AND case_version=?`, [userId, item.id, item.version]);
  const lastReview = (db, userId, item) => one(db, `SELECT * FROM operation_case_practice_review
    WHERE user_id=? AND case_id=? AND case_version=? ORDER BY review_version DESC LIMIT 1`, [userId, item.id, item.version]);
  async function studentCase(db, id, userId) {
    const item = await getCase(db, id);
    const prior = await one(db, 'SELECT case_version FROM operation_case_practice WHERE user_id=? AND case_id=? ORDER BY case_version DESC LIMIT 1', [userId, item.id]);
    // Resume the recorded edition rather than silently abandoning a returned or saved exercise.
    return { ...item, latestVersion: item.version, version: prior?.case_version ?? item.version };
  }
  function recordedTemplate(item, response) {
    if (item.template.kind === 'harbor') return item.template;
    const template = response && Number.isInteger(response.templateVersion)
      && practiceTemplate(item.builtin_source_key, response.templateVersion);
    check(template?.kind === 'guided', '历史实训模板不可用，请联系管理员', 409);
    return template;
  }
  function view(record, item, review, responseOverride) {
    const response = responseOverride ?? (record ? parse(record.response_json) : item.template.kind === 'harbor' ? emptyResponse() : emptyGuided(item.template));
    return {
      caseVersion: item.version, latestCaseVersion: item.latestVersion ?? item.version, template: publicTemplate(recordedTemplate(item, response)),
      version: record?.version ?? 0, response, status: practiceStatus(record, review), review: reviewView(review),
      updatedAt: record?.updated_at ?? null, submittedAt: record?.submitted_at ?? null,
    };
  }
  const student = user => check(user.role === 'student', '请从学生端操作自主实训', 403);

  app.get(base, route(async (req, res) => {
    student(req.localUser);
    const item = await studentCase(pool, req.params.id, req.localUser.id);
    const [record, review] = await Promise.all([find(pool, req.localUser.id, item), lastReview(pool, req.localUser.id, item)]);
    res.json(view(record, item, review));
  }));

  app.put(base, route(async (req, res) => {
    student(req.localUser);
    const { version, caseVersion, submit, response: input } = req.body || {};
    check(typeof submit === 'boolean' && Number.isInteger(version) && version >= 0, '保存方式或版本无效');
    const result = await tx(async db => {
      const userId = req.localUser.id;
      await one(db, 'SELECT id FROM teaching_user WHERE id=? FOR UPDATE', [userId]);
      const item = await studentCase(db, req.params.id, userId);
      check(caseVersion === item.version, '案例已更新，请重新打开实训', 409);
      const before = await find(db, userId, item), review = await lastReview(db, userId, item);
      // Match the originally saved template on every edit/retry, including after return.
      const template = before ? recordedTemplate(item, parse(before.response_json)) : item.template;
      if (template.kind === 'guided') check(input?.templateVersion === template.version, '实训模板版本不一致，请重新打开', 409);
      const response = template.kind === 'harbor' ? normalize(input, check, text) : normalizeGuided(template, input, check);
      const status = practiceStatus(before, review);
      const unchanged = before && JSON.stringify(parse(before.response_json)) === JSON.stringify(response);
      if (unchanged && Boolean(before.submitted_at) === submit && status !== 'returned') return view(before, item, review);
      check(status === 'draft' || status === 'returned', '实训已经提交，请重新打开查看', 409);
      // Allow retrying the same returned draft when its earlier save receipt was lost.
      if (unchanged && !submit && !before.submitted_at) return view(before, item, review);
      check(version === (before?.version ?? 0), '草稿已在其他窗口更新，请重新打开实训', 409);
      if (submit) {
        const missing = template.kind === 'harbor' ? missingItems(response) : missingGuided(template, response);
        check(!missing.length, `请先${missing.join('、')}`);
      }
      // A returned record becomes editable; the original reviewed submission remains in review history.
      await rows(db, `INSERT INTO operation_case_practice(user_id,case_id,case_version,response_json,submitted_at)
        VALUES(?,?,?,?,IF(?,UTC_TIMESTAMP(),NULL)) ON DUPLICATE KEY UPDATE
        response_json=VALUES(response_json),submitted_at=VALUES(submitted_at),version=version+1`,
      [userId, item.id, item.version, JSON.stringify(response), submit]);
      return view(await find(db, userId, item), item, review);
    });
    res.json(result);
  }));

  async function submissions(item) {
    const completed = await rows(pool, `SELECT p.*,u.display_name,u.username,
      r.review_version,r.action,r.score,r.feedback,r.reviewed_at,r.submitted_response_json
      FROM operation_case_practice p JOIN teaching_user u ON u.id=p.user_id
      LEFT JOIN operation_case_practice_review r ON r.user_id=p.user_id AND r.case_id=p.case_id AND r.case_version=p.case_version
        AND r.review_version=(SELECT MAX(q.review_version) FROM operation_case_practice_review q
          WHERE q.user_id=p.user_id AND q.case_id=p.case_id AND q.case_version=p.case_version)
      WHERE p.case_id=? AND (p.submitted_at IS NOT NULL OR r.action='return')
      ORDER BY p.submitted_at DESC,p.user_id,p.case_version`, [item.id]);
    return completed.map(record => {
      const review = record.review_version != null ? record : null;
      // Never reveal a student's unsubmitted amendments to a teacher, including via export.
      const response = !record.submitted_at && review ? parse(review.submitted_response_json) : parse(record.response_json);
      const snapshot = view(record, { ...item, latestVersion: item.version, version: record.case_version }, review, response);
      return { ...snapshot, objectiveResults: objectiveResults(recordedTemplate(item, response), response),
        userId: record.user_id, displayName: record.display_name, username: record.username };
    });
  }
  app.get(`${base}/submissions`, route(async (req, res) => {
    teacher(req.localUser);
    const item = await getCase(pool, req.params.id);
    const list = await submissions(item);
    if (req.query.format === 'xlsx') {
      const labels = { submitted: '待评阅', returned: '已退回', reviewed: '已评分' };
      const fields = [['username','学生账号',20],['displayName','姓名',20],['caseVersion','案例版本',14],['status','实训状态',14],['score','评分',12],['feedback','评阅反馈',70],['templateVersion','实训模板版本',16],['mapReference','地理参照',24],['mapReason','地理证据分析',70]];
      return excel(res, 'case-practice-' + item.id, fields.map(([key,header,width])=>({key,header,width})), list.map(row=>({
        ...row,status:labels[row.status],score:row.status==='reviewed'?row.review.score:null,feedback:row.review?.feedback??'',
        templateVersion:row.template.version,
        mapReference:row.template.questions?.find(q=>q.type==='map' && q.id==='mapReference')?.options
          .find(option=>option.id===row.response.answers?.mapReference?.[0])?.label??'',
        mapReason:row.template.kind==='guided'?row.response.answers.mapReason??'':''
      })));
    }
    res.json(list);
  }));
  app.put(`${base}/submissions/:userId/:caseVersion/review`, route(async (req, res) => {
    teacher(req.localUser);
    const input = req.body || {}, review = validateReview(input, check);
    const caseVersion = Number(req.params.caseVersion), userId = req.params.userId;
    check(Number.isSafeInteger(caseVersion) && caseVersion > 0 && typeof userId === 'string' && userId.length <= 36, '提交标识无效');
    const result = await tx(async db => {
      const item = { ...await getCase(db, req.params.id), version: caseVersion };
      check(await one(db, 'SELECT id FROM teaching_user WHERE id=? FOR UPDATE', [userId]), '学生不存在', 404);
      const before = await find(db, userId, item), prior = await lastReview(db, userId, item);
      check(before?.submitted_at, '找不到已提交的实训', 404);
      if (prior?.review_version === before.version && input.version === before.version-1 && prior.reviewer_id === req.localUser.id
        && prior.action === review.action && prior.feedback === review.feedback && prior.score === review.score) return view(before, item, prior);
      check(practiceStatus(before, prior) === 'submitted' && before.version === input.version, '提交已更新或已评阅，请刷新', 409);
      await rows(db, 'UPDATE operation_case_practice SET version=version+1 WHERE user_id=? AND case_id=? AND case_version=?',
        [userId,item.id,caseVersion]);
      await rows(db, `INSERT INTO operation_case_practice_review(user_id,case_id,case_version,review_version,reviewer_id,action,score,feedback,submitted_response_json)
        VALUES(?,?,?,?,?,?,?,?,?)`, [userId,item.id,caseVersion,before.version+1,req.localUser.id,review.action,review.score,review.feedback,before.response_json]);
      await audit(db, req.localUser, 'case.practice.'+review.action, String(item.id), { userId, caseVersion, version:before.version+1, score:review.score });
      return view(await find(db,userId,item),item,await lastReview(db,userId,item));
    });
    res.json(result);
  }));
}

module.exports = { register, practiceStatus, validateReview };
