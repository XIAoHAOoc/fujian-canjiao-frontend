const evidenceSources = {
  investigation: '第11章 §11.2 化工事故调查程序，第263–264页',
  report: '第11章 §11.3 化工事故调查报告内容，第266页',
  release: '第7章 §7.1 泄漏源，第124页',
};

const questions = {
  调用设备: {
    originalAnswer: '便携式测油仪',
    prompt: '岸边收到异味报告，附近渔排又发现油膜。哪项监测安排能分别核查这两条线索？',
    choices: [
      '用大气VOCs读数推算渔排水样的石油类浓度',
      '记录大气VOCs与水样石油类结果，各自注明点位、时段和方法',
      '用水样的石油类结果判断岸边空气的暴露程度',
    ],
    correct: 1,
    rationale: '异味与水面油膜指向两个需要分别核查的介质。空气读数和水样结果的对象、单位与测量方法各不相同，应分别记录和解释。',
    source: evidenceSources.report,
    followUp: '指着地图各选一个空气和水体点位，说明要让同学复核结果，还需要补充哪些采样信息。',
  },
  选择控源复核证据: {
    prompt: '古雷案例的课堂复盘中，火势减弱且一个流量仪表显示为零。还需要核对哪组证据，才能判断供料状态？',
    choices: [
      '用同一仪表的零值截图配合报警解除时间',
      '用现场烟羽照片配合消防车辆调度记录',
      '用隔离状态、独立的工艺状态记录与仪表有效性记录交叉核对',
    ],
    correct: 2,
    rationale: '火势变化描述的是燃烧状态。零流量还要排除仪表失效或信号异常，结合隔离和其他工艺记录逐项核对，证据不足时保留“待确认”。',
    source: evidenceSources.investigation,
    followUp: '分别写下能支持“供料停止”和“仪表异常”的一项证据。',
  },
  甲醇载量核对: {
    prompt: '课堂假设：甲醇槽罐车出发时载有24吨，事故后交接单记载转运了20吨。怎样写事故初报更严谨？',
    choices: [
      '分别登记载量和转运量，核实罐内或转运设备的残留及计量口径后再估算泄漏量',
      '把两数之差记成已确认的泄漏量',
      '把交接单上的转运量当作事故后的全部物料余量',
    ],
    correct: 0,
    rationale: '载量与已转运量属于不同记录。残留量、计量误差和其他已回收物料都会影响差额，报告应写明每个数的来源及未核实项。20吨仅为课堂题设。',
    source: evidenceSources.release,
    followUp: '哪两份原始记录可以帮助你核对事故前后物料数量？',
  },
  氨泄漏成因核对: {
    prompt: '翁牌案例复盘时，怎样分别核对“融霜操作在先”和“连接处已经失效”这两个判断？',
    choices: [
      '只看厂界氨浓度曲线，按浓度峰值推定两件事的顺序',
      '把带时间的操作记录与回气集管、管帽连接处的勘验记录对照',
      '用医院接诊记录与人员疏散清单倒推出设备失效过程',
    ],
    correct: 1,
    rationale: '操作记录能帮助复原工况与先后顺序，勘验记录能核对实际损坏部位。还需将两类资料与现场观察和调查结论对应，避免由单一现象倒推原因。',
    source: evidenceSources.investigation,
    followUp: '如果只有现场录像，哪一段关于设备失效的推断仍需要独立证据？',
  },
  管网污染证据核对: {
    prompt: '广州案例课堂研判中，两座污水处理厂都出现进水异常。哪组证据最能检验两者是否与同一条可疑支线有关？',
    choices: [
      '两座厂到投诉地点的直线距离，以及投诉总次数',
      '两座厂某日的进水总量，以及例行巡查班组名单',
      '管网流向和连通图、各节点的异常时间，以及沿线有编号的比对样品',
    ],
    correct: 2,
    rationale: '先检查管网是否存在可能的传播路径，再核对异常出现顺序及组分证据。若支线与处理厂并不连通，或时间与流向不符，就应重新评估原假设。',
    source: evidenceSources.report,
    followUp: '标出一个最能检验可疑支线的取样点，解释为什么选这个点。',
  },
};

function withCaseTextbookQuestion(caseData, action, question) {
  if (!question || !caseData?.sourceUrl || caseData.builtin === false) return question;
  const lesson = Object.hasOwn(questions, action?.eventAction) && questions[action.eventAction];
  if (!lesson || (lesson.originalAnswer && !question.expected.includes(lesson.originalAnswer))) return question;
  return {
    ...question,
    prompt: lesson.prompt,
    choices: lesson.choices,
    expected: [lesson.choices[lesson.correct]],
    textbook: { rationale: lesson.rationale, source: lesson.source, followUp: lesson.followUp },
  };
}

module.exports = { withCaseTextbookQuestion, quangangMonitoringQuestion: questions.调用设备 };
