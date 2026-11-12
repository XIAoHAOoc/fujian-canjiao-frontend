const reference = require('./monitoring-reference.json');

const methodsForProject = project => reference.methods.filter(row => row.project === project?.trim());
const containersForProject = project => reference.containers.filter(row => row.project === project?.trim());

function methodCandidates(project, records = []) {
  const original = methodsForProject(project).map(row => ({
    id: `original-${row.id}`, method: row.method,
    reference: `${reference.source}（方法条目 ${row.id}）`, origin: '原站资料'
  }));
  const library = records.filter(row => row.data?.monitoringProject?.trim() === project?.trim() && row.data?.monitoringWay?.trim())
    .map(row => ({ id: row.id, method: row.data.monitoringWay, origin: '本地资料库',
      reference: row.data.reference || `检测方法资料《${row.title}》（版本 ${row.version}）` }));
  return [...original, ...library];
}

function addReferenceRows(rows, candidates, keys, fillField) {
  const draft = [...rows];
  let changed = 0;
  for (const candidate of candidates) {
    const index = draft.findIndex(row => keys.every(key => row[key] === candidate[key]));
    if (index === -1) {
      if (draft.length >= 100) return { rows, changed: 0, overflow: true };
      draft.push(candidate);
    } else {
      const existing = draft[index];
      if (!fillField || existing[fillField]?.trim()) continue;
      const blanks = Object.fromEntries(Object.entries(candidate).filter(([key]) => !existing[key]));
      draft[index] = { ...existing, ...blanks, [fillField]: candidate[fillField] };
    }
    changed++;
  }
  return { rows: draft, changed, overflow: false };
}

module.exports = { reference, methodsForProject, containersForProject, addReferenceRows, methodCandidates };
