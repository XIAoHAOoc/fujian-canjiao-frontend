export const warningLevels = [
  { id: 'blue', label: '蓝色预警' }, { id: 'yellow', label: '黄色预警' },
  { id: 'orange', label: '橙色预警' }, { id: 'red', label: '红色预警' },
] as const;

const responseLevels = [
  { id: 'iv', label: 'Ⅳ级响应' }, { id: 'iii', label: 'Ⅲ级响应' },
  { id: 'ii', label: 'Ⅱ级响应' }, { id: 'i', label: 'Ⅰ级响应' },
] as const;

export const warningRule = '按题设的潜在影响范围判定。蓝色为局限于单一作业点，黄色为可能波及厂内其他区域，橙色为可能越出责任边界，红色为重要公共受体面临直接威胁。满足多项时取最高一级。';
const responseRule = '按题设当前需要调动的力量判定。Ⅳ级为本单位队伍即可处置，Ⅲ级需园区或属地联动，Ⅱ级需市级跨区协调，Ⅰ级需更高层级跨区域统筹。';
export const responseReference = 'https://www.mee.gov.cn/zcwj/gwywj/202002/t20200202_761168.shtml';

type Option = { id: string; label: string };
type Channel = 'sms' | 'web' | 'radio' | 'tv';
type Rank = 0 | 1 | 2 | 3;
export type Question = {
  title: string;
  prompt: string;
  context?: string;
  rule?: string;
  options: readonly Option[];
  answers: readonly string[];
  explanation: string;
};

type Scenario = {
  id: string;
  group: '企业' | '园区' | '区域';
  name: string;
  alarm: string;
  watch: [initial: Rank, updated: Rank];
  channels: readonly Channel[];
  audience: string;
  priority: string;
  progress: string;
  closure: string;
  canRelease: boolean;
  response: [initial: Rank, updated: Rank];
  responseFacts: [initial: string, updated: string];
  unverified: string;
};

export const scenarios: readonly Scenario[] = [
  {
    id: 'chemical-fire', group: '企业', name: '化工厂火灾',
    alarm: '上午，L 市某化工厂 1 车间着火，企业正在组织抢险。火势暂在车间内，消防废水仍有越出厂界的可能。',
    watch: [2, 3], audience: '厂区下游居民需要定向提醒，公众需要查询已核实的滚动消息。', channels: ['sms', 'web'],
    priority: '请专业队核查厂界排水和下游监测情况',
    progress: '火势尚未受控，消防废水已流出厂区。最新监测显示，下游集中式取水口面临直接威胁。',
    closure: '火已扑灭，污染源已切断，受影响水体经连续复测回到本题规定的解除条件。原预警发布单位已收到完整核查记录。',
    canRelease: true, response: [1, 2],
    responseFacts: ['企业队伍已到场，但需要园区协调环境监测和警戒。', '污染波及两个区，属地请求市级跨区协调监测和供水保障。'],
    unverified: '有无人员受伤',
  },
  {
    id: 'tank-fire', group: '企业', name: '石化储罐火灾',
    alarm: '厂内一座储罐起火。监测未发现厂界外异常，现场判断烟气可能波及厂内其他作业区。',
    watch: [1, 2], audience: '厂内其他作业区需要定向提醒；园区值班人员通过官方页面查询更新。', channels: ['sms', 'web'],
    priority: '核查厂内受影响作业区和厂界监测变化',
    progress: '火势扩大，烟气有越出厂界的趋势。外围公共敏感点暂未报告直接威胁。',
    closure: '明火已扑灭，烟气影响暂时减弱。厂界下风侧仍有异常读数，复测尚未完成。',
    canRelease: false, response: [0, 1],
    responseFacts: ['企业专业队能够处置，当前无需调动外部力量。', '烟气影响扩大，需要园区统一调配监测和厂外警戒人员。'],
    unverified: '厂界外的实际受影响范围',
  },
  {
    id: 'plating-fire', group: '企业', name: '电镀企业火灾',
    alarm: '厂房起火，消防废水外排。有关部门确认，下游集中式取水口正面临污染威胁。',
    watch: [3, 3], audience: '取水口沿线居民需定向提醒，部分村庄通过广播接收消息。', channels: ['sms', 'radio'],
    priority: '向指挥机构复核取水口情况并安排监测跟踪',
    progress: '外排已减小，但取水口的污染威胁仍未解除。',
    closure: '污染源已停止，受影响河段和取水口持续复测符合本题的解除条件，核查结果已交原发布单位。',
    canRelease: true, response: [2, 1],
    responseFacts: ['污染波及两个区的水体，需要市级跨区协调处置。', '两区联动处置已结束，只需属地协同跟踪河段和取水口。'],
    unverified: '排水中污染物的实际浓度',
  },
  {
    id: 'park-tank', group: '园区', name: '园区储罐火灾',
    alarm: '园区储运区发生火灾，初步判断烟气及消防用水可能越过园区边界，重要公共受体暂未受到直接威胁。',
    watch: [2, 1], audience: '邻近村庄有应急广播，集中居住片区已纳入短信提醒范围。', channels: ['radio', 'sms'],
    priority: '核查园区边界外监测结果并通知邻近村庄',
    progress: '外围连续复测和源区核查表明，园区边界外威胁已消除，园区内相邻作业区仍需警戒。',
    closure: '园区外无异常，源区仍有复燃风险。相邻作业区尚未完成现场复核。',
    canRelease: false, response: [1, 0],
    responseFacts: ['需要园区调配消防与环境监测力量。', '园区支援任务已结束，后续工作可由事发单位专业队伍完成。'],
    unverified: '消防废水是否已到达园区外水体',
  },
  {
    id: 'park-plating', group: '园区', name: '园区电镀火灾',
    alarm: '电镀厂房起火。园区排水设施正常，当前只需警戒单一作业点，外围监测暂未发现异常。',
    watch: [0, 1], audience: '值班人员需要定向提醒，园区应急指挥页面可更新事件状态。', channels: ['sms', 'web'],
    priority: '核查排水设施状态并记录外围对照监测',
    progress: '新增厂内监测异常，影响可能波及园区内相邻作业区。园区边界外未发现异常。',
    closure: '火情已受控，但相邻作业区的读数尚未稳定，排水设施也待复查。',
    canRelease: false, response: [0, 1],
    responseFacts: ['本单位专业队可完成警戒与排查。', '相邻作业区需要协作，园区安排联合监测和警戒。'],
    unverified: '园区排水系统是否受到污染',
  },
  {
    id: 'park-chemical', group: '园区', name: '园区化工火灾',
    alarm: '园区化工装置发生火灾。已确认污染水对区域集中式取水口构成直接威胁，涉及多个行政区域的协调。',
    watch: [3, 2], audience: '主管部门要求通过本地电视统一播报，同时在官方网页更新文字信息。', channels: ['tv', 'web'],
    priority: '联络供水部门核实受影响取水设施和监测情况',
    progress: '集中式取水口的直接威胁已解除，园区外一段河道仍需跟踪监测。',
    closure: '污染源已切断，受影响河段已按本题标准完成复测及复核，取水风险已经消除，有权单位掌握完整记录。',
    canRelease: true, response: [3, 2],
    responseFacts: ['相关地区分属两个市，当地请求更高层级统筹供水和监测。', '跨市处置任务结束，仍需一个市内跨区协调跟踪工作。'],
    unverified: '受影响取水设施的完整名单',
  },
  {
    id: 'road-rollover', group: '区域', name: '甲苯槽车侧翻（道路）',
    alarm: '甲苯槽车在国道服务区附近侧翻。影响可能波及附近道路作业区，暂未发现污染物进入区域水体。',
    watch: [1, 1], audience: '途经车辆可接收交通广播，已登记的沿线人员需定向通告。', channels: ['radio', 'sms'],
    priority: '请交通和专业应急力量核查道路与排水口',
    progress: '槽车周边仍有异常，影响仍限于相邻道路作业区，范围没有扩大。',
    closure: '现场核查确认泄漏停止，残留已处置，沿线监测达到本题解除要求，原发布单位收到复核结果。',
    canRelease: true, response: [1, 1],
    responseFacts: ['需要属地协调交管、救援与监测。', '仍需属地协调交管和监测，未新增跨区任务。'],
    unverified: '进入道路排水设施的泄漏量',
  },
  {
    id: 'riverside-rollover', group: '区域', name: '甲苯槽车侧翻（邻水）',
    alarm: '甲苯槽车在跨区通行道路侧翻，受影响排水沟通向外部河道，重要公共受体暂无直接威胁。',
    watch: [2, 3], audience: '沿线村庄通过广播接收警情；水情进展由属地官方页面滚动发布。', channels: ['radio', 'web'],
    priority: '核查排水沟与下游河段连通情况，跟踪敏感点',
    progress: '下游监测异常扩展，集中式取水口已面临直接风险。',
    closure: '车辆已转移，取水口上游仍有异常读数。外排是否完全停止正在核实。',
    canRelease: false, response: [2, 3],
    responseFacts: ['需要市级协调两个区的交通和水环境监测。', '受影响水系延伸至相邻市，需要更高层级跨区域协调。'],
    unverified: '污染是否已到达取水口',
  },
  {
    id: 'wastewater', group: '区域', name: '污水污染事故',
    alarm: '下游巡查发现河水异常。属地调查确认异常可能跨越责任边界，当前集中式取水口没有受到直接威胁。',
    watch: [2, 2], audience: '受影响岸段居民需定向告知，公众可从官方网页查询核实后的进展。', channels: ['sms', 'web'],
    priority: '核实污染来源和受影响河段并开展上下游对照监测',
    progress: '上游污染源已锁定，跨界河段仍有异常。影响范围没有继续扩大。',
    closure: '异常排放停止，跨界河段经上下游复测与现场核查符合本题解除条件，结果已送原发布单位。',
    canRelease: true, response: [2, 1],
    responseFacts: ['需要市级统筹两区监测数据和统一通报。', '跨区任务已经结束，属地负责剩余的联合巡查。'],
    unverified: '异常排放的起始时间',
  },
];

export const tracks = [
  { id: 'warning', label: '监控预警' },
  { id: 'grading', label: '应急响应分级' },
  { id: 'reports', label: '信息报告与通报' },
] as const;
export type Track = typeof tracks[number]['id'];

const channels: readonly Option[] = [
  { id: 'tv', label: '电视播报' }, { id: 'web', label: '官方网页' },
  { id: 'radio', label: '应急广播' }, { id: 'sms', label: '定向短信' },
  { id: 'unofficial', label: '个人账号发布未经核实的消息' },
];

function actionOptions(kind: string): readonly Option[] {
  return [
    { id: 'report', label: '按预案上报已核实警情，记录待核内容' },
    { id: 'investigate', label: '暂缓报告，先完成事故责任调查' },
    { id: 'focus', label: kind },
    { id: 'forward', label: '让非专业人员进入事故区补拍现场画面' },
    { id: 'protect', label: '按指挥要求提醒可能受影响人员，维持必要警戒' },
  ];
}

function adjustment(before: Rank, after: Rank): string {
  return after > before ? 'up' : after < before ? 'down' : 'same';
}

const warningAdjustment = [
  { id: 'up', label: '升级预警' }, { id: 'down', label: '降低预警' }, { id: 'same', label: '维持预警' },
] as const;

function warningQuestions(scene: Scenario): Question[] {
  const [initial, updated] = scene.watch;
  const change = adjustment(initial, updated);
  return [
    {
      title: '预警研判', prompt: '依据这次警情，潜在影响对应哪个预警级别？', context: scene.alarm,
      rule: warningRule, options: warningLevels, answers: [warningLevels[initial].id],
      explanation: `依照本题的潜在影响范围，采用${warningLevels[initial].label}。先看可能受影响的边界和受体，再依据现场复核更新判断。`,
    },
    {
      title: '预警发布', prompt: '按题设的接收对象和可用方式，应优先选择哪些发布渠道？', context: scene.audience,
      options: channels, answers: scene.channels,
      explanation: `本题采用${channels.filter(option => scene.channels.includes(option.id as Channel)).map(option => option.label).join('、')}。发布内容经过核实并由有权单位统一发布，渠道要覆盖题设接收对象。`,
    },
    {
      title: '预警行动', prompt: '在警情发展初期，应优先安排哪些行动？', context: scene.alarm,
      options: actionOptions(scene.priority), answers: ['report', 'focus', 'protect'],
      explanation: `应同步上报、安排重点核查和落实防护提醒。本案重点是「${scene.priority}」。事故责任调查可在后续依法开展。`,
    },
    {
      title: '预警级别调整', prompt: '根据新的事故进展，本次应怎样调整预警？', context: scene.progress,
      rule: warningRule, options: warningAdjustment, answers: [change],
      explanation: `${initial === updated ? `继续维持${warningLevels[updated].label}` :
        `从${warningLevels[initial].label}调整为${warningLevels[updated].label}`}。本题依据新的影响范围与公共受体风险来复核原级别。`,
    },
    {
      title: '预警解除', prompt: '依据最新核查记录，现在应怎样处理预警？', context: scene.closure,
      options: [
        { id: 'hold', label: '继续预警，补齐核查证据并复评' },
        { id: 'release', label: '提交核查结果，由原发布单位宣布解除' },
        { id: 'automatic', label: '收到处置进度后立即自动解除' },
      ],
      answers: [scene.canRelease ? 'release' : 'hold'],
      explanation: scene.canRelease ? '源头、受影响区域与受体风险均已完成复核，题设满足解除条件。由有权发布单位宣布解除。'
        : '当前仍有风险或缺少关键证据。应维持预警并补充现场和监测核查，在符合条件后再按权限解除。',
    },
  ];
}

function gradingQuestions(scene: Scenario): Question[] {
  const [initial, updated] = scene.response;
  return [
    {
      title: '初始响应分级', prompt: '按照本题调度规则，当前需要启动哪一级响应？', context: scene.responseFacts[0],
      rule: responseRule, options: responseLevels, answers: [responseLevels[initial].id],
      explanation: `${scene.responseFacts[0]} 因此本题的初始响应为${responseLevels[initial].label}。响应等级根据所需联动确定，预警颜色用于另一项风险判断。`,
    },
    {
      title: '响应级别调整', prompt: '当前力量需求发生变化后，适用哪个响应等级？', context: scene.responseFacts[1],
      rule: responseRule, options: responseLevels, answers: [responseLevels[updated].id],
      explanation: `${scene.responseFacts[1]} 依据本题规则，${initial === updated
        ? `继续维持${responseLevels[updated].label}`
        : `从${responseLevels[initial].label}调整为${responseLevels[updated].label}`}。`,
    },
  ];
}

function reportQuestion(title: string, prompt: string, context: string, choices: readonly string[], correct: number, explanation: string): Question {
  return { title, prompt, context, options: choices.map((label, index) => ({id: String(index), label})), answers: [String(correct)], explanation };
}

function reportQuestions(scene: Scenario): Question[] {
  return [
    reportQuestion('接收信息', `接报时，「${scene.unverified}」仍待核实。怎样登记？`, scene.alarm,
      ['把未经核实的信息直接写成结论', '登记时间、地点与信息来源，单列待核事项', '等所有信息都核实后再登记'], 1,
      '接报记录应保留来源和已知事实，未知项标记为待核。关键事实明确后及时补报。'),
    reportQuestion('内部通知', '向值班负责人和相关岗位发出内部通知时，哪一条最完整？', scene.alarm,
      ['转发未经核实的现场消息，请大家自行判断', '只写事故名称和拍摄图片', '说明时间、地点、已知现象、当前行动与联络方式'], 2,
      '内部通知帮助相关岗位立即核实和行动，应给出已知事实、联络方式和当前工作。'),
    reportQuestion('初次上报', `首报中应怎样处理「${scene.unverified}」？`, scene.alarm,
      ['依预案及时报告已核实情况，写明该项待核和已经采取的措施', '凭经验补齐该项再提交', '等事故责任调查完成后统一上报'], 0,
      '初报及时报告已掌握的事实，待核事项可以在后续报告中补充。'),
    reportQuestion('周边通报', '按本案警情，周边通报应包含哪些信息？', scene.audience,
      ['只告知正在处置，后续请自行查询', '向题设受影响对象通报已核实风险、防护提示和更新渠道', '将未经核实的估计范围统一转发给所有人'], 1,
      '通报面向可能受影响的对象，说明已核实风险、指挥机构发布的防护提示和后续查询渠道。'),
    reportQuestion('事件续报', '收到下列现场更新，续报怎样写？', scene.progress,
      ['沿用初报，只更新文件日期', '只填新响应等级，不说明变化依据', '写明新进展、影响变化、核实依据和后续安排'], 2,
      '续报用于交代与初报的变化，重点说明现场证据、措施效果和下一步工作。'),
    reportQuestion('事件终报', '根据现有进展，报告记录应如何继续？', scene.closure,
      ['按已核实事实整理处置结果、影响与后续事项，按程序终报', '风险尚待复核，先续报并保留待核事项', '只记录处置结束时间，省略影响和证据'], scene.canRelease ? 0 : 1,
      scene.canRelease ? '凭完整证据整理处置结果、影响与后续事项，是否报送终报仍按本题设定的程序复核。'
        : '当前还缺关键复核证据，应继续更新处置进展，并记录后续核实任务。'),
  ];
}

export function questionsFor(track: Track, scenario: Scenario): Question[] {
  if (track === 'warning') return warningQuestions(scenario);
  if (track === 'grading') return gradingQuestions(scenario);
  return reportQuestions(scenario);
}
