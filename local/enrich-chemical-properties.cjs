const supplements = require('./chemical-property-supplements.json');
const physprop = require('./chemical-physprop-supplements.json');
const catalog = require('./catalog.json');

const fields = new Set(catalog.find(item => item.key === 'chemical').fields.map(field => field.key));
const byCas = new Map(supplements.map(item => [item.cas, item.sources]));
const physpropByCas = new Map(physprop.map(item => [item.cas, item.sources]));
for (const { cas, sources } of [...supplements, ...physprop]) {
  if (!/^\d{2,7}-\d{2}-\d$/.test(cas)) throw new Error(`无效 CAS 号 ${cas}`);
  for (const source of sources) {
    if (!source.url.startsWith('https://') || Object.keys(source.values).some(key => !fields.has(key))) {
      throw new Error(`无效的补充来源或字段 ${cas}`);
    }
  }
}

function formulaComposition(formula) {
  const text = formula.trim().replace(/[₀-₉]/g, digit => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(digit)));
  if (!/^(?:[A-Z][a-z]?\d*)+$/.test(text)) return null;
  const atoms = new Map();
  for (const [, symbol, count] of text.matchAll(/([A-Z][a-z]?)(\d*)/g)) {
    atoms.set(symbol, (atoms.get(symbol) ?? 0) + Number(count || 1));
  }
  return JSON.stringify([...atoms].sort());
}

function canUsePureCompoundProperties(data, source) {
  const names = [data.name, data.synonyms, data.nameEn, data.synonymsEn].join(' ');
  if (/溶液|混合物|盐酸|氨水|福尔马林|水溶|水合物|\b(?:aqueous|solution|mixture|hydrate)\b/i.test(names)) {
    return false;
  }
  const existingFormula = String(data.mf ?? '').trim();
  return !existingFormula || formulaComposition(existingFormula) === formulaComposition(source.values.mf);
}

function fillChemicalProperties(data) {
  // A few original CAS entries have leading spaces or a zero-padded check digit.
  const cas = String(data.casNo ?? '').trim().replace(/-0(\d)$/, '-$1');
  const sources = [
    ...byCas.get(cas) ?? [],
    ...(physpropByCas.get(cas) ?? []).filter(source => canUsePureCompoundProperties(data, source)),
  ];
  const applied = [];
  for (const { label, url, values } of sources) {
    const added = Object.keys(values).filter(key => data[key] == null || (typeof data[key] === 'string' && !data[key].trim()));
    if (!added.length) continue;
    for (const key of added) data[key] = values[key];
    applied.push({ label, url, fields: added });
  }
  if (applied.length) {
    const previous = data._provenance?.supplements ?? [];
    data._provenance = { ...data._provenance, supplements: [...previous, ...applied] };
  }
  return applied.reduce((count, source) => count + source.fields.length, 0);
}

async function main() {
  const mysql = require('mysql2/promise');
  const config = require('../.local/config.json');
  const reference = require('./investigation-reference.json');
  const db = await mysql.createConnection({
    host: '127.0.0.1', port: config.dbPort, user: 'root', password: config.dbPassword, database: config.database,
  });
  try {
    const [records] = await db.query("SELECT id, data_json, version FROM operation_record WHERE kind='chemical' AND archived=0");
    const result = { updatedRecords: 0, filledFields: 0 };
    await db.beginTransaction();
    for (const record of records) {
      const data = JSON.parse(record.data_json);
      if (data._provenance?.source !== reference.source) continue;
      const count = fillChemicalProperties(data);
      if (!count) continue;
      const [updated] = await db.execute(
        'UPDATE operation_record SET data_json=?, version=version+1 WHERE id=? AND version=? AND archived=0',
        [JSON.stringify(data), record.id, record.version],
      );
      if (updated.affectedRows !== 1) throw new Error('有记录同时被修改，请重新运行补充脚本。');
      result.updatedRecords++;
      result.filledFields += count;
    }
    await db.commit();
    console.log(JSON.stringify(result));
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    await db.end();
  }
}

module.exports = { fillChemicalProperties };
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
