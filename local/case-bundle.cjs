const fs = require('fs/promises');
const path = require('path');
const {createHash} = require('crypto');
const JSZip = require('jszip');
const {pattern, actionImageFields, projectImagePath} = require('./media-paths.cjs');
const {validate, fields} = require('./case-authoring.cjs');

const MB = 1024 * 1024;
const checksum = buffer => createHash('sha256').update(buffer).digest('hex');
const imageReferences = definition => definition.stages.flatMap(stage => stage.actions.flatMap(action =>
  actionImageFields.flatMap(field => [].concat(action[field] || []))));

function register(app, context, {list}) {
  const {base, pool, config, route, one, check, teacher} = context;
  const mediaRoot = path.resolve(config.teachingMediaRoot || '.local/attachments/teaching-media');
  const projectRoot = path.resolve(__dirname, '../next/public');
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
}

module.exports = {register};
