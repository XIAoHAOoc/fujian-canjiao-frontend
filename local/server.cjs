const express = require('express');
const mysql = require('mysql2/promise');
const jwt = require('jsonwebtoken');
const { randomUUID, randomBytes, scrypt: scryptCallback, timingSafeEqual } = require('crypto');
const { promisify } = require('util');
const fs = require('fs');
const path = require('path');
const scrypt = promisify(scryptCallback);
const configuredPools = new WeakSet();
const {filterCourseReport,reportStates}=require('./course-report.cjs');
const confirmation=require('./course-confirmation.cjs');
function configurePool(pool) {
  if (configuredPools.has(pool)) return;
  configuredPools.add(pool);
  // mysql2's timezone option controls JS encoding only; SQL timestamps need a session zone too.
  pool.on('connection', connection => connection.query("SET time_zone = '+00:00'"));
}
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const check = (condition, message, status = 400) => { if (!condition) throw new HttpError(status, message); };
const text = (value, name, max = 200, optional = false) => {
  check(typeof value === 'string' || (optional && value == null), `${name}格式不正确`);
  const result = (value || '').trim();
  check((optional || result.length > 0) && result.length <= max, `${name}长度应为${optional ? '0' : '1'}～${max}个字符`);
  return result;
};
const passwordValue = value => { check(typeof value === 'string' && value.length > 0 && value.length <= 128, '密码格式不正确'); return value; };
const rows = async (db, sql, values = []) => (await db.execute(sql, values))[0];
const one = async (db, sql, values = []) => (await rows(db, sql, values))[0];
const parse = value => typeof value === 'string' ? JSON.parse(value) : value;
const teacher = user => check(user.role !== 'student', '需要教师权限', 403);
const admin = user => check(user.role === 'admin', '需要管理员权限', 403);
const owner = (user, course) => { teacher(user); check(course.owner_id === user.id || user.role === 'admin', '无权管理其他教师的课程', 403); };
const publicUser = u => ({ id: u.id, username: u.username, displayName: u.display_name, role: u.role, active: !!u.active });
const tasks = definition => definition.stages.flatMap((stage, stageIndex) => stage.questions.map(q => ({ ...q, stageIndex })));
const eligible = (member, question) => !question.role || parse(member.roles_json).includes(question.role);
const requiredRoles = definition => [...new Set(tasks(definition).map(q => q.role).filter(Boolean))];
const audit = (db, user, action, subject, detail = {}) => rows(db,
  'INSERT INTO teaching_audit(actor_id,action,subject_id,detail) VALUES(?,?,?,?)', [user.id, action, subject, JSON.stringify(detail)]);
async function hashPassword(password) {
  check(typeof password === 'string' && password.length >= 10 && password.length <= 128, '密码须为10～128个字符');
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}
async function verifyPassword(password, hash) {
  const [salt, stored] = hash.split(':');
  const actual = await scrypt(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(stored, 'hex'));
}
function validateDefinition(input) {
  check(input && typeof input === 'object' && !Array.isArray(input), '请提供教学案例配置');
  const name = text(input.name, '案例名称');
  check(Array.isArray(input.stages) && input.stages.length >= 1 && input.stages.length <= 20, '请配置1～20个教学环节');
  let count = 0;
  const stages = input.stages.map(stage => {
    check(stage && Array.isArray(stage.questions) && stage.questions.length >= 1 && stage.questions.length <= 50, '每个环节须有1～50道题目');
    const questions = stage.questions.map(q => {
      check(q && ['single', 'multiple', 'sort', 'text'].includes(q.type), '题型不受支持');
      const maxScoreCents = Math.round(Number(q.points) * 100);
      check(typeof q.points === 'number' && Number.isFinite(maxScoreCents) && maxScoreCents >= 1 && maxScoreCents <= 100000 && Math.abs(q.points * 100 - maxScoreCents) < 0.00001, '每题分值须为0.01～1000分，最多两位小数');
      let options = [], correct = [];
      if (q.type !== 'text') {
        check(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 20, '选择或排序题须有2～20个选项');
        options = q.options.map(o => ({ id: text(o.id, '选项标识', 20), label: text(o.label, '选项内容', 1000) }));
        check(new Set(options.map(o => o.id)).size === options.length, '选项标识不能重复');
        check(Array.isArray(q.correct) && q.correct.length > 0 && q.correct.every(id => options.some(o => o.id === id)), '标准答案须从选项中选择');
        correct = [...q.correct];
        check(new Set(correct).size === correct.length, '标准答案不能重复');
        check(q.type !== 'single' || correct.length === 1, '单选题只能有一个标准答案');
        check(q.type !== 'sort' || correct.length === options.length, '排序题须配置所有选项的正确顺序');
      }
      check(!q.image||require('./media.cjs').pattern.test(q.image),'题目图片须选择本地上传素材');
      count++;
      return { id: randomUUID(), prompt: text(q.prompt, '题目', 4000), type: q.type,
        role: text(q.role, '承担角色', 100, true), maxScoreCents, options, correct,
        image:q.image?text(q.image,'题目图片',100):'',rubric: text(q.rubric, '评分标准', 4000, q.type !== 'text'),explanation:text(q.explanation,'提交后教学解析',6000,true),source:text(q.source,'题目来源',1000,true) };
    });
    return { id: randomUUID(), title: text(stage.title, '环节名称'), description: text(stage.description, '环节说明', 6000, true), questions };
  });
  check(count <= 200, '一个案例最多200道题目');
  return { name, description: text(input.description, '案例描述', 6000, true), stages };
}
function validateAnswer(q, answer) {
  if (q.type === 'text') return text(answer, '作答内容', 10000);
  check(Array.isArray(answer) && answer.length > 0 && answer.length <= q.options.length, '请选择答案');
  check(answer.every(id => typeof id === 'string' && q.options.some(o => o.id === id)), '答案包含无效选项');
  check(new Set(answer).size === answer.length, '答案不能重复');
  check(q.type !== 'single' || answer.length === 1, '单选题只能选择一项');
  check(q.type !== 'sort' || answer.length === q.options.length, '排序题须提交所有选项');
  return q.type === 'multiple' ? [...answer].sort() : [...answer];
}
function scoreQuestion(q, answer) {
  if (q.type === 'text') return null;
  const expected = q.type === 'multiple' ? [...q.correct].sort() : q.correct;
  return JSON.stringify(expected) === JSON.stringify(answer) ? q.maxScoreCents : 0;
}
async function initializeSchema(pool, config) {
  configurePool(pool);
  for (const filename of ['schema.sql', 'operations.sql', 'lessons.sql', 'manual.sql','map-editing.sql','case-authoring.sql','organization.sql','access.sql','event-flows.sql','instructions.sql','course-feedback.sql','media.sql','equipment-video.sql','template-drafts.sql','course-confirmation.sql','course-management.sql','teaching-diffusion.sql']) {
    const sql = fs.readFileSync(path.join(__dirname, filename), 'utf8');
    for (const statement of sql.split(';').map(s => s.trim()).filter(Boolean)) await pool.query(statement);
  }
  if (!(await one(pool, 'SELECT id FROM teaching_user LIMIT 1'))) {
    check(config.adminPassword, '首次启动需要管理员密码');
    await rows(pool, 'INSERT INTO teaching_user(id,username,display_name,password_hash,role) VALUES(?,?,?,?,?)',
      [randomUUID(), 'admin', '本地管理员', await hashPassword(config.adminPassword), 'admin']);
  }
  await require('./case-authoring.cjs').initialize(pool,require('./cases.cjs').library);
}
function createApp(pool, config) {
  configurePool(pool);
  check(typeof config.jwtSecret === 'string' && config.jwtSecret.length >= 32, '登录签名密钥须至少32个字符');
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin && !config.origins.includes(origin)) return res.status(403).json({ message: '请求来源不受支持' });
    if (origin) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
      return res.sendStatus(204);
    }
    next();
  });
  const route = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
  const tx = async (fn, { readCommitted = false } = {}) => {
    const db = await pool.getConnection();
    try {
      if (readCommitted) await db.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
      await db.beginTransaction();
      const value = await fn(db);
      await db.commit();
      return value;
    }
    catch (e) { await db.rollback(); throw e; } finally { db.release(); }
  };
  const course = async (db, id, user, lock = false) => {
    const c = await one(db, `SELECT * FROM teaching_course WHERE id=?${lock ? ' FOR UPDATE' : ''}`, [id]);
    check(c, '课程不存在', 404);
    if (user.role === 'student') check(await one(db, 'SELECT user_id FROM teaching_member WHERE course_id=? AND user_id=?', [id, user.id]), '未被分配到此课程', 403);
    else owner(user, c);
    check(!c.archived,'课程已移入回收站，请联系任课教师恢复',409);
    c.definition = parse(c.snapshot);
    return c;
  };
  const members = (db, id) => rows(db, 'SELECT m.*,u.display_name,u.username,g.name AS group_name FROM teaching_member m JOIN teaching_user u ON u.id=m.user_id JOIN teaching_group g ON g.id=m.group_id WHERE m.course_id=? ORDER BY g.name,u.username', [id]);
  const submissions = (db, id) => rows(db, 'SELECT * FROM teaching_submission WHERE course_id=?', [id]);
  const progress = (c, ms, ss) => {
    const questions = tasks(c.definition).filter(q => q.stageIndex === c.stage_index);
    const required = ms.flatMap(m => questions.filter(q => eligible(m, q)).map(q => ({ userId: m.user_id, questionId: q.id })));
    const found = required.map(r => ss.find(s => s.user_id === r.userId && s.question_id === r.questionId));
    return { expected: required.length, submitted: found.filter(Boolean).length,
      graded: found.filter(s => s && s.score_cents !== null).length,
      ready: confirmation.released(c) && required.length > 0 && found.every(s => s && s.score_cents !== null) };
  };
  const loginAttempts = new Map();
  app.get('/local-api/health', route(async (_req, res) => { await pool.query('SELECT 1'); res.json({ status: 'ok', service: 'fjcj-teaching', instance: config.instanceId }); }));
  app.post('/local-api/login', route(async (req, res) => {
    const username = text(req.body.username, '用户名', 64);
    const password = passwordValue(req.body.password);
    check(req.body.audience===undefined||['teacher','student'].includes(req.body.audience),'请选择教师端或学生端',400);
    const key = `${req.ip}:${username}`;
    const attempt = loginAttempts.get(key);
    check(!attempt || attempt.until < Date.now() || attempt.count < 8, '登录失败次数过多，请15分钟后重试', 429);
    const user = await one(pool, 'SELECT * FROM teaching_user WHERE username=?', [username]);
    const valid = await verifyPassword(password, user?.password_hash || `${'0'.repeat(32)}:${'0'.repeat(128)}`);
    if (!user || !user.active || !valid) {
      const count = attempt && attempt.until > Date.now() ? attempt.count + 1 : 1;
      loginAttempts.set(key, { count, until: Date.now() + 15 * 60000 });
      if (loginAttempts.size > 10000) for (const [k, v] of loginAttempts) if (v.until < Date.now()) loginAttempts.delete(k);
      throw new HttpError(401, '用户名或密码不正确');
    }
    check(require('./login-audience.cjs').loginAudienceAllowed(user.role,req.body.audience),user.role==='student'?'这是学生账号，请使用学生端登录':'这是教师或管理员账号，请使用教师端登录',403);
    loginAttempts.delete(key);
    const session = randomUUID();
    await rows(pool, 'DELETE FROM teaching_session WHERE expires_at<UTC_TIMESTAMP()');
    await rows(pool, 'INSERT INTO teaching_session(id,user_id,expires_at) VALUES(?,?,?)', [session, user.id, new Date(Date.now() + 8 * 3600000)]);
    const token = jwt.sign({ sub: user.id, jti: session }, config.jwtSecret, { expiresIn: '8h', issuer: 'fjcj-local', audience: 'teaching', algorithm: 'HS256' });
    await audit(pool, user, 'login', user.id);
    res.json({ token, user: {...publicUser(user),access:await require('./access.cjs').access(pool,user,app)} });
  }));
  app.use('/local-api', (req, res, next) => {
    const bearer = req.get('authorization') || '';
    Promise.resolve().then(async () => {
      check(bearer.startsWith('Bearer '), '请先登录', 401);
      let claims;
      try { claims = jwt.verify(bearer.slice(7), config.jwtSecret, { algorithms: ['HS256'], issuer: 'fjcj-local', audience: 'teaching' }); }
      catch { throw new HttpError(401, '登录已失效，请重新登录'); }
      const user = await one(pool, 'SELECT u.* FROM teaching_session s JOIN teaching_user u ON u.id=s.user_id WHERE s.id=? AND s.user_id=? AND s.expires_at>UTC_TIMESTAMP() AND u.active=1', [claims.jti, claims.sub]);
      check(user, '登录已失效，请重新登录', 401);
      req.localUser = user; req.localSession = claims.jti;
      req.localAccess=await require('./access.cjs').access(pool,user,app);require('./access.cjs').enforce(req,check);next();
    }).catch(next);
  });
  app.get('/local-api/me', route(async (req, res) => res.json({...publicUser(req.localUser),access:req.localAccess})));
  app.post('/local-api/logout', route(async (req, res) => { await rows(pool, 'DELETE FROM teaching_session WHERE id=?', [req.localSession]); res.json({ message: '已退出登录' }); }));
  app.get('/local-api/users', route(async (req, res) => {
    teacher(req.localUser);
    res.json((await rows(pool, `SELECT * FROM teaching_user${req.localUser.role === 'admin' ? '' : " WHERE role='student' AND active=1"} ORDER BY created_at,username`)).map(publicUser));
  }));
  app.post('/local-api/users', route(async (req, res) => {
    admin(req.localUser);
    const username = text(req.body.username, '用户名', 64);
    check(/^[a-zA-Z0-9_.-]{3,64}$/.test(username), '用户名须为3～64位字母、数字、点、横线或下划线');
    check(['teacher', 'student'].includes(req.body.role), '请选择教师或学生');
    const id = randomUUID(), name = text(req.body.displayName, '姓名', 100), hash = await hashPassword(req.body.password);
    await tx(async db => {
      check(!(await one(db, 'SELECT id FROM teaching_user WHERE username=?', [username])), '用户名已存在', 409);
      await rows(db, 'INSERT INTO teaching_user(id,username,display_name,password_hash,role) VALUES(?,?,?,?,?)', [id, username, name, hash, req.body.role]);
      await audit(db, req.localUser, 'user.create', id, { username, role: req.body.role });
    });
    res.status(201).json({ id });
  }));
  app.post('/local-api/password', route(async (req, res) => {
    const user = req.localUser;
    check(await verifyPassword(passwordValue(req.body.oldPassword), user.password_hash), '原密码不正确', 403);
    const hash = await hashPassword(req.body.newPassword);
    await tx(async db => { await rows(db, 'UPDATE teaching_user SET password_hash=? WHERE id=?', [hash, user.id]); await rows(db, 'DELETE FROM teaching_session WHERE user_id=?', [user.id]); await audit(db, user, 'password.change', user.id); });
    res.json({ message: '密码已修改，请重新登录' });
  }));
  app.get('/local-api/templates', route(async (req, res) => {
    teacher(req.localUser);
    const list = await rows(pool, `SELECT * FROM teaching_template${req.localUser.role === 'admin' ? '' : ' WHERE owner_id=?'} ORDER BY created_at DESC`, req.localUser.role === 'admin' ? [] : [req.localUser.id]);
    res.json(list.map(t => ({ id: t.id, version: t.version, ownerId: t.owner_id, definition: parse(t.definition) })));
  }));
  app.post('/local-api/templates', route(async (req, res) => {
    teacher(req.localUser);
    const definition = validateDefinition(req.body), id = randomUUID();
    await tx(async db => { await require('./media.cjs').validateReferences(db,definition,{...req.localUser,access:req.localAccess},check);await rows(db, 'INSERT INTO teaching_template(id,owner_id,name,definition) VALUES(?,?,?,?)', [id, req.localUser.id, definition.name, JSON.stringify(definition)]); await audit(db, req.localUser, 'template.create', id); });
    res.status(201).json({ id });
  }));
  app.put('/local-api/templates/:id', route(async (req, res) => {
    teacher(req.localUser); const definition = validateDefinition(req.body);
    await tx(async db => {
      await require('./media.cjs').validateReferences(db,definition,{...req.localUser,access:req.localAccess},check);
      const t = await one(db, 'SELECT * FROM teaching_template WHERE id=? FOR UPDATE', [req.params.id]);
      check(t, '案例不存在', 404); owner(req.localUser, t); check(t.version === req.body.version, '案例已更新，请刷新后重试', 409);
      await rows(db, 'UPDATE teaching_template SET name=?,definition=?,version=version+1 WHERE id=?', [definition.name, JSON.stringify(definition), t.id]);
      await audit(db, req.localUser, 'template.update', t.id, { version: t.version + 1 });
    }); res.json({ message: '案例已更新，已有课程保留原版本' });
  }));
  // Course workflows are retired. Keep the database tables for historical
  // records, but prevent new reads or writes through the application API.
  app.use('/local-api/courses', route(async () => { check(false, '课程功能已下线', 410); }));
  require('./course-management.cjs').register(app,{pool,route,tx,rows,one,check,text,parse,teacher,owner,audit});
  app.post('/local-api/courses', route(async (req, res) => {
    teacher(req.localUser); check(req.localUser.role === 'admin', '教师端课程创建功能已关闭', 403); const name = text(req.body.name, '课程名称'), className = text(req.body.className, '班级', 100), id = randomUUID();
    const confirmationMode=req.body.confirmationMode??'none';check(['none','required'].includes(confirmationMode),'请选择课前任务确认方式');
    await tx(async db => {
      const t = await one(db, 'SELECT * FROM teaching_template WHERE id=?', [text(req.body.templateId, '案例', 36)]);
      check(t, '案例不存在', 404); owner(req.localUser, t);
      await rows(db, 'INSERT INTO teaching_course(id,owner_id,template_id,name,class_name,snapshot,confirmation_mode) VALUES(?,?,?,?,?,?,?)', [id, req.localUser.id, t.id, name, className, t.definition,confirmationMode]);
      await audit(db, req.localUser, 'course.create', id, { templateId: t.id, templateVersion: t.version,confirmationMode });
    }); res.status(201).json({ id });
  }));
  app.get('/local-api/courses/:id', route(async (req, res) => {
    const result = await tx(async db => {
      const c = await course(db, req.params.id, req.localUser, true);
      let ms = await members(db, c.id), ss = await submissions(db, c.id);
      const p = progress(c, ms, ss);
      const confirmationState=await confirmation.summary(db,c,ms,req.localUser,rows);
      let instructions=await rows(db,'SELECT i.*,u.display_name AS actorName FROM teaching_instruction i JOIN teaching_user u ON u.id=i.actor_id WHERE i.course_id=? ORDER BY i.created_at,i.id',[c.id]);
      const groups = await rows(db, 'SELECT * FROM teaching_group WHERE course_id=? ORDER BY name', [c.id]);
      if (req.localUser.role === 'student') {
        instructions=instructions.filter(i=>i.user_id===req.localUser.id);
        const self = ms.find(m => m.user_id === req.localUser.id);
        const instructedQuestions = new Set(instructions.map(i => i.question_id));
        ss = ss.filter(s => s.user_id === req.localUser.id);
        const ownSubmissions = new Map(ss.map(s => [s.question_id, s]));
        c.definition.stages.forEach((stage, index) => {
          const opened = c.status === 'completed' || (c.status === 'running' && confirmation.released(c) && (!confirmation.required(c)||confirmationState.people[0]?.confirmed) && index <= c.stage_index);
          const assigned = opened ? stage.questions.filter(q => eligible(self, q)) : [];
          const packages = new Map();
          stage.questions = assigned.filter(q => {
            const role = q.role || '';
            const summary = packages.get(role) || { role, expected: 0, opened: 0, submitted: 0 };
            const available = c.dispatch_mode !== 'instruction' || instructedQuestions.has(q.id);
            summary.expected++;
            if (available) summary.opened++;
            if (ownSubmissions.has(q.id)) summary.submitted++;
            packages.set(role, summary);
            return available;
          });
          stage.taskPackages = [...packages.values()];
          stage.questions.forEach(q => {
            const released=c.status==='completed'||(c.feedback_mode==='after_submit'&&ownSubmissions.has(q.id));
            if(!released){delete q.correct;delete q.explanation;}
          });
        });
        ms = ms.filter(m => m.group_id === self.group_id);
      }
      return { id: c.id, name: c.name, className: c.class_name, status: c.status, stageIndex: c.stage_index, definition: c.definition, progress: p, confirmation:confirmationState, dispatchMode:c.dispatch_mode,dispatchVersion:c.dispatch_version,feedbackMode:c.feedback_mode,feedbackVersion:c.feedback_version,instructions:instructions.map(i=>({id:i.id,questionId:i.question_id,userId:i.user_id,stageIndex:i.stage_index,note:i.note,actorName:i.actorName,createdAt:i.created_at})),organizationMode:c.organization_mode, organizationVersion:c.organization_version,
        requiredRoles: requiredRoles(parse(c.snapshot)),
        groups: groups.filter(g => req.localUser.role !== 'student' || ms.some(m => m.group_id === g.id)).map(g => ({ id: g.id, name: g.name, kind:g.node_kind, duties:parse(g.duties_json), members: ms.filter(m => m.group_id === g.id).map(m => ({ userId: m.user_id, displayName: m.display_name, username: m.username, roles: parse(m.roles_json) })) })),
        submissions: ss.map(s => ({ id: s.id, userId: s.user_id, questionId: s.question_id, stageIndex: s.stage_index, answer: parse(s.answer_json), score: s.score_cents === null ? null : s.score_cents / 100, feedback: s.feedback, submittedAt: s.created_at })) };
    }); res.json(result);
  }));
  app.put('/local-api/courses/:id/feedback-mode',route(async(req,res)=>{
    await tx(async db=>{
      const c=await course(db,req.params.id,req.localUser,true);owner(req.localUser,c);
      check(c.status==='draft','开课后不能切换解析开放方式',409);
      check(Number.isInteger(req.body.version)&&req.body.version===c.feedback_version,'解析开放设置已变化，请刷新',409);
      check(['after_course','after_submit'].includes(req.body.mode),'请选择解析开放方式');
      await rows(db,'UPDATE teaching_course SET feedback_mode=?,feedback_version=feedback_version+1 WHERE id=?',[req.body.mode,c.id]);
      await audit(db,req.localUser,'course.feedback-mode',c.id,{mode:req.body.mode});
    });res.json({message:'解析开放方式已保存'});
  }));
  app.put('/local-api/courses/:id/groups', route(async (req, res) => {
    await tx(async db => {
      const c = await course(db, req.params.id, req.localUser, true); owner(req.localUser, c);
      check(c.status === 'draft', '开课后不能调整分组', 409);
      if(req.body.version!=null)check(req.body.version===c.organization_version,'组织体系已在其他页面修改，请刷新后重试',409);
      check(c.organization_mode!=='collaborative'||req.body.switchToParallel===true,'当前为组织协作模式；请在组织图维护，或明确切换为分组重复实训',409);
      check(Array.isArray(req.body.groups) && req.body.groups.length >= 1 && req.body.groups.length <= 50, '请配置1～50个小组');
      const seen = new Set(), names = new Set(), roles = requiredRoles(c.definition);
      const groups = [];
      for (const g of req.body.groups) {
        const name = text(g.name, '组名', 100); check(!names.has(name), '组名不能重复'); names.add(name);
        check(Array.isArray(g.members) && g.members.length > 0 && g.members.length <= 100, '每组须有1～100名学生');
        const group = { id: randomUUID(), name, members: [] };
        for (const m of g.members) {
          const userId = text(m.userId, '学生', 36); check(!seen.has(userId), '同一学生在一门课程中只能属于一个小组'); seen.add(userId);
          const u = await one(db, "SELECT id FROM teaching_user WHERE id=? AND role='student' AND active=1", [userId]); check(u, '只能分配有效学生账号');
          check(Array.isArray(m.roles) && m.roles.every(r => roles.includes(r)), '角色须来自教学案例');
          const uniqueRoles = [...new Set(m.roles)];
          check(tasks(c.definition).some(q => !q.role || uniqueRoles.includes(q.role)), '学生至少应承担一项教学任务');
          group.members.push({ userId, roles: uniqueRoles });
        }
        groups.push(group);
      }
      await rows(db, 'DELETE FROM teaching_group WHERE course_id=?', [c.id]);
      for (const g of groups) {
        await rows(db, 'INSERT INTO teaching_group(id,course_id,name) VALUES(?,?,?)', [g.id, c.id, g.name]);
        for (const m of g.members) await rows(db, 'INSERT INTO teaching_member(course_id,group_id,user_id,roles_json) VALUES(?,?,?,?)', [c.id, g.id, m.userId, JSON.stringify(m.roles)]);
      }
      await audit(db, req.localUser, 'course.groups', c.id, { groups: groups.length, students: seen.size });
      await rows(db,"UPDATE teaching_course SET organization_mode='parallel',organization_version=organization_version+1 WHERE id=?",[c.id]);
    }); res.json({ message: '分组已保存' });
  }));
  app.post('/local-api/courses/:id/start', route(async (req, res) => {
    await tx(async db => {
      const c = await course(db, req.params.id, req.localUser, true); owner(req.localUser, c); check(c.status === 'draft', '只有待开课课程可以启动', 409);
      const gs = await rows(db, 'SELECT id,name FROM teaching_group WHERE course_id=?', [c.id]), ms = await members(db, c.id);
      check(gs.length > 0 && ms.length > 0, '请先分组并分配学生');
      for (const g of gs) check(ms.some(m=>m.group_id===g.id),`${g.name}尚未分配学生`);
      for (const g of c.organization_mode==='collaborative'?[{name:'组织体系'}]:gs) for (const role of requiredRoles(c.definition)) check(ms.some(m => (c.organization_mode==='collaborative'||m.group_id === g.id) && parse(m.roles_json).includes(role)), `${g.name}尚未分配“${role}”角色`);
      await rows(db, "UPDATE teaching_course SET status='running',stage_index=0,started_at=UTC_TIMESTAMP() WHERE id=?", [c.id]);
      await audit(db, req.localUser, 'course.start', c.id);
    }); res.json({ message: '课程已开始' });
  }));
  app.post('/local-api/courses/:id/answers', route(async (req, res) => {
    check(req.localUser.role === 'student', '只有学生可以提交作答', 403);
    const result = await tx(async db => {
      const c = await course(db, req.params.id, req.localUser, true); check(c.status === 'running', '课程当前不能作答', 409);
      const member = await one(db, 'SELECT * FROM teaching_member WHERE course_id=? AND user_id=?', [c.id, req.localUser.id]);
      check(confirmation.released(c),'请先确认职责，等待教师开放第一环节',409);
      if(confirmation.required(c))check(await one(db,'SELECT id FROM teaching_course_confirmation WHERE course_id=? AND user_id=?',[c.id,req.localUser.id]),'请先由本人确认职责与任务',409);
      const q = c.definition.stages[c.stage_index].questions.find(q => q.id === req.body.questionId);
      check(q && eligible(member, q), '题目尚未开放或未分配给你', 403);
      if(c.dispatch_mode==='instruction')check(await one(db,'SELECT id FROM teaching_instruction WHERE course_id=? AND user_id=? AND question_id=?',[c.id,req.localUser.id,q.id]),'教师尚未向你下达此题指令',403);
      const answer = validateAnswer(q, req.body.answer), encoded = JSON.stringify(answer);
      const existing = await one(db, 'SELECT * FROM teaching_submission WHERE course_id=? AND user_id=? AND question_id=?', [c.id, req.localUser.id, q.id]);
      if (existing) { check(existing.answer_json === encoded, '答案已提交，不能修改', 409); return { id: existing.id }; }
      const id = randomUUID(), score = scoreQuestion(q, answer);
      await rows(db, 'INSERT INTO teaching_submission(id,course_id,user_id,question_id,stage_index,answer_json,score_cents,feedback,graded_at) VALUES(?,?,?,?,?,?,?,?,?)', [id, c.id, req.localUser.id, q.id, c.stage_index, encoded, score, score === null ? null : '按教师配置的标准答案自动评分', score === null ? null : new Date()]);
      await audit(db, req.localUser, 'answer.submit', c.id, { questionId: q.id }); return { id };
    }); res.json(result);
  }));
  app.post('/local-api/courses/:id/grades', route(async (req, res) => {
    await tx(async db => {
      const c = await course(db, req.params.id, req.localUser, true); owner(req.localUser, c); check(c.status === 'running', '课程当前不能评分', 409);
      const s = await one(db, 'SELECT * FROM teaching_submission WHERE id=? AND course_id=?', [text(req.body.submissionId, '作答记录', 36), c.id]); check(s, '作答记录不存在', 404);
      check(s.stage_index === c.stage_index, '已结束环节的评分不能修改', 409);
      const q = c.definition.stages[c.stage_index].questions.find(q => q.id === s.question_id);
      check(q.type === 'text', '选择题和排序题按标准答案自动评分');
      const score = Number(req.body.score), cents = Math.round(score * 100);
      check(typeof req.body.score === 'number' && Number.isFinite(score) && cents >= 0 && cents <= q.maxScoreCents && Math.abs(score * 100 - cents) < 0.00001, `评分须为0～${q.maxScoreCents / 100}分，最多两位小数`);
      const feedback = text(req.body.feedback, '评分评语', 2000);
      await rows(db, 'UPDATE teaching_submission SET score_cents=?,feedback=?,graded_by=?,graded_at=UTC_TIMESTAMP() WHERE id=?', [cents, feedback, req.localUser.id, s.id]);
      await audit(db, req.localUser, 'answer.grade', c.id, { submissionId: s.id, score, feedback });
    }); res.json({ message: '评分已保存' });
  }));
  app.post('/local-api/courses/:id/advance', route(async (req, res) => {
    const result = await tx(async db => {
      const c = await course(db, req.params.id, req.localUser, true); owner(req.localUser, c); check(c.status === 'running', '课程不在进行中', 409);
      check(Number.isInteger(req.body.stageIndex) && req.body.stageIndex === c.stage_index, '环节已经变化，请刷新后重试', 409);
      const p = progress(c, await members(db, c.id), await submissions(db, c.id));
      check(p.ready, '当前环节尚有未提交或未评分的任务', 409);
      const last = c.stage_index === c.definition.stages.length - 1;
      if (last) await rows(db, "UPDATE teaching_course SET status='completed',completed_at=UTC_TIMESTAMP() WHERE id=?", [c.id]);
      else await rows(db, 'UPDATE teaching_course SET stage_index=stage_index+1 WHERE id=?', [c.id]);
      await audit(db, req.localUser, last ? 'course.complete' : 'course.advance', c.id, { stageIndex: c.stage_index });
      return { message: last ? '课程已完成' : '已进入下一环节', completed: last };
    }); res.json(result);
  }));
  const report = async (db, id, user, query={}) => {
    const filters={};
    for(const key of ['group','role','userId','search','state']){
      if(query[key]!=null)filters[key]=text(query[key],'成绩筛选条件',200,true);
    }
    check(!filters.state||reportStates.includes(filters.state),'成绩完成状态无效');
    const c = await course(db, id, user, true); let ms = await members(db, c.id); const ss = await submissions(db, c.id);
    if (user.role === 'student') ms = ms.filter(m => m.user_id === user.id);
    const data=ms.map(m => {
      const qs = tasks(c.definition).filter(q => eligible(m, q));
      const answers = qs.map(q => ss.find(s => s.user_id === m.user_id && s.question_id === q.id));
      const maximum = qs.reduce((sum, q) => sum + q.maxScoreCents, 0);
      const earned = answers.reduce((sum, s) => sum + (s?.score_cents || 0), 0);
      const pending = answers.filter(s => !s || s.score_cents === null).length;
      return { userId: m.user_id, name: m.display_name, username: m.username, groupName: m.group_name, roles: parse(m.roles_json),
        expected: qs.length, submitted: answers.filter(Boolean).length, pending, score: earned / 100, maximum: maximum / 100,
        percentage: pending ? null : Math.round(earned / maximum * 10000) / 100, completed: c.status === 'completed' };
    });
    return filterCourseReport(data,filters);
  };
  app.get('/local-api/courses/:id/report', route(async (req, res) => res.json(await tx(db => report(db, req.params.id, req.localUser,req.query)))));
  app.get('/local-api/courses/:id/report.xlsx', route(async (req, res) => {
    const data = await tx(db => report(db, req.params.id, req.localUser,req.query));
    const ExcelJS = require('exceljs'); const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet('课程成绩');
    sheet.columns = [{ header: '姓名', key: 'name', width: 18 }, { header: '账号', key: 'username', width: 20 }, { header: '小组', key: 'groupName', width: 20 }, { header: '角色', key: 'roleText', width: 30 }, { header: '已交题数', key: 'submitted', width: 14 }, { header: '应交题数', key: 'expected', width: 14 }, { header: '待完成评分', key: 'pending', width: 16 }, { header: '得分', key: 'score', width: 14 }, { header: '满分', key: 'maximum', width: 14 }, { header: '百分制成绩', key: 'percentage', width: 18 }, { header: '课程完成', key: 'finished', width: 16 }];
    data.forEach(row => sheet.addRow({ ...row, roleText: row.roles.join('、'), finished: row.completed ? '是' : '否' }));
    sheet.getRow(1).font = { bold: true }; sheet.views = [{ state: 'frozen', ySplit: 1 }];
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="teaching-report.xlsx"');
    await workbook.xlsx.write(res); res.end();
  }));
  app.get('/local-api/courses/:id/audit', route(async (req, res) => {
    const result = await tx(async db => { const c = await course(db, req.params.id, req.localUser, true); owner(req.localUser, c); return rows(db, 'SELECT a.id,a.action,a.detail,a.created_at,a.actor_id AS actorId,u.username AS actorUsername,u.display_name AS actor FROM teaching_audit a JOIN teaching_user u ON u.id=a.actor_id WHERE a.subject_id=? ORDER BY a.id', [c.id]); });
    res.json(result.map(r => ({ ...r, detail: parse(r.detail) })));
  }));
  require('./access.cjs').register(app,{pool,route,tx,rows,one,check,text,admin,audit,parse});
  require('./media.cjs').register(app,{pool,config,route,tx,check,teacher,audit});
  confirmation.register(app,{route,tx,rows,one,check,course,owner,members,eligible,audit});
  require('./instructions.cjs').register(app,{pool,route,tx,rows,one,check,text,course,owner,eligible,audit});
  require('./organization.cjs').register(app,{route,tx,rows,one,check,text,parse,course,owner,requiredRoles,tasks,audit});
  require('./lessons.cjs').registerLessons(app, { pool, config, route, tx, rows, one, check, text, parse, audit, teacher, admin });
  require('./operations.cjs').registerOperations(app, { pool, config, route, tx, rows, one, check, text, parse, audit, teacher, admin });
  require('./teaching-diffusion.cjs').registerTeachingDiffusion(app, { pool, config, route, tx, rows, one, check, text, parse, audit });
  app.use('/local-api', (_req, res) => res.status(404).json({ message: '此业务接口尚未实现' }));
  app.use((err, _req, res, _next) => {
    if (res.headersSent) return _next(err);
    const status = err.status || (err.code === 'ER_DUP_ENTRY' ? 409 : err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
    if (status === 500) console.error('Local teaching service error:', err.code || err.message);
    res.status(status).json({ message: status === 500 ? '服务处理失败，请查看本地日志' : err.code === 'ER_DUP_ENTRY' ? '记录已存在，请刷新后重试' : err.message });
  });
  return app;
}
async function main() {
  const config = JSON.parse(fs.readFileSync(path.resolve('.local/config.json'), 'utf8'));
  const pool = mysql.createPool({ host: '127.0.0.1', port: config.dbPort, user: 'root', password: config.dbPassword, database: config.database, timezone: 'Z', connectionLimit: 10, charset: 'utf8mb4' });
  let app;
  try {
    await initializeSchema(pool, config);
    const origins = ['http://127.0.0.1:8080','http://localhost:8080'];
    if (process.env.FJCJ_CLASSROOM_ORIGIN) origins.push(process.env.FJCJ_CLASSROOM_ORIGIN);
    app = createApp(pool, { ...config, origins });
  } catch (error) {
    await pool.end().catch(() => {});
    throw error;
  }
  const server = app.listen(8083, '127.0.0.1', () => console.log('Teaching API ready: http://127.0.0.1:8083/local-api/health'));
  const stop = () => server.close(() => pool.end().finally(() => process.exit(0)));
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
if (require.main === module) main().catch(err => { console.error(err.message); process.exitCode = 1; });
module.exports = { createApp, initializeSchema, validateDefinition, validateAnswer, scoreQuestion, hashPassword };
