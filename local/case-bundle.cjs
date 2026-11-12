const fs = require('fs/promises');
const path = require('path');
const {randomUUID, createHash} = require('crypto');
const JSZip = require('jszip');
const multer = require('multer');
const {pattern, actionImageFields, projectImagePath} = require('./media-paths.cjs');
const {validate, fields} = require('./case-authoring.cjs');

const MB = 1024 * 1024;
const checksum = buffer => createHash('sha256').update(buffer).digest('hex');
const imageReferences = definition => definition.stages.flatMap(stage => stage.actions.flatMap(action =>
  actionImageFields.flatMap(field => [].concat(action[field] || []))));

function readEntry(entry, limit, check) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    const stream = entry.internalStream('nodebuffer');
    stream.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > limit) {
        stream.pause();
        try { check(false, '素材包解压内容超出大小限制'); } catch (error) { reject(error); }
        return;
      }
      chunks.push(chunk);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.resume();
  });
}

async function parseBundle(buffer, check) {
  let zip;
  try { zip = await JSZip.loadAsync(buffer); } catch { check(false, '素材包 ZIP 格式无效'); }
  const entries = Object.values(zip.files).filter(entry => !entry.dir);
  check(entries.length <= 501 && zip.file('cases.json'), '素材包缺少案例清单或文件过多');
  let manifest;
  try { manifest = JSON.parse((await readEntry(zip.file('cases.json'), 24*MB, check)).toString('utf8')); }
  catch (error) { if (error.status) throw error; check(false, '素材包案例清单无法读取'); }
  check(manifest?.format === 'local-case-bundle-1' && Array.isArray(manifest.cases) &&
    manifest.cases.length > 0 && manifest.cases.length <= 20, '素材包须包含 1～20 例案例');
  check(Array.isArray(manifest.assets) && manifest.assets.length <= 500, '素材清单无效');
  const definitions = manifest.cases.map(item => validate(item.definition));
  const references = new Set(definitions.flatMap(imageReferences));
  const assets = new Map();
  const filenames = new Set(['cases.json']);
  const {fileTypeFromBuffer} = await import('file-type');
  let total = 0;
  for (const item of manifest.assets) {
    check(item && typeof item.source === 'string' && references.has(item.source) && !assets.has(item.source), '素材引用缺失或重复');
    check(typeof item.sha256 === 'string' && /^[a-f0-9]{64}$/.test(item.sha256) &&
      item.file === `assets/${item.sha256}` && zip.file(item.file), '素材文件名称或校验信息无效');
    const bytes = await readEntry(zip.file(item.file), 5*MB, check);
    total += bytes.length;
    check(total <= 80*MB, '素材总大小不能超过 80 MB');
    check(checksum(bytes) === item.sha256, '素材校验失败，请重新导出');
    const type = await fileTypeFromBuffer(bytes).catch(() => null);
    check(['image/png','image/jpeg','image/webp'].includes(type?.mime), '素材包中存在无效图片');
    const filename = typeof item.filename === 'string' ? path.basename(item.filename.replace(/\\/g, '/')).slice(0,200) : `图片.${type.ext}`;
    assets.set(item.source, {bytes, filename, mime:type.mime, sha256:item.sha256});
    filenames.add(item.file);
  }
  check([...references].every(reference => assets.has(reference)), '素材包未包含全部案例图片');
  check(entries.every(entry => filenames.has(entry.name) && entry.name === entry.unsafeOriginalName), '素材包包含清单以外的文件或无效路径');
  return {definitions, assets};
}

function register(app, context, {list, insert}) {
  const {base, pool, config, route, tx, one, rows, check, teacher, audit} = context;
  const mediaRoot = path.resolve(config.teachingMediaRoot || '.local/attachments/teaching-media');
  const projectRoot = path.resolve(__dirname, '../next/public');
  const upload = multer({storage:multer.memoryStorage(), limits:{fileSize:50*MB, files:1, fields:3}});
  const authorize = (req, _res, next) => { teacher(req.localUser); next(); };
  app.get(`${base}/cases/export.zip`, route(async (req,res) => {
    teacher(req.localUser);
    const library = await list(req);
    const ids = String(req.query.ids || '').split(',').map(Number);
    const selected = library.filter(item => ids.includes(item.eventId));
    check(selected.length > 0 && selected.length <= 20 && ids.length === selected.length, '请选择 1～20 例有效案例');
    const cases = selected.map(item => ({definition:validate(Object.fromEntries([...fields.map(field => [field,item[field]]), ['stages',item.stages]]))}));
    const user = {...req.localUser, access:req.localAccess};
    const zip = new JSZip();
    const assets = [];
    const {fileTypeFromBuffer} = await import('file-type');
    let total = 0;
    for (const source of new Set(cases.flatMap(item => imageReferences(item.definition)))) {
      check(assets.length < 500, '素材超过 500 张，请减少导出案例数量');
      let file, filename;
      const id = source.match(pattern)?.[1].toLowerCase();
      if (id) {
        await require('./media.cjs').validateReferences(pool, {stages:[{actions:[{effectImage:source}]}]}, user, check);
        const media = await one(pool, 'SELECT filename FROM teaching_media WHERE id=?', [id]);
        file = path.join(mediaRoot,id); filename = media.filename;
      } else {
        check(projectImagePath(source), '项目素材路径无效');
        const corrected = source.endsWith('/便携式氨气检测仪.png') ? `${source.slice(0,-4)}.jpg` : source;
        file = path.resolve(projectRoot, `.${decodeURIComponent(corrected)}`);
        filename = path.basename(file);
        const resolved = await fs.realpath(file).catch(() => null);
        check(resolved && resolved.startsWith(projectRoot+path.sep), `项目素材缺失：${filename}`, 409);
      }
      const bytes = await fs.readFile(file).catch(() => null);
      check(bytes && bytes.length <= 5*MB, `图片缺失或超过 5 MB：${filename}`, 409);
      const type = await fileTypeFromBuffer(bytes).catch(() => null);
      check(['image/png','image/jpeg','image/webp'].includes(type?.mime), `图片格式无法打包：${filename}`,409);
      total += bytes.length;
      check(total <= 40*MB, '素材超过 40 MB，请分批导出');
      const sha256 = checksum(bytes), entry = `assets/${sha256}`;
      zip.file(entry,bytes);
      assets.push({source,filename,sha256,file:entry});
    }
    zip.file('cases.json',JSON.stringify({format:'local-case-bundle-1',cases,assets}));
    const buffer = await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
    check(buffer.length <= 50*MB, '素材包超过 50 MB，请分批导出');
    res.type('application/zip').attachment('teaching-cases.zip').send(buffer);
  }));
  app.post(`${base}/cases/bundle-preview`, authorize, upload.single('file'), route(async (req,res) => {
    check(req.file, '请选择案例素材包');
    const parsed = await parseBundle(req.file.buffer,check);
    res.json({definitions:parsed.definitions, imageCount:parsed.assets.size, hash:checksum(req.file.buffer), requestId:randomUUID()});
  }));
  app.post(`${base}/cases/bundle-import`, authorize, upload.single('file'), route(async (req,res) => {
    check(req.file && /^[a-f0-9-]{36}$/i.test(req.body.requestId || ''), '请选择已预览的素材包');
    const hash = checksum(req.file.buffer);
    check(hash === req.body.hash, '素材包已变化，请重新预览');
    const parsed = await parseBundle(req.file.buffer,check);
    check(!parsed.assets.size || req.localUser.role==='admin' || !req.localAccess?.restricted ||
      req.localAccess.apis.includes('teaching-media.write'), '当前功能角色没有导入图片素材的权限', 403);
    const written = [];
    try {
      const result = await tx(async db => {
        await one(db,'SELECT id FROM teaching_user WHERE id=? FOR UPDATE',[req.localUser.id]);
        const old = await one(db,'SELECT * FROM operation_case_import WHERE request_id=?',[req.body.requestId]);
        if (old) {
          check(old.owner_id===req.localUser.id && old.payload_hash===hash, '导入标识已用于其他内容',409);
          return {...JSON.parse(old.result_json),repeated:true};
        }
        await fs.mkdir(mediaRoot,{recursive:true});
        const paths = new Map();
        for (const [source, asset] of parsed.assets) {
          const id = randomUUID(), file = path.join(mediaRoot,id);
          const handle = await fs.open(file,'wx');
          written.push(file);
          try { await handle.writeFile(asset.bytes); } finally { await handle.close(); }
          await rows(db,'INSERT INTO teaching_media(id,owner_id,filename,mime,bytes,sha256) VALUES(?,?,?,?,?,?)',
            [id,req.localUser.id,asset.filename,asset.mime,asset.bytes.length,asset.sha256]);
          paths.set(source,`/local-media/${id}`);
        }
        const ids = [];
        for (const definition of parsed.definitions) {
          for (const stage of definition.stages) for (const action of stage.actions) {
            for (const field of actionImageFields) {
              if (Array.isArray(action[field])) action[field] = action[field].map(reference => paths.get(reference));
              else if (action[field]) action[field] = paths.get(action[field]);
            }
          }
          ids.push(await insert(db,definition,{...req.localUser,access:req.localAccess}));
        }
        const result = {ids,count:ids.length,imageCount:paths.size};
        await rows(db,'INSERT INTO operation_case_import(request_id,owner_id,payload_hash,result_json) VALUES(?,?,?,?)',
          [req.body.requestId,req.localUser.id,hash,JSON.stringify(result)]);
        await audit(db,req.localUser,'case.bundle.import',req.body.requestId,result);
        return result;
      });
      res.status(201).json(result);
    } catch (error) {
      await Promise.all(written.map(file => fs.unlink(file).catch(() => {})));
      throw error;
    }
  }));
}

module.exports = {register};
