const illustrations = require('./verified-case-illustrations.json');
const { publicCaseMapPoints, hasPublicCaseSites } = require('./public-case-sites.cjs');
const { publicCaseMaterials } = require('./public-case-materials.cjs');
const {sceneMapPoints} = require('./case-photo-points.cjs');

const quangangIncidentSource = 'https://www.quanzhou.gov.cn/zfb/xxgk/ztxxgk/hjbh/tfhjsj/201901/t20190131_1413896.htm';
const quangangVillageSource = 'https://sthjj.quanzhou.gov.cn/hjgl/hbsp/hpslqkgk/202505/P020250523414726524346.pdf#page=70';
const quangangMonitoringSource = 'https://sthjj.quanzhou.gov.cn/hjgl/hbsp/hpgs/201910/P020200319376996442006.pdf#page=126';
const quangangRoadSource = 'https://www.openstreetmap.org/copyright';
const guleiSource = 'https://yjt.fj.gov.cn/zwgk/sgxxgk_gb/sgdcbg/202501/t20250102_6601366.htm';
const zaoyangSource = 'https://www.cneb.gov.cn/2017/02/16/ARTI1487215456878397.shtml';
const baoshanSource = 'https://www.shanghai.gov.cn/nw39224/20200821/0001-39224_36933.html';
const guangzhouSource = 'https://sthjj.gz.gov.cn/zwgk/zyhbdchtkzlygd/xwbd/content/post_2907054.html';
const guleiEvacuationSource = 'https://www.chinanews.com/shipin/2015/04-08/news560436.shtml';
// OSRM car route, routing.openstreetmap.de, from the published Xiao­cuo and Shage village reference points.
const quangangRoad = {
  id: 1,
  name: '肖厝村路口至沙格村北侧道路 · 课堂比选',
  distanceKm: 4.08,
  locations: [
    [118.972724,25.183653],[118.972695,25.18365],[118.972472,25.18365],[118.97221,25.183673],
    [118.972005,25.183682],[118.971896,25.183623],[118.971798,25.183707],[118.971631,25.183771],
    [118.970717,25.184124],[118.96995,25.184399],[118.969206,25.184787],[118.965357,25.18695],
    [118.963539,25.187972],[118.957578,25.191223],[118.956801,25.191719],[118.956059,25.192283],
    [118.954748,25.193514],[118.952206,25.195927],[118.951895,25.196238],[118.951848,25.196351],
    [118.951852,25.196488],[118.951874,25.196649],[118.956479,25.199347],[118.9568,25.199108],
    [118.95856,25.198107],[118.958755,25.198012],[118.960267,25.197771],[118.960598,25.19772],
    [118.961412,25.197561],[118.961953,25.197592],[118.96236,25.197531],[118.963525,25.197066],
    [118.964212,25.196726],[118.964854,25.196516],
  ],
};

const quangangStageDescriptions = {
  response: '核对公开通报里的水域、渔排、岸滩和居民区信息，再练习响应研判。公开资料未给出可用于绘图的历史影响边界。',
  evacuation: '查看肖厝村及周边真实道路，练习如何比较撤离方案。事故通报未公布撤离路线、隔离边界和集合点坐标。',
  site: '沿肖厝码头和养殖海域查阅公开处置记录，再练习资源调度与油污处置。',
  emergency: '对照肖厝村、上西村、峰前村的地理参照，区分事故应急监测记录和环评点位。',
};

// WGS84 road geometry from OSRM's OpenStreetMap car profile. Endpoints are classroom road references.
const guleiRoad = {
  id: 1,
  name: '古雷半岛北段至杜浔镇 · 课堂比选',
  distanceKm: 13.94,
  locations: [
    [117.621463,23.850234],[117.622172,23.855594],[117.622841,23.860861],[117.622856,23.860976],
    [117.623421,23.865429],[117.624627,23.874743],[117.625141,23.878565],[117.625389,23.880405],
    [117.625742,23.882095],[117.625956,23.882836],[117.626974,23.88634],[117.627313,23.887467],
    [117.629152,23.893576],[117.630513,23.898133],[117.631308,23.900767],[117.631967,23.90298],
    [117.632214,23.903936],[117.632385,23.904753],[117.632451,23.905959],[117.632407,23.906655],
    [117.632307,23.907352],[117.632133,23.908232],[117.632048,23.908953],[117.632152,23.909966],
    [117.632187,23.910743],[117.632187,23.91113],[117.632123,23.911434],[117.631988,23.911703],
    [117.631881,23.911881],[117.631329,23.912533],[117.631002,23.913011],[117.630646,23.913754],
    [117.63042,23.914579],[117.629974,23.916132],[117.629826,23.916757],[117.629789,23.91689],
    [117.629619,23.917473],[117.629426,23.918195],[117.628812,23.920493],[117.627198,23.926441],
    [117.627116,23.926722],[117.626524,23.929014],[117.626483,23.929172],[117.626335,23.929758],
    [117.62632,23.929868],[117.626274,23.930209],[117.626184,23.930492],[117.626071,23.931477],
    [117.626051,23.932635],[117.626188,23.934144],[117.62647,23.935564],[117.626547,23.935954],
    [117.626621,23.936393],[117.627055,23.938806],[117.627574,23.941585],[117.627728,23.94236],
    [117.628341,23.945507],[117.628535,23.946228],[117.62868,23.946733],[117.628849,23.947166],
    [117.629115,23.94782],[117.629384,23.948379],[117.629628,23.948871],[117.629963,23.949421],
    [117.630277,23.949943],[117.630706,23.950625],[117.630966,23.951111],[117.631277,23.951852],
    [117.631578,23.952897],[117.631659,23.953219],[117.631728,23.953555],[117.631752,23.953752],
    [117.631871,23.953742],[117.631913,23.95418],[117.631951,23.955004],[117.63201,23.95648],
    [117.632027,23.95664],[117.632074,23.957086],[117.631654,23.956859],[117.631253,23.956627],
    [117.630771,23.956356],[117.630391,23.956141],[117.62908,23.9554],[117.626463,23.953921],
    [117.626244,23.95381],[117.626038,23.953707],[117.625455,23.953499],[117.624717,23.953301],
    [117.623897,23.953108],[117.623626,23.953044],[117.617955,23.951708],[117.617587,23.951621],
    [117.617313,23.95287],[117.617636,23.952976],
  ],
};

const caseEvacuationEvidence = {
  [guleiSource]: {
    title: '居民转移与道路比选',
    summary: '2015年报道确认港口村、西林村和下堀村有居民转移至浔阳中学，未给出当时的行车轨迹。到“对比两条候选路线”时，地图显示以杜浔镇道路为终点的课堂比选示例。',
    source: guleiEvacuationSource,
    sourceLabel: '查看居民转移现场报道',
    route: guleiRoad,
    roadNote: '按现状路网绘制的车辆路线。终点是杜浔镇道路参照，2015年转移轨迹未核实。',
    actionText: {
      '4.2': '地图先给出古雷半岛北段至杜浔镇的一条道路作为候选。课堂假设还有一条距离更短、但经过当时下风向的道路。比较这两种方案时，请列出还需要核实的通行条件和安置条件。',
    },
  },
  [zaoyangSource]: {
    title: 'G106宝林山路段警戒示意',
    summary: '现场救援记录给出了上下风向的警戒距离，并记录了交警交通管制。缺少侧翻点的精确坐标、当时的风向方位角及车辆绕行路径，地图仍用枣阳市作位置参照。',
    diagram: ['上风向警戒线（500 米）', '槽罐车侧翻点', '下风向警戒线（1000 米）'],
    diagramLabel: '相对方位示意',
    source: zaoyangSource,
    sourceLabel: '查看消防救援记录',
  },
  [baoshanSource]: {
    title: '厂内撤离与清点',
    summary: '公开调查报告可用于复盘泄漏和救援经过。课堂按出口确认、集合和人员清点组织练习，历史出口与集合点缺少能定位到卫星地图的资料。',
    diagram: ['工作区域', '确认可用出口', '到集合点清点', '通报未确认人员'],
    diagramLabel: '课堂流程示意',
    source: baoshanSource,
    sourceLabel: '查看上海市公开调查报告',
    actionText: {
      '4.1': '从事故调查报告梳理厂内人员和救援经过。公开资料没有可用于绘图的车间疏散图或集合点坐标。课堂练习按确认可用出口、到集合点清点和通报未确认人员展开。',
    },
  },
  [guangzhouSource]: {
    title: '异味排查与人员防护研判',
    summary: '公开材料记录了居民异味投诉和猎德、大沙地两处污水处理厂的进水异常，未给出人员撤离路线。地图标注相关设施供对照，课堂先核实投诉地点、监测数据和当时的防护安排。',
    source: guangzhouSource,
    sourceLabel: '查看广州市生态环境局转载的案情报道',
  },
};

const quangangActionText = {
  '1.3': '课堂演练：发现装船泄漏后，梳理如何向现场负责人报告时间、地点、物料和已采取的措施。公开通报未披露完整的现场上报记录。',
  '3.1': '泉州市通报记载，事发海域、渔排和岸滩有油污，装船期间泄漏量估算约69.1吨。地图标示码头和养殖水域的参照位置。公开通报未给出连续油污边界，也未给出可以绘制同心圈的影响距离。',
  '3.2': '公开通报记载，清污工作涉及渔排和岸滩，同时对周边村落进行VOCs应急监测。应分开核对海上油污记录、空气监测结果与居民症状，不能通过一个半径推断三者的影响范围。',
  '4.1': '公开事故资料未公布事故区、隔离区或撤离区的边界。先在地图上分辨岸线、居民区和道路，再讨论需要补齐哪些监测、气象和交通资料。',
  '4.2': '本步绘制的是现状道路比选示例。课堂选取肖厝村附近路口及沙格村北侧道路作两端，供比较交通条件。公开事故通报未发布2018年的撤离线路或集合点。',
  '4.3': '课堂演练：根据前一步的现状路网讨论应该如何核实道路可用性和接收条件。沙格村北侧道路标记是题目的道路参照。公开通报未公布这次事件的人员转移路线与安置点。',
  '6.1': '事故通报记载，11月4日起在上西村、峰前村、肖厝村布设3个VOCs监测点，随后在肖厝村厝后四自然村增设对照点。地图中上西村和峰前村坐标来自独立环评采样，肖厝村为环评列出的居民区位置；11月事故采样点的精确坐标未公开。',
  '6.3': '对照事故通报，11月4日12时事发地下风向空气中VOCs最高浓度为14.9 mg/m³，16时降至0.429 mg/m³。这是有采样时间和位置条件的监测记录。肖厝村厝后四对照点的精确坐标未核实，地图仅列出能核对来源的参照点。',
};

const sites = {
  donggangWharf: {
    name: '东港石化码头作业水域', kind: '码头区域参考', coordinate: [118.98072, 25.18381], maxZoom: 16,
    source: 'https://www.msa.gov.cn/public/documents/document/mdk1/mta3/~edisp/20170703095107454.pdf#page=14',
    locationNote: '坐标取自中国海事局第874项通告所列码头工程水域四角的平均位置。公开事故通报确认事发于肖厝码头，未给出装船软管破裂处的经纬度。',
  },
  xiaocuoAquaculture: {
    name: '肖厝村养殖海域东侧界址', kind: '养殖水域参考', coordinate: [118.98532, 25.1884],
    source: 'https://www.qg.gov.cn/zwgk/zfxxgkzl/zfxxgkml/hjbh/202412/t20241213_3117090.htm',
    locationNote: '坐标为泉港区养殖证批复中肖厝村养殖水域的第8个界址点。它标记养殖区边界，2018年事故的油污边界、清污作业点和采样位置需由当年的记录确认。',
  },
  xiaocuoVillage: {
    name: '肖厝村居住区', kind: '村落参考', coordinate: [118.97271, 25.18377],
    source: quangangVillageSource,
    locationNote: '坐标来自泉州市生态环境局公示的建设项目环评大气环境风险保护目标表。事故通报记录在肖厝村设有VOCs监测点，现有公开资料未给出当时采样设备的位置。',
  },
  shangxi: {
    name: '上西村环评采样位置', kind: '监测地区参考', coordinate: [118.973008, 25.17135],
    source: quangangMonitoringSource,
    locationNote: '坐标取自环评表4-6，采样日期为2018年9月3日至9日。11月事故通报也提到上西村，采样日期和点位坐标需要分开核对。',
  },
  fengqian: {
    name: '峰前村环评采样位置', kind: '监测地区参考', coordinate: [118.960603, 25.170686],
    source: quangangMonitoringSource,
    locationNote: '坐标取自环评表4-6，采样始于2018年12月7日。11月事故通报也提到峰前村，采样日期和点位坐标需要分开核对。',
  },
  shage: {
    name: '沙格村居住区', kind: '村落参考', coordinate: [118.96374, 25.19269],
    source: quangangVillageSource,
    locationNote: '坐标来自环评大气环境风险保护目标表。地图用它参照周边居民区与道路的位置。历史撤离点须查当年的正式记录。',
  },
  xiaocuoRoad: {
    name: '肖厝村附近路口', kind: '课堂路线起点', coordinate: quangangRoad.locations[0],
    source: quangangRoadSource, locationNote: '以环评的肖厝村参照位置作为查询起点，由道路引擎匹配至现状道路，用于课堂比选。',
  },
  shageRoad: {
    name: '沙格村北侧道路', kind: '课堂路线终点', coordinate: quangangRoad.locations.at(-1),
    source: quangangRoadSource, locationNote: '以环评的沙格村参照位置作为查询终点，由道路引擎匹配到村北侧道路。此处是课堂示例的路线终点，2018年集合点坐标未公开。',
  },
  guleiPlant: {
    name: '腾龙芳烃厂区', kind: '厂区参考', coordinate: [117.62198, 23.79901],
    source: 'https://mapcarta.com/W553148049',
    locationNote: '地图标注厂区代表点。调查报告确认事发于二甲苯装置，焊口、罐体和当时监测点的位置以调查资料为准。',
  },
  guleiTown: {
    name: '古雷镇', kind: '周边参照', coordinate: [117.61557, 23.83794],
    source: 'https://mapcarta.com/16187962',
    locationNote: '镇域地名参考。用于讨论厂区与周边区域的相对位置，历史撤离点及影响范围需另行核实。',
  },
  guleiGangkou: {
    name: '港口村地名点', kind: '居民转移地区', coordinate: [117.6115512, 23.8698499],
    source: 'https://www.openstreetmap.org/node/9734066523', evidenceSource: guleiEvacuationSource,
    locationNote: '报道记录港口村居民转移至浔阳中学。标记采用现有地图的村落地名点，历史上车点需另查记录。',
  },
  guleiXilin: {
    name: '西林村地名点', kind: '居民转移地区', coordinate: [117.6053285, 23.8720798],
    source: 'https://www.openstreetmap.org/node/9734066524', evidenceSource: guleiEvacuationSource,
    locationNote: '报道记录西林村居民转移至浔阳中学。标记采用现有地图的村落地名点，历史上车点需另查记录。',
  },
  guleiRoadStart: {
    name: '古雷半岛北段道路', kind: '课堂路线起点', coordinate: guleiRoad.locations[0],
    source: quangangRoadSource, locationNote: '现状路网中的选定道路点，用于课堂路线比选。',
  },
  duxunRoadEnd: {
    name: '杜浔镇道路', kind: '课堂路线终点', coordinate: guleiRoad.locations.at(-1),
    source: quangangRoadSource, locationNote: '现状路网中的选定道路点。浔阳中学在报道中是安置点，本坐标只标记课堂路线的终点。',
  },
  zaoyang: {
    name: '枣阳市', kind: '市域参考', coordinate: [112.77, 32.13], maxZoom: 12,
    source: 'https://ungegn.un.org/dashboard/cities/details?id=2536',
    locationNote: '救援报道记载事发于宝林山路段。地图标注枣阳市区域，侧翻位置、警戒线和取样位置的坐标未核实。',
  },
  baoshan: {
    name: '宝山城市工业园区', kind: '园区参考', coordinate: [121.34546, 31.31235], maxZoom: 14,
    source: 'https://mapcarta.com/N2684750595',
    locationNote: '调查报告记载事故地址为丰翔路1258号。地图标注园区地名点，车间、泄漏部件及厂界采样位置需查历史图纸或原始记录。',
  },
  baoshanCrossing: {
    name: '丰翔路与业绩路', kind: '事故厂址附近路口', coordinate: [121.351541, 31.311211],
    source: 'https://www.openstreetmap.org/node/4054814544', evidenceSource: baoshanSource,
    locationNote: '公开调查报告记载涉事厂址为丰翔路1258号，位于丰翔路与业绩路交叉口西南侧。坐标为现状道路交会点。',
  },
  scienceCity: {
    name: '广州科学城', kind: '区域参考', coordinate: [113.44802, 23.16738], maxZoom: 14,
    source: 'https://mapcarta.com/N9751969426',
    locationNote: '使用科学广场作为科学城的位置参考，实际涉案排放口和历史地下管线走向需查原始资料。',
  },
  liede: {
    name: '猎德污水处理厂', kind: '相关设施', coordinate: [113.3441, 23.11587],
    source: 'https://mapcarta.com/W1316552598',
    locationNote: '地图标注厂区代表点。案件资料记载厂站发生进水异常，具体进水口和取样点位置未核实。',
  },
  dashadi: {
    name: '大沙地污水处理厂', kind: '相关设施', coordinate: [113.46271, 23.09608],
    source: 'https://mapcarta.com/W699956425',
    locationNote: '地图标注厂区代表点。案件资料记载厂站发生进水异常，具体进水口和取样点位置未核实。',
  },
  chebei: {
    name: '车陂', kind: '异味投诉地区', coordinate: [113.3891988, 23.1219392],
    source: 'https://www.openstreetmap.org/node/12047305342', evidenceSource: guangzhouSource,
    locationNote: '通报涉及车陂一带的异味投诉。标记采用地名点，投诉地址和采样位置需查原始记录。',
  },
  zhuji: {
    name: '珠吉街道', kind: '异味投诉地区', coordinate: [113.419628, 23.1215618],
    source: 'https://www.openstreetmap.org/node/6434345197', evidenceSource: guangzhouSource,
    locationNote: '通报涉及珠吉一带的异味投诉。标记采用街道地名点，投诉地址和采样位置需查原始记录。',
  },
  yuancun: {
    name: '员村', kind: '异味投诉地区', coordinate: [113.3522554, 23.1159147],
    source: 'https://www.openstreetmap.org/node/12185241526', evidenceSource: guangzhouSource,
    locationNote: '通报涉及员村一带的异味投诉。标记采用地名点，投诉地址和采样位置需查原始记录。',
  },
};

const mapLessons = {
  [quangangIncidentSource]: {
    find: [['donggangWharf', '在湄洲湾岸边确认事发码头所在区域。']],
    control: [['donggangWharf', '结合案例配图区分岸上设施和水上装船作业。'], ['xiaocuoAquaculture', '用养殖界址参照周边水域。']],
    response: [['donggangWharf', '结合港区位置，梳理事故首报和响应时间线。'], ['xiaocuoAquaculture', '识别周边养殖水域。'], ['xiaocuoVillage', '辨认码头周边的居民区。']],
    evacuation: [['donggangWharf', '观察岸线和港区出入口。'], ['xiaocuoVillage', '观察居民区与路网的相对位置。'], ['shage', '比选时需另外核实道路通行与人员接收条件。']],
    site: [['donggangWharf', '辨认码头与相邻水域。'], ['xiaocuoAquaculture', '结合通报讨论如何排查渔排和岸滩油污。'], ['xiaocuoVillage', '核对居民区与清污水域的相对位置。']],
    emergency: [['xiaocuoVillage', '11月事故监测涉及肖厝村，并在厝后四自然村设对照点。'], ['shangxi', '上西村是公开通报列出的三个VOCs应急监测地区之一。'], ['fengqian', '峰前村是公开通报列出的三个VOCs应急监测地区之一。'], ['donggangWharf', '结合事发作业区位置讨论监测数据的空间代表性。']],
  },
  [guleiSource]: {
    find: [['guleiPlant', '对照半岛与厂区位置，区分火情观察和调查结论。']],
    control: [['guleiPlant', '结合中控和现场示意图，找出应由工艺记录核实的装置状态。']],
    response: [['guleiPlant', '识别现场信息由谁提供，以及下一次会商需补齐哪些记录。', 0], ['guleiGangkou', '核对转移人员的村落来源及统计时间。'], ['guleiXilin', '区分居住地、集合点与安置点。']],
    evacuation: [
      ['guleiPlant', '区分厂内集合点假设与厂外受体。', 0],
      ['guleiTown', '观察镇域相对方位，讨论比选路线还缺哪些数据。', 1],
      ['guleiGangkou', '报道中的转移人员来源地之一。'],
      ['guleiXilin', '报道中的另一处转移人员来源地。'],
    ],
    site: [['guleiPlant', '观察厂区与岸线的相对位置，列出追踪消防废水去向所需资料。']],
    emergency: [['guleiPlant', '讨论空气和水体监测分别需要哪些点位记录。'], ['guleiTown', '利用周边地形讨论受体识别与厂外监测布点。']],
  },
  [zaoyangSource]: {
    find: [['zaoyang', '从接警路段和侧翻示意图整理事故首报。']],
    control: [['zaoyang', '用转运示意图区分事故车辆、接收车辆和已转运物料。']],
    response: [['zaoyang', '用报警示意图复盘消防、交警和技术人员的信息交接。']],
    evacuation: [['zaoyang', '对照警戒场景讨论风向变化和绕行管理。']],
    site: [['zaoyang', '结合车辆起吊示意图复盘转运、扶正和恢复通行的时间顺序。']],
    emergency: [['zaoyang', '结合检测设备示意图，分别拟定空气与路侧水体的记录字段。']],
  },
  [baoshanSource]: {
    find: [['baoshanCrossing', '用调查报告定位厂址所在街区。'], ['baoshan', '从园区位置和报告地址核对事发地点，再建立车间时间线。', 0]],
    control: [['baoshanCrossing', '在地图上区分厂址附近路口和厂内设备位置。'], ['baoshan', '结合设备示意图，将现场勘查与工艺记录分开整理。', 0]],
    response: [['baoshanCrossing', '用已知路口描述现场方位，救援车辆实际行驶路线需另查。'], ['baoshan', '在园区背景下讨论搜救、医疗转运与大气监测的交接。', 0]],
    evacuation: [['baoshanCrossing', '识别厂区外的道路参照。'], ['baoshan', '讨论绘制历史撤离路径需要哪些车间出口和人员清点资料。', 0]],
    site: [['baoshanCrossing', '区分园区道路参照和厂内实际处置位置。'], ['baoshan', '结合处置示意图，列出设备恢复和环境复核分别需要的材料。', 0]],
    emergency: [['baoshanCrossing', '练习在记录中区分定位用地标和实际采样点。'], ['baoshan', '以厂区周边为背景，讨论监测点、采样时段和检测方法的对应关系。', 0]],
  },
  [guangzhouSource]: {
    find: [['liede', '在地图上找出公开资料提到的两个异常厂站。'], ['dashadi', '沿时间线核对各厂进水异常与异味投诉。'], ['chebei', '对照厂站记录与居民投诉的时间。']],
    control: [['scienceCity', '确定调查的大致区域，结合课堂材料讨论如何核实排入点。'], ['dashadi', '从处理厂回看上游排水设施，列出核实传输路径所需资料。']],
    response: [['dashadi', '汇总厂站异常时间、样品编号和处置反馈。'], ['liede', '对照另一厂站记录，练习跨区信息交接。']],
    evacuation: [['scienceCity', '从区域图识别需要另行调查的受体与投诉线索。'], ['liede', '核对猎德污水处理厂进水异常的时间。'], ['dashadi', '对照大沙地污水处理厂的异常记录和周边投诉。'], ['chebei', '登记车陂一带的投诉时间。'], ['zhuji', '将珠吉一带的投诉线索与后续监测分开登记。'], ['yuancun', '核对员村一带异味报告的证据来源。']],
    site: [['liede', '在珠江北岸背景下，区分厂内处置、出水与受纳水体的核查。'], ['dashadi', '对照另一处异常厂站，整理进水与出水各自的证据。']],
    emergency: [['liede', '讨论进出水监测怎样与采样时间和目标组分对应。'], ['dashadi', '比较两厂结果应先核对哪些采样和检测条件。']],
  },
};

const isEvacuationRoadStep = action => ['4.2','4.3'].includes(action?.id);

function verifiedCaseMapPoints(sourceUrl, stage, action, hideRoute = false) {
  if (hasPublicCaseSites(sourceUrl)) {
    const points = publicCaseMapPoints(sourceUrl, stage);
    const material = publicCaseMaterials[sourceUrl]?.[stage?.key]?.[0];
    if (material && points.length) points[0] = { ...points[0], photos: [material] };
    return points;
  }
  if (sourceUrl === quangangIncidentSource) {
    const lesson = mapLessons[sourceUrl][stage?.key] || [];
    const roadPoints = isEvacuationRoadStep(action) && !hideRoute
      ? [['xiaocuoRoad', '查看课堂路线的道路起点。'], ['shageRoad', '查看课堂路线的道路终点。']]
      : [];
    const archivePhotos = action ? sceneMapPoints([action]).flatMap(point => point.photos) : [];
    const photos = [...new Map(archivePhotos.map(photo => [photo.path, photo])).values()];
    return [...lesson,...roadPoints].map(([key, note]) => ({
      key, ...sites[key], note, actions: [], photos: key === 'donggangWharf' ? photos : [],
    }));
  }
  const lesson = mapLessons[sourceUrl]?.[stage?.key];
  const images = illustrations[sourceUrl]?.[stage?.key];
  if (!lesson || !images) return [];
  const roadPoints = sourceUrl === guleiSource && stage.key === 'evacuation' && isEvacuationRoadStep(action) && !hideRoute
    ? [['guleiRoadStart', '查看课堂比选路线的道路起点。'], ['duxunRoadEnd', '查看课堂比选路线的道路终点。']]
    : [];
  const stagePhotos = images.map((path, index) => ({ path, caption: `${stage.name} · 教学示意图 ${index + 1}` }));
  const referencePoints = lesson.map(([key, note, imageIndex]) => {
    const assignedPhoto = stagePhotos[imageIndex];
    // For scenes with several reference points, only attach illustrations explicitly assigned to that point.
    const photos = lesson.length === 1 ? stagePhotos : assignedPhoto ? [assignedPhoto] : [];
    return { key, ...sites[key], note, actions: action && !action.reviewQuestion ? [action] : [], photos };
  });
  return [...referencePoints, ...roadPoints.map(([key, note]) => ({
    key, ...sites[key], note, actions: [], photos: [],
  }))];
}

module.exports = { verifiedCaseMapPoints, quangangIncidentSource, quangangStageDescriptions, quangangActionText, quangangRoad, quangangRoadSource, hasQuangangRoad: isEvacuationRoadStep, caseEvacuationEvidence, isEvacuationRoadStep };
