const fs = require('fs');
const path = require('path');
const { randomUUID, randomBytes, createHash } = require('crypto');
const { evidenceHeading } = require('./mobile-tracks.cjs');
const { readShipSelection, shipEvidence } = require('./ship-voyages.cjs');
const { wordDocument } = require('./word-export.cjs');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reportFileExtensions = /\.(pdf|docx|xlsx|png|jpe?g|webp|geojson|csv|txt)$/i;
function register(app, c) {
  const { base, pool, config, route, tx, rows, one, body, text, check, event, manage, isManager, optimistic, parse, audit, teacher, admin, upload } = c;
  const attachmentRoot = path.resolve(config.attachmentDir || path.join('.local', 'uploads', config.database));
  fs.mkdirSync(attachmentRoot, { recursive: true });
  const reportKinds = ['investigation', 'rapid', 'monitoring', 'event', 'summary', 'improvement', 'ship-analysis'];
  const sections = value => {
    check(Array.isArray(value) && value.length >= 1 && value.length <= 30, '报告须有1～30个章节');
    return value.map(s => ({ heading: text(s.heading, '章节标题', 200), content: text(s.content, '章节正文', 20000) }));
  };
  const editableReport = report => ['draft', 'returned'].includes(report.status);
  const reportAccess = async (db, id, user, write = false) => {
    const report = await one(db, 'SELECT r.*,u.display_name AS authorName FROM operation_report r JOIN teaching_user u ON u.id=r.author_id WHERE r.id=?', [id]);
    check(report, '报告不存在', 404);
    const e = await event(db, report.event_id, user, write, write);
    if (write) {
      const locked = await one(db, 'SELECT * FROM operation_report WHERE id=? FOR UPDATE', [id]);
      return {report:locked, e};
    }
    check(isManager(user, e) || report.author_id === user.id || report.status === 'approved', '报告尚未批准发布', 403);
    check(!report.archived, '报告已移入回收站', 404);
    return {report, e};
  };
  const filesForReport = (db, id) => rows(db, 'SELECT id,filename,bytes,sha256 FROM operation_report_attachment WHERE report_id=? AND archived=0 ORDER BY created_at,id', [id]);
  const reportFileList = files => files.map(file => `${file.filename}（${file.bytes} 字节）\nSHA-256：${file.sha256}`).join('\n\n');
  const editableShipReport = async (db, req, input) => {
    const {report} = await reportAccess(db, req.params.id, req.localUser, true);
    check(report.kind === 'ship-analysis' && !report.archived, '此走航报告不可编辑', 409);
    check(report.author_id === req.localUser.id, '只有报告作者可以管理附件', 403);
    check(editableReport(report), '已提交或审核通过的报告不可修改附件', 409);
    optimistic(report, input);
    return report;
  };
  app.get(`${base}/events/:id/reports`, route(async (req, res) => {
    const e = await event(pool, req.params.id, req.localUser);
    const archived = req.query.archived === 'true', manager = isManager(req.localUser,e);
    const {voyageId} = req.query;
    if (voyageId !== undefined) check(typeof voyageId === 'string' &&
      await one(pool, 'SELECT id FROM operation_ship_voyage WHERE event_id=? AND id=?', [e.id,voyageId]),
    '当前事件中没有这条船次',404);
    const access = manager ? '1=1' : archived ? 'r.author_id=?' : "(r.author_id=? OR r.status='approved')";
    const list = await rows(pool, `SELECT r.*,u.display_name AS authorName FROM operation_report r JOIN teaching_user u ON u.id=r.author_id
      WHERE r.event_id=? AND r.archived=? ${voyageId ? 'AND r.ship_voyage_id=?' : ''} AND ${access} ORDER BY r.updated_at DESC`,
    [e.id, archived, ...(voyageId ? [voyageId] : []), ...(manager ? [] : [req.localUser.id])]);
    res.json(list.map(r => ({ ...r, sections: parse(r.sections_json) })));
  }));
  app.get(`${base}/events/:id/report-context`, route(async (req, res) => {
    const e = await event(pool, req.params.id, req.localUser);
    const taskData = await rows(pool, 'SELECT title,status,evidence,review_note FROM operation_task WHERE event_id=?', [e.id]);
    const measures = await rows(pool, "SELECT p.name,p.parameter_name,p.unit,MIN(m.value) AS minimum,MAX(m.value) AS maximum,AVG(m.value) AS mean,COUNT(*) AS samples FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id WHERE p.event_id=? AND m.quality='accepted' AND m.voided=0 GROUP BY p.id,p.name,p.parameter_name,p.unit", [e.id]);
    res.json({ event: e, tasks: taskData, monitoring: measures });
  }));
  app.post(`${base}/events/:id/reports`, route(async (req, res) => {
    const input = body(req), id = randomUUID(); check(reportKinds.includes(input.kind), '报告类型无效'); const content = sections(input.sections);
    await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true);
      let voyageId = null;
      if (input.kind === 'ship-analysis') {
        const trackPath=input.track?.voyageId
          ? `${base}/events/${e.id}/mobile-tracks/voyages/${input.track.voyageId}`
          : `${base}/events/${e.id}/mobile-tracks`;
        check(require('./access.cjs').allowed(req,'GET',trackPath), '需要对应轨迹读取权限才能引用走航数据', 403);
        check(content.length < 30 && !content.some(section => section.heading === evidenceHeading), '请预留一个章节用于走航质控数据快照');
        const selection = await readShipSelection(db,e.id,input.track,one,check);
        check(selection.tracks.length, '当前轨迹没有符合条件的质控数据', 404);
        content.push(shipEvidence(selection));
        voyageId = selection.voyage?.id ?? null;
      }
      await rows(db, 'INSERT INTO operation_report(id,event_id,author_id,title,kind,sections_json,ship_voyage_id) VALUES(?,?,?,?,?,?,?)', [id, e.id, req.localUser.id, text(input.title, '报告名称'), input.kind, JSON.stringify(content),voyageId]);
      await audit(db, req.localUser, 'report.create', e.id, { reportId: id, kind: input.kind });
    }); res.status(201).json({ id });
  }));
  app.put(`${base}/reports/:id`, route(async (req, res) => {
    const input = body(req), content = sections(input.sections); await tx(async db => {
      const {report:r,e} = await reportAccess(db, req.params.id, req.localUser, true);
      check(r.author_id === req.localUser.id, '只有报告作者可以编辑', 403);
      check(!r.archived, '请先从回收站恢复报告', 409);
      check(editableReport(r), '已提交或审核通过的报告不可修改', 409); optimistic(r, input);
      if (r.kind === 'ship-analysis') {
        const snapshot = parse(r.sections_json).find(section => section.heading === evidenceHeading);
        check(snapshot && content.length < 30 && !content.some(section => section.heading === evidenceHeading), '走航质控数据快照由系统保留，请修改报告正文');
        content.push(snapshot);
      }
      await rows(db, "UPDATE operation_report SET title=?,sections_json=?,status='draft',version=version+1 WHERE id=?", [text(input.title, '报告名称'), JSON.stringify(content), r.id]);
      await audit(db, req.localUser, 'report.edit', e.id, { reportId: r.id });
    }); res.json({ message: '报告已保存' });
  }));
  app.post(`${base}/reports/:id/status`, route(async (req, res) => {
    const input = body(req); check(['submitted', 'approved', 'returned'].includes(input.status), '报告状态无效');
    await tx(async db => {
      const {report:r,e} = await reportAccess(db, req.params.id, req.localUser, true);
      check(!r.archived, '请先从回收站恢复报告', 409);
      optimistic(r, input);
      if (input.status === 'submitted') { check(r.author_id === req.localUser.id, '只有作者可以提交报告', 403); check(r.status === 'draft', '请先保存待提交的报告', 409); }
      else { manage(req.localUser, e); check(r.status === 'submitted', '报告当前未提交审核', 409); }
      const note = input.status === 'submitted' ? null : text(input.reason, '审核意见', 10000);
      await rows(db, 'UPDATE operation_report SET status=?,review_note=?,reviewer_id=?,version=version+1 WHERE id=?', [input.status, note, input.status === 'submitted' ? null : req.localUser.id, r.id]);
      await audit(db, req.localUser, 'report.status', e.id, { reportId: r.id, status: input.status, reason: note });
    }); res.json({ message: '报告状态已更新' });
  }));
  app.post(`${base}/reports/:id/archive`, route(async (req, res) => {
    const input = body(req);
    check(typeof input.archived === 'boolean', '请选择移入回收站或恢复');
    await tx(async db => {
      const {report, e} = await reportAccess(db, req.params.id, req.localUser, true);
      check(report.author_id === req.localUser.id, '只有报告作者可以删除或恢复报告', 403);
      check(report.kind === 'ship-analysis' && editableReport(report), '只有草稿和退回的走航报告可以删除或恢复', 409);
      optimistic(report, input);
      check(Boolean(report.archived) !== input.archived, '报告回收站状态已更新', 409);
      await rows(db, 'UPDATE operation_report SET archived=?,version=version+1 WHERE id=?', [input.archived, report.id]);
      await audit(db, req.localUser, input.archived ? 'report.archive' : 'report.restore', e.id, {reportId:report.id});
    });
    res.json({message:input.archived ? '报告已移入回收站' : '报告已恢复'});
  }));
  app.get(`${base}/reports/:id/attachments`, route(async (req, res) => {
    const {report} = await reportAccess(pool, req.params.id, req.localUser);
    check(report.kind === 'ship-analysis', '报告类型不支持独立附件', 404);
    res.json({version:report.version, items:await filesForReport(pool, report.id)});
  }));
  app.post(`${base}/reports/:id/attachments`, upload.single('file'), route(async (req, res) => {
    check(req.file && reportFileExtensions.test(req.file.originalname), '请选择支持的报告附件格式');
    const input = body(req), id = randomUUID(), destination = path.join(attachmentRoot,id);
    const original = req.file.originalname;
    const decoded = Buffer.from(original,'latin1').toString('utf8');
    const filename = text(path.basename((decoded.includes('\uFFFD') || [...original].some(ch=>ch.charCodeAt(0)>255) ? original : decoded).replace(/\\/g,'/')), '文件名', 200);
    const version = typeof input.version === 'string' && /^\d+$/.test(input.version) ? Number(input.version) : null;
    const sha256 = createHash('sha256').update(req.file.buffer).digest('hex');
    let written = false;
    try {
      await tx(async db => {
        const report = await editableShipReport(db, req, {version});
        const files = await filesForReport(db, report.id);
        check(files.length < 20, '每份报告最多关联 20 个附件', 409);
        check(!files.some(file=>file.filename===filename && file.sha256===sha256), '此文件已添加到报告', 409);
        await fs.promises.writeFile(destination, req.file.buffer, {flag:'wx'});
        written = true;
        await rows(db, 'INSERT INTO operation_report_attachment(id,report_id,filename,bytes,sha256) VALUES(?,?,?,?,?)',
          [id,report.id,filename,req.file.size,sha256]);
        await rows(db, 'UPDATE operation_report SET version=version+1 WHERE id=?', [report.id]);
        await audit(db, req.localUser, 'report.file.add', report.event_id, {reportId:report.id, fileId:id, filename});
      });
    } catch (error) {
      if (written) await fs.promises.unlink(destination).catch(()=>{});
      throw error;
    }
    res.status(201).json({id, filename, bytes:req.file.size, sha256, version:version+1});
  }));
  app.get(`${base}/reports/:id/attachments/:fileId/download`, route(async (req, res) => {
    const {report} = await reportAccess(pool, req.params.id, req.localUser);
    const file = await one(pool, 'SELECT id,filename FROM operation_report_attachment WHERE id=? AND report_id=? AND archived=0',
      [req.params.fileId, report.id]);
    check(file && /^[0-9a-f-]{36}$/.test(file.id), '附件不存在', 404);
    const destination = path.join(attachmentRoot,file.id);
    check(fs.existsSync(destination), '附件文件缺失', 404);
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.download(destination,file.filename);
  }));
  app.delete(`${base}/reports/:id/attachments/:fileId`, route(async (req, res) => {
    const input = body(req);
    const version = await tx(async db => {
      const report = await editableShipReport(db, req, input);
      const file = await one(db, 'SELECT id FROM operation_report_attachment WHERE id=? AND report_id=? AND archived=0', [req.params.fileId, report.id]);
      check(file, '附件不存在', 404);
      await rows(db, 'UPDATE operation_report_attachment SET archived=1 WHERE id=?', [file.id]);
      await rows(db, 'UPDATE operation_report SET version=version+1 WHERE id=?', [report.id]);
      await audit(db, req.localUser, 'report.file.remove', report.event_id, {reportId:report.id,fileId:file.id});
      return report.version + 1;
    });
    res.json({version});
  }));
  app.get(`${base}/reports/:id/export.docx`, route(async (req, res) => {
    const {report:r,e,files} = await tx(async db => {
      const access = await reportAccess(db, req.params.id, req.localUser);
      return {...access, files:await filesForReport(db, access.report.id)};
    });
    const blocks = [
      {text:`事件：${e.name}\n作者：${r.authorName}\n状态：${r.status}\n版本：${r.version}`},
      ...parse(r.sections_json).flatMap(s=>[{heading:true,text:s.heading},{text:s.content}]),
      ...(files.length ? [{heading:true,text:'报告附件清单'},{text:reportFileList(files)}] : []),
      {text:`审核意见：${r.review_note || '尚未审核'}`}
    ];
    res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', 'attachment; filename="event-report.docx"');
    res.send(await wordDocument(r.title, blocks));
  }));
  app.get(`${base}/reports/:id/export`, route(async (req, res) => {
    const {report:r,e,files} = await tx(async db => {
      const access = await reportAccess(db, req.params.id, req.localUser);
      return {...access, files:await filesForReport(db, access.report.id)};
    });
    const content = parse(r.sections_json);
    if(files.length) content.push({heading:'报告附件清单', content:reportFileList(files)});
    res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename="event-report.html"');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src 'none'");
    res.send(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${escape(r.title)}</title><style>body{max-width:860px;margin:40px auto;padding:24px;font:16px/1.85 Arial,'Microsoft YaHei',sans-serif;color:#18334c}h1{text-align:center}h2{border-bottom:1px solid #ddd}p{white-space:pre-wrap;overflow-wrap:anywhere}footer{margin-top:40px;color:#777}@media print{body{margin:0;max-width:none}h2{break-after:avoid}p{orphans:3;widows:3}}</style><h1>${escape(r.title)}</h1><p>事件：${escape(e.name)}\n作者：${escape(r.authorName)}\n状态：${escape(r.status)}\n版本：${r.version}</p>${content.map(s => `<section><h2>${escape(s.heading)}</h2><p>${escape(s.content)}</p></section>`).join('')}<footer>报告编号：${escape(r.id)}<br>审核意见：${escape(r.review_note || '尚未审核')}</footer></html>`);
  }));
  app.post(`${base}/attachments`, upload.single('file'), route(async (req, res) => {
    check(req.file, '请选择文件'); check(/\.(pdf|docx|xlsx|png|jpe?g|webp|json|geojson|csv|txt|mp4|webm)$/i.test(req.file.originalname), '此文件类型不受支持');
    let original = req.file.originalname;
    if ([...original].every(ch => ch.charCodeAt(0) <= 255)) { const decoded = Buffer.from(original, 'latin1').toString('utf8'); if (!decoded.includes('\uFFFD')) original = decoded; }
    const input = body(req), id = randomUUID(), filename = text(path.basename(original.replace(/\\/g, '/')), '文件名', 200);
    const destination = path.join(attachmentRoot, id); let written = false;
    try {
      await tx(async db => {
        if (input.eventId) await event(db, input.eventId, req.localUser, true, true); else teacher(req.localUser);
        fs.writeFileSync(destination, req.file.buffer, { flag: 'wx' }); written = true;
        await rows(db, 'INSERT INTO operation_attachment(id,event_id,owner_id,filename,mime,bytes,sha256) VALUES(?,?,?,?,?,?,?)', [id, input.eventId || null, req.localUser.id, filename, text(req.file.mimetype || 'application/octet-stream', '文件类型', 120), req.file.size, createHash('sha256').update(req.file.buffer).digest('hex')]);
        await audit(db, req.localUser, 'attachment.upload', input.eventId || id, { attachmentId: id, filename, bytes: req.file.size });
      });
    } catch (error) { if (written) fs.unlinkSync(destination); throw error; }
    res.status(201).json({ id, filename, bytes: req.file.size });
  }));
  app.get(`${base}/attachments`, route(async (req, res) => {
    const input = req.query;
    if (input.eventId) { const e=await event(pool,input.eventId,req.localUser); res.json(await rows(pool, `SELECT a.id,a.filename,a.bytes,a.sha256,a.created_at,a.owner_id FROM operation_attachment a WHERE a.event_id=? AND a.archived=0 ${isManager(req.localUser,e)?'':"AND NOT EXISTS(SELECT 1 FROM operation_form_attachment f JOIN operation_form_record r ON r.id=f.record_id WHERE f.attachment_id=a.id AND r.author_id<>?)"} ORDER BY a.created_at DESC`, [input.eventId,...(isManager(req.localUser,e)?[]:[req.localUser.id])])); }
    else res.json(await rows(pool, 'SELECT id,filename,bytes,sha256,created_at,owner_id FROM operation_attachment WHERE owner_id=? AND archived=0 ORDER BY created_at DESC', [req.localUser.id]));
  }));
  app.get(`${base}/attachments/:id/download`, route(async (req, res) => {
    const a = await one(pool, 'SELECT * FROM operation_attachment WHERE id=? AND archived=0', [req.params.id]); check(a, '附件不存在', 404);
    check(!(await one(pool,'SELECT record_id FROM operation_record_attachment WHERE attachment_id=? LIMIT 1',[a.id])),'请从专业模型资料详情下载此文件',403);
    if (a.event_id) {const e=await event(pool,a.event_id,req.localUser);if(!isManager(req.localUser,e))check(!(await one(pool,'SELECT r.id FROM operation_form_attachment f JOIN operation_form_record r ON r.id=f.record_id WHERE f.attachment_id=? AND r.author_id<>? LIMIT 1',[a.id,req.localUser.id])),'无权下载他人的实训附件',403);} else check(a.owner_id === req.localUser.id || req.localUser.role === 'admin', '无权下载附件', 403);
    check(/^[0-9a-f-]{36}$/.test(a.id), '附件标识无效'); const file = path.join(attachmentRoot, a.id); check(fs.existsSync(file), '附件文件缺失', 404);
    res.setHeader('Content-Security-Policy', "default-src 'none'"); res.download(file, a.filename);
  }));
  app.post(`${base}/attachments/:id/archive`, route(async (req, res) => {
    await tx(async db => { const a = await one(db, 'SELECT * FROM operation_attachment WHERE id=? FOR UPDATE', [req.params.id]); check(a, '附件不存在', 404); check(!(await one(db,'SELECT record_id FROM operation_record_attachment WHERE attachment_id=? LIMIT 1',[a.id])),'请从专业模型资料详情移除此文件',403); if (a.event_id) await event(db, a.event_id, req.localUser, true, true); check(a.owner_id === req.localUser.id || req.localUser.role === 'admin', '只能归档自己的附件', 403); check(!(await one(db,"SELECT f.record_id FROM operation_form_attachment f JOIN operation_form_record r ON r.id=f.record_id WHERE f.attachment_id=? AND r.status IN ('submitted','approved','finished') LIMIT 1",[a.id])),'附件已被锁定实训记录引用，不能归档',409); await rows(db, 'UPDATE operation_attachment SET archived=1 WHERE id=?', [a.id]); await audit(db, req.localUser, 'attachment.archive', a.event_id || a.id, { attachmentId: a.id }); }); res.json({ message: '附件已归档，原文件保留在本地备份中' });
  }));
  app.get(`${base}/rooms`, route(async (req, res) => {
    const u = req.localUser;
    const list = await rows(pool, `SELECT r.* FROM operation_room r WHERE r.closed=0 AND ${u.role === 'admin' ? '1=1' : '(r.owner_id=? OR EXISTS(SELECT 1 FROM operation_participant p WHERE p.room_id=r.id AND p.user_id=?))'} ORDER BY r.created_at DESC`, u.role === 'admin' ? [] : [u.id, u.id]);
    res.json(list.map(r => ({ id: r.id, name: r.name, eventId: r.event_id, canManage: r.owner_id === u.id || u.role === 'admin', joinCode: r.owner_id === u.id || u.role === 'admin' ? r.join_code : undefined })));
  }));
  app.post(`${base}/rooms`, route(async (req, res) => {
    teacher(req.localUser); const input = body(req), id = randomUUID(), code = randomBytes(8).toString('base64url');
    await tx(async db => { if (input.eventId) await event(db, input.eventId, req.localUser, true, true); await rows(db, 'INSERT INTO operation_room(id,owner_id,event_id,name,join_code) VALUES(?,?,?,?,?)', [id, req.localUser.id, input.eventId || null, text(input.name, '会商名称'), code]); await audit(db, req.localUser, 'room.create', input.eventId || id, { roomId: id }); }); res.status(201).json({ id, joinCode: code });
  }));
  app.post(`${base}/rooms/join`, route(async (req, res) => {
    const input = body(req), id = randomUUID(); const result = await tx(async db => {
      const room = await one(db, 'SELECT * FROM operation_room WHERE join_code=? AND closed=0 FOR UPDATE', [text(input.code, '会商邀请码', 24)]); check(room, '邀请码无效或会商已结束', 404);
      if (room.event_id) await event(db, room.event_id, req.localUser);
      const [{ count }] = await rows(db, 'SELECT COUNT(*) AS count FROM operation_participant WHERE room_id=? AND last_seen>DATE_SUB(UTC_TIMESTAMP(),INTERVAL 45 SECOND)', [room.id]); check(count < 6, '会商最多同时6个终端', 409);
      await rows(db, 'INSERT INTO operation_participant(id,room_id,user_id,session_id,last_seen) VALUES(?,?,?,?,UTC_TIMESTAMP())', [id, room.id, req.localUser.id, req.localSession]); return room;
    }); res.status(201).json({ participantId: id, roomId: result.id, name: result.name });
  }));
  const participant = async (db, id, req, lock = false) => {
    const p = await one(db, `SELECT p.*,r.closed FROM operation_participant p JOIN operation_room r ON r.id=p.room_id WHERE p.id=?${lock ? ' FOR UPDATE' : ''}`, [text(id, '会商终端', 36)]);
    check(p && p.user_id === req.localUser.id && p.session_id === req.localSession, '无权操作此会商终端', 403); check(!p.closed, '会商已经结束', 409); return p;
  };
  app.get(`${base}/participants/:id/poll`, route(async (req, res) => {
    const p = await participant(pool, req.params.id, req); const after = Number(req.query.after || 0); check(Number.isSafeInteger(after) && after >= 0, '消息游标无效');
    await rows(pool, 'UPDATE operation_participant SET last_seen=UTC_TIMESTAMP() WHERE id=?', [p.id]);
    const people = await rows(pool, 'SELECT p.id,u.display_name AS name FROM operation_participant p JOIN teaching_user u ON u.id=p.user_id WHERE p.room_id=? AND p.last_seen>DATE_SUB(UTC_TIMESTAMP(),INTERVAL 45 SECOND)', [p.room_id]);
    const signals = await rows(pool, 'SELECT id,sender_id,payload FROM operation_signal WHERE target_id=? AND id>? AND created_at>DATE_SUB(UTC_TIMESTAMP(),INTERVAL 5 MINUTE) ORDER BY id LIMIT 200', [p.id, after]);
    res.json({ participants: people, signals: signals.map(s => ({ id: Number(s.id), senderId: s.sender_id, payload: parse(s.payload) })) });
  }));
  app.post(`${base}/participants/:id/signals`, route(async (req, res) => {
    const input = body(req); check(input.payload && ['offer', 'answer', 'candidate'].includes(input.payload.type) && JSON.stringify(input.payload).length <= 60000, '信令内容无效');
    await tx(async db => {
      const p = await participant(db, req.params.id, req, true);
      const target = await one(db, 'SELECT * FROM operation_participant WHERE id=? AND room_id=? AND last_seen>DATE_SUB(UTC_TIMESTAMP(),INTERVAL 45 SECOND)', [text(input.targetId, '目标终端', 36), p.room_id]); check(target && target.id !== p.id, '目标终端不在会商中', 403);
      await rows(db, 'INSERT INTO operation_signal(room_id,sender_id,target_id,payload) VALUES(?,?,?,?)', [p.room_id, p.id, target.id, JSON.stringify(input.payload)]);
      await rows(db, 'DELETE FROM operation_signal WHERE created_at<DATE_SUB(UTC_TIMESTAMP(),INTERVAL 10 MINUTE)');
    }); res.json({ message: '信令已发送' });
  }));
  app.post(`${base}/participants/:id/leave`, route(async (req, res) => {
    const p = await participant(pool, req.params.id, req); await rows(pool, 'UPDATE operation_participant SET last_seen=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 DAY) WHERE id=?', [p.id]); res.json({ message: '已离开会商' });
  }));
  app.post(`${base}/rooms/:id/close`, route(async (req, res) => {
    await tx(async db => { const room = await one(db, 'SELECT * FROM operation_room WHERE id=? FOR UPDATE', [req.params.id]); check(room, '会商不存在', 404); check(room.owner_id === req.localUser.id || req.localUser.role === 'admin', '只有主持人可结束会商', 403); await rows(db, 'UPDATE operation_room SET closed=1 WHERE id=?', [room.id]); await audit(db, req.localUser, 'room.close', room.event_id || room.id, { roomId: room.id }); }); res.json({ message: '会商已结束' });
  }));
  app.get(`${base}/admin/audit`, route(async (req, res) => { admin(req.localUser); res.json(await rows(pool, 'SELECT a.id,a.action,a.subject_id,a.detail,a.created_at,u.display_name AS actor FROM teaching_audit a JOIN teaching_user u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 1000')); }));
  async function checkOpenAssignments(db, userId) {
    const activeFlows = await rows(db, "SELECT snapshot_json,step_index FROM operation_flow_run WHERE status='running'");
    check(!activeFlows.some(flow => parse(flow.snapshot_json).steps.slice(flow.step_index)
      .some(step => step.participants.some(participant => participant.userId === userId))), '该成员仍在运行中的事件流程中承担职责', 409);
    check(!await one(db, "SELECT id FROM operation_task WHERE assignee_id=? AND status NOT IN ('done','cancelled') LIMIT 1", [userId]), '该成员仍有未完成任务', 409);
  }
  app.post(`${base}/admin/users/:id/active`, route(async (req, res) => {
    admin(req.localUser); const input = body(req); check(typeof input.active === 'boolean' && req.params.id !== req.localUser.id, '不能停用当前账号');
    await tx(async db => {
      const u = await one(db, 'SELECT id FROM teaching_user WHERE id=? AND deleted_at IS NULL FOR UPDATE', [req.params.id]); check(u, '账号不存在', 404);
      if (!input.active) await checkOpenAssignments(db, u.id);
      await rows(db, 'UPDATE teaching_user SET active=? WHERE id=?', [input.active, u.id]); if (!input.active) await rows(db, 'DELETE FROM teaching_session WHERE user_id=?', [u.id]);
      await audit(db, req.localUser, 'user.active', u.id, { active: input.active });
    }); res.json({ message: '账号状态已更新' });
  }));
  app.delete(`${base}/admin/users/:id`, route(async (req, res) => {
    admin(req.localUser);
    await tx(async db => {
      await one(db, 'SELECT id FROM system_access_state WHERE id=1 FOR UPDATE');
      const u = await one(db, 'SELECT id,username,role,deleted_at FROM teaching_user WHERE id=? FOR UPDATE', [req.params.id]);
      check(u, '账号不存在', 404);
      check(u.id !== req.localUser.id && u.role !== 'admin', '不能删除管理员账号', 403);
      if (u.deleted_at) return;
      await checkOpenAssignments(db, u.id);
      await rows(db, 'UPDATE teaching_user SET active=0,deleted_at=UTC_TIMESTAMP(),access_version=access_version+1 WHERE id=?', [u.id]);
      await rows(db, 'DELETE FROM teaching_session WHERE user_id=?', [u.id]);
      await rows(db, 'DELETE FROM system_department_member WHERE user_id=?', [u.id]);
      await rows(db, 'DELETE FROM system_role_user WHERE user_id=?', [u.id]);
      await rows(db, 'UPDATE system_access_state SET version=version+1 WHERE id=1');
      await audit(db, req.localUser, 'user.delete', u.id, { username: u.username, role: u.role });
    });
    res.json({ message: '账号已删除' });
  }));
}
module.exports = { register };
