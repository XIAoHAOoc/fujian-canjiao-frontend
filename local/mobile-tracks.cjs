const { createHash } = require('crypto');
const { distance } = require('./resources.cjs');

function trackSelection(input, check) {
  check(input && typeof input.pointId === 'string' &&
    /^[0-9a-f-]{36}$/i.test(input.pointId) &&
    typeof input.source === 'string' && input.source.trim() && input.source.length <= 100,
  '请选择有效的走航点位和数据来源');
  return { pointId: input.pointId, source: input.source };
}

async function readTracks(db, eventId, selection) {
  const where = [], params = [eventId];
  if (selection?.pointId) { where.push('m.point_id=?'); params.push(selection.pointId); }
  if (selection) { where.push('BINARY m.source=BINARY ?'); params.push(selection.source); }
  if (selection?.startAt) {
    where.push('m.measured_at BETWEEN ? AND ?');
    params.push(selection.startAt,selection.endAt);
  }
  const [samples] = await db.execute(`
    SELECT m.id,m.point_id,m.source,m.value,m.measured_at,m.lon,m.lat,p.name,p.parameter_name,p.unit
    FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id
    WHERE p.event_id=? AND m.quality='accepted' AND m.voided=0
      AND m.lon IS NOT NULL AND m.lat IS NOT NULL
      ${where.length ? 'AND '+where.join(' AND ') : ''}
    ORDER BY m.measured_at,m.created_at,m.id
  `, params);
  const groups = new Map();
  for (const sample of samples) {
    const id = `${sample.point_id}:${sample.source}`;
    if (!groups.has(id)) groups.set(id, {
      id, pointId:sample.point_id, name:sample.name, parameter:sample.parameter_name,
      unit:sample.unit, source:sample.source, samples:[], lengthMetres:0,
      minimum:sample.value, maximum:sample.value, sum:0
    });
    const group = groups.get(id);
    const previous = group.samples.at(-1);
    if (previous) group.lengthMetres += distance([previous.lon, previous.lat], [sample.lon, sample.lat]);
    group.samples.push({ ...sample, distance:group.lengthMetres });
    group.minimum = Math.min(group.minimum, sample.value);
    group.maximum = Math.max(group.maximum, sample.value);
    group.sum += sample.value;
  }
  return [...groups.values()].map(({sum, ...group}) => ({
    ...group, count:group.samples.length, mean:sum / group.samples.length
  }));
}

const evidenceHeading = '走航质控数据快照';
function trackEvidence(track) {
  const first = track.samples[0], last = track.samples.at(-1);
  const digest = createHash('sha256').update(JSON.stringify(track.samples.map(
    ({id, measured_at, lon, lat, value}) => [id, measured_at, lon, lat, value]
  ))).digest('hex');
  return {
    heading:evidenceHeading,
    content:[
      `点位：${track.name}（${track.pointId}）`,
      `项目：${track.parameter}（${track.unit}）`,
      `数据来源：${track.source}`,
      `采样时间（UTC）：${new Date(first.measured_at).toISOString()} 至 ${new Date(last.measured_at).toISOString()}`,
      `起点：${first.lon}, ${first.lat}。终点：${last.lon}, ${last.lat}（WGS84）`,
      `样本数：${track.count}。累计距离：${track.lengthMetres.toFixed(1)} m`,
      `最小值：${track.minimum}。最大值：${track.maximum}。算术平均值：${track.mean}`,
      `样本快照 SHA-256：${digest}`,
      '统计范围为此点位、此来源下通过质控且有采样坐标的有效数据。'
    ].join('\n')
  };
}

module.exports = { readTracks, trackSelection, trackEvidence, evidenceHeading };
