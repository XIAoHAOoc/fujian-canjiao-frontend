// Import already collected source records without replacing user-created or edited records.
const mysql = require('mysql2/promise');
const { createHash } = require('crypto');
const config = require('../.local/config.json');
const catalog = require('./catalog.json');
const investigation = require('./investigation-reference.json');
const monitoring = require('./monitoring-reference.json');
const cases = require('./cases.cjs').library;

const provenance = (source, origin, retrievedAt, note) => ({ source, origin, retrievedAt, note });
const chemicalSource = provenance(investigation.source, investigation.origin, investigation.retrievedAt,
  '原站采集的历史资料；空项表示原始资料未提供。物性、限值、单位及现行适用性须结合权威资料核对，不能直接作为应急决策依据。');
const monitoringSource = provenance(monitoring.source, 'https://dev.scet.com.cn/project/fjcj', '未记录',
  '原站采集的监测参考条目；原始条目未提供完整标准编号、版本或适用条件，使用前须核验。');
const caseSource = provenance('原项目内置案例与原站案例资料', 'https://dev.scet.com.cn/project/fjcj', '未记录',
  '教学案例采用脱敏名称；原文所述时间、地点和后果仅用于案例教学。');
const definitions = new Map(catalog.map(def => [def.key, def]));
const entries = [];
function add(kind, sourceId, title, values, source) {
  const def = definitions.get(kind);
  if (!def || !title || !String(title).trim()) return;
  const data = {};
  for (const field of def.fields) {
    const value = values[field.key];
    data[field.key] = value === undefined || value === null || value === '' ? null
      : field.type === 'number' || field.type === 'integer' ? (Number.isFinite(Number(value)) ? Number(value) : null)
      : typeof value === 'object' ? value : String(value);
  }
  data._provenance = source;
  const digest = createHash('sha256').update(`fjcj-reference-v1:${kind}:${sourceId}`).digest('hex');
  const id = `${digest.slice(0,8)}-${digest.slice(8,12)}-5${digest.slice(13,16)}-a${digest.slice(17,20)}-${digest.slice(20,32)}`;
  entries.push({ id, kind, title: String(title).trim().slice(0,300), data });
}

for (const row of investigation.chemicals) add('chemical', row.id, row.name || row.nameEn || row.synonymsEn || (row.casNo && `CAS ${row.casNo}`), row, chemicalSource);
for (const row of investigation.colors) add('scjx-monitoring-substances-colour', row.id, row.characteristic, row, chemicalSource);
for (const row of investigation.odors) add('scjx-monitoring-substances-smell', row.id, row.characteristic, row, chemicalSource);
for (const row of monitoring.projects) add('scjx-monitoring-substances', row.id, `${row.pollutant} · ${row.project}`,
  { pollutantName: row.pollutant, monitoringProject: row.project }, monitoringSource);
for (const row of monitoring.methods) add('scjx-monitoring-substances-way', row.id, `${row.project} · ${row.method}`,
  { monitoringProject: row.project, monitoringWay: row.method, reference: '原站监测参考条目；标准编号和版本待核验。' }, monitoringSource);
for (const row of monitoring.containers) add('scjx-monitoring-substances-sampling', row.id, `${row.project} · ${row.container}`,
  { monitoringWay: row.project, samplingContainer: row.container }, monitoringSource);
for (const item of cases) add('event', item.builtinSourceKey || item.eventId, item.eventName, item, caseSource);
for (const item of [
  {id:'HJ589-2021',name:'突发环境事件应急监测技术规范',standardNum:'HJ 589—2021',environment:'突发环境事件',url:'https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/other/qt/202202/t20220228_970076.shtml'},
  {id:'HJ1223-2021',name:'环境空气 挥发性有机物的应急测定 便携式气相色谱-质谱法',standardNum:'HJ 1223—2021',environment:'环境空气',url:'https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/jcffbz/202202/t20220228_970090.shtml'},
  {id:'HJ1227-2021',name:'水质 挥发性有机物的应急测定 便携式顶空/气相色谱-质谱法',standardNum:'HJ 1227—2021',environment:'水质',url:'https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/jcffbz/202202/t20220228_970082.shtml'}
]) add('environmental-law', item.id, item.name,
  {name:item.name,standardNum:item.standardNum,standardCategory:'国家生态环境标准',environment:item.environment,publishingUnit:'中华人民共和国生态环境部',publishingTime:'2021-12-16T00:00:00.000Z',uploadFileUrl:item.url},
  provenance('中华人民共和国生态环境部',item.url,'2026-11-11','来源为生态环境部标准页面；版本状态和适用范围请以主管部门最新公布的信息为准。'));

async function main() {
  const db = await mysql.createConnection({host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,database:config.database,charset:'utf8mb4'});
  try {
    const [[owner]] = await db.query("SELECT id FROM teaching_user WHERE role='admin' ORDER BY created_at,id LIMIT 1");
    if (!owner) throw new Error('未找到管理员账号，请先启动并初始化本地系统。');
    const counts = {};
    await db.beginTransaction();
    for (const item of entries) {
      const [result] = await db.execute('INSERT IGNORE INTO operation_record(id,kind,owner_id,title,data_json,published) VALUES(?,?,?,?,?,1)',
        [item.id,item.kind,owner.id,item.title,JSON.stringify(item.data)]);
      counts[item.kind] = (counts[item.kind] || 0) + result.affectedRows;
    }
    await db.commit();
    console.log(JSON.stringify({prepared:entries.length,inserted:counts},null,2));
  } catch (error) {
    await db.rollback();
    throw error;
  } finally { await db.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode=1; });
