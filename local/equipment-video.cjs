const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');

const devices = ['drone', 'boat', 'vehicle'];
const videoFormats = new Map([['.mp4', 'video/mp4'], ['.webm', 'video/webm'], ['.flv', 'video/x-flv']]);

function register(app, { base, pool, config, route, tx, rows, one, check, text, event, isManager, audit, upload }) {
  const endpoint = `${base}/events/:id/equipment-videos`;
  const root = path.resolve(config.attachmentDir || path.join('.local', 'uploads', config.database), 'equipment-video');

  app.get(endpoint, route(async (req, res) => {
    const user = req.localUser;
    const currentEvent = await event(pool, req.params.id, user);
    const operator = isManager(user, currentEvent) || await one(pool,
      "SELECT 1 FROM operation_member WHERE event_id=? AND user_id=? AND role='operator'", [currentEvent.id, user.id]);
    const mayWrite = !req.localAccess?.restricted || req.localAccess.apis.includes('video.write');
    const videos = await rows(pool, `SELECT v.id,v.device,v.version,v.filename,v.mime,v.bytes,v.created_at AS uploadedAt
      FROM operation_equipment_video v
      JOIN (SELECT device,MAX(version) AS version FROM operation_equipment_video WHERE event_id=? GROUP BY device) latest
        ON latest.device=v.device AND latest.version=v.version
      WHERE v.event_id=?`, [currentEvent.id, currentEvent.id]);
    res.json({ canUpload: !!operator && mayWrite && currentEvent.stage !== 'closed', videos });
  }));

  const authorizeUpload = (req, _res, next) => event(pool, req.params.id, req.localUser, true).then(() => next(), next);
  app.post(`${endpoint}/:device`, authorizeUpload, upload.single('file'), route(async (req, res) => {
    const { device } = req.params;
    check(devices.includes(device), '设备类别无效');
    check(req.file, '请选择录像文件');
    const submittedVersion = req.body.version;
    check(typeof submittedVersion === 'string' && /^\d{1,10}$/.test(submittedVersion), '请刷新设备录像列表');
    const original = req.file.originalname;
    const decoded = Buffer.from(original, 'latin1').toString('utf8');
    const name = [...original].every(char => char.charCodeAt(0) <= 255) && !decoded.includes('\uFFFD') ? decoded : original;
    const filename = text(path.basename(name.replace(/\\/g, '/')), '文件名', 200);
    const mime = videoFormats.get(path.extname(filename).toLowerCase());
    check(mime, '请选择 MP4、WebM 或 FLV 录像');
    const { fileTypeFromBuffer } = await import('file-type');
    const detected = await fileTypeFromBuffer(req.file.buffer).catch(() => null);
    check(detected?.mime === mime, '录像内容与文件格式不符');

    const id = randomUUID();
    const destination = path.join(root, id);
    let written = false;
    try {
      const version = await tx(async db => {
        const currentEvent = await event(db, req.params.id, req.localUser, true, true);
        const latest = await one(db, `SELECT version FROM operation_equipment_video
          WHERE event_id=? AND device=? ORDER BY version DESC LIMIT 1`, [currentEvent.id, device]);
        const current = latest?.version || 0;
        check(Number(submittedVersion) === current, '录像已被更新，请刷新后重试', 409);
        await fs.mkdir(root, { recursive: true });
        const handle = await fs.open(destination, 'wx');
        written = true;
        try { await handle.writeFile(req.file.buffer); } finally { await handle.close(); }
        await rows(db, `INSERT INTO operation_equipment_video (id,event_id,device,version,owner_id,filename,mime,bytes)
          VALUES(?,?,?,?,?,?,?,?)`, [id, currentEvent.id, device, current+1, req.localUser.id, filename, mime, req.file.size]);
        await audit(db, req.localUser, 'equipment-video.upload', currentEvent.id, { id, device, version: current+1, filename, bytes: req.file.size });
        return current+1;
      });
      res.status(201).json({ id, version });
    } catch (error) {
      if (written) await fs.unlink(destination).catch(() => {});
      throw error;
    }
  }));

  app.get(`${endpoint}/:videoId/content`, route(async (req, res) => {
    const currentEvent = await event(pool, req.params.id, req.localUser);
    const video = await one(pool, 'SELECT id,mime FROM operation_equipment_video WHERE id=? AND event_id=?', [req.params.videoId, currentEvent.id]);
    check(video, '录像不存在', 404);
    const file = path.join(root, video.id);
    check(await fs.stat(file).then(stat => stat.isFile(), () => false), '录像文件缺失', 404);
    res.type(video.mime);
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.sendFile(file, { cacheControl: false });
  }));
}

module.exports = { register };
