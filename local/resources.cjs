const { randomUUID } = require('crypto');
const { destination } = require('./models.cjs');
function distance(a, b) {
  const r = Math.PI / 180, dlat = (b[1] - a[1]) * r, dlon = (b[0] - a[0]) * r;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dlon / 2) ** 2;
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(Math.min(1, h)), Math.sqrt(Math.max(0, 1 - h)));
}
function register(app, c) {
  const { base, pool, route, tx, rows, one, body, number, text, check, event, manage, record, optimistic, teacher, audit, catalog, scope, parse } = c;
  const milli = (value, label, min = 0) => { number(value, label, min, 1e9); const result = Math.round(value * 1000); check(Math.abs(value * 1000 - result) < 0.00001, `${label}最多三位小数`); return result; };
  app.get(`${base}/inventory`, route(async (req, res) => {
    const u = req.localUser;
    const list = await rows(pool, `SELECT i.*,r.title AS name,r.kind,r.published,r.archived,r.data_json FROM operation_inventory i JOIN operation_record r ON r.id=i.record_id WHERE r.archived=0 AND ${u.role === 'admin' ? '1=1' : '(i.owner_id=? OR r.published=1)'} ORDER BY i.name`, u.role === 'admin' ? [] : [u.id]);
    res.json(list.map(r => ({ ...r, total: Number(r.total_milli) / 1000, reserved: Number(r.reserved_milli) / 1000, available: (Number(r.total_milli) - Number(r.reserved_milli)) / 1000, data: parse(r.data_json), canEdit: u.role === 'admin' || r.owner_id === u.id })));
  }));
  app.post(`${base}/inventory`, route(async (req, res) => {
    teacher(req.localUser); const input = body(req), id = randomUUID();
    await tx(async db => {
      const r = await record(db, input.recordId, req.localUser, true, true);
      check(!r.archived && catalog.find(d => d.key === r.kind)?.group === '应急资源', '请选择有效的应急资源资料');
      await rows(db, 'INSERT INTO operation_inventory(id,record_id,owner_id,name,unit,total_milli) VALUES(?,?,?,?,?,?)', [id, r.id, req.localUser.id, r.title, text(input.unit, '数量单位', 40), milli(input.total, '总数量')]);
      await audit(db, req.localUser, 'inventory.create', id, { recordId: r.id });
    }); res.status(201).json({ id });
  }));
  app.put(`${base}/inventory/:id`, route(async (req, res) => {
    teacher(req.localUser); const input = body(req); await tx(async db => {
      const i = await one(db, 'SELECT * FROM operation_inventory WHERE id=? FOR UPDATE', [req.params.id]); check(i, '库存不存在', 404);
      check(req.localUser.role === 'admin' || i.owner_id === req.localUser.id, '无权修改该库存', 403); optimistic(i, input);
      const total = milli(input.total, '总数量'); check(total >= Number(i.reserved_milli), '总数量不能小于已调度数量', 409);
      await rows(db, 'UPDATE operation_inventory SET total_milli=?,version=version+1 WHERE id=?', [total, i.id]); await audit(db, req.localUser, 'inventory.adjust', i.id, { from: Number(i.total_milli) / 1000, to: total / 1000, reason: text(input.reason, '调整依据', 3000) });
    }); res.json({ message: '库存已调整' });
  }));
  app.get(`${base}/events/:id/dispatches`, route(async (req, res) => {
    await event(pool, req.params.id, req.localUser);
    const data = await rows(pool, 'SELECT d.*,i.name,i.unit FROM operation_dispatch d JOIN operation_inventory i ON i.id=d.inventory_id WHERE d.event_id=? ORDER BY d.created_at DESC', [req.params.id]);
    res.json(data.map(d => ({ ...d, quantity: Number(d.quantity_milli) / 1000, returned: Number(d.returned_milli) / 1000 })));
  }));
  app.post(`${base}/events/:id/dispatches`, route(async (req, res) => {
    const input = body(req), quantity = milli(input.quantity, '调度数量', 0.001), requestId = text(input.requestId, '调度请求标识', 36);
    const id = await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true); manage(req.localUser, e);
      const existing = await one(db, 'SELECT * FROM operation_dispatch WHERE request_id=?', [requestId]);
      if (existing) { check(existing.event_id === e.id && existing.inventory_id === input.inventoryId && existing.actor_id === req.localUser.id && Number(existing.quantity_milli) === quantity, '请求标识已被其他调度使用', 409); return existing.id; }
      const i = await one(db, 'SELECT i.*,r.published,r.archived FROM operation_inventory i JOIN operation_record r ON r.id=i.record_id WHERE i.id=? FOR UPDATE', [text(input.inventoryId, '资源', 36)]);
      check(i && !i.archived, '资源不存在或已归档', 404); check(req.localUser.role === 'admin' || i.owner_id === req.localUser.id || i.published, '资源尚未共享', 403);
      check(Number(i.total_milli) - Number(i.reserved_milli) >= quantity, '可用库存不足', 409);
      const id = randomUUID(); await rows(db, 'UPDATE operation_inventory SET reserved_milli=reserved_milli+?,version=version+1 WHERE id=?', [quantity, i.id]);
      await rows(db, 'INSERT INTO operation_dispatch(id,event_id,inventory_id,actor_id,quantity_milli,purpose,request_id) VALUES(?,?,?,?,?,?,?)', [id, e.id, i.id, req.localUser.id, quantity, text(input.purpose, '调度用途', 5000), requestId]);
      await audit(db, req.localUser, 'resource.dispatch', e.id, { dispatchId: id, inventoryId: i.id, quantity: quantity / 1000 }); return id;
    }); res.status(201).json({ id });
  }));
  app.post(`${base}/dispatches/:id/return`, route(async (req, res) => {
    const input = body(req), quantity = milli(input.quantity, '归还数量', 0.001);
    await tx(async db => {
      const target = await one(db, 'SELECT * FROM operation_dispatch WHERE id=?', [req.params.id]); check(target, '调度记录不存在', 404);
      const e = await event(db, target.event_id, req.localUser, true, true); manage(req.localUser, e);
      await one(db, 'SELECT id FROM operation_inventory WHERE id=? FOR UPDATE', [target.inventory_id]);
      const d = await one(db, 'SELECT * FROM operation_dispatch WHERE id=? FOR UPDATE', [target.id]); optimistic(d, input);
      check(quantity <= Number(d.quantity_milli) - Number(d.returned_milli), '归还数量超过尚未归还数量', 409);
      await rows(db, 'UPDATE operation_dispatch SET returned_milli=returned_milli+?,version=version+1 WHERE id=?', [quantity, d.id]);
      await rows(db, 'UPDATE operation_inventory SET reserved_milli=reserved_milli-?,version=version+1 WHERE id=?', [quantity, d.inventory_id]);
      await audit(db, req.localUser, 'resource.return', e.id, { dispatchId: d.id, quantity: quantity / 1000, reason: text(input.reason, '归还记录', 3000) });
    }); res.json({ message: '资源已归还' });
  }));
  const geometry = value => {
    check(value && typeof value === 'object', '请提供空间标注');
    check(['Point', 'LineString', 'Polygon'].includes(value.type), '支持点、路线和多边形');
    const point = p => { check(Array.isArray(p) && p.length === 2, '坐标须为经度、纬度'); number(p[0], '经度', -180, 180); number(p[1], '纬度', -90, 90); return p; };
    if (value.type === 'Point') point(value.coordinates);
    else if (value.type === 'LineString') { check(Array.isArray(value.coordinates) && value.coordinates.length >= 2 && value.coordinates.length <= 1000, '路线须有2～1000个坐标'); value.coordinates.forEach(point); }
    else {
      check(Array.isArray(value.coordinates) && value.coordinates.length >= 1 && value.coordinates.length <= 20, '多边形环结构无效');
      for (const ring of value.coordinates) { check(Array.isArray(ring) && ring.length >= 4 && ring.length <= 1000, '多边形须有闭合边界'); ring.forEach(point); check(JSON.stringify(ring[0]) === JSON.stringify(ring[ring.length - 1]), '多边形边界须闭合'); }
    }
    check(JSON.stringify(value).length <= 100000, '空间标注过大'); return { type: value.type, coordinates: value.coordinates };
  };
  app.post(`${base}/events/:id/features`, route(async (req, res) => {
    const input = body(req), id = randomUUID();
    let shape = input.geometry;
    if (input.circle) {
      const lon = number(input.circle.lon, '经度', -180, 180), lat = number(input.circle.lat, '纬度', -85, 85), radius = number(input.circle.radius, '标注半径(m)', 1, 100000);
      const ring = Array.from({ length: 64 }, (_, i) => destination(lon, lat, radius, i * 360 / 64)); ring.push(ring[0]); shape = { type: 'Polygon', coordinates: [ring] };
    }
    shape = geometry(shape); check(['isolation', 'evacuation', 'route', 'area', 'point'].includes(input.category), '空间标注类型无效');
    const length = shape.type === 'LineString' ? shape.coordinates.slice(1).reduce((sum, p, i) => sum + distance(shape.coordinates[i], p), 0) : null;
    await tx(async db => {
      const e = await event(db, req.params.id, req.localUser, true, true);
      await rows(db, 'INSERT INTO operation_feature(id,event_id,author_id,name,category,geojson) VALUES(?,?,?,?,?,?)', [id, e.id, req.localUser.id, text(input.name, '标注名称'), input.category, JSON.stringify(shape)]);
      await audit(db, req.localUser, 'map.feature', e.id, { featureId: id, type: shape.type, lengthMetres: length });
    }); res.status(201).json({ id, lengthMetres: length });
  }));
  app.get(`${base}/geojson`, route(async (req, res) => {
    const user = req.localUser, s = scope(user), features = [];
    let filter = s.sql, params = s.params;
    if (req.query.eventId) { await event(pool, req.query.eventId, user); filter = 'e.id=?'; params = [req.query.eventId]; }
    const events = await rows(pool, `SELECT e.* FROM operation_event e WHERE ${filter}`, params);
    const points = await rows(pool, `SELECT p.* FROM operation_point p JOIN operation_event e ON e.id=p.event_id WHERE ${filter} AND p.active=1`, params);
    const shapes = await rows(pool, `SELECT f.* FROM operation_feature f JOIN operation_event e ON e.id=f.event_id WHERE ${filter} AND f.archived=0`, params);
    const feature = (id, geometry, properties) => ({ type: 'Feature', id, geometry, properties });
    events.filter(e => e.lon !== null && e.lat !== null).forEach(e => features.push(feature(e.id, { type: 'Point', coordinates: [e.lon, e.lat] }, { name: e.name, category: 'event', eventId: e.id })));
    points.forEach(p => features.push(feature(p.id, { type: 'Point', coordinates: [p.lon, p.lat] }, { name: p.name, category: 'monitor', eventId: p.event_id })));
    shapes.forEach(f => features.push(feature(f.id, parse(f.geojson), { ...(f.properties_json?parse(f.properties_json):{}),name: f.name, category: f.category, eventId: f.event_id,version:f.version, createdAt: f.created_at })));
    const records = await rows(pool, `SELECT * FROM operation_record WHERE archived=0 AND ${user.role === 'admin' ? '1=1' : '(owner_id=? OR published=1)'}`, user.role === 'admin' ? [] : [user.id]);
    records.forEach(r => { const d = parse(r.data_json); if (typeof d.lon === 'number' && typeof d.lat === 'number') features.push(feature(r.id, { type: 'Point', coordinates: [d.lon, d.lat] }, { name: r.title, category: 'resource', kind: r.kind })); });
    res.json({ type: 'FeatureCollection', features });
  }));
}
module.exports = { register, distance };
