const { randomUUID } = require('crypto');
const { readTracks } = require('./mobile-tracks.cjs');
const shipVoyages = require('./ship-voyages.cjs');
function register(app, c) {
  const { base, pool, route, tx, rows, one, body, number, date, coords, text, check, event, manage, isManager, optimistic, audit, excel, scope } = c;
  const measurement = input => {
    const measuredAt = date(input.measuredAt, '检测时间');
    check(measuredAt.getTime() <= Date.now() + 5 * 60000, '检测时间不能晚于当前时间5分钟');
    return { value: number(input.value, '检测值'), measuredAt, source: text(input.source, '数据来源', 100), ...coords(input) };
  };
  const insertMeasurement = async (db, p, user, value) => {
    check(p.active && p.plan_status === 'approved', '点位尚未审核或已停用', 409);
    const id = randomUUID();
    await rows(db, 'INSERT INTO operation_measurement(id,point_id,author_id,value,measured_at,source,lon,lat) VALUES(?,?,?,?,?,?,?,?)', [id, p.id, user.id, value.value, value.measuredAt, value.source, value.lon, value.lat]);
    await audit(db, user, 'monitor.measure', p.event_id, { measurementId: id, pointId: p.id }); return id;
  };
  app.get(`${base}/events/:id/points`, route(async (req, res) => { await event(pool, req.params.id, req.localUser); res.json(await rows(pool, 'SELECT * FROM operation_point WHERE event_id=? ORDER BY created_at', [req.params.id])); }));
  const reconcileAlert=async(db,m,reason)=>{
    const p=await one(db,'SELECT * FROM operation_point WHERE id=? FOR UPDATE',[m.point_id]);
    const a=await one(db,"SELECT * FROM operation_alert WHERE point_id=? AND measurement_id=? AND status<>'resolved' LIMIT 1 FOR UPDATE",[p.id,m.id]);if(!a)return;
    const previous=await one(db,"SELECT * FROM operation_measurement WHERE point_id=? AND voided=0 AND quality='accepted' AND ((? IS NOT NULL AND value<?) OR (? IS NOT NULL AND value>?)) ORDER BY measured_at DESC,created_at DESC LIMIT 1 FOR UPDATE",[p.id,p.lower_limit,p.lower_limit,p.upper_limit,p.upper_limit]);
    if(previous)await rows(db,'UPDATE operation_alert SET measurement_id=?,reason=? WHERE id=?',[previous.id,`${p.parameter_name}检测值${previous.value}${p.unit}仍超出配置限值；最近数据调整后，保留其他已通过质控的超限记录。`,a.id]);
    else await rows(db,"UPDATE operation_alert SET status='resolved',resolution=?,resolved_at=UTC_TIMESTAMP() WHERE id=?",[reason,a.id]);
  };
  app.post(`${base}/events/:id/points`, route(async (req, res) => {
    const input = body(req), id = randomUUID();
    const lon = number(input.lon, '经度', -180, 180), lat = number(input.lat, '纬度', -90, 90), frequency = number(input.frequencyMinutes, '监测间隔(分钟)', 1, 525600);
    check(Number.isInteger(frequency), '监测间隔须为整数分钟');
    const lower = number(input.lowerLimit, '下限', -1e15, 1e15, true), upper = number(input.upperLimit, '上限', -1e15, 1e15, true); check(lower === null || upper === null || lower <= upper, '下限不能超过上限');
    await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true); manage(req.localUser, e);
      await rows(db, 'INSERT INTO operation_point(id,event_id,name,lon,lat,parameter_name,unit,method,frequency_minutes,lower_limit,upper_limit) VALUES(?,?,?,?,?,?,?,?,?,?,?)', [id, e.id, text(input.name, '点位名称'), lon, lat, text(input.parameter, '监测项目', 100), text(input.unit, '计量单位', 40), text(input.method, '监测方法', 300), frequency, lower, upper]);
      await audit(db, req.localUser, 'monitor.plan.create', e.id, { pointId: id, lowerLimit: lower, upperLimit: upper });
    }); res.status(201).json({ id });
  }));
  app.post(`${base}/points/:id/approve`, route(async (req, res) => {
    const input = body(req); await tx(async db => {
      const p = await one(db, 'SELECT * FROM operation_point WHERE id=?', [req.params.id]); check(p, '点位不存在', 404);
      const e = await event(db, p.event_id, req.localUser, true, true); manage(req.localUser, e);
      const current = await one(db, 'SELECT * FROM operation_point WHERE id=? FOR UPDATE', [p.id]); check(current.plan_status === 'draft', '计划已经审核', 409);
      await rows(db, "UPDATE operation_point SET plan_status='approved' WHERE id=?", [p.id]); await audit(db, req.localUser, 'monitor.plan.approve', e.id, { pointId: p.id, reason: text(input.reason, '审核依据', 5000) });
    }); res.json({ message: '监测计划已审核' });
  }));
  app.post(`${base}/points/:id/measurements`, route(async (req, res) => {
    const input = measurement(body(req));
    const id = await tx(async db => {
      const p = await one(db, 'SELECT * FROM operation_point WHERE id=?', [req.params.id]); check(p, '点位不存在', 404);
      await event(db, p.event_id, req.localUser, true, true); return insertMeasurement(db, p, req.localUser, input);
    }); res.status(201).json({ id });
  }));
  const upload = require('multer')({ storage: require('multer').memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1 } });
  const importColumns = [{ header: '点位编号', key: 'pointId', width: 40 }, { header: '检测值', key: 'value', width: 18 }, { header: '检测时间', key: 'measuredAt', width: 28 }, { header: '数据来源', key: 'source', width: 24 }, { header: '经度', key: 'lon', width: 18 }, { header: '纬度', key: 'lat', width: 18 }];
  app.get(`${base}/events/:id/measurements-template.xlsx`, route(async (req, res) => {
    await event(pool, req.params.id, req.localUser); await excel(res, 'measurement-import-template', importColumns, []);
  }));
  app.post(`${base}/events/:id/measurements/import`, upload.single('file'), route(async (req, res) => {
    check(req.file && /\.xlsx$/i.test(req.file.originalname), '请选择xlsx监测数据文件');
    const workbook = new (require('exceljs').Workbook)(); try { await workbook.xlsx.load(req.file.buffer); } catch { check(false, 'Excel文件无法读取'); }
    const sheet = workbook.worksheets[0]; check(sheet && sheet.rowCount >= 2 && sheet.rowCount <= 501, '每批导入1～500行检测数据');
    const headers = {}; sheet.getRow(1).eachCell((cell, col) => { headers[String(cell.value).trim()] = col; });
    for (const column of importColumns.slice(0, 4)) check(headers[column.header], `缺少列：${column.header}`);
    const input = [];
    for (let i = 2; i <= sheet.rowCount; i++) {
      const row = sheet.getRow(i); if (!row.hasValues) continue;
      const get = label => headers[label] ? row.getCell(headers[label]).value : null;
      const at = get('检测时间'), value = { value: get('检测值'), measuredAt: at instanceof Date ? at.toISOString() : at, source: get('数据来源'), lon: get('经度'), lat: get('纬度') };
      input.push({ pointId: text(get('点位编号'), `第${i}行点位编号`, 36), value: measurement(value) });
    }
    const ids = await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true), ids = [];
      for (const item of input) { const p = await one(db, 'SELECT * FROM operation_point WHERE id=? AND event_id=?', [item.pointId, e.id]); check(p, '点位不存在或不属于当前事件'); ids.push(await insertMeasurement(db, p, req.localUser, item.value)); }
      return ids;
    }); res.json({ imported: ids.length });
  }));
  app.post(`${base}/measurements/:id/review`, route(async (req, res) => {
    const input = body(req); check(['accepted', 'rejected'].includes(input.quality), '请选择通过或拒绝');
    await tx(async db => {
      const target = await one(db, 'SELECT m.*,p.event_id FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id WHERE m.id=?', [req.params.id]); check(target, '检测记录不存在', 404);
      const e = await event(db, target.event_id, req.localUser, true, true); manage(req.localUser, e);
      const p = await one(db, 'SELECT * FROM operation_point WHERE id=? FOR UPDATE', [target.point_id]);
      const m = await one(db, 'SELECT * FROM operation_measurement WHERE id=? FOR UPDATE', [target.id]); check(!m.voided&&m.quality === 'pending', '该检测记录已经审核或已撤回', 409);optimistic(m,input);
      await rows(db, 'UPDATE operation_measurement SET quality=?,reviewer_id=?,review_note=?,version=version+1 WHERE id=?', [input.quality, req.localUser.id, text(input.reason, '质控审核意见', 5000), m.id]);
      if (input.quality === 'accepted' && (p.lower_limit !== null && m.value < p.lower_limit || p.upper_limit !== null && m.value > p.upper_limit)) {
        const current = await one(db, "SELECT id FROM operation_alert WHERE point_id=? AND status<>'resolved' LIMIT 1 FOR UPDATE", [p.id]);
        const reason = `${p.parameter_name}检测值${m.value}${p.unit}超出该点位人工配置的限值（${p.lower_limit ?? '无下限'}～${p.upper_limit ?? '无上限'}）`;
        if (current) await rows(db, 'UPDATE operation_alert SET measurement_id=?,reason=? WHERE id=?', [m.id, reason, current.id]);
        else await rows(db, 'INSERT INTO operation_alert(id,point_id,measurement_id,reason) VALUES(?,?,?,?)', [randomUUID(), p.id, m.id, reason]);
      }
      await audit(db, req.localUser, 'monitor.review', e.id, { measurementId: m.id, quality: input.quality });
    }); res.json({ message: '质控结果已保存' });
  }));
  app.put(`${base}/measurements/:id`,route(async(req,res)=>{
    const input=body(req),value=measurement(input);await tx(async db=>{
      const target=await one(db,'SELECT m.*,p.event_id FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id WHERE m.id=?',[req.params.id]);check(target,'检测记录不存在',404);const e=await event(db,target.event_id,req.localUser,true,true);
      const m=await one(db,'SELECT * FROM operation_measurement WHERE id=? FOR UPDATE',[target.id]);check(!m.voided,'检测记录已撤回',409);optimistic(m,input);check(isManager(req.localUser,e)||m.author_id===req.localUser.id&&m.quality==='pending','只有负责教师可修订已审核数据；执行人只能修改本人待审核数据',403);
      const reason=text(input.reason,'修订依据',5000);await rows(db,"UPDATE operation_measurement SET value=?,measured_at=?,source=?,lon=?,lat=?,quality='pending',reviewer_id=NULL,review_note=NULL,version=version+1 WHERE id=?",[value.value,value.measuredAt,value.source,value.lon,value.lat,m.id]);
      await reconcileAlert(db,m,'检测数据已修订且无其他已质控超限记录，等待重新质控。依据：'+reason);
      await audit(db,req.localUser,'monitor.revise',e.id,{measurementId:m.id,reason,before:{value:m.value,measuredAt:m.measured_at,source:m.source,quality:m.quality},after:value});
    });res.json({message:'数据已修订，须重新通过质控后才纳入统计'});
  }));
  app.post(`${base}/events/:id/measurements/withdraw`,route(async(req,res)=>{
    const input=body(req);check(Array.isArray(input.items)&&input.items.length>0&&input.items.length<=500,'请选择1～500条检测记录');check(new Set(input.items.map(x=>x.id)).size===input.items.length,'记录不能重复');const reason=text(input.reason,'撤回依据',5000);
    await tx(async db=>{const e=await event(db,req.params.id,req.localUser,true,true);for(const item of input.items){const m=await one(db,'SELECT m.* FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id WHERE m.id=? AND p.event_id=? FOR UPDATE',[text(item.id,'记录编号',36),e.id]);check(m&&!m.voided,'检测记录不存在、已撤回或不属于本事件',409);optimistic(m,item);check(isManager(req.localUser,e)||m.author_id===req.localUser.id&&m.quality==='pending','无权撤回这条检测记录',403);await rows(db,'UPDATE operation_measurement SET voided=1,version=version+1 WHERE id=?',[m.id]);await reconcileAlert(db,m,'检测数据撤回且无其他已质控超限记录。依据：'+reason);await audit(db,req.localUser,'monitor.withdraw',e.id,{measurementId:m.id,reason,before:m});}});res.json({message:'所选记录已撤回，原始值保留在审计中'});
  }));
  app.get(`${base}/events/:id/measurements`, route(async (req, res) => {
    await event(pool, req.params.id, req.localUser);
    res.json(await rows(pool, 'SELECT m.*,p.name AS pointName,p.parameter_name AS parameterName,p.unit,p.lower_limit,p.upper_limit,u.display_name AS authorName FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id JOIN teaching_user u ON u.id=m.author_id WHERE p.event_id=? AND m.voided=0 ORDER BY m.measured_at DESC LIMIT 2000', [req.params.id]));
  }));
  app.get(`${base}/events/:id/alerts`, route(async (req, res) => {
    await event(pool, req.params.id, req.localUser);
    res.json(await rows(pool, 'SELECT a.*,p.name AS pointName,p.parameter_name,p.unit FROM operation_alert a JOIN operation_point p ON p.id=a.point_id WHERE p.event_id=? ORDER BY a.created_at DESC', [req.params.id]));
  }));
  app.post(`${base}/alerts/:id/status`, route(async (req, res) => {
    const input = body(req); check(['acknowledged', 'resolved'].includes(input.status), '预警状态无效');
    await tx(async db => {
      const target = await one(db, 'SELECT a.*,p.event_id FROM operation_alert a JOIN operation_point p ON p.id=a.point_id WHERE a.id=?', [req.params.id]); check(target, '预警不存在', 404);
      const e = await event(db, target.event_id, req.localUser, true, true); manage(req.localUser, e);
      const a = await one(db, 'SELECT * FROM operation_alert WHERE id=? FOR UPDATE', [target.id]);
      check(a.status !== 'resolved' && a.status !== input.status, '预警状态已经变化', 409);
      await rows(db, 'UPDATE operation_alert SET status=?,resolution=?,resolved_at=? WHERE id=?', [input.status, text(input.reason, '处置依据', 10000), input.status === 'resolved' ? new Date() : null, a.id]);
      await audit(db, req.localUser, 'alert.status', e.id, { alertId: a.id, status: input.status, reason: input.reason });
    }); res.json({ message: '预警处置已保存' });
  }));
  app.get(`${base}/events/:id/monitoring-summary`, route(async (req, res) => {
    await event(pool, req.params.id, req.localUser);
    const points = await rows(pool, 'SELECT * FROM operation_point WHERE event_id=? ORDER BY name', [req.params.id]);
    const result = [];
    for (const p of points) {
      const data = await rows(pool, "SELECT value,measured_at FROM operation_measurement WHERE point_id=? AND quality='accepted' AND voided=0 ORDER BY measured_at", [p.id]);
      const values = data.map(d => d.value), latest = data[data.length - 1];
      result.push({ ...p, count: data.length, minimum: values.length ? Math.min(...values) : null, maximum: values.length ? Math.max(...values) : null,
        mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null, latest: latest || null,
        overdue: p.active && p.plan_status === 'approved' && (!latest || Date.now() - new Date(latest.measured_at).getTime() > p.frequency_minutes * 60000), series: data });
    } res.json(result);
  }));
  app.get(`${base}/events/:id/mobile-tracks`, route(async (req, res) => {
    await event(pool, req.params.id, req.localUser);
    res.json(await readTracks(pool, req.params.id));
  }));
  shipVoyages.register(app, c);
  app.get(`${base}/events/:id/mobile-tracks/export`, route(async (req, res) => {
    const {tracks,voyage} = await tx(async db => {
      const e = await event(db, req.params.id, req.localUser);
      return shipVoyages.readShipSelection(db,e.id,req.query,one,check);
    });
    check(tracks.length, '当前轨迹没有符合条件的质控数据', 404);
    await excel(res, 'ship-trend', [
      {header:'样本编号',key:'id',width:40}, {header:'采样时间（UTC）',key:'time',width:30},
      {header:'点位',key:'name',width:24}, {header:'监测项目',key:'parameter_name',width:24},
      {header:'来源',key:'source',width:24}, {header:'单位',key:'unit',width:14},
      {header:'检测值',key:'value',width:16}, {header:'经度',key:'lon',width:18},
      {header:'纬度',key:'lat',width:18}, {header:'累计距离（m）',key:'distance',width:20},
      ...(voyage ? [
        {header:'船次编号',key:'voyageId',width:40}, {header:'船次版本',key:'voyageVersion',width:12},
        {header:'船舶编号',key:'vesselNumber',width:22}, {header:'水体名称',key:'waterName',width:24},
        {header:'登记水质标准',key:'standard',width:18},
        {header:'登记开始时间（UTC）',key:'startAt',width:30}, {header:'登记结束时间（UTC）',key:'endAt',width:30}
      ] : [])
    ], tracks.flatMap(track => track.samples).sort((a,b)=>a.measured_at-b.measured_at).map(sample => ({
      ...sample, time:sample.measured_at.toISOString(),
      ...(voyage && {voyageId:voyage.id, voyageVersion:voyage.version, vesselNumber:voyage.vesselNumber,
        waterName:voyage.waterName,standard:shipVoyages.waterLabel(voyage.waterStandard),
        startAt:voyage.startAt.toISOString(),endAt:voyage.endAt.toISOString()})
    })));
  }));
  app.get(`${base}/events/:id/measurements.xlsx`, route(async (req, res) => {
    await event(pool, req.params.id, req.localUser);
    let ids=[];if(req.query.ids){check(typeof req.query.ids==='string','记录选择格式不正确');ids=req.query.ids.split(',');check(ids.length>0&&ids.length<=500&&ids.every(id=>/^[0-9a-f-]{36}$/.test(id)),'所选记录编号无效');}
    const data = await rows(pool, `SELECT m.*,p.name AS pointName,p.parameter_name AS parameterName,p.unit FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id WHERE p.event_id=? AND m.voided=0 ${ids.length?'AND m.id IN ('+ids.map(()=>'?').join(',')+')':''} ORDER BY m.measured_at`, [req.params.id,...ids]);if(ids.length)check(data.length===new Set(ids).size,'部分所选记录不属于本事件或已撤回',403);
    await excel(res, 'monitoring-data', [{ header: '点位', key: 'pointName', width: 24 }, { header: '项目', key: 'parameterName', width: 24 }, { header: '单位', key: 'unit', width: 14 }, { header: '检测值', key: 'value', width: 18 }, { header: '检测时间', key: 'measured_at', width: 26 }, { header: '数据来源', key: 'source', width: 24 }, { header: '质控状态', key: 'quality', width: 18 }, { header: '审核意见', key: 'review_note', width: 40 }, { header: '采样经度', key: 'lon', width: 18 }, { header: '采样纬度', key: 'lat', width: 18 }], data);
  }));
}
module.exports = { register };
