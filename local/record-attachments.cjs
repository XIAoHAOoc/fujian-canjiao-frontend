const fs = require('fs');
const path = require('path');
const { randomUUID, createHash } = require('crypto');
const extensions = /\.(inp|out|dat|txt|csv|json|geojson|xlsx|doc|docx|pdf|png|jpe?g|zip|kml|sfc|pfl|plt|nc|ncf|log)$/i;
const textFiles = /\.(inp|out|dat|txt|csv|json|geojson|kml|sfc|pfl|plt|log)$/i;
const nativeName = /^(input|predict|inpr[1-4]?|outpr[1-4]?)$/i;
const hash = buffer => createHash('sha256').update(buffer).digest('hex');
function register(app, c) {
  const { base, pool, config, route, tx, rows, one, check, text, record, audit } = c;
  const root = path.resolve(config.attachmentDir || path.join('.local', 'uploads', config.database || 'records'));
  const upload = require('multer')({ storage: require('multer').memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 2 } });
  async function access(db, req, write = false) {
    const r = await record(db, req.params.id, req.localUser, write, write);
    check(['professional-model-result','environmental-law','emergency-plan'].includes(r.kind), '此类资料不支持附件功能');
    if (write) check(!r.archived, '请先恢复已归档资料', 409);
    return r;
  }
  async function attachment(req) {
    const r = await access(pool, req);
    const a = await one(pool, 'SELECT a.* FROM operation_record_attachment ra JOIN operation_attachment a ON a.id=ra.attachment_id WHERE ra.record_id=? AND a.id=? AND a.archived=0', [r.id, text(req.params.attachmentId, '附件', 36)]);
    check(a, '附件不存在', 404);
    check(/^[0-9a-f-]{36}$/.test(a.id), '附件标识无效');
    const filename = path.join(root, a.id);
    check(fs.existsSync(filename), '附件文件不存在', 404);
    const buffer = fs.readFileSync(filename);
    check(buffer.length === a.bytes && hash(buffer) === a.sha256, '附件完整性校验失败，请联系维护教师重新上传', 409);
    return { a, buffer };
  }
  app.post(`${base}/records/:id/attachments`, upload.single('file'), route(async (req, res) => {
    check(req.file && req.file.size > 0, '请选择非空的模型原生文件或结果图');
    let original = req.file.originalname;
    if ([...original].every(ch => ch.charCodeAt(0) <= 255)) {
      const decoded = Buffer.from(original, 'latin1').toString('utf8');
      if (!decoded.includes('\uFFFD')) original = decoded;
    }
    const filename = text(path.basename(original.replace(/\\/g, '/')), '文件名', 200);
    check(extensions.test(filename) || nativeName.test(filename), '支持模型文本、表格、PDF、结果图和 ZIP 文件');
    const id = randomUUID(), destination = path.join(root, id);
    let written = false;
    try {
      await tx(async db => {
        const r = await access(db, req, true);
        fs.mkdirSync(root, { recursive: true });
        fs.writeFileSync(destination, req.file.buffer, { flag: 'wx' }); written = true;
        await rows(db, 'INSERT INTO operation_attachment(id,event_id,owner_id,filename,mime,bytes,sha256) VALUES(?,?,?,?,?,?,?)', [id, null, req.localUser.id, filename, 'application/octet-stream', req.file.size, hash(req.file.buffer)]);
        await rows(db, 'INSERT INTO operation_record_attachment(record_id,attachment_id) VALUES(?,?)', [r.id, id]);
        await audit(db, req.localUser, 'catalog.attachment', r.id, { attachmentId: id, filename, sha256: hash(req.file.buffer) });
      });
    } catch (error) { if (written) fs.unlinkSync(destination); throw error; }
    res.status(201).json({ id, filename, bytes: req.file.size });
  }));
  app.get(`${base}/records/:id/attachments`, route(async (req, res) => {
    const r = await access(pool, req);
    res.json(await rows(pool, 'SELECT a.id,a.filename,a.mime,a.bytes,a.sha256,a.created_at AS createdAt FROM operation_record_attachment ra JOIN operation_attachment a ON a.id=ra.attachment_id WHERE ra.record_id=? AND a.archived=0 ORDER BY a.created_at,a.id', [r.id]));
  }));
  app.get(`${base}/records/:id/attachments/:attachmentId/download`, route(async (req, res) => {
    const { a, buffer } = await attachment(req);
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.attachment(a.filename).type('application/octet-stream').send(buffer);
  }));
  app.get(`${base}/records/:id/attachments/:attachmentId/preview`, route(async (req, res) => {
    const { a, buffer } = await attachment(req);
    check(textFiles.test(a.filename) || nativeName.test(a.filename), '此格式请下载后使用对应软件查看', 422);
    let encoding = 'utf-8';
    if (buffer[0] === 255 && buffer[1] === 254) encoding = 'utf-16le';
    else if (buffer[0] === 254 && buffer[1] === 255) encoding = 'utf-16be';
    else check(!buffer.subarray(0, 131072).includes(0), '文件包含二进制数据，请下载后查看', 422);
    const preview = buffer.subarray(0, 131072);
    let content;
    try { content = new TextDecoder(encoding, { fatal: true }).decode(preview, { stream: buffer.length > preview.length }); }
    catch { encoding = 'gb18030'; content = new TextDecoder(encoding).decode(preview, { stream: buffer.length > preview.length }); }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ filename: a.filename, text: content, encoding, truncated: buffer.length > preview.length, sha256: a.sha256 });
  }));
  app.delete(`${base}/records/:id/attachments/:attachmentId`, route(async (req, res) => {
    await tx(async db => {
      const r = await access(db, req, true);
      const a = await one(db, 'SELECT a.id FROM operation_record_attachment ra JOIN operation_attachment a ON a.id=ra.attachment_id WHERE ra.record_id=? AND a.id=? AND a.archived=0 FOR UPDATE', [r.id, req.params.attachmentId]);
      check(a, '附件不存在', 404);
      await rows(db, 'UPDATE operation_attachment SET archived=1 WHERE id=?', [a.id]);
      await audit(db, req.localUser, 'catalog.attachment.archive', r.id, { attachmentId: a.id });
    });
    res.json({ message: '附件已移除，原文件保留在本地备份中' });
  }));
}
module.exports = { register };
