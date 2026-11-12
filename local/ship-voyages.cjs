const { randomUUID } = require('crypto');
const { readTracks, trackSelection, trackEvidence, evidenceHeading } = require('./mobile-tracks.cjs');
const standards = ['Ⅰ类','Ⅱ类','Ⅲ类','Ⅳ类','Ⅴ类'];
const waterLabel = value => standards[value - 1] ?? '未填写';
const view = row => ({
  id:row.id, vesselNumber:row.vessel_number, waterName:row.water_name,
  waterStandard:row.water_standard, source:row.source,
  startAt:row.start_at, endAt:row.end_at, version:row.version
});

function describeVoyage(voyage, samples) {
  const compare = (a,b) => a.measured_at-b.measured_at || a.id.localeCompare(b.id);
  let first, last;
  for (const sample of samples) {
    if (!first || compare(sample,first)<0) first=sample;
    if (!last || compare(sample,last)>0) last=sample;
  }
  const location = sample => sample ? { lon:sample.lon, lat:sample.lat } : null;
  return {
    ...voyage, sampleCount:samples.length,
    startLocation:location(first), endLocation:location(last),
    lastSampleAt:last?.measured_at ?? null,
    parameters:[...new Set(samples.map(sample => sample.parameter_name))].sort()
  };
}

async function readShipSelection(db, eventId, input, one, check) {
  if (input?.voyageId === undefined) return { tracks:await readTracks(db, eventId, trackSelection(input,check)) };
  check(typeof input.voyageId === 'string' && /^[0-9a-f-]{36}$/i.test(input.voyageId) &&
    input.pointId === undefined && input.source === undefined, '请选择单一的船次或来源轨迹');
  const row = await one(db, 'SELECT * FROM operation_ship_voyage WHERE event_id=? AND id=?', [eventId,input.voyageId]);
  check(row, '当前事件中没有这条船次', 404);
  const voyage = view(row), tracks = await readTracks(db, eventId, voyage);
  return { voyage:describeVoyage(voyage,tracks.flatMap(track => track.samples)), tracks };
}

function shipEvidence({voyage, tracks}) {
  if (!voyage) return trackEvidence(tracks[0]);
  return {
    heading:evidenceHeading,
    content:[
      `船舶编号：${voyage.vesselNumber}。船次编号：${voyage.id}。版本：${voyage.version}`,
      `水体名称：${voyage.waterName}。登记水质标准：${waterLabel(voyage.waterStandard)}`,
      `登记时段（UTC）：${voyage.startAt.toISOString()} 至 ${voyage.endAt.toISOString()}`,
      `共 ${voyage.sampleCount} 条有效样本，按点位和监测项目分别统计。`,
      ...tracks.map(track => trackEvidence(track).content)
    ].join('\n\n')
  };
}

function register(app, c) {
  const { base, route, tx, rows, one, body, date, text, check, event, manage, optimistic, audit } = c;
  const root = `${base}/events/:id/mobile-tracks/voyages`;
  app.get(root, route(async (req,res) => {
    const result = await tx(async db => {
      const e = await event(db,req.params.id,req.localUser);
      const voyages = (await rows(db,'SELECT * FROM operation_ship_voyage WHERE event_id=? ORDER BY start_at DESC,id',[e.id])).map(view);
      if (!voyages.length) return [];
      const samples = await rows(db,`
        SELECT v.id AS voyage_id,m.id,m.lon,m.lat,m.measured_at,p.parameter_name
        FROM operation_ship_voyage v JOIN operation_point p ON p.event_id=v.event_id
        JOIN operation_measurement m ON m.point_id=p.id AND BINARY m.source=BINARY v.source
          AND m.measured_at BETWEEN v.start_at AND v.end_at
        WHERE v.event_id=? AND m.quality='accepted' AND m.voided=0 AND m.lon IS NOT NULL AND m.lat IS NOT NULL
      `,[e.id]);
      const byVoyage = new Map(voyages.map(voyage => [voyage.id,[]]));
      for (const sample of samples) byVoyage.get(sample.voyage_id).push(sample);
      return voyages.map(voyage => describeVoyage(voyage,byVoyage.get(voyage.id)));
    });
    res.json(result);
  }));
  app.get(root+'/:voyageId', route(async (req,res) => {
    const result = await tx(async db => {
      const e = await event(db,req.params.id,req.localUser);
      return readShipSelection(db,e.id,req.params,one,check);
    });
    res.json(result);
  }));
  const save = route(async (req,res) => {
    const input = body(req), editing = !!req.params.voyageId;
    const id = await tx(async db => {
      const e = await event(db,req.params.id,req.localUser,true,true);
      manage(req.localUser,e);
      const start = date(input.startAt,'船次开始时间'), end = date(input.endAt,'船次结束时间');
      check(start.getUTCMilliseconds()===0 && end.getUTCMilliseconds()===0 && start < end,
        '船次起止时间精确到秒，开始时间须早于结束时间');
      const source = text(input.source,'采样数据来源',100);
      const vessel = text(input.vesselNumber,'船舶编号',100), water = text(input.waterName,'水体名称',200);
      const standard = input.waterStandard ?? null;
      check(standard===null || Number.isInteger(standard) && standard>=1 && standard<=5,'请选择Ⅰ类至Ⅴ类水质标准');
      const id = editing ? req.params.voyageId : randomUUID();
      if (editing) {
        const current = await one(db,'SELECT version FROM operation_ship_voyage WHERE event_id=? AND id=?',[e.id,id]);
        check(current,'当前事件中没有这条船次',404);
        optimistic(current,input);
      }
      const overlap = await one(db,`SELECT id FROM operation_ship_voyage
        WHERE event_id=? AND BINARY source=BINARY ? AND id<>? AND start_at<=? AND end_at>=? LIMIT 1`,
      [e.id,source,id,end,start]);
      check(!overlap,'同一事件的同一来源已有重叠船次，请调整起止时间',409);
      if (editing) await rows(db,`UPDATE operation_ship_voyage SET vessel_number=?,water_name=?,water_standard=?,
        source=?,start_at=?,end_at=?,version=version+1 WHERE id=?`,[vessel,water,standard,source,start,end,id]);
      else await rows(db,`INSERT INTO operation_ship_voyage (vessel_number,water_name,water_standard,source,start_at,end_at,id,event_id)
        VALUES(?,?,?,?,?,?,?,?)`,[vessel,water,standard,source,start,end,id,e.id]);
      await audit(db,req.localUser,editing?'ship.voyage.update':'ship.voyage.create',e.id,{voyageId:id,vesselNumber:vessel});
      return id;
    });
    res.status(editing?200:201).json({id});
  });
  app.post(root,save);
  app.put(root+'/:voyageId',save);
}

module.exports = { register, readShipSelection, shipEvidence, waterLabel };
