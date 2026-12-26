const { randomUUID } = require('crypto');
const ExcelJS = require('exceljs');
const catalog = require('./catalog.json');
const models = require('./models.cjs');
const stages = ['reported', 'assessed', 'responding', 'monitoring', 'recovery', 'closed'];
const stageNames = ['事件接报', '研判分级', '响应处置', '跟踪监测', '恢复评估', '归档结案'];
const entryKinds = ['discovery', 'source', 'notification', 'evacuation', 'monitoring', 'disposal', 'termination', 'recovery', 'summary', 'improvement'];
function registerOperations(app, ctx) {
  const { pool, config, route, tx, rows, one, check, text, parse, audit, teacher, admin } = ctx;
  const base = '/local-api/ops';
  const body = req => { check(req.body && typeof req.body === 'object' && !Array.isArray(req.body), '请提供有效的表单数据'); return req.body; };
  const number = (value, label, min = -1e15, max = 1e15, optional = false) => {
    if (optional && (value === undefined || value === null || value === '')) return null;
    check(typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max, `${label}须为${min}～${max}之间的数值`); return value;
  };
  const date = (value, label, optional = false) => {
    if (optional && !value) return null;
    check(typeof value === 'string' && value.length <= 50 && Number.isFinite(Date.parse(value)), `${label}须为有效时间`); return new Date(value);
  };
  const coords = input => {
    const lon = number(input.lon, '经度', -180, 180, true), lat = number(input.lat, '纬度', -90, 90, true);
    check((lon === null) === (lat === null), '请同时填写经度和纬度'); return { lon, lat };
  };
  const isManager = (u, e) => u.role === 'admin' || u.role === 'teacher' && e.owner_id === u.id;
  const manage = (u, e) => check(isManager(u, e), '需要事件负责教师或管理员权限', 403);
  const event = async (db, id, user, write = false, lock = false) => {
    const e = await one(db, `SELECT * FROM operation_event WHERE id=?${lock ? ' FOR UPDATE' : ''}`, [text(id, '事件', 36)]);
    check(e, '事件不存在', 404);
    let membership;
    if (!isManager(user, e)) membership = await one(db, 'SELECT * FROM operation_member WHERE event_id=? AND user_id=?', [id, user.id]);
    check(isManager(user, e) || membership, '未获分配此事件', 403);
    if (write) { check(e.stage !== 'closed', '已结案事件不可修改', 409); check(isManager(user, e) || membership?.role === 'operator', '观察成员不能修改事件', 403); }
    return e;
  };
  const scope = (u, alias = 'e') => u.role === 'admin' ? { sql: '1=1', params: [] } : {
    sql: `(${alias}.owner_id=? OR EXISTS(SELECT 1 FROM operation_member am WHERE am.event_id=${alias}.id AND am.user_id=?))`, params: [u.id, u.id]
  };
  const record = async (db, id, user, write = false, lock = false) => {
    const r = await one(db, `SELECT * FROM operation_record WHERE id=?${lock ? ' FOR UPDATE' : ''}`, [text(id, '资料', 36)]);
    check(r, '资料不存在', 404);
    const own = user.role === 'admin' || r.owner_id === user.id;
    check(own || r.published && !r.archived, '无权读取该资料', 403);
    if (write) { teacher(user); check(own, '只能修改自己维护的资料', 403); }
    return r;
  };
  const optimistic = (obj, input) => check(Number.isInteger(input.version) && input.version === obj.version, '记录已更新，请刷新后重试', 409);
  const recordView = r => ({ id: r.id, kind: r.kind, ownerId: r.owner_id, title: r.title, data: parse(r.data_json), published: !!r.published, archived: !!r.archived, version: r.version, updatedAt: r.updated_at });
  const validateRecord = async (db, definition, input, user) => {
    check(input && input.data && typeof input.data === 'object' && !Array.isArray(input.data), '请填写资料内容');
    const data = {}, refs = [];
    for (const f of definition.fields) {
      let value = input.data[f.key];
      if (value === undefined || value === null || value === '') { check(!f.required, `请填写${f.label}`); data[f.key] = null; continue; }
      if (f.type === 'reference') { const target = await record(db, value, user, false, true); check(!target.archived && target.kind === f.target, `${f.label}关联资料类型不正确或已归档`); refs.push(target.id); }
      else if (f.type === 'integer' || f.type === 'number') {
        value = number(value, f.label); if (f.type === 'integer') check(Number.isSafeInteger(value), `${f.label}须为整数`);
        if (f.key === 'lon') number(value, '经度', -180, 180); if (f.key === 'lat') number(value, '纬度', -90, 90);
      } else if (f.type === 'boolean') check(typeof value === 'boolean', `${f.label}须选择是或否`);
      else if (f.type === 'datetime') value = date(value, f.label).toISOString();
      else if (f.type === 'json') { check(typeof value === 'object' && JSON.stringify(value).length <= 10000, `${f.label}须为有效的结构化内容`); }
      else value = text(value, f.label, Math.min(f.maxLength || 1000, 10000));
      data[f.key] = value;
    }
    return { title: text(input.title, '资料标题', 300), data, refs, published: input.published === true };
  };
  const insertRecord = async (db, definition, input, user) => {
    const result = await validateRecord(db, definition, input, user), id = randomUUID();
    await rows(db, 'INSERT INTO operation_record(id,kind,owner_id,title,data_json,published) VALUES(?,?,?,?,?,?)', [id, definition.key, user.id, result.title, JSON.stringify(result.data), result.published]);
    for (const target of new Set(result.refs)) await rows(db, 'INSERT INTO operation_reference(record_id,target_id) VALUES(?,?)', [id, target]);
    await audit(db, user, 'catalog.create', id, { kind: definition.key }); return id;
  };
  const excel = async (res, name, columns, data) => {
    const workbook = new ExcelJS.Workbook(), sheet = workbook.addWorksheet('数据'); sheet.columns = columns;
    data.forEach(r => sheet.addRow(r)); sheet.getRow(1).font = { bold: true }; sheet.views = [{ state: 'frozen', ySplit: 1 }];
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.xlsx"`); await workbook.xlsx.write(res); res.end();
  };
  const full = { ...ctx, base, body, number, date, coords, isManager, manage, event, scope, record, optimistic, recordView, excel, stages, stageNames };
  require('./record-attachments.cjs').register(app, full);
  require('./cases.cjs').registerCases(app, full);
  require('./case-practice.cjs').register(app, full);
  require('./event-flows.cjs').register(app,full);
  app.get(`${base}/presentation`, route(async (_req, res) => {
    if (config.mapTileUrl) {
      return res.json({ mapTileUrl: config.mapTileUrl, mapAttribution: config.mapAttribution || '已配置影像服务', source: 'configured' });
    }
    res.json({
      mapTileUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      mapAttribution: 'Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      source: 'world-imagery'
    });
  }));
  app.get(`${base}/catalog`, route(async (_req, res) => res.json(catalog)));
  app.get(`${base}/people`, route(async (req, res) => { teacher(req.localUser); res.json(await rows(pool, 'SELECT id,username,display_name AS displayName,role FROM teaching_user WHERE active=1 ORDER BY display_name')); }));
  app.get(`${base}/records`, route(async (req, res) => {
    const def = catalog.find(c => c.key === req.query.kind); check(def, '资料类型不存在');
    const u = req.localUser, query = text(req.query.q, '关键词', 100, true), archived = req.query.archived === 'true';
    const condition = u.role === 'admin' ? '1=1' : u.role === 'student' ? 'published=1 AND archived=0' : '(owner_id=? OR (published=1 AND archived=0))';
    const filter = `WHERE kind=? AND archived=? AND ${condition} AND (title LIKE ? OR data_json LIKE ?)`;
    const params = [def.key, archived, ...(u.role === 'teacher' ? [u.id] : []), `%${query}%`, `%${query}%`];
    if (def.key === 'chemical' && req.query.page !== undefined) {
      const page = Number(req.query.page), pageSize = Number(req.query.pageSize ?? 20);
      check(typeof req.query.page === 'string' && Number.isInteger(page) && page >= 1 && page <= 100000, '页码无效');
      check([10, 20, 50, 100].includes(pageSize), '每页条数无效');
      const { total } = await one(pool, `SELECT COUNT(*) AS total FROM operation_record ${filter}`, params);
      const current = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
      const data = await rows(pool, `SELECT * FROM operation_record ${filter}
        ORDER BY NULLIF(JSON_UNQUOTE(JSON_EXTRACT(data_json, '$.casNo')), 'null') IS NULL,
          JSON_UNQUOTE(JSON_EXTRACT(data_json, '$.casNo')), title, id
        LIMIT ? OFFSET ?`, [...params, pageSize, (current - 1) * pageSize]);
      return res.json({ items: data.map(recordView), total: Number(total), page: current, pageSize });
    }
    const data = await rows(pool, `SELECT * FROM operation_record ${filter} ORDER BY updated_at DESC LIMIT 1000`, params);
    res.json(data.map(recordView));
  }));
  app.get(`${base}/records/:id`, route(async (req,res) => res.json(recordView(await record(pool,req.params.id,req.localUser)))));
  app.post(`${base}/records/:kind`, route(async (req, res) => {
    teacher(req.localUser); const def = catalog.find(c => c.key === req.params.kind); check(def, '资料类型不存在');
    res.status(201).json({ id: await tx(db => insertRecord(db, def, body(req), req.localUser)) });
  }));
  app.put(`${base}/records/:id`, route(async (req, res) => {
    const input = body(req); await tx(async db => {
      const r = await record(db, req.params.id, req.localUser, true, true); check(!r.archived, '请先恢复已归档资料', 409); optimistic(r, input);
      const value = await validateRecord(db, catalog.find(c => c.key === r.kind), input, req.localUser);
      const previousData = parse(r.data_json);
      if (previousData._provenance) {
        const { supplements, ...provenance } = previousData._provenance;
        if (Array.isArray(supplements) && previousData.casNo === value.data.casNo) {
          provenance.supplements = supplements.map(source => ({
            ...source, fields: source.fields.filter(key => value.data[key] === previousData[key]),
          })).filter(source => source.fields.length);
        }
        value.data._provenance = provenance;
      }
      await rows(db, 'UPDATE operation_record SET title=?,data_json=?,published=?,version=version+1 WHERE id=?', [value.title, JSON.stringify(value.data), value.published, r.id]);
      await rows(db, 'DELETE FROM operation_reference WHERE record_id=?', [r.id]);
      for (const target of new Set(value.refs)) { check(target !== r.id, '资料不能关联自身'); await rows(db, 'INSERT INTO operation_reference(record_id,target_id) VALUES(?,?)', [r.id, target]); }
      await audit(db, req.localUser, 'catalog.update', r.id);
    }); res.json({ message: '资料已保存' });
  }));
  app.post(`${base}/records/:id/archive`, route(async (req, res) => {
    const input = body(req); await tx(async db => {
      const r = await record(db, req.params.id, req.localUser, true, true); optimistic(r, input);
      check(typeof input.archived === 'boolean', '请指定归档或恢复');
      if (input.archived) {
        check(!(await one(db, 'SELECT p.id FROM operation_reference ref JOIN operation_record p ON p.id=ref.record_id WHERE ref.target_id=? AND p.archived=0 LIMIT 1', [r.id])), '仍有资料引用此记录，不能归档', 409);
        check(!(await one(db, 'SELECT id FROM operation_inventory WHERE record_id=? AND reserved_milli>0', [r.id])), '该资源仍在调度中，不能归档', 409);
      }
      await rows(db, 'UPDATE operation_record SET archived=?,version=version+1 WHERE id=?', [input.archived, r.id]); await audit(db, req.localUser, input.archived ? 'catalog.archive' : 'catalog.restore', r.id);
    }); res.json({ message: '归档状态已更新' });
  }));
  app.get(`${base}/catalog/:kind/export`, route(async (req, res) => {
    const def = catalog.find(c => c.key === req.params.kind); check(def, '资料类型不存在'); const u = req.localUser;
    const list = req.query.template === 'true' ? [] : await rows(pool, `SELECT * FROM operation_record WHERE kind=? AND archived=0 AND ${u.role === 'admin' ? '1=1' : u.role === 'student' ? 'published=1' : '(owner_id=? OR published=1)'}`, [def.key, ...(u.role === 'teacher' ? [u.id] : [])]);
    await excel(res, 'catalog', [{ header: '资料标题', key: 'title', width: 28 }, ...def.fields.map(f => ({ header: f.label, key: f.key, width: 24 })), { header: '发布状态', key: 'published', width: 14 }], list.map(r => ({ title: r.title, ...Object.fromEntries(Object.entries(parse(r.data_json)).map(([k, v]) => [k, typeof v === 'object' && v !== null ? JSON.stringify(v) : v])), published: r.published ? '是' : '否' })));
  }));
  const upload = require('multer')({ storage: require('multer').memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 10 } });
  require('./event-chat.cjs').register(app,{...full,upload});
  app.post(`${base}/catalog/:kind/import`, upload.single('file'), route(async (req, res) => {
    teacher(req.localUser); const def = catalog.find(c => c.key === req.params.kind); check(def, '资料类型不存在'); check(req.file && /\.xlsx$/i.test(req.file.originalname), '请上传Excel .xlsx文件');
    const book = new ExcelJS.Workbook(); try { await book.xlsx.load(req.file.buffer); } catch { check(false, 'Excel文件无法读取'); }
    const sheet = book.worksheets[0]; check(sheet && sheet.rowCount >= 2 && sheet.rowCount <= 501, '请导入1～500条资料');
    const cell = c => c.value && typeof c.value === 'object' ? c.value.result ?? c.text : c.value;
    const headers = {}; sheet.getRow(1).eachCell((c, i) => { headers[String(cell(c)).trim()] = i; }); check(headers['资料标题'], '请使用本类型的导入模板');
    const inputs = [];
    for (let i = 2; i <= sheet.rowCount; i++) {
      const r = sheet.getRow(i), title = cell(r.getCell(headers['资料标题'])); if (!title && r.actualCellCount === 0) continue;
      const data = {};
      for (const f of def.fields) {
        let value = headers[f.label] ? cell(r.getCell(headers[f.label])) : null;
        if (value !== null && value !== undefined && value !== '') {
          if (f.type === 'integer' || f.type === 'number') value = Number(value);
          else if (f.type === 'boolean') { check(['是', '否', true, false, 0, 1].includes(value), `第${i}行${f.label}格式错误`); value = ['是', true, 1].includes(value); }
          else if (f.type === 'datetime') value = value instanceof Date ? value.toISOString() : String(value);
          else if (f.type === 'json') { try { value = JSON.parse(String(value)); } catch { check(false, `第${i}行${f.label}结构化内容错误`); } }
          else value = String(value);
        }
        data[f.key] = value;
      }
      inputs.push({ title: String(title || ''), data, published: headers['发布状态'] ? ['是', true, 1].includes(cell(r.getCell(headers['发布状态']))) : false });
    }
    const ids = await tx(async db => { const ids = []; for (const input of inputs) ids.push(await insertRecord(db, def, input, req.localUser)); return ids; }); res.json({ imported: ids.length });
  }));
  app.get(`${base}/events`, route(async (req, res) => { const s = scope(req.localUser); res.json(await rows(pool, `SELECT e.*,u.display_name AS ownerName FROM operation_event e JOIN teaching_user u ON u.id=e.owner_id WHERE ${s.sql} ORDER BY e.created_at DESC`, s.params)); }));
  app.post(`${base}/events`, route(async (req, res) => {
    teacher(req.localUser); const input = body(req), id = randomUUID(), { lon, lat } = coords(input);
    await tx(async db => {
      await rows(db, 'INSERT INTO operation_event(id,owner_id,name,category,description,location,lon,lat,occurred_at) VALUES(?,?,?,?,?,?,?,?,?)', [id, req.localUser.id, text(input.name, '事件名称'), text(input.category, '事故类别', 100), text(input.description, '事件描述', 10000), text(input.location, '事件地点', 300), lon, lat, date(input.occurredAt, '发生时间')]);
      await audit(db, req.localUser, 'event.create', id);
    }); res.status(201).json({ id });
  }));
  app.get(`${base}/events/:id`, route(async (req, res) => {
    const e = await event(pool, req.params.id, req.localUser);
    const data = await Promise.all([
      rows(pool, 'SELECT m.*,u.display_name AS displayName,u.username FROM operation_member m JOIN teaching_user u ON u.id=m.user_id WHERE m.event_id=?', [e.id]),
      rows(pool, 'SELECT t.*,u.display_name AS assigneeName FROM operation_task t JOIN teaching_user u ON u.id=t.assignee_id WHERE t.event_id=? ORDER BY t.created_at', [e.id]),
      rows(pool, 'SELECT x.*,u.display_name AS authorName FROM operation_entry x JOIN teaching_user u ON u.id=x.author_id WHERE x.event_id=? ORDER BY x.happened_at,x.created_at', [e.id]),
      rows(pool, 'SELECT a.id,a.action,a.detail,a.created_at,u.display_name AS actor FROM teaching_audit a JOIN teaching_user u ON u.id=a.actor_id WHERE a.subject_id=? ORDER BY a.id', [e.id])
    ]);
    res.json({ ...e, canManage: isManager(req.localUser, e), stages, stageNames, members: data[0], tasks: data[1], entries: data[2], audit: data[3].map(a => ({ ...a, detail: parse(a.detail) })) });
  }));
  app.put(`${base}/events/:id/members`, route(async (req, res) => {
    const input = body(req); await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true); manage(req.localUser, e); optimistic(e, input);
      check(Array.isArray(input.members) && input.members.length <= 200, '事件成员最多200人'); const ids = new Set();
      for (const m of input.members) { check(['operator', 'observer'].includes(m.role) && !ids.has(m.userId), '成员不能重复，且须指定执行或观察身份'); ids.add(m.userId); check(await one(db, 'SELECT id FROM teaching_user WHERE id=? AND active=1', [text(m.userId, '成员', 36)]), '成员账号无效'); }
      const assigned = await rows(db, "SELECT DISTINCT assignee_id FROM operation_task WHERE event_id=? AND status NOT IN ('done','cancelled')", [e.id]);
      const operators = new Set(input.members.filter(m => m.role === 'operator').map(m => m.userId));
      for (const t of assigned) check(operators.has(t.assignee_id) || t.assignee_id === e.owner_id, '不能移除仍有未完成任务的成员或改为观察成员', 409);
      await require('./event-flows.cjs').assertMembers(db,e.id,operators,e.owner_id,check);
      const keep=[...ids,e.owner_id];await rows(db,`DELETE m FROM operation_chat_member m JOIN operation_chat_group g ON g.id=m.group_id WHERE g.event_id=? AND m.user_id NOT IN (${keep.map(()=>'?').join(',')})`,[e.id,...keep]);
      await rows(db, 'DELETE FROM operation_member WHERE event_id=?', [e.id]);
      for (const m of input.members) await rows(db, 'INSERT INTO operation_member(event_id,user_id,role) VALUES(?,?,?)', [e.id, m.userId, m.role]);
      await rows(db, 'UPDATE operation_event SET version=version+1 WHERE id=?', [e.id]); await audit(db, req.localUser, 'event.members', e.id, { count: ids.size });
    }); res.json({ message: '成员已保存' });
  }));
  app.post(`${base}/events/:id/members/students`, route(async (req, res) => {
    const user = req.localUser;
    teacher(user);
    const input = body(req);
    check(Array.isArray(input.studentIds) && input.studentIds.length > 0 && input.studentIds.length <= 200, '请选择 1～200 个学生账号');
    const ids = [...new Set(input.studentIds.map(id => text(id, '学生账号', 36).toLowerCase()))];
    const result = await tx(async db => {
      const e = await event(db, req.params.id, user, true, true);
      manage(user, e);
      optimistic(e, input);
      const members = await rows(db, 'SELECT user_id FROM operation_member WHERE event_id=?', [e.id]);
      const students = await rows(db, `SELECT id FROM teaching_user WHERE id IN (${ids.map(() => '?').join(',')}) AND role='student' AND active=1 FOR UPDATE`, ids);
      check(students.length === ids.length, '名单中有无效或已停用的学生账号，请重新核对');
      const existing = new Set(members.map(member => member.user_id));
      const added = students.filter(student => !existing.has(student.id));
      check(members.length + added.length <= 200, '事件成员最多200人');
      if (added.length) {
        await rows(db, `INSERT INTO operation_member(event_id,user_id,role) VALUES ${added.map(() => "(?,?,'operator')").join(',')}`,
          added.flatMap(student => [e.id, student.id]));
        await rows(db, 'UPDATE operation_event SET version=version+1 WHERE id=?', [e.id]);
        await audit(db, user, 'event.members.students.add', e.id, { count: added.length });
      }
      return { added: added.length, existing: ids.length - added.length };
    });
    res.json(result);
  }));
  app.post(`${base}/events/:id/assessment`, route(async (req, res) => {
    const input = body(req); await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true); manage(req.localUser, e); optimistic(e, input);
      const level = number(input.level, '人工研判等级', 1, 4); check(Number.isInteger(level), '等级须为1～4级');
      const assessment = text(input.assessment, '研判依据', 10000);
      await rows(db, 'UPDATE operation_event SET response_level=?,assessment=?,version=version+1 WHERE id=?', [level, assessment, e.id]); await audit(db, req.localUser, 'event.assess', e.id, { level, assessment });
    }); res.json({ message: '研判已保存' });
  }));
  app.post(`${base}/events/:id/advance`, route(async (req, res) => {
    const input = body(req); await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true); manage(req.localUser, e); optimistic(e, input);
      const next = stages[stages.indexOf(e.stage) + 1]; check(next, '事件已经结案', 409);
      const reason = text(input.reason, '阶段审核依据', 10000);
      if (next === 'assessed') check(e.response_level && e.assessment, '请先记录人工研判等级和依据', 409);
      if (next === 'responding') check(await one(db, "SELECT id FROM operation_task WHERE event_id=? AND status<>'cancelled' LIMIT 1", [e.id]), '请先创建处置任务并分配执行人员', 409);
      if (next === 'monitoring') check(await one(db, "SELECT id FROM operation_point WHERE event_id=? AND plan_status='approved' AND active=1 LIMIT 1", [e.id]), '请先审核监测布点计划', 409);
      if (next === 'recovery' || next === 'closed') {
        check(!await one(db,"SELECT id FROM operation_flow_run WHERE event_id=? AND status='running'",[e.id]),'仍有运行中的事件流程，请先完成或取消',409);
        check(!(await one(db, "SELECT id FROM operation_task WHERE event_id=? AND status NOT IN ('done','cancelled') LIMIT 1", [e.id])), '仍有未审核完成的任务', 409);
        check(!(await one(db, "SELECT a.id FROM operation_alert a JOIN operation_point p ON p.id=a.point_id WHERE p.event_id=? AND a.status<>'resolved' LIMIT 1", [e.id])), '仍有未闭环预警', 409);
      }
      if (next === 'closed') {
        check(!(await one(db, 'SELECT id FROM operation_dispatch WHERE event_id=? AND returned_milli<quantity_milli LIMIT 1', [e.id])), '请先归还全部调度资源', 409);
        check(await one(db, "SELECT id FROM operation_report WHERE event_id=? AND kind='summary' AND status='approved' LIMIT 1", [e.id]), '请先审核总结报告', 409);
      }
      await rows(db, 'UPDATE operation_event SET stage=?,version=version+1 WHERE id=?', [next, e.id]);
      await audit(db, req.localUser, 'event.advance', e.id, { from: e.stage, to: next, reason });
    }); res.json({ message: '事件已进入下一阶段' });
  }));
  app.post(`${base}/events/:id/entries`, route(async (req, res) => {
    const input = body(req), id = randomUUID(); await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true); check(entryKinds.includes(input.category), '记录类别无效');
      if (input.category === 'notification' || input.category === 'termination') manage(req.localUser, e);
      await rows(db, 'INSERT INTO operation_entry(id,event_id,author_id,category,title,content,happened_at) VALUES(?,?,?,?,?,?,?)', [id, e.id, req.localUser.id, input.category, text(input.title, '记录标题'), text(input.content, '记录内容', 20000), date(input.happenedAt, '记录时间')]); await audit(db, req.localUser, 'event.entry', e.id, { entryId: id, category: input.category });
    }); res.status(201).json({ id });
  }));
  app.post(`${base}/events/:id/tasks`, route(async (req, res) => {
    const input = body(req), id = randomUUID(); await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true); manage(req.localUser, e);
      const assignee = text(input.assigneeId, '执行人员', 36);
      check(assignee === e.owner_id || await one(db, "SELECT user_id FROM operation_member WHERE event_id=? AND user_id=? AND role='operator'", [e.id, assignee]), '只能向事件执行成员分配任务');
      check(await one(db, 'SELECT id FROM teaching_user WHERE id=? AND deleted_at IS NULL FOR UPDATE', [assignee]), '执行账号已删除，请重新选择', 409);
      await rows(db, 'INSERT INTO operation_task(id,event_id,creator_id,assignee_id,title,description,due_at) VALUES(?,?,?,?,?,?,?)', [id, e.id, req.localUser.id, assignee, text(input.title, '任务名称'), text(input.description, '任务说明', 10000), date(input.dueAt, '截止时间', true)]); await audit(db, req.localUser, 'task.create', e.id, { taskId: id, assignee });
    }); res.status(201).json({ id });
  }));
  app.post(`${base}/tasks/:id/status`, route(async (req, res) => {
    const input = body(req); await tx(async db => {
      const target = await one(db, 'SELECT event_id FROM operation_task WHERE id=?', [req.params.id]); check(target, '任务不存在', 404);
      const e = await event(db, target.event_id, req.localUser, true, true), t = await one(db, 'SELECT * FROM operation_task WHERE id=? FOR UPDATE', [req.params.id]); optimistic(t, input);
      if (input.status === 'done' || input.status === 'doing' && t.status === 'submitted') manage(req.localUser, e);
      else check(t.assignee_id === req.localUser.id, '只有任务执行人可以提交进度', 403);
      check(({ todo: ['doing'], doing: ['submitted'], submitted: ['done', 'doing'], done: [],cancelled:[] })[t.status].includes(input.status), '任务状态变化不受支持', 409);
      const evidence = input.status === 'submitted' ? text(input.evidence, '完成依据', 10000) : t.evidence;
      const review = input.status === 'done' || t.status === 'submitted' ? text(input.reviewNote, '审核意见', 5000) : t.review_note;
      await rows(db, 'UPDATE operation_task SET status=?,evidence=?,review_note=?,version=version+1 WHERE id=?', [input.status, evidence, review, t.id]); await audit(db, req.localUser, 'task.status', e.id, { taskId: t.id, from: t.status, to: input.status });
    }); res.json({ message: '任务状态已保存' });
  }));
  app.get(`${base}/dashboard`, route(async (req, res) => {
    const s = scope(req.localUser); const list = await rows(pool, `SELECT e.* FROM operation_event e WHERE ${s.sql}`, s.params);
    const tasks = await rows(pool, `SELECT t.*,e.name AS eventName FROM operation_task t JOIN operation_event e ON e.id=t.event_id WHERE ${s.sql} AND t.status NOT IN ('done','cancelled') ORDER BY t.due_at,t.created_at LIMIT 100`, s.params);
    const alerts = await rows(pool, `SELECT a.*,p.name AS pointName,p.event_id,e.name AS eventName FROM operation_alert a JOIN operation_point p ON p.id=a.point_id JOIN operation_event e ON e.id=p.event_id WHERE ${s.sql} AND a.status<>'resolved' ORDER BY a.created_at DESC LIMIT 100`, s.params);
    const taskCount = await one(pool, `SELECT COUNT(*) AS count FROM operation_task t JOIN operation_event e ON e.id=t.event_id WHERE ${s.sql} AND t.status NOT IN ('done','cancelled')`, s.params);
    const alertCount = await one(pool, `SELECT COUNT(*) AS count FROM operation_alert a JOIN operation_point p ON p.id=a.point_id JOIN operation_event e ON e.id=p.event_id WHERE ${s.sql} AND a.status<>'resolved'`, s.params);
    res.json({ events: list.length, activeEvents: list.filter(e => e.stage !== 'closed').length, taskCount: Number(taskCount.count), alertCount: Number(alertCount.count), tasks, alerts, byStage: stages.map((stage, i) => ({ stage, name: stageNames[i], count: list.filter(e => e.stage === stage).length })) });
  }));
  app.post(`${base}/models`, route(async (req, res) => {
    const input = body(req), id = randomUUID();
    text(input.name, '推演名称');
    // Check authorization before launching the external process; recheck inside the save transaction.
    let external;
    if(input.model==='slab'||input.model==='aftox-native'){
      if(input.eventId)await event(pool,input.eventId,req.localUser,true);
      external=input.model==='slab'?await require('./slab.cjs').runSlab(input.input):await require('./aftox-native.cjs').runModel(input.input);
    }
    const result = await tx(async db => {
      if (input.eventId) await event(db, input.eventId, req.localUser, true, true);
      let postprocessed;
      if(input.model==='event-diffusion'){
        const diffusion=require('./event-diffusion.cjs');
        const scenario=diffusion.preset(input.input?.scenario?.id);
        check(Object.entries(scenario).every(([key,value])=>input.input.scenario[key]===value),'请选择系统内置事故案例，模型参数可单独调整');
        postprocessed=await diffusion.run(input.input,async sourceId=>{
          const r=await one(db,'SELECT * FROM operation_model WHERE id=?',[sourceId]);
          check(r&&(input.eventId?r.event_id===input.eventId:!r.event_id&&r.author_id===req.localUser.id),'计算来源不属于当前个人空间或事件',403);
          return {id:r.id,name:r.name,model:r.model,version:r.model_version,output:parse(r.output_json)};
        });
      }
      if(input.model==='risk-comparison'){
        postprocessed=await require('./risk-comparison.cjs').run(input.input,async sourceId=>{
          const r=await one(db,'SELECT * FROM operation_model WHERE id=?',[sourceId]);
          check(r&&(input.eventId?r.event_id===input.eventId:!r.event_id&&r.author_id===req.localUser.id),'比较来源不存在或不属于当前个人空间或所选事件',403);
          return {id:r.id,name:r.name,model:r.model,version:r.model_version,createdAt:r.created_at,output:parse(r.output_json)};
        });
      }
      if(input.model==='slab-receptor'){
        const sourceId=input.input?.sourceId;check(typeof sourceId==='string'&&sourceId.length<=36,'请选择SLAB来源计算');
        const source=await one(db,'SELECT * FROM operation_model WHERE id=?',[sourceId]);
        check(source&&(input.eventId?source.event_id===input.eventId:!source.event_id&&source.author_id===req.localUser.id),'SLAB来源不属于当前个人空间或事件',403);
        check(source.model==='slab','来源不是SLAB计算');
        postprocessed=require('./slab-receptor.cjs').run(input.input,{id:source.id,name:source.name,version:source.model_version,model:source.model,output:parse(source.output_json)});
      }
      const result = external || postprocessed || (input.model === 'evaporation-balance'
        ? await require('./evaporation-balance.cjs').runEvaporationBalance(input.input, async sourceId => {
          const r = await one(db, 'SELECT * FROM operation_model WHERE id=?', [sourceId]);
          check(r && (input.eventId ? r.event_id === input.eventId : !r.event_id && r.author_id === req.localUser.id),
            '阶段计算不存在或不属于当前个人空间或所选事件', 403);
          return { id:r.id, name:r.name, model:r.model, version:r.model_version, output:parse(r.output_json) };
        }, check)
        : models.runModel(input.model, input.input));
      await rows(db, 'INSERT INTO operation_model(id,event_id,author_id,name,model,model_version,input_json,output_json) VALUES(?,?,?,?,?,?,?,?)', [id, input.eventId || null, req.localUser.id, text(input.name, '推演名称'), input.model, result.version, JSON.stringify(result.input), JSON.stringify(result)]);
      await audit(db, req.localUser, 'model.run', input.eventId || id, { modelId: id, model: input.model, version: result.version });
      return result;
    }); res.status(201).json({ ...result, id, name: input.name.trim(), modelName: result.name });
  }));
  app.get(`${base}/models`, route(async (req, res) => {
    let list;
    if (req.query.eventId) { await event(pool, req.query.eventId, req.localUser); list = await rows(pool, 'SELECT * FROM operation_model WHERE event_id=? ORDER BY created_at DESC', [req.query.eventId]); }
    else list = await rows(pool, 'SELECT * FROM operation_model WHERE author_id=? AND event_id IS NULL ORDER BY created_at DESC LIMIT 100', [req.localUser.id]);
    res.json(list.map(r => ({ ...parse(r.output_json), id: r.id, name: r.name, modelName: parse(r.output_json).name, modelType: r.model, createdAt: r.created_at })));
  }));
  require('./event-diffusion.cjs').register(app,full);
  require('./diffusion-classroom.cjs').register(app,full);
  app.get(`${base}/models/slab/catalog`,route(async(_req,res)=>res.json(await require('./slab.cjs').getCatalog())));
  app.get(`${base}/models/:id/comparison`,route(async(req,res)=>{
    const r=await one(pool,'SELECT * FROM operation_model WHERE id=?',[req.params.id]);check(r,'比较实验不存在',404);
    if(r.event_id)await event(pool,r.event_id,req.localUser);else check(r.author_id===req.localUser.id,'无权读取此比较实验',403);
    check(r.model==='risk-comparison','此记录不是比较实验',422);
    const result=require('./risk-comparison.cjs').verify(parse(r.output_json));
    res.json({...result,id:r.id,name:r.name,createdAt:r.created_at});
  }));
  app.get(`${base}/models/aftox/catalog`,route(async(_req,res)=>res.json(await require('./aftox-native.cjs').catalog())));
  app.get(`${base}/models/:id/slab-results`,route(async(req,res)=>{
    const r=await one(pool,'SELECT * FROM operation_model WHERE id=?',[req.params.id]);check(r,'计算记录不存在',404);
    if(r.event_id)await event(pool,r.event_id,req.localUser);else check(r.author_id===req.localUser.id,'无权读取此计算',403);
    check(r.model==='slab','此记录不是 SLAB 计算',422);
    res.json({id:r.id,solverVersion:r.model_version,...require('./slab.cjs').nativeResults(parse(r.output_json))});
  }));
  app.get(`${base}/models/:id/slab-contour`,route(async(req,res)=>{
    const r=await one(pool,'SELECT * FROM operation_model WHERE id=?',[req.params.id]);check(r,'计算记录不存在',404);
    if(r.event_id)await event(pool,r.event_id,req.localUser);else check(r.author_id===req.localUser.id,'无权读取此计算',403);
    check(r.model==='slab','此记录不是 SLAB 计算',422);
    const q=req.query;
    for(const key of ['weatherIndex','planeIndex','lon','lat','windFrom','level','basis','unit'])check(typeof q[key]==='string'&&q[key].trim().length>0,`请填写绘图参数 ${key}`);
    check(q.level2===undefined||typeof q.level2==='string'&&q.level2.trim().length>0,'第二个阈值格式不正确');
    check(q.format===undefined||q.format==='kml','请选择 KML 导出格式');
    const result=require('./slab-contours.cjs').slabContours(parse(r.output_json),{id:r.id,name:r.name,version:r.model_version},{
      weatherIndex:Number(q.weatherIndex),planeIndex:Number(q.planeIndex),lon:Number(q.lon),lat:Number(q.lat),windFrom:Number(q.windFrom),
      levels:[Number(q.level),...(q.level2===undefined?[]:[Number(q.level2)])],unit:q.unit,basis:q.basis,
    });
    res.setHeader('Cache-Control','no-store');
    if(q.format==='kml'){
      check(result.features.length>0,'当前阈值没有可导出的等值线',422);
      res.type('application/vnd.google-earth.kml+xml');res.setHeader('Content-Disposition','attachment; filename="slab-contour.kml"');
      return res.send(require('./map-files.cjs').toKml(result.features,r.name+' · SLAB 固定高度阈值等值线'));
    }
    res.json(result);
  }));
  app.get(`${base}/models/:id/aftox-contour`,route(async(req,res)=>{
    const r=await one(pool,'SELECT * FROM operation_model WHERE id=?',[req.params.id]);check(r,'计算记录不存在',404);
    if(r.event_id)await event(pool,r.event_id,req.localUser);else check(r.author_id===req.localUser.id,'无权读取此计算',403);
    check(r.model==='aftox-native','此记录不是AFTOX原程序计算',422);
    const q=req.query;for(const key of ['lon','lat','basis'])check(typeof q[key]==='string'&&q[key].trim().length>0,'请填写源点及依据 '+key);
    check(q.format===undefined||q.format==='kml','请选择KML格式');
    const result=require('./aftox-contours.cjs').georeference(parse(r.output_json),{id:r.id,name:r.name,version:r.model_version},{lon:Number(q.lon),lat:Number(q.lat),basis:q.basis});
    res.setHeader('Cache-Control','no-store');
    if(q.format==='kml'){check(result.features.length>0,'没有可导出的原生边界',422);res.type('application/vnd.google-earth.kml+xml');res.setHeader('Content-Disposition','attachment; filename="aftox-contour.kml"');return res.send(require('./map-files.cjs').toKml(result.features,r.name+' · AFTOX原生阈值范围'));}
    res.json(result);
  }));
  app.get(`${base}/models/:id/artifacts.zip`,route(async(req,res)=>{
    const r=await one(pool,'SELECT * FROM operation_model WHERE id=?',[req.params.id]);check(r,'计算记录不存在',404);
    if(r.event_id)await event(pool,r.event_id,req.localUser);else check(r.author_id===req.localUser.id,'无权读取此计算',403);
    if(r.model==='slab-receptor'){
      const result=parse(r.output_json);require('./slab-receptor.cjs').verify(result);const zip=new(require('jszip'))();
      zip.file('input',result.sourceResult.artifact.input);zip.file('predict',result.sourceResult.artifact.predict);
      zip.file('receptor.json',JSON.stringify({id:r.id,name:r.name,...result,sourceResult:undefined},null,2));
      res.type('application/zip');res.setHeader('Content-Disposition','attachment; filename="slab-receptor-source.zip"');return res.send(await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
    }
    if(r.model==='meteorology-summary'){
      const result=parse(r.output_json),zip=new(require('jszip'))();
      require('./meteorology.cjs').verify(result);
      zip.file('hourly.csv',result.input.csv);
      zip.file('summary.json',JSON.stringify({id:r.id,name:r.name,...result,input:{...result.input,csv:undefined}},null,2));
      res.type('application/zip');res.setHeader('Content-Disposition','attachment; filename="meteorology-input-and-summary.zip"');return res.send(await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
    }
    if(r.model==='aftox-native'){
      const result=parse(r.output_json);require('./aftox-native.cjs').verify(result);const zip=new(require('jszip'))();
      zip.file('KEYS.TXT',result.artifact.input);zip.file('SD.DAT',result.artifact.station);zip.file('AFT.DAT',result.artifact.report);zip.file('SCREEN.TXT',result.artifact.transcript);
      if(result.artifact.contours)zip.file('CONCXY.DAT',result.artifact.contours);
      if(result.artifact.sourceProbe){const p=result.artifact.sourceProbe;zip.file('source-probe/KEYS.TXT',p.input);zip.file('source-probe/SD.DAT',p.station);zip.file('source-probe/AFT.DAT',p.report);zip.file('source-probe/SCREEN.TXT',p.transcript);zip.file('source-probe/README.txt','Source-term discovery only. Input past end after source/averaging-time prompts is intentional. This is not a completed concentration run. The final concentration output is AFT.DAT in the root folder.');}
      if(result.input.output==='timeseries'){
        const manifest=result.runs.map((run,i)=>{
          const folder=`times/${String(i+1).padStart(2,'0')}`,a=run.artifact;
          for(const [name,key]of [['KEYS.TXT','input'],['SD.DAT','station'],['AFT.DAT','report'],['SCREEN.TXT','transcript']])zip.file(folder+'/'+name,a[key]);
          if(a.sourceProbe)for(const [name,key]of [['KEYS.TXT','input'],['SD.DAT','station'],['AFT.DAT','report'],['SCREEN.TXT','transcript']])zip.file(folder+'/source-probe/'+name,a.sourceProbe[key]);
          return {folder,minutes:run.input.elapsedMinutes,input:run.input,inputSha256:a.inputSha256,stationSha256:a.stationSha256,reportSha256:a.reportSha256,sourceProbeReportSha256:a.sourceProbe?.reportSha256};
        });
        zip.file('times/manifest.json',JSON.stringify({seriesSha256:result.seriesSha256,scope:result.scope,runs:manifest},null,2));
        zip.file('times/README.txt','Each numbered folder is an independent AFTOX point run at the listed elapsed time. Root AFT.DAT is only the first sample. source-probe folders are source-term discovery only, not completed concentration runs. See manifest.json for input, time and hashes.');
      }
      zip.file('provenance.json',JSON.stringify({id:r.id,name:r.name,version:r.model_version,input:result.input,scope:result.scope,...Object.fromEntries(Object.entries(result.artifact).filter(([key])=>!['input','station','report','transcript'].includes(key)))},null,2));
      res.type('application/zip');res.setHeader('Content-Disposition','attachment; filename="aftox-native-artifacts.zip"');return res.send(await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
    }
    check(r.model==='slab','此记录没有原生文件',422);
    const result=parse(r.output_json),zip=new (require('jszip'))();
    zip.file('input',result.artifact.input);zip.file('predict',result.artifact.predict);
    zip.file('provenance.json',JSON.stringify({id:r.id,name:r.name,savedAt:r.created_at,version:r.model_version,input:result.input,
      ...Object.fromEntries(Object.entries(result.artifact).filter(([key])=>!['input','predict'].includes(key))),scope:result.scope,license:result.license,note:result.note,sources:result.sources},null,2));
    res.type('application/zip');res.setHeader('Content-Disposition','attachment; filename="slab-native-results.zip"');
    res.send(await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
  }));
  app.get(`${base}/models/:id/contour`, route(async (req, res) => {
    const row = await one(pool, 'SELECT * FROM operation_model WHERE id=?', [req.params.id]);
    check(row, '推演不存在', 404);
    if (row.event_id) await event(pool, row.event_id, req.localUser);
    else check(row.author_id === req.localUser.id, '无权读取此推演', 403);
    check(row.model === 'gas', '只有本地高斯烟羽计算提供二维地面浓度网格', 422);
    const { level, format } = req.query;
    check(level === undefined || typeof level === 'string', '请输入一个浓度阈值');
    check(format === undefined || format === 'kml' && level !== undefined, '等值线导出需要浓度阈值');
    const result = require('./gas-contours.cjs').gasContour(parse(row.output_json), {
      id: row.id, name: row.name, version: row.model_version,
    }, level === undefined ? undefined : Number(level));
    if (format === 'kml') {
      check(result.features.length > 0, '当前阈值没有可导出的等值线', 422);
      res.type('application/vnd.google-earth.kml+xml');
      res.setHeader('Content-Disposition', 'attachment; filename="gas-contour.kml"');
      return res.send(require('./map-files.cjs').toKml(result.features, row.name + ' · 地面浓度等值线'));
    }
    res.json(result);
  }));
  app.get(`${base}/models/:id/export`, route(async (req, res) => {
    const r = await one(pool, 'SELECT * FROM operation_model WHERE id=?', [req.params.id]); check(r, '推演不存在', 404);
    if (r.event_id) await event(pool, r.event_id, req.localUser); else check(r.author_id === req.localUser.id, '无权读取此推演', 403);
    const result = parse(r.output_json);
    if(r.model==='risk-comparison'){
      const workbook=require('./risk-comparison.cjs').workbook(r,result,ExcelJS);
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition','attachment; filename="risk-comparison.xlsx"');return res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
    }
    if(r.model==='slab-receptor'){
      const workbook=await require('./slab-receptor.cjs').workbook(r,result,ExcelJS);res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition','attachment; filename="slab-receptor.xlsx"');return res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
    }
    if(r.model==='meteorology-summary'){
      const workbook=await require('./meteorology.cjs').workbook(r,result,ExcelJS);
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition','attachment; filename="meteorology-summary.xlsx"');return res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
    }
    if(r.model==='aftox-native'){
      const workbook=await require('./aftox-native-report.cjs').workbook(r,result,ExcelJS);res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition','attachment; filename="aftox-native.xlsx"');return res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
    }
    if(r.model==='slab'){
      const workbook=await require('./slab-report.cjs').workbook(r,result,ExcelJS);
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition','attachment; filename="slab-calculation.xlsx"');
      return res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
    }
    if(r.model==='aftox-screening'){
      const workbook=await require('./aftox-report.cjs').workbook(r,result,ExcelJS);
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition','attachment; filename="aftox-teaching-review.xlsx"');return res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
    }
    if(result.category==='risk-source'){
      const workbook=new ExcelJS.Workbook(),sheet=workbook.addWorksheet('计算结果');
      sheet.columns=[{header:'指标',key:'label',width:58},{header:'结果',key:'value',width:60},{header:'单位',key:'unit',width:18}];sheet.addRows(result.metrics);
      const params=workbook.addWorksheet('输入及依据');params.columns=[{header:'参数',key:'key',width:30},{header:'输入',key:'value',width:100}];params.addRows((result.inputRows||Object.entries(result.input)).map(([key,value])=>({key,value})));params.addRows([{key:'模型版本',value:result.version},{key:'公式',value:result.formula},{key:'适用范围',value:result.scope},...result.sources.map(s=>({key:s.name,value:s.url}))]);
      if(result.series){const curve=workbook.addWorksheet('恒定工况估算');curve.columns=[{header:'时间(s)',key:'time',width:25},{header:'累计质量(kg)',key:'mass',width:25}];curve.addRows(result.series);}
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition','attachment; filename="risk-calculation.xlsx"');return res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
    }
    const workbook=await require('./analytical-report.cjs').analyticalWorkbook(r,result,ExcelJS);
    res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename="diffusion-calculation.xlsx"');
    res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
  }));
  app.get(`${base}/models/:id/export.docx`,route(async(req,res)=>{
    const r=await one(pool,'SELECT * FROM operation_model WHERE id=?',[req.params.id]);check(r,'计算记录不存在',404);
    if(r.event_id)await event(pool,r.event_id,req.localUser);else check(r.author_id===req.localUser.id,'无权读取此计算',403);
    const result=parse(r.output_json);
    if(r.model==='event-diffusion'){
      const buffer=await require('./word-export.cjs').wordDocument(r.name,await require('./event-diffusion.cjs').report(r,result));res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="event-diffusion.docx"');return res.send(buffer);
    }
    if(r.model==='risk-comparison'){
      const buffer=await require('./word-export.cjs').wordDocument(r.name,require('./risk-comparison.cjs').report(r,result));
      res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="risk-comparison.docx"');return res.send(buffer);
    }
    if(r.model==='slab-receptor'){
      const buffer=await require('./word-export.cjs').wordDocument(r.name,require('./slab-receptor.cjs').report(r,result));res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="slab-receptor.docx"');return res.send(buffer);
    }
    if(r.model==='meteorology-summary'){
      const buffer=await require('./word-export.cjs').wordDocument(r.name,require('./meteorology.cjs').report(r,result));
      res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="meteorology-summary.docx"');return res.send(buffer);
    }
    if(r.model==='aftox-native'){
      const buffer=await require('./word-export.cjs').wordDocument(r.name,require('./aftox-native-report.cjs').report(r,result).blocks);res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="aftox-native.docx"');return res.send(buffer);
    }
    if(r.model==='slab'){
      const buffer=await require('./word-export.cjs').wordDocument(r.name,require('./slab-report.cjs').report(r,result).blocks);
      res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="slab-calculation.docx"');return res.send(buffer);
    }
    if(r.model==='aftox-screening'){
      const buffer=await require('./word-export.cjs').wordDocument(r.name,require('./aftox-report.cjs').report(r,result).blocks);
      res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="aftox-teaching-review.docx"');return res.send(buffer);
    }
    if(['gas','river'].includes(r.model)){
      const {blocks}=require('./analytical-report.cjs').analyticalReport(r,result);
      const buffer=await require('./word-export.cjs').wordDocument(r.name,blocks);
      res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition','attachment; filename="diffusion-calculation.docx"');
      return res.send(buffer);
    }
    check(result.category==='risk-source','此模型尚未配置计算书',422);
    const fields=require('./risk-catalog.json').find(d=>d.id===r.model)?.fields||[];
    const inputs=result.inputRows||Object.entries(result.input).map(([key,value])=>[fields.find(f=>f[0]===key)?.[1]||'参数来源与假设',value]);
    const blocks=[{text:`模型：${result.name}\n版本：${result.version}\n记录编号：${r.id}\n保存时间：${new Date(r.created_at).toISOString()}\n用途：课堂公式复核与论证，不代替实际生产授权或正式风险评价。`},{heading:true,text:'输入参数及依据'},{table:true,headers:['参数（含单位）','输入'],rows:inputs.map(([key,value])=>[key,String(value)])},{heading:true,text:'计算结果'},{table:true,headers:['指标','结果','单位'],rows:result.metrics.map(m=>[m.label,String(m.value),m.unit])},{heading:true,text:'公式与适用范围'},{text:result.formula},{text:result.scope},{heading:true,text:'公式来源'},...result.sources.map(s=>({text:s.name+'\n'+s.url}))];
    const buffer=await require('./word-export.cjs').wordDocument(r.name,blocks);res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.setHeader('Content-Disposition','attachment; filename="risk-calculation.docx"');res.send(buffer);
  }));
  require('./resources.cjs').register(app, { ...full, catalog });
  require('./monitoring.cjs').register(app, full);
  require('./collaboration.cjs').register(app, { ...full, upload });
  require('./equipment-video.cjs').register(app, { ...full, upload });
  require('./manual-workflows.cjs').register(app, { ...full, upload });
  require('./map-editing.cjs').register(app, { ...full, upload });
}
module.exports = { registerOperations, stages, stageNames };
