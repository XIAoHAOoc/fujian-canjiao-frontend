const { randomUUID } = require('node:crypto');
const ExcelJS = require('exceljs');
const { preset, run: calculateExtent, verify: verifyExtent, VERSION: caseVersion } = require('./event-diffusion.cjs');
const { phasePlanFor, phases, phaseNames } = require('./diffusion-phase-defaults.cjs');
const { landmarks } = require('./case-teaching-landmarks.cjs');
const { contains, receptorStatus } = require('./teaching-receptor-analysis.cjs');
const { diffusionDisplay } = require('./diffusion-display.cjs');
const { gasContour } = require('./gas-contours.cjs');
const { calculatePuff, scope:puffScope } = require('./classroom-puff.cjs');
const river = require('./classroom-river.cjs');
const { runModel, destination } = require('./models.cjs');
const { allowed } = require('./access.cjs');
const { validateProgressUpdate } = require('./case-authoring.cjs');
const { mediaId, caseHasImage, serveImage } = require('./media.cjs');
const lessonPacks = require('./diffusion-lesson-pack.json');
const readingKinds = require('./catalog.json').filter(item=>[
  'fzjx-teaching-information-card','scjx-monitoring-substances',
  'scjx-monitoring-substances-sampling','scjx-monitoring-substances-way'
].includes(item.key));

const base = '/local-api/ops/teaching/diffusion';
const cases = ['ach-hcn', 'trichloroethylene'].map(id => ({ id, name:preset(id).name }));
cases.push({id:river.id,name:river.scenario.name});
const isManager = (user, event) => user.role === 'admin' || user.role === 'teacher' && event.owner_id === user.id;
const plume = '本地高斯烟羽', puff = '本地高斯烟团';
const modelOptions = [
  { id:plume, name:'稳态高斯烟羽', scope:'用于连续点源和恒定风场下的稳态地面浓度练习。' },
  { id:puff, name:'瞬时高斯烟团', scope:puffScope }
];
const optionsFor = scenarioId => scenarioId===river.id ? [{id:river.model,name:river.model,scope:river.scope}] : modelOptions;
const caseLandmarks = scenario => scenario.landmarks || landmarks(scenario.id);
const packFor = scenarioId => lessonPacks.find(pack=>pack.scenarioId===scenarioId);
const commonFields = [
  { key:'wind', label:'风速', unit:'m/s', min:0.1, max:30, step:0.1 },
  { key:'windFrom', label:'风的来向（从正北顺时针）', unit:'°', min:0, max:359, step:1 },
  { key:'level', label:'地面浓度阈值', unit:'mg/m³', min:0.000001, max:1e6, step:0.1 },
];
const heightField = { key:'height', label:'释放高度', unit:'m', min:0, max:200, step:1 };
const plumeFields = [
  ...commonFields, { key:'rate', label:'连续点源释放率', unit:'g/s', min:0.000001, max:1e4, step:1 }, heightField,
  { key:'horizontalDiffusion', label:'水平扩散系数', unit:'m²/s', min:0.001, max:1000, step:1 },
  { key:'verticalDiffusion', label:'垂直扩散系数', unit:'m²/s', min:0.001, max:1000, step:1 }
];
const puffFields = [
  ...commonFields,
  { key:'elapsed', label:'释放后经过时间', unit:'s', min:1, max:1200, step:10 },
  { key:'mass', label:'示踪物瞬时释放质量', unit:'kg', min:0.001, max:100, step:0.1 }, heightField,
  { key:'sigmaX', label:'沿风向标准差 σx', unit:'m', min:1, max:1000, step:1 },
  { key:'sigmaY', label:'横风向标准差 σy', unit:'m', min:1, max:1000, step:1 },
  { key:'sigmaZ', label:'垂向标准差 σz', unit:'m', min:1, max:1000, step:1 }
];
const fieldsFor = model => model===river.model ? river.fields : model===puff ? puffFields : plumeFields;
const checkDefinitions = [
  ['parameters','参数完整且单位正确'],
  ['threshold','浓度阈值有效'],
  ['model','已运行当前阶段模型'],
  ['map','已查看本次高斯地图'],
  ['landmarks','已完成假设地标判读'],
  ['conclusion','已填写实验结论'],
  ['basis','已说明参数来源、适用范围和局限'],
  ['wind','已填写扩散去向'],
  ['windMatch','风向来向与扩散去向对应'],
  ['landmarkMatch','判读与当前范围一致'],
  ['monitoring','已提出布点建议并解释监测数据'],
  ['monitoringComparison','已配对同点位、同项目及同单位的较早监测记录'],
  ['reading','已引用本阶段资料并说明用途'],
  ['resource','已选择本阶段应急资源并说明依据']
];
const requiredChecks = ['parameters','threshold','model','map','landmarks','conclusion'];
const configurableChecks = [
  { key:'basis', label:'说明参数来源、适用范围和局限' },
  { key:'wind', label:'填写扩散去向' },
  { key:'monitoring', label:'提交布点建议和监测数据解读' },
  { key:'monitoringComparison', label:'对照较早阶段的同点位监测记录' },
  { key:'reading', label:'引用一条教学资料并说明用途' },
  { key:'resource', label:'提交应急资源建议' }
];
const states = ['inside','outside','unavailable'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const degrees = value => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 360;
const validNumber = (value, field) => typeof value === 'number' && Number.isFinite(value) && value >= field.min && value <= field.max && (field.key !== 'windFrom' || degrees(value));
const featureIsArea = feature => ['Polygon','MultiPolygon'].includes(feature.geometry?.type);
const reviewStatuses = {submitted:'待评阅',returned:'已退回',reviewed:'已评分'};
const revisionTargets = ['parameters','map','basis','conclusion'];
const comparableMonitoring = (current,earlier) => current?.pointId && current.pointId===earlier?.pointId &&
  current.parameter===earlier.parameter && current.unit===earlier.unit && Date.parse(earlier.measuredAt)<Date.parse(current.measuredAt);
const lessons = {
  initial:{
    objective:'读懂风的来向和扩散去向，判读假设地标与超阈值区域的关系。',
    instruction:'核对课堂参数和来源，运行初期模型。对照风的来向与地图中的下风向，点击一个假设地标判断它和本次绘制范围的关系。',
    rubric:'参数与单位 20 分，风向解释 20 分，地标及地图依据 40 分，来源与模型局限 20 分。'
  },
  middle:{
    objective:'比较初期与中期的课堂计算，解释参数变化对扩散图层的影响。',
    instruction:'先用中期默认值运行。记下方向和地标判读，再选改一个教师开放的参数重新运行，对照两次的方向或范围。',
    rubric:'指出所改参数及单位 20 分，正确比较方向或范围 40 分，解释变化及局限 40 分。'
  },
  late:{
    objective:'在同一阈值口径下比较后期与前一阶段，说明地图边界和局限。',
    instruction:'检查阈值是否和前一阶段一致，再运行后期模型。比较地标位置与图层；如没有绘出超阈值区域，结合本次阈值和计算范围解释。',
    rubric:'比较口径 20 分，地标判读 40 分，正确解释范围、来源和局限 40 分。'
  }
};

function defaults(scenarioId, phase, model=optionsFor(scenarioId)[0].id) {
  const empty = {schema:2,comparisons:[],monitoring:[],monitoringBaselines:[],referencePoints:[],readings:[],resources:[],demoCase:null};
  if (model===river.model) {
    const {stages} = packFor(scenarioId);
    return {...empty,...river.defaults(phases.indexOf(phase),stages[phase]),
      title:`${river.scenario.name} · ${phaseNames[phase]}`,required:['basis']};
  }
  const scenario = preset(scenarioId);
  const plan = phasePlanFor(scenarioId)[phase];
  const teachingPuff = model===puff;
  const phaseIndex = phases.indexOf(phase);
  const common = {wind:2,windFrom:270,level:0.5,height:0};
  const values = teachingPuff
    ? {...common,mass:5,elapsed:[300,500,800][phaseIndex],sigmaX:110,sigmaY:75,sigmaZ:35}
    : {...common,rate:[150,100,60][phaseIndex],horizontalDiffusion:35,verticalDiffusion:12};
  return {
    ...empty, scenario, caseVersion, model,
    title:`${scenario.name} · ${phaseNames[phase]}`,
    ...lessons[phase],
    requirements:'至少判读一个假设地标，说明扩散方向、判读依据和适用范围。',
    plan:{ fields:plan.fields, basis:plan.basis },
    values,
    sources:Object.fromEntries(fieldsFor(model).map(({key}) => [key, key === 'level' ? '课堂示例阈值，用于读图练习' :
      teachingPuff ? '虚构惰性示踪物的课堂设定' : '课堂高斯计算假设（教师可调整）'])),
    editable:teachingPuff?['wind','windFrom','level','elapsed']:['wind','windFrom','level'],
    required:['basis','wind']
  };
}

function renderResult(result, id) {
  const display = diffusionDisplay(result);
  return {
    id, input:{ mode:'calculation', model:result.input.model, mapping:result.input.mapping },
    source:{ model:result.source.model, version:result.source.version },
    version:result.version, features:display.features, boundaryCount:result.features.length,
    scope:result.scope, note:display.note, resultNote:result.resultNote,
    clipped:Boolean(display.clipped),
    thresholds:display.features.reduce((items, feature) => {
      const data = feature.properties?.data || {};
      const level = [data['核定阈值'] ?? data['浓度阈值'], data['单位'] ?? data['浓度单位']].filter(Boolean).join(' ');
      if (level && !items.includes(level)) items.push(level);
      return items;
    }, [])
  };
}

async function calculate(config, phase, values) {
  if (config.model===river.model) return river.calculate(config.scenario,values,randomUUID());
  const { windFrom, level, ...solverInput } = values;
  const { scenario } = config;
  const bearing = (windFrom + 180) % 360;
  const teachingPuff = config.model===puff;
  const output = teachingPuff ? calculatePuff(solverInput,scenario,bearing)
    : runModel('gas', { ...solverInput, lon:scenario.lon, lat:scenario.lat, bearing });
  const modelId = randomUUID();
  const source = { id:modelId, name:`学生${config.model}计算`, model:teachingPuff?'gaussian-puff':'gas', version:output.version, output };
  const result = teachingPuff ? {
    version:output.version, source, input:{model:puff,mode:'calculation',mapping:{level}},
    features:gasContour(output,source,level,puff).features, scope:output.scope,
    resultNote:'采用虚构惰性示踪物的教学时刻快照。'
  } : await calculateExtent({
    scenario, phase, mode:'calculation', model:config.model, modelId,
    parameters:{
      source:'课堂高斯连续点源假设。', weather:'课堂风向及风速，参数来源已单独记录。',
      release:'采用本阶段的课堂释放率、释放高度和扩散系数。'
    },
    mapping:{ level, basis:'使用案例坐标和该阶段的课堂地面浓度阈值。' }
  }, async () => ({...source,name:'学生高斯烟羽计算'}));
  const display = renderResult(result, modelId);
  const grid = output.grid;
  const ring = [grid[0], grid[40], grid.at(-1), grid.at(-41), grid[0]].map(point => [point.lon, point.lat]);
  return {
    ...display, bearing, unit:output.unit, maximum:output.maximum,
    coverage:{ type:'Polygon', coordinates:[ring] },
    windLine:[[scenario.lon,scenario.lat], destination(scenario.lon, scenario.lat, teachingPuff?output.centreDistance:output.input.range * 0.16, bearing)]
  };
}

function registerTeachingDiffusion(app, ctx) {
  const { pool, config:serverConfig, route, tx, rows, one, check, parse, audit } = ctx;
  const text = (value, label, max) => {
    check(typeof value === 'string' && value.trim() && value.trim().length <= max, `请填写${label}（最多${max}字）`);
    return value.trim();
  };
  const body = req => { check(object(req.body), '请提供有效的实验数据'); return req.body; };
  const student = user => check(user.role === 'student', '仅学生可以编辑个人实验', 403);
  const version = (actual, requested) => check(Number.isInteger(requested) && actual === requested, '记录已更新，请刷新后重试', 409);
  const event = async (db, id, user, manager = false, lock = false) => {
    const e = await one(db, `SELECT * FROM operation_event WHERE id=?${lock ? ' FOR UPDATE' : ''}`, [text(id,'事件',36)]);
    check(e, '事件不存在', 404);
    if (manager) check(isManager(user,e), '仅事件负责教师或管理员可管理实验', 403);
    else if (!isManager(user,e)) check(await one(db, `SELECT user_id FROM operation_member WHERE event_id=? AND user_id=?${lock ? ' FOR UPDATE' : ''}`, [e.id,user.id]), '未获分配此事件', 403);
    return e;
  };
  const catalogItem = input => {
    check(cases.some(item => item.id === input.scenarioId), '教学案例不存在', 404);
    check(phases.includes(input.phase), '事故阶段无效');
    const models = optionsFor(input.scenarioId);
    const model = input.model === undefined ? models[0].id : input.model;
    check(models.some(item=>item.id===model),'请选择该案例开放的课堂计算模型');
    return defaults(input.scenarioId, input.phase, model);
  };
  const configData = row => {
    const saved = parse(row.config_json);
    if (saved.schema === 2) return saved;
    const base = defaults(row.scenario_id, row.phase);
    for (const key of ['title','instruction','objective','rubric']) if (saved[key]) base[key] = saved[key];
    return base;
  };
  const configView = (row, frozen) => {
    const {teacherReference:privateGuide,...config} = frozen?.config ?? configData(row);
    return {id:row.id,eventId:row.event_id,scenarioId:row.scenario_id,phase:row.phase,
      version:frozen?.version ?? row.version,published:!!row.published,config};
  };
  const teacherReference = (scenarioId,phase) => packFor(scenarioId)?.stages[phase]?.teacherReference ?? null;
  const labView = (row, review=false) => {
    const input = parse(row.input_json), legacy = !input.snapshot;
    return {
      id:row.id, eventId:row.event_id, configId:row.config_id, studentId:row.student_id,
      phase:row.phase, scenarioId:row.scenario_id, input:{parameters:input.parameters, legacy},
      configVersion:input.snapshot?.version ?? null,
      result:row.result_json ? parse(row.result_json) : null,
      previousRun:input.previousRun ?? null,
      resultModelId:row.result_model_id,
      checks:parse(row.checks_json).map(({judgments,...item})=>review && judgments ? {...item,judgments} : item),
      observations:parse(row.observations_json),
      version:row.version, status:row.status, score:row.score_cents == null ? null : row.score_cents / 100,
      feedback:row.feedback, revisionTarget:row.revision_target ?? null,
      submittedAt:row.submitted_at, reviewedAt:row.reviewed_at
    };
  };
  const fieldsView = (config) => fieldsFor(config.model).map(field => ({
    ...field, value:config.values[field.key], source:config.sources[field.key], editable:config.editable.includes(field.key)
  }));
  const ownLab = (db, row, user, lock=false) => one(db, `SELECT * FROM teaching_diffusion_lab WHERE event_id=? AND config_id=? AND student_id=?${lock ? ' FOR UPDATE' : ''}`, [row.event_id,row.id,user.id]);
  const findConfig = async (db, id, lock=false) => {
    const row = await one(db, `SELECT * FROM teaching_diffusion_config WHERE id=?${lock ? ' FOR UPDATE' : ''}`, [id]);
    check(row,'实验设置不存在',404);
    return row;
  };
  const sameScenario = (a, b) => a?.id === b.id && a.lon === b.lon && a.lat === b.lat;
  const professional = async (db, eventId, scenarioId, phase) => rows(db, `
    SELECT m.id,m.name,JSON_UNQUOTE(JSON_EXTRACT(m.output_json,'$.input.model')) AS model
    FROM operation_model m JOIN teaching_user u ON u.id=m.author_id
    WHERE m.event_id=? AND m.model='event-diffusion' AND u.role IN ('teacher','admin')
      AND JSON_UNQUOTE(JSON_EXTRACT(m.output_json,'$.input.scenario.id'))=?
      AND JSON_UNQUOTE(JSON_EXTRACT(m.output_json,'$.input.phase'))=?
      AND JSON_UNQUOTE(JSON_EXTRACT(m.output_json,'$.input.mode'))='calculation'
      AND JSON_UNQUOTE(JSON_EXTRACT(m.output_json,'$.input.model')) IN ('AFTOX','SLAB')
    ORDER BY m.created_at DESC,m.id`, [eventId,scenarioId,phase]);
  const validateList = (value, type, keys) => {
    check(Array.isArray(value) && new Set(value).size === value.length && value.every(key => keys.includes(key)), `${type}包含无效或重复项目`);
    return value;
  };
  const caseChoices = async db => rows(db,`
    SELECT CAST(c.id AS CHAR) AS id,c.version,JSON_UNQUOTE(JSON_EXTRACT(r.definition_json,'$.eventName')) AS name
    FROM operation_case c JOIN operation_case_revision r ON r.case_id=c.id AND r.version=c.version
    WHERE c.builtin=1 AND c.published=1 AND c.archived=0 AND r.published=1 ORDER BY c.id LIMIT 1000`);
  const referencePointRows = async (db,eventId,ids) => {
    const selection = ids ? `AND id IN (${ids.map(()=>'?').join(',')})` : '';
    return rows(db,`
      SELECT id,name,lon,lat,parameter_name AS parameter,unit,method,frequency_minutes AS frequencyMinutes
      FROM operation_point WHERE event_id=? AND active=1 AND plan_status='approved'
      ${selection} ORDER BY name,id`,[eventId,...(ids||[])]);
  };
  const readingSummary = row => ({
    id:row.id,kind:row.kind,category:readingKinds.find(item=>item.key===row.kind).name,title:row.title,version:row.version
  });
  const packReading = pack => pack && ({
    id:`lesson-pack-${pack.scenarioId}`,title:`${pack.title} · 阅读提示`,category:'样例阅读',
    version:Number(pack.version.split('-').at(-1)),source:pack.reading,url:pack.readingUrl,
    fields:[{key:'guide',label:'课堂阅读提示',value:pack.readingGuide}],builtin:true
  });
  const canReadRecords = req => allowed(req,'GET','/local-api/ops/records');
  const canReadInventory = req => allowed(req,'GET','/local-api/ops/inventory');
  const sampleResources = scenarioId => caseLandmarks(scenarioId===river.id?river.scenario:{id:scenarioId}).filter(point=>point.properties.kind==='应急资源').map(point=>{
    const {name} = point.properties;
    const [lon,lat] = point.geometry.coordinates;
    const stock = name==='假设应急物资点';
    return {id:point.id,landmarkId:point.id,name:stock?'备用采样用品':'便携监测设备',location:name,lon,lat,
      version:1,recordVersion:null,unit:stock?'箱':'套',available:stock?4:2,source:'教学假设 · 位置和数量均为课堂示例'};
  });
  const resourceRows = async (db, ids) => {
    const selection = ids ? ` AND i.id IN (${ids.map(()=>'?').join(',')})` : '';
    const list = await rows(db,`SELECT i.id,i.unit,i.version,r.title,r.version AS record_version,r.data_json,
      i.total_milli-i.reserved_milli AS available_milli
      FROM operation_inventory i JOIN operation_record r ON r.id=i.record_id
      WHERE r.published=1 AND r.archived=0${selection} ORDER BY r.title,i.id`,ids||[]);
    return list.map(item=>{
      const data = parse(item.data_json);
      return {id:item.id,name:item.title,unit:item.unit,available:Number(item.available_milli)/1000,
        version:item.version,recordVersion:item.record_version,lon:data.lon??null,lat:data.lat??null,
        location:typeof data.address==='string'?data.address:'',source:data._provenance?.source||'本地应急资源台账'};
    });
  };
  app.get(`${base}/reading-choices`, route(async (req,res) => {
    await event(pool,req.query.eventId,req.localUser,true);
    check(canReadRecords(req),'当前功能角色不能选择教学资料',403);
    const { kind } = req.query;
    check(readingKinds.some(item=>item.key===kind),'请选择可用于扩散实训的资料分类');
    const search = req.query.q ? text(req.query.q,'资料关键词',100) : '';
    const list = await rows(pool,`
      SELECT id,kind,title,version FROM operation_record WHERE kind=? AND published=1 AND archived=0
        AND (?='' OR LOCATE(LOWER(?),LOWER(title))>0 OR LOCATE(LOWER(?),LOWER(data_json))>0)
      ORDER BY title,id LIMIT 50`,[kind,search,search,search]);
    res.json(list.map(readingSummary));
  }));
  const evidenceRows = async (db,eventId,ids) => {
    const selection = ids ? `AND m.id IN (${ids.map(()=>'?').join(',')})` : '';
    return rows(db,`
      SELECT m.id,m.version,m.value,m.measured_at AS measuredAt,m.source,m.quality,m.point_id AS pointId,m.lon,m.lat,
        p.name AS point,p.parameter_name AS parameter,p.unit
      FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id
      WHERE p.event_id=? AND m.quality='accepted' AND m.voided=0
      ${selection} ORDER BY m.measured_at DESC,m.id ${ids?'':'LIMIT 100'}`,[eventId,...(ids||[])]);
  };
  const monitoringBaselines = async (db,eventId,scenarioId,phase,current) => {
    const earlier = await rows(db,`
      SELECT phase,version,config_json FROM teaching_diffusion_config
      WHERE event_id=? AND scenario_id=? AND published=1 AND FIELD(phase,'initial','middle','late')<?
      ORDER BY FIELD(phase,'initial','middle','late') DESC`,[eventId,scenarioId,phases.indexOf(phase)+1]);
    const candidates = earlier.flatMap(previous=>(configData(previous).monitoring||[]).map(item=>({
      ...item,phase:previous.phase,configVersion:previous.version
    })));
    const legacyIds = [...new Set(candidates.filter(item=>!item.pointId).map(item=>item.id))];
    const legacyPoints = legacyIds.length ? await rows(db,`
      SELECT m.id,m.point_id AS pointId FROM operation_measurement m JOIN operation_point p ON p.id=m.point_id
      WHERE p.event_id=? AND m.id IN (${legacyIds.map(()=>'?').join(',')})`,[eventId,...legacyIds]) : [];
    const pointLookup = new Map(legacyPoints.map(item=>[item.id,item.pointId]));
    const seen = new Set();
    return candidates.flatMap(candidate=>{
      const item = {...candidate,pointId:candidate.pointId??pointLookup.get(candidate.id),quality:'accepted'};
      if (seen.has(item.id) || !current.some(record=>comparableMonitoring(record,item))) return [];
      seen.add(item.id);
      return [item];
    });
  };
  const mayBuildPack = req => ['teacher','admin'].includes(req.localUser.role) &&
    allowed(req,'POST',`${base}/lesson-pack`) && allowed(req,'POST','/local-api/ops/events') &&
    allowed(req,'POST','/local-api/ops/events/sample/points') && allowed(req,'POST','/local-api/ops/measurements/sample/review');

  app.get(`${base}/available`, route(async (req,res) => {
    const user = req.localUser;
    const id = req.query.eventId;
    if (id !== undefined) await event(pool,id,user,user.role!=='student');
    const filter = user.role === 'student'
      ? ['EXISTS(SELECT 1 FROM operation_member m WHERE m.event_id=e.id AND m.user_id=?)',[user.id]]
      : user.role === 'teacher' ? ['e.owner_id=?',[user.id]] : ['1=1',[]];
    const events = await rows(pool, `SELECT id,name,stage FROM operation_event e WHERE ${filter[0]} ORDER BY e.created_at DESC`, filter[1]);
    const studentOverview = !id && user.role==='student';
    const configs = id || studentOverview ? await rows(pool, `
      SELECT c.id,c.event_id,c.scenario_id,c.phase,c.version,c.published,l.status AS lab_status,l.revision_target,
        JSON_UNQUOTE(JSON_EXTRACT(c.config_json,'$.title')) AS title
        ${studentOverview ? '' : `,
        JSON_UNQUOTE(JSON_EXTRACT(l.result_json,'$.bearing')) AS bearing,
        JSON_UNQUOTE(JSON_EXTRACT(l.result_json,'$.river.centreDistance')) AS river_centre,
        JSON_EXTRACT(l.result_json,'$.river.interval') AS river_interval,
        JSON_UNQUOTE(JSON_EXTRACT(l.result_json,'$.unit')) AS unit,
        JSON_UNQUOTE(JSON_EXTRACT(l.result_json,'$.maximum')) AS maximum,
        JSON_UNQUOTE(JSON_EXTRACT(l.result_json,'$.input.model')) AS result_model,
        JSON_UNQUOTE(JSON_EXTRACT(l.input_json,'$.parameters.level')) AS threshold`}
      FROM teaching_diffusion_config c
      LEFT JOIN teaching_diffusion_lab l ON l.config_id=c.id AND l.student_id=?
      ${studentOverview ? `JOIN operation_event e ON e.id=c.event_id
      JOIN operation_member m ON m.event_id=e.id
      WHERE m.user_id=? AND (l.id IS NOT NULL OR e.stage<>'closed')` : 'WHERE c.event_id=?'}
      ${user.role==='student' ? 'AND (c.published=1 OR l.id IS NOT NULL)' : ''}
      ORDER BY ${studentOverview ? 'e.created_at DESC,e.id,' : ''} c.scenario_id,FIELD(c.phase,'initial','middle','late')`,
      [user.id,studentOverview ? user.id : id]) : [];
    const canCreatePack = mayBuildPack(req);
    res.json({ events, cases, lessonPacks:canCreatePack?lessonPacks.map(({title,scenarioId,version})=>({title,scenarioId,version})):[], configs:configs.map(row => ({
      id:row.id, eventId:row.event_id, scenarioId:row.scenario_id, phase:row.phase, version:row.version,
      published:!!row.published, title:row.title||defaults(row.scenario_id,row.phase).title, status:row.lab_status,
      ...(user.role==='student' && row.lab_status==='returned' && row.revision_target && {revisionTarget:row.revision_target}),
      result:row.maximum==null||row.threshold==null?null:{
        bearing:row.bearing==null?null:Number(row.bearing),riverCentre:row.river_centre==null?null:Number(row.river_centre),
        riverInterval:row.river_interval?parse(row.river_interval):null,
        maximum:Number(row.maximum),threshold:Number(row.threshold),model:row.result_model,unit:row.unit
      }
    })) });
  }));

  app.post(`${base}/lesson-pack`, route(async (req,res) => {
    const user = req.localUser;
    check(mayBuildPack(req),'须有教师或管理员身份以及事件创建、布点和质控权限',403);
    const input = body(req);
    const lessonPack = packFor(input.scenarioId);
    check(lessonPack,'请选择已内置的样例案例');
    const openStages = input.openStages === undefined ? 'all' : input.openStages;
    check(openStages==='initial' || openStages==='all','请选择仅开放事故初期或开放初、中、后期');
    const opensPhase = phase => openStages==='all' || phase==='initial';
    const name = text(input.name,'示例事件名称',160);
    const title = `教学样例 · ${name}`;
    const { scenarioId } = lessonPack;
    const scenario = scenarioId===river.id ? river.scenario : preset(scenarioId);
    const unit = scenarioId===river.id ? 'mg/L' : 'mg/m³';
    const eventId = randomUUID();
    const category = '扩散教学样例';
    const caseTime = new Date(Date.now()-60*60000);
    const output = await tx(async db => {
      await one(db,'SELECT id FROM teaching_user WHERE id=? FOR UPDATE',[user.id]);
      const existing = await one(db,'SELECT id FROM operation_event WHERE owner_id=? AND category=? AND name=? ORDER BY created_at DESC LIMIT 1',[user.id,category,title]);
      if (existing) {
        const current = await rows(db,'SELECT phase,published FROM teaching_diffusion_config WHERE event_id=? AND scenario_id=?',[existing.id,scenarioId]);
        check(current.length,'同名教学样例已使用其他案例，请更改事件名称',409);
        if (input.openStages !== undefined) {
          check(phases.every(phase=>current.some(row=>row.phase===phase && Boolean(row.published)===opensPhase(phase))),
            '同名教学样例的开放阶段不同，请到已有事件调整，或更改事件名称',409);
        }
        return {id:existing.id,created:false};
      }
      await rows(db,`INSERT INTO operation_event(id,owner_id,name,category,description,location,lon,lat,occurred_at)
        VALUES(?,?,?,?,?,?,?,?,?)`,[eventId,user.id,title,category,`${lessonPack.purpose}\n${lessonPack.source}\n阅读：${lessonPack.reading}\n样例版本 ${lessonPack.version}`,
        '课堂假设场景',scenario.lon,scenario.lat,caseTime]);
      const points = caseLandmarks(scenario);
      const pointIds = new Map();
      for (const phase of phases) {
        const stage = lessonPack.stages[phase];
        const evidenceIds = [];
        const referencePointIds = [];
        const measuredAt = new Date(caseTime.getTime()+stage.offsetMinutes*60000);
        for (const {landmarkIndex,value} of stage.measurements) {
          const landmark = points[landmarkIndex];
          const [lon,lat] = landmark.geometry.coordinates;
          if (!pointIds.has(landmarkIndex)) {
            const pointId = randomUUID();
            await rows(db,`INSERT INTO operation_point(id,event_id,name,lon,lat,parameter_name,unit,method,frequency_minutes,plan_status)
              VALUES(?,?,?,?,?,?,?,?,30,'approved')`,[pointId,eventId,landmark.properties.name,lon,lat,scenario.pollutant,unit,'课堂虚构采样点']);
            pointIds.set(landmarkIndex,pointId);
          }
          const measurementId = randomUUID();
          referencePointIds.push(pointIds.get(landmarkIndex));
          evidenceIds.push(measurementId);
          await rows(db,`INSERT INTO operation_measurement(id,point_id,author_id,value,measured_at,source,quality,reviewer_id,review_note,lon,lat)
            VALUES(?,?,?,?,?,?,'accepted',?,?,?,?)`,[measurementId,pointIds.get(landmarkIndex),user.id,value,measuredAt,
            `${phaseNames[phase]} · ${lessonPack.source}`,user.id,'课堂示例，保留来源、单位和采样时刻用于练习。',lon,lat]);
        }
        const config = defaults(scenarioId,phase);
        config.teacherReference = stage.teacherReference;
        config.objective = stage.objective ?? config.objective;
        config.rubric = stage.rubric ?? config.rubric;
        if (scenarioId!==river.id) config.instruction += ` ${stage.task}`;
        config.instruction += ` 阅读参考为${lessonPack.reading}。样例版本 ${lessonPack.version}。`;
        if (lessonPack.limitation) config.instruction += ` ${lessonPack.limitation}`;
        config.monitoring = await evidenceRows(db,eventId,evidenceIds);
        config.referencePoints = await referencePointRows(db,eventId,referencePointIds);
        config.readings = [packReading(lessonPack)];
        config.resources = sampleResources(scenarioId);
        config.required.push('monitoring');
        config.requirements += ' 提出一处布点建议，并结合本阶段的课堂监测示例填写分析。';
        if (phase!=='initial') {
          config.monitoringBaselines = await monitoringBaselines(db,eventId,scenarioId,phase,config.monitoring);
          config.required.push('monitoringComparison');
          config.requirements += ' 选取同点位、同项目和同单位的较早记录，比较两次数据并说明局限。';
        }
        if (phase==='initial') {
          config.required.push('reading');
          config.requirements += ' 引用阅读提示并说明它怎样帮助你判读。';
        }
        await rows(db,`INSERT INTO teaching_diffusion_config(id,event_id,owner_id,scenario_id,phase,config_json,published)
          VALUES(?,?,?,?,?,?,?)`,[randomUUID(),eventId,user.id,scenarioId,phase,JSON.stringify(config),opensPhase(phase)]);
      }
      await audit(db,user,'teaching-diffusion.lesson-pack',eventId,{version:lessonPack.version,scenarioId,openStages});
      return {id:eventId,created:true};
    });
    res.status(output.created?201:200).json(output);
  }));

  app.get(`${base}/setup`, route(async (req,res) => {
    const initial = catalogItem(req.query);
    const e = await event(pool,req.query.eventId,req.localUser,true);
    const { scenarioId, phase } = req.query;
    const row = await one(pool, 'SELECT * FROM teaching_diffusion_config WHERE event_id=? AND scenario_id=? AND phase=?', [e.id,scenarioId,phase]);
    let config = row ? configData(row) : initial;
    if (req.query.model && config.model!==initial.model) {
      const { model, values, sources, editable } = initial;
      config = {...config, model, values, sources, editable};
    }
    const user = req.localUser;
    if (req.query.copyFrom !== undefined) {
      const source = await findConfig(pool,text(req.query.copyFrom,'来源设置',36));
      await event(pool,source.event_id,user,true);
      check(source.event_id!==e.id && source.scenario_id===scenarioId && source.phase===phase,
        '请选择其他事件中同案例、同阶段的实验设置');
      config = { ...configData(source), comparisons:[], monitoring:[], monitoringBaselines:[], referencePoints:[], readings:[], resources:[] };
      const { required } = config;
      config.required = required.filter(key=>!['monitoring','monitoringComparison','reading','resource'].includes(key));
    }
    const presets = await rows(pool,`
      SELECT c.id,c.version,c.config_json,e.name AS event_name
      FROM teaching_diffusion_config c JOIN operation_event e ON e.id=c.event_id
      WHERE c.event_id<>? AND c.scenario_id=? AND c.phase=? AND (?='admin' OR e.owner_id=?)
      ORDER BY c.updated_at DESC,c.id DESC`,[e.id,scenarioId,phase,user.role,user.id]);
    const candidates = scenarioId===river.id?[]:await professional(pool,e.id,scenarioId,phase);
    const { comparisons, monitoring=[], referencePoints=[], teacherReference:privateGuide, ...settings } = config;
    const demoCases = allowed(req,'GET','/local-api/ops/cases') ? await caseChoices(pool) : [];
    const examples = allowed(req,'GET',`/local-api/ops/events/${e.id}/measurements`) ? await evidenceRows(pool,e.id) : [];
    const referencePointChoices = allowed(req,'GET',`/local-api/ops/events/${e.id}/points`) ? await referencePointRows(pool,e.id) : [];
    const progress = {notStarted:0,draft:0,submitted:0,returned:0,reviewed:0};
    const roster = await rows(pool,`
      SELECT u.id,u.display_name AS name,u.username,COALESCE(l.status,'notStarted') AS status
      FROM operation_member m JOIN teaching_user u ON u.id=m.user_id
      LEFT JOIN teaching_diffusion_lab l ON l.event_id=m.event_id AND l.student_id=u.id AND l.config_id=?
      WHERE m.event_id=? AND u.role='student' AND u.active=1
      ORDER BY u.display_name,u.username`,[row?.id ?? null,e.id]);
    for (const {status} of roster) progress[status]++;
    res.json({
      id:row?.id ?? null, version:row?.version ?? 0, published:!!row?.published, closed:e.stage==='closed',
      config:{ ...settings, comparisonIds:comparisons.map(item=>item.id), monitoringIds:monitoring.map(item=>item.id),
        referencePointIds:referencePoints.map(item=>item.id), demoCaseId:settings.demoCase?.id },
      fields:fieldsView(config), candidates, demoCases, examples, referencePointChoices, progress, roster, modelOptions:optionsFor(scenarioId),
      configurableChecks:configurableChecks.filter(item=>scenarioId!==river.id||item.key!=='wind'),
      teacherReference:privateGuide??teacherReference(scenarioId,phase),
      resourceChoices:[...sampleResources(scenarioId),...(canReadInventory(req)?await resourceRows(pool):[])],
      sampleReading:packReading(packFor(scenarioId)) || null,
      readingKinds:canReadRecords(req) && allowed(req,'GET',`${base}/reading-choices`)
        ? readingKinds.map(({key,name})=>({key,name})) : [],
      presets:presets.map(item=>({id:item.id,version:item.version,eventName:item.event_name,title:parse(item.config_json).title}))
    });
  }));

  app.put(`${base}/config`, route(async (req,res) => {
    const input = body(req);
    const initial = catalogItem(input);
    const { scenarioId, phase, eventId, published } = input;
    check(typeof published === 'boolean', '请选择是否开放实验');
    const config = { ...initial };
    const fields = fieldsFor(config.model);
    if (published) {
      for (const [key,label] of [['title','实验名称'],['objective','学习目标'],['instruction','实验指引'],['requirements','提交要求'],['rubric','评分重点']]) {
        config[key] = text(input[key] ?? initial[key], label, key==='title' ? 200 : 2000);
      }
      config.editable = validateList(input.editable ?? initial.editable, '可修改参数', fields.map(field=>field.key));
      config.required = validateList(input.required ?? initial.required, '必做检查',
        configurableChecks.filter(item=>scenarioId!==river.id||item.key!=='wind').map(item=>item.key));
      config.values = Object.fromEntries(fields.map(field => {
        const value = object(input.values) ? input.values[field.key] : initial.values[field.key];
        check(validNumber(value,field), `${field.label}须为 ${field.min}～${field.max} ${field.unit} 的有效数值`);
        return [field.key,value];
      }));
      config.sources = Object.fromEntries(fields.map(({key,label}) => [key,text(object(input.sources) ? input.sources[key] : initial.sources[key],`${label}来源`,300)]));
    }
    const saved = await tx(async db => {
      const e = await event(db,eventId,req.localUser,true,true);
      const row = await one(db, 'SELECT * FROM teaching_diffusion_config WHERE event_id=? AND scenario_id=? AND phase=? FOR UPDATE', [e.id,scenarioId,phase]);
      version(row?.version ?? 0, input.version ?? 0);
      const id = row?.id ?? randomUUID();
      if (!published) {
        check(row,'实验尚未发布',404);
        await rows(db,'UPDATE teaching_diffusion_config SET published=0,version=version+1 WHERE id=?',[id]);
      } else {
        config.teacherReference = (row && configData(row).teacherReference) ?? teacherReference(scenarioId,phase);
        check(e.stage!=='closed','已结案事件不可开放新实验',409);
        if (input.demoCaseId!=null) {
          check(allowed(req,'GET','/local-api/ops/cases'),'当前功能角色不能选择演示案例',403);
          check(typeof input.demoCaseId==='string' && /^\d{1,16}$/.test(input.demoCaseId),'演示案例无效');
          config.demoCase = (await caseChoices(db)).find(item=>item.id===input.demoCaseId);
          check(config.demoCase,'请选择已发布的演示案例');
          if (input.demoCaseVersion!=null) {
            check(input.demoCaseVersion===config.demoCase.version,'演示案例已更新，请刷新设置后重新选择',409);
          }
        }
        const evidenceIds = input.monitoringIds ?? [];
        check(Array.isArray(evidenceIds) && evidenceIds.length<=6 && new Set(evidenceIds).size===evidenceIds.length,
          '可发布最多六条不同的监测数据');
        if (evidenceIds.length) {
          check(allowed(req,'GET',`/local-api/ops/events/${e.id}/measurements`),'当前功能角色不能选择监测数据',403);
          config.monitoring = await evidenceRows(db,e.id,evidenceIds.map(id=>text(id,'监测记录',36)));
          check(config.monitoring.length===evidenceIds.length,'请选择该事件的已质控通过、未撤回监测数据');
        }
        check(!config.required.includes('monitoring') || config.monitoring.length,'要求学生解读数据时，请先选择本事件的监测数据');
        if (config.required.includes('monitoringComparison')) {
          check(phase!=='initial' && config.monitoring.length,'请在中期或后期选择本阶段的监测数据，再启用跨阶段对照');
          config.monitoringBaselines = await monitoringBaselines(db,e.id,scenarioId,phase,config.monitoring);
          check(config.monitoringBaselines.length,'请先开放较早阶段并配置同点位、同项目、同单位且采样时间更早的记录');
        }
        const pointIds = input.referencePointIds ?? [];
        check(Array.isArray(pointIds) && pointIds.length<=6 && new Set(pointIds).size===pointIds.length,
          '可发布最多六个不同的参考布点');
        if (pointIds.length) {
          check(allowed(req,'GET',`/local-api/ops/events/${e.id}/points`),'当前功能角色不能选择参考布点',403);
          config.referencePoints = await referencePointRows(db,e.id,pointIds.map(id=>text(id,'参考布点',36)));
          check(config.referencePoints.length===pointIds.length,'请选择该事件已审核、未停用的参考布点');
        }
        const readings = input.readings ?? [];
        check(Array.isArray(readings) && readings.length<=4 && readings.every(item=>object(item) &&
          Number.isInteger(item.version) && item.version>0) && new Set(readings.map(item=>item.id)).size===readings.length,
          '最多选择四条不同的资料，并核对版本');
        const builtin = packReading(packFor(scenarioId));
        for (const selection of readings) {
          if (builtin && selection.id===builtin.id) {
            version(builtin.version,selection.version);
            config.readings.push(builtin);
            continue;
          }
          check(canReadRecords(req),'当前功能角色不能选择教学资料',403);
          const record = await one(db,'SELECT * FROM operation_record WHERE id=? AND published=1 AND archived=0',
            [text(selection.id,'教学资料',36)]);
          const category = record && readingKinds.find(item=>item.key===record.kind);
          check(category,'请选择资料库中已发布、未归档的课堂资料');
          version(record.version,selection.version);
          const data = parse(record.data_json);
          const source = data._provenance?.source || '本地环境应急响应教学数据库';
          const fields = category.fields.filter(field=>field.key!=='eventId' && data[field.key]!=null && data[field.key]!=='')
            .map(field=>({ key:field.key,label:field.label,value:String(data[field.key]) }));
          if (data._provenance?.note) fields.push({key:'_sourceNote',label:'来源说明',value:String(data._provenance.note)});
          config.readings.push({...readingSummary(record),source,fields});
        }
        check(!config.required.includes('reading') || config.readings.length,'要求学生引用资料时，请先选择教学资料');
        const resources = input.resources ?? [];
        check(Array.isArray(resources) && resources.length<=4 && resources.every(item=>object(item) &&
          Number.isInteger(item.version) && item.version>0 && (item.recordVersion===null || Number.isInteger(item.recordVersion) && item.recordVersion>0)) &&
          new Set(resources.map(item=>item.id)).size===resources.length,'最多选择四项不同资源，并核对版本');
        const samples = sampleResources(scenarioId);
        const inventory = resources.filter(item=>!samples.some(sample=>sample.id===item.id));
        if (inventory.length) check(canReadInventory(req),'当前功能角色不能选择库存资源',403);
        const available = [...samples,...(inventory.length ? await resourceRows(db,inventory.map(item=>text(item.id,'应急资源',36))) : [])];
        config.resources = resources.map(selection=>{
          const resource = available.find(item=>item.id===selection.id);
          check(resource,'请选择已发布、未归档的应急资源');
          check(resource.version===selection.version && resource.recordVersion===selection.recordVersion,
            '资源资料或库存已更新，请刷新设置后重新选择',409);
          return resource;
        });
        check(!config.required.includes('resource') || config.resources.length,'要求学生提交资源建议时，请先选择应急资源');
        const ids = input.comparisonIds ?? [];
        check(Array.isArray(ids) && ids.length<=2 && new Set(ids).size===ids.length,'每个模型最多选择一份对照结果');
        for (const comparisonId of ids) {
          const record = await one(db,`SELECT m.* FROM operation_model m JOIN teaching_user u ON u.id=m.author_id
            WHERE m.id=? AND m.event_id=? AND m.model='event-diffusion' AND u.role IN ('teacher','admin')`,
          [text(comparisonId,'专业推演记录',36),e.id]);
          const output = record && parse(record.output_json);
          check(output?.input?.mode==='calculation' && sameScenario(output.input.scenario,config.scenario) &&
            output.input.phase===phase && ['AFTOX','SLAB'].includes(output.input.model),'请选择同一事件、案例和阶段的教师专业计算结果');
          check(!config.comparisons.some(item=>item.model===output.input.model),'每个模型最多选择一份对照结果');
          await verifyExtent(output);
          config.comparisons.push({ id:record.id, name:record.name, model:output.input.model, result:renderResult(output,record.id) });
        }
        if (row) await rows(db,'UPDATE teaching_diffusion_config SET config_json=?,published=1,version=version+1 WHERE id=?',[JSON.stringify(config),id]);
        else await rows(db,'INSERT INTO teaching_diffusion_config(id,event_id,owner_id,scenario_id,phase,config_json) VALUES(?,?,?,?,?,?)',
          [id,e.id,req.localUser.id,scenarioId,phase,JSON.stringify(config)]);
      }
      await audit(db,req.localUser,published?'teaching-diffusion.publish':'teaching-diffusion.close',id,{eventId:e.id,scenarioId,phase});
      return {id,version:(row?.version ?? 0)+1,created:!row};
    });
    res.status(saved.created?201:200).json({id:saved.id,version:saved.version});
  }));

  const reviewRows = async (req,{includeEvidence=false}={}) => {
    const e = await event(pool,req.query.eventId,req.localUser,true);
    const {status,phase,student,classroomConfigId} = req.query;
    check(status===undefined || typeof status==='string' && Object.hasOwn(reviewStatuses,status),'评阅状态无效');
    check(phase===undefined || phases.includes(phase),'事故阶段无效');
    check(student===undefined || typeof student==='string' && student.length<=100,'学生搜索词最多 100 字');
    check(classroomConfigId===undefined || typeof classroomConfigId==='string' && classroomConfigId.trim().length>0 && classroomConfigId.length<=36,'课堂配置无效');
    const filter = ['l.event_id=?','l.submitted_at IS NOT NULL'];
    const values = [e.id];
    if (classroomConfigId) {
      filter.push('l.config_id=?',"u.role='student'",'u.active=1',
        'EXISTS (SELECT 1 FROM operation_member m WHERE m.event_id=l.event_id AND m.user_id=l.student_id)');
      values.push(classroomConfigId);
    }
    if (status) {
      filter.push('l.status=?');
      values.push(status);
    }
    if (phase) {
      filter.push('l.phase=?');
      values.push(phase);
    }
    if (student?.trim()) {
      const term = student.trim();
      filter.push('(LOCATE(LOWER(?),LOWER(u.display_name))>0 OR LOCATE(LOWER(?),LOWER(u.username))>0)');
      values.push(term,term);
    }
    const list = await rows(pool,`SELECT l.id,l.status,l.phase,l.score_cents,l.feedback,l.submitted_at,l.reviewed_at,
      u.display_name AS student_name,u.username,
      JSON_UNQUOTE(JSON_EXTRACT(l.input_json,'$.snapshot.version')) AS config_version,
      COALESCE(JSON_UNQUOTE(JSON_EXTRACT(l.input_json,'$.snapshot.config.title')),
               JSON_UNQUOTE(JSON_EXTRACT(c.config_json,'$.title'))) AS title
      ${includeEvidence ? `, JSON_UNQUOTE(JSON_EXTRACT(l.observations_json,'$.reading.id')) AS reading_id,
        JSON_UNQUOTE(JSON_EXTRACT(l.observations_json,'$.reading.explanation')) AS reading_explanation,
        JSON_EXTRACT(l.input_json,'$.snapshot.config.readings') AS reading_snapshot,
        JSON_UNQUOTE(JSON_EXTRACT(l.observations_json,'$.resource.id')) AS resource_id,
        JSON_UNQUOTE(JSON_EXTRACT(l.observations_json,'$.resource.reason')) AS resource_reason,
        JSON_EXTRACT(l.input_json,'$.snapshot.config.resources') AS resource_snapshot,
        JSON_EXTRACT(l.observations_json,'$.monitoring') AS monitoring_answer,
        JSON_EXTRACT(l.input_json,'$.snapshot.config.monitoring') AS monitoring_snapshot,
        JSON_EXTRACT(l.input_json,'$.snapshot.config.monitoringBaselines') AS monitoring_baselines` : ''}
      FROM teaching_diffusion_lab l
      JOIN teaching_user u ON u.id=l.student_id JOIN teaching_diffusion_config c ON c.id=l.config_id
      WHERE ${filter.join(' AND ')} ORDER BY l.submitted_at DESC,l.id`,values);
    return {e,list};
  };
  app.get(`${base}/reviews`, route(async (req,res) => {
    const {list} = await reviewRows(req);
    res.json(list.map(row=>({id:row.id,status:row.status,phase:row.phase,student:row.student_name,username:row.username,
      title:row.title,score:row.score_cents==null?null:row.score_cents/100})));
  }));
  app.get(`${base}/reviews/export`, route(async (req,res) => {
    const {e,list} = await reviewRows(req,{includeEvidence:true});
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('学生扩散实验',{views:[{state:'frozen',ySplit:1}]});
    sheet.columns = [
      ['事件',25],['实验名称',38],['事故阶段',14],['配置版本',12],['学生姓名',18],['学生账号',18],
      ['状态',14],['成绩',12],['提交时间（UTC）',27],['评阅时间（UTC）',27],['教师反馈',60],
      ['引用资料',40],['资料用途说明',60],['建议资源',36],['资源建议说明',60],
      ['本阶段监测记录',68],['较早阶段监测记录',68],['监测数据解读',60],['布点理由',60]
    ].map(([header,width])=>({header,width}));
    const monitoringCell = (item,phase,configVersion) => item
      ? `${phaseNames[phase]} · 配置 v${configVersion} · ${item.point} · ${item.parameter} · ${item.value} ${item.unit} · ${item.measuredAt} · 质控通过 · 记录 v${item.version} · ${item.source}`
      : null;
    for (const row of list) {
      const reading = row.reading_id && parse(row.reading_snapshot)?.find(item=>item.id===row.reading_id);
      const resource = row.resource_id && parse(row.resource_snapshot)?.find(item=>item.id===row.resource_id);
      const monitoring = row.monitoring_answer && parse(row.monitoring_answer);
      const current = monitoring?.measurementId && parse(row.monitoring_snapshot)?.find(item=>item.id===monitoring.measurementId);
      const earlier = monitoring?.baselineId && parse(row.monitoring_baselines)?.find(item=>item.id===monitoring.baselineId);
      sheet.addRow([
        e.name,row.title,phaseNames[row.phase],row.config_version==null?null:Number(row.config_version),
        row.student_name,row.username,reviewStatuses[row.status],row.score_cents==null?null:row.score_cents/100,
        row.submitted_at?.toISOString(),row.reviewed_at?.toISOString(),row.feedback,
        reading ? `${reading.title} · v${reading.version}` : null,reading ? row.reading_explanation : null,
        resource ? `${resource.name} · ${resource.recordVersion===null?'样例':'库存'} v${resource.version}` : null,
        resource ? row.resource_reason : null,
        monitoringCell(current,row.phase,row.config_version),monitoringCell(earlier,earlier?.phase,earlier?.configVersion),
        monitoring?.analysis || null,monitoring?.reason || null
      ]);
    }
    sheet.getRow(1).font = {bold:true};
    for (let column=11; column<=sheet.columns.length; column++) sheet.getColumn(column).alignment = {wrapText:true,vertical:'top'};
    res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename="diffusion-reviews.xlsx"');
    res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
  }));
  app.get(`${base}/reviews/:labId`, route(async (req,res) => {
    const lab = await one(pool,'SELECT * FROM teaching_diffusion_lab WHERE id=? AND submitted_at IS NOT NULL',[req.params.labId]);
    check(lab,'提交记录不存在',404);
    await event(pool,lab.event_id,req.localUser,true);
    const row = await findConfig(pool,lab.config_id);
    const snapshot = parse(lab.input_json).snapshot;
    const saved = configView(row,snapshot);
    res.json({lab:labView(lab,true),config:saved,fields:fieldsView(saved.config),landmarks:caseLandmarks(saved.config.scenario),
      teacherReference:(snapshot?.config??configData(row)).teacherReference??teacherReference(row.scenario_id,row.phase)});
  }));
  app.get(`${base}/:configId`, route(async (req,res) => {
    const row = await findConfig(pool,req.params.configId);
    const e = await event(pool,row.event_id,req.localUser,req.localUser.role!=='student');
    const lab = await ownLab(pool,row,req.localUser);
    check(row.published || lab || isManager(req.localUser,e),'学生实验尚未开放',404);
    const saved = configView(row,lab && parse(lab.input_json).snapshot);
    res.json({config:saved,lab:lab ? labView(lab) : null,fields:fieldsView(saved.config),landmarks:caseLandmarks(saved.config.scenario),closed:e.stage==='closed'});
  }));

  const studentReference = async (req,label) => {
    const user = req.localUser;
    check(user.role==='student',`请从学生扩散实验查看${label}`,403);
    const row = await findConfig(pool,req.params.configId);
    check(req.query.eventId===row.event_id,'此实验不属于所选事件',404);
    const e = await event(pool,row.event_id,user);
    const lab = await ownLab(pool,row,user);
    check(row.published || lab,'学生实验尚未开放',404);
    const {version,config} = configView(row,lab && parse(lab.input_json).snapshot);
    return {config,context:{event:e.name,phase:row.phase,phaseName:phaseNames[row.phase],version}};
  };
  app.get(`${base}/:configId/resources`, route(async (req,res) => {
    const {config,context} = await studentReference(req,'资源');
    check(config.resources?.length,'此阶段未指定应急资源',404);
    const {lon,lat} = config.scenario;
    res.json({...context,centre:{lon,lat},resources:config.resources});
  }));
  app.get(`${base}/:configId/monitoring`, route(async (req,res) => {
    const {config,context} = await studentReference(req,'监测资料');
    const {monitoring=[],monitoringBaselines=[],referencePoints=[]} = config;
    check(monitoring.length || referencePoints.length,'此阶段未指定监测数据或参考布点',404);
    res.json({...context,records:monitoring,baselines:monitoringBaselines,points:referencePoints});
  }));

  const demoContext = async (db,req,lock=false) => {
    const user = req.localUser;
    check(user.role==='student','请从学生扩散实验观看演示',403);
    check(allowed(req,'GET','/local-api/ops/cases'),'当前功能角色不能观看演示案例',403);
    const row = await findConfig(db,req.params.configId);
    check(req.query.eventId===row.event_id,'此实验不属于所选事件',404);
    await event(db,row.event_id,user,false,lock);
    const current = lock ? await findConfig(db,row.id,true) : row;
    const lab = await ownLab(db,current,user,lock);
    check(current.published || lab,'学生实验尚未开放',404);
    const { demoCase } = configView(current,lab && parse(lab.input_json).snapshot).config;
    check(demoCase,'此阶段未关联演示案例',404);
    const snapshot = await one(db,`
      SELECT definition_json FROM operation_case_revision WHERE case_id=? AND version=? AND published=1`,
      [demoCase.id,demoCase.version]);
    check(snapshot,'演示案例的发布版本资料缺失',409);
    return { configId:current.id,studentId:user.id,caseId:Number(demoCase.id),caseVersion:demoCase.version,
      definition:parse(snapshot.definition_json) };
  };

  const demoProgress = async (db,{configId,studentId,caseId,caseVersion,definition}) => {
    const saved = await one(db,`
      SELECT * FROM teaching_diffusion_demo_progress WHERE config_id=? AND student_id=? AND case_id=? AND case_version=?`,
      [configId,studentId,caseId,caseVersion]);
    return { caseId,caseVersion,definition,stage:saved?.stage_index ?? 0,
      resumeActionId:saved?.resume_action_id ?? null,completedActions:saved ? parse(saved.completed_json) : [],
      version:saved?.version ?? 0,updatedAt:saved?.updated_at ?? null };
  };

  app.get(`${base}/:configId/demo`, route(async (req,res) => {
    res.json(await demoProgress(pool,await demoContext(pool,req)));
  }));
  app.put(`${base}/:configId/demo`, route(async (req,res) => {
    const input = body(req);
    const progress = await tx(async db => {
      const context = await demoContext(db,req,true);
      const before = await demoProgress(db,context);
      check(allowed(req,'PUT',`/local-api/ops/cases/${before.caseId}/progress`),'当前功能角色不能保存演示进度',403);
      check(input.caseId===before.caseId && input.caseVersion===before.caseVersion,'关联案例已变更，请刷新演示',409);
      const cursor = validateProgressUpdate(input,before,check);
      await rows(db,`
        INSERT INTO teaching_diffusion_demo_progress(config_id,student_id,case_id,case_version,stage_index,completed_json,resume_action_id)
        VALUES(?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE stage_index=VALUES(stage_index),completed_json=VALUES(completed_json),
        resume_action_id=VALUES(resume_action_id),version=version+1,updated_at=CURRENT_TIMESTAMP`,
        [context.configId,context.studentId,context.caseId,context.caseVersion,input.stage,JSON.stringify(input.completedActions),cursor]);
      return demoProgress(db,context);
    });
    res.json(progress);
  }));
  app.get(`${base}/:configId/demo/media/:id`, route(async (req,res) => {
    const id = mediaId(`/local-media/${req.params.id}`);
    check(id,'图片编号无效');
    check(allowed(req,'GET',`/local-api/ops/media/${id}`),'当前功能角色不能查看教学图片',403);
    const { definition } = await demoContext(pool,req);
    check(caseHasImage(definition,id),'图片不存在或无权查看',403);
    const media = await one(pool,'SELECT id,mime FROM teaching_media WHERE id=?',[id]);
    check(media,'图片不存在',404);
    serveImage(res,serverConfig,media,check);
  }));

  const beginStudentWrite = async (db, req, runRequestId) => {
    student(req.localUser);
    const row = await findConfig(db,req.params.configId);
    const e = await event(db,row.event_id,req.localUser,false,true);
    const current = await findConfig(db,row.id,true);
    check(current.published && e.stage!=='closed','此阶段实验已关闭',409);
    const old = await ownLab(db,current,req.localUser,true);
    check(!old || ['draft','returned'].includes(old.status),'已提交实验不可修改',409);
    const replay = !!runRequestId && !!old && Number.isInteger(req.body.version) &&
      old.version===req.body.version+1 && parse(old.input_json).runRequestId===runRequestId;
    if (!replay) version(old?.version ?? 0,req.body.version);
    return { row:current, old, replay };
  };
  const cleanObservations = (raw, config) => {
    check(object(raw),'请提供实验记录');
    const points = caseLandmarks(config.scenario);
    const selected = raw.landmarks ?? [];
    check(Array.isArray(selected) && selected.length<=points.length,'地标判读无效');
    const seen = new Set();
    const answers = selected.map(item => {
      check(object(item) && points.some(point=>point.id===item.id) && states.includes(item.state) && !seen.has(item.id),'地标判读无效或重复');
      seen.add(item.id);
      return {id:item.id,state:item.state};
    });
    const windTo = config.model===river.model ? null : raw.windTo ?? null;
    check(windTo===null || degrees(windTo),'扩散去向须为 0～359° 整数');
    const note = (value,label) => value == null || value === '' ? '' : text(value,label,5000);
    const evidence = raw.monitoring;
    let monitoring;
    if (evidence != null) {
      check(config.monitoring?.length && object(evidence),'此阶段未开放监测练习');
      check(!evidence.landmarkId || points.some(item=>item.id===evidence.landmarkId),'请从当前案例选择拟布点地标');
      check(!evidence.measurementId || config.monitoring.some(item=>item.id===evidence.measurementId),'请选择当前阶段开放的监测数据');
      monitoring = {landmarkId:evidence.landmarkId||'',measurementId:evidence.measurementId||'',
        reason:note(evidence.reason,'布点理由'),analysis:note(evidence.analysis,'监测数据解读')};
      if (evidence.baselineId) {
        const current = config.monitoring.find(item=>item.id===evidence.measurementId);
        const baseline = config.monitoringBaselines?.find(item=>item.id===evidence.baselineId);
        check(comparableMonitoring(current,baseline),'请选择此阶段授权的同点位、同项目和同单位的较早记录');
        monitoring.baselineId = baseline.id;
      }
    }
    let reading;
    if (raw.reading != null) {
      check(config.readings?.length && object(raw.reading),'此阶段未开放资料引用');
      const {id='',explanation} = raw.reading;
      check(id==='' || config.readings.some(item=>item.id===id),'请引用当前阶段开放的资料');
      reading = {id,explanation:note(explanation,'资料用途说明')};
    }
    let resource;
    if (raw.resource != null) {
      check(config.resources?.length && object(raw.resource),'此阶段未开放资源练习');
      const {id='',reason} = raw.resource;
      check(id==='' || config.resources.some(item=>item.id===id),'请选择当前阶段开放的资源');
      resource = {id,reason:note(reason,'资源建议说明')};
    }
    return {mapViewed:raw.mapViewed===true,landmarks:answers,windTo,basis:note(raw.basis,'参数来源及局限'),
      conclusion:note(raw.conclusion,'实验结论'),monitoring,reading,resource};
  };
  const inspect = (config, values, result, observations) => {
    const fields = fieldsFor(config.model);
    const points = caseLandmarks(config.scenario);
    const judgments = observations.landmarks.map(answer => {
      const point = points.find(item=>item.id===answer.id);
      const coordinate = point.geometry.coordinates;
      const expected = result.river ? river.classify(point.properties.riverDistance,result)
        : contains(coordinate,result.coverage) ? receptorStatus(coordinate,result).state : 'unavailable';
      return {id:answer.id,expected,ok:answer.state===expected};
    });
    const checks = {
      parameters:fields.every(field=>validNumber(values[field.key],field) && config.sources[field.key]),
      threshold:validNumber(values.level,fields.find(field=>field.key==='level')) && result.unit===(result.river?'mg/L':'mg/m³'),
      model:!!result.version, map:observations.mapViewed, landmarks:observations.landmarks.length>0,
      conclusion:observations.conclusion.length>=20, basis:observations.basis.length>=20,
      wind:observations.windTo!==null, windMatch:observations.windTo===result.bearing,
      landmarkMatch:judgments.length>0 && judgments.every(item=>item.ok),
      monitoring:Boolean(observations.monitoring?.landmarkId && observations.monitoring?.measurementId &&
        observations.monitoring.reason.length>=10 && observations.monitoring.analysis.length>=10),
      monitoringComparison:Boolean(observations.monitoring?.baselineId && observations.monitoring.analysis.length>=10),
      reading:Boolean(observations.reading?.id && observations.reading.explanation.length>=10),
      resource:Boolean(observations.resource?.id && observations.resource.reason.length>=10)
    };
    return checkDefinitions.filter(([key])=>(!result.river||!['wind','windMatch'].includes(key)) &&
      (key!=='monitoring'||config.monitoring?.length) &&
      (key!=='monitoringComparison'||config.monitoringBaselines?.length) &&
      (key!=='reading'||config.readings?.length) && (key!=='resource'||config.resources?.length)).map(([key,label]) => ({
      key,label:key==='map'&&result.river?'已查看本次河道浓度地图':label,
      ok:Boolean(checks[key]),required:requiredChecks.includes(key)||config.required.includes(key),
      ...(key==='landmarkMatch' ? {judgments} : {})
    }));
  };

  app.post(`${base}/:configId/run`, route(async (req,res) => {
    const input = body(req), user = req.localUser;
    const { runRequestId } = input;
    check(runRequestId===undefined || (typeof runRequestId==='string' && /^[0-9a-f]{32}$/.test(runRequestId)), '计算请求标识无效');
    // A missing lab must not lock the index gap shared with other events' first runs.
    const lab = await tx(async db => {
      const { row, old, replay } = await beginStudentWrite(db,req,runRequestId);
      if (replay) return old;
      const saved = old && parse(old.input_json);
      const snapshot = saved?.snapshot || { version:row.version, config:configData(row) };
      version(snapshot.version,input.configVersion);
      const config = snapshot.config;
      const fields = fieldsFor(config.model);
      check(input.model===undefined || input.model===config.model,'只能运行教师开放的模型');
      const edits = input.parameters ?? {};
      check(object(edits) && Object.keys(edits).every(key=>config.editable.includes(key)),'只能修改教师开放的参数');
      const values = { ...config.values, ...edits };
      for (const field of fields) check(validNumber(values[field.key],field),`${field.label}数值无效，单位为 ${field.unit}`);
      const result = await calculate(config,row.phase,values);
      const oldResult = old?.result_json && parse(old.result_json);
      const parametersChanged = !!saved?.snapshot && fields.some(({key})=>saved.parameters[key]!==values[key]);
      const draft = saved?.snapshot ? input.observations ?? parse(old.observations_json) ?? {} : {};
      check(object(draft),'实验记录格式无效');
      const needsNewJudgments = !oldResult || parametersChanged || oldResult.version!==result.version;
      const observations = cleanObservations(needsNewJudgments
        ? {...draft,mapViewed:false,landmarks:[],windTo:null} : draft,config);
      const checks = inspect(config,values,result,observations);
      const previousRun = parametersChanged && oldResult
        ? {parameters:saved.parameters,result:oldResult}
        : saved?.previousRun ?? null;
      const payload = [JSON.stringify({snapshot,parameters:values,previousRun,runRequestId}),JSON.stringify(result),JSON.stringify(checks),JSON.stringify(observations)];
      if (old) {
        await rows(db,`UPDATE teaching_diffusion_lab SET input_json=?,result_json=?,checks_json=?,observations_json=?,
          result_model_id=NULL,version=version+1 WHERE id=?`,[...payload,old.id]);
      } else {
        await rows(db,`INSERT INTO teaching_diffusion_lab(id,event_id,student_id,config_id,scenario_id,phase,input_json,result_json,checks_json,observations_json)
          VALUES(?,?,?,?,?,?,?,?,?,?)`,[randomUUID(),row.event_id,user.id,row.id,row.scenario_id,row.phase,...payload]);
      }
      await audit(db,user,'teaching-diffusion.run',row.id,{eventId:row.event_id,phase:row.phase,configVersion:snapshot.version});
      return ownLab(db,row,user);
    }, {readCommitted:true});
    res.json({lab:labView(lab)});
  }));

  const saveObservations = submit => route(async (req,res) => {
    const input = body(req);
    const result = await tx(async db => {
      const { row, old } = await beginStudentWrite(db,req);
      const saved = old && parse(old.input_json);
      check(saved?.snapshot && old.result_json,'请先运行当前阶段的模型',409);
      const { config } = saved.snapshot;
      const observations = cleanObservations(input.observations,config);
      const checks = inspect(config,saved.parameters,parse(old.result_json),observations);
      if (submit) {
        const missing = checks.filter(item=>item.required && !item.ok);
        if (missing.length) return {
          message:`请完成必做项：${missing.map(item=>item.label).join('、')}`,
          checks:checks.map(({judgments,...item})=>item)
        };
      }
      await rows(db,`UPDATE teaching_diffusion_lab SET checks_json=?,observations_json=?,version=version+1
        ${submit ? ",status='submitted',submitted_at=UTC_TIMESTAMP(),reviewed_at=NULL,score_cents=NULL" : ''} WHERE id=?`,
      [JSON.stringify(checks),JSON.stringify(observations),old.id]);
      if (submit) await audit(db,req.localUser,'teaching-diffusion.submit',old.id,{configId:row.id});
      return {lab:labView(await ownLab(db,row,req.localUser))};
    });
    res.status(result.lab?200:400).json(result);
  });
  app.put(`${base}/:configId/observations`, saveObservations(false));
  app.post(`${base}/:configId/submit`, saveObservations(true));

  app.post(`${base}/:labId/review`, route(async (req,res) => {
    const input = body(req);
    const feedback = text(input.feedback,'教师反馈',5000);
    const returned = input.returned === true;
    check(input.revisionTarget==null || returned && revisionTargets.includes(input.revisionTarget),'请选择有效的退回定位');
    const revisionTarget = input.revisionTarget ?? null;
    const score = returned ? null : input.score;
    check(returned || typeof score==='number' && Number.isFinite(score) && score>=0 && score<=100,'成绩须为0～100');
    const saved = await tx(async db => {
      const lab = await one(db,'SELECT * FROM teaching_diffusion_lab WHERE id=? FOR UPDATE',[req.params.labId]);
      check(lab,'提交记录不存在',404);
      await event(db,lab.event_id,req.localUser,true);
      check(lab.status==='submitted','只能评阅待评阅的提交',409);
      version(lab.version,input.version);
      const status = returned ? 'returned' : 'reviewed';
      await rows(db,`UPDATE teaching_diffusion_lab SET score_cents=?,feedback=?,revision_target=?,status=?,version=version+1,reviewed_at=UTC_TIMESTAMP() WHERE id=?`,
      [score===null ? null : Math.round(score*100),feedback,revisionTarget,status,lab.id]);
      await audit(db,req.localUser,'teaching-diffusion.review',lab.id,{eventId:lab.event_id,status,score});
      return one(db,'SELECT * FROM teaching_diffusion_lab WHERE id=?',[lab.id]);
    });
    res.json({lab:labView(saved)});
  }));
}
module.exports = { registerTeachingDiffusion };
