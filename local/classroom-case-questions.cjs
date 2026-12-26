const { pxGloveChoice, pxGloveExplanation, pxGloveSource } = require('./px-glove-teaching.cjs');
const { methanolGlove, ammoniaGlove, wasteGlove, wasteCaseName, handProtectionSource } = require('./case-teaching-review.cjs');

const questionsByCase = {
  2: {
    protection: ['空气呼吸器', '防护镜', pxGloveChoice, '防化服'],
    control: {
      answer: '通过减少加热炉温度，逐步控制使得二甲苯装置加热区域停止运行',
      choices: ['逐步降低加热炉温度并停止相关区域运行', '继续运行加热装置并仅监测厂界', '仅将事故信息转交污水处理厂'],
    },
    resources: ['G市人民政府相关部门'],
    response: 'Ⅰ级',
    evacuation: { kilometres: 3, options: [1, 3, 4, 5] },
    disposal: ['源头控制', '扩散拦截', '降低浓度', '转移废物'],
    devices: ['VOCs便携式检测仪', 'VOCs走航在线监测仪', '便携式测油仪'],
  },
  3: {
    protection: ['正压式空气呼吸器', '防护镜', methanolGlove, '防化服'],
    gloveDistractors: ['未经甲醇相容性核验的普通橡胶手套', '仅有防苯耐油标识的手套'],
    gloveExplanation: '甲醇可经皮肤吸收。应按甲醇的安全数据表和手套厂商针对该型号的渗透、降解资料，核对预期接触方式和时长。',
    control: {
      answer: '使用专用胶块、钢丝绳拉紧器、捆绑式堵漏器对破裂罐体进行堵漏',
      choices: ['仅对下游河道采样并等待结果', '由现场处置人员对破裂罐体实施堵漏', '先恢复事故路段交通'],
      correctIndex: 1,
    },
    resources: ['X区人民政府协调X区水利局', 'X区水文局'],
    response: 'Ⅲ级',
    evacuation: { kilometres: 1, options: [0.5, 1, 2, 3] },
    disposal: ['源头控制', '降低浓度', '扩散拦截', '污染处置'],
    devices: ['便携式甲醇检测仪', '便携式水质检测仪'],
  },
  4: {
    protection: ['正压式空气呼吸器', '防护镜', ammoniaGlove, '化学防护靴', '耐腐蚀防化服'],
    gloveDistractors: ['仅有耐碱标识的手套', '仅用于日常清洁的橡胶手套'],
    gloveExplanation: '液氨可能造成化学灼伤和低温冻伤。手套选型需检查制造商对液氨的相容性资料，并匹配可能的接触温度、方式和时长。',
    control: {
      answer: '使用无火花工具对泄漏点进行捆扎封堵',
      choices: ['先恢复管道的正常输料', '仅在厂界记录气味', '由现场处置人员封堵泄漏点'],
      correctIndex: 2,
    },
    response: 'Ⅱ级',
    evacuation: { answer: '厂内的员工', choices: ['附近学校全体学生', '厂内员工', '周边所有企业的员工'] },
    disposal: ['截断污染', '降低浓度', '转移废物'],
    devices: ['便携式氨气检测仪', '便携式多功能水质检测仪'],
  },
  5: {
    control: {
      answer: '通过沙袋、围油栏、吸油毡，对W河靠近国道桥下位置的水域的源头进行控制',
      choices: ['只记录污水处理厂的进水异常', '在国道桥下附近的源头水域实施拦截', '等污染到达下游取水口后再处置'],
      correctIndex: 1,
    },
    resources: ['G市生态环境局', 'G市水文局', 'G市公安局', 'G市水利局', 'G市消防部门'],
    response: 'Ⅲ级',
    evacuation: { kilometres: 1, options: [0.5, 1, 1.5, 3] },
    disposal: ['源头控制', '以空间换时间', '扩散拦截', '污染处置'],
    devices: ['便携式VOCs检测仪', '便携式测油仪'],
  },
};

function spanOf(text, phrases) {
  const positions = phrases.map(phrase => text.indexOf(phrase));
  if (positions.some(position => position < 0)) return '';
  const end = Math.max(...positions.map((position, index) => position + phrases[index].length));
  return text.slice(Math.min(...positions), end);
}

function withAlternatives(expected, alternatives, text) {
  return [...new Set([...expected, ...alternatives.filter(choice => !text.includes(choice))])]
    .sort((a, b) => a.localeCompare(b, 'zh-CN'));
}

const evidenceQuestions = {
  甲醇载量核对: {
    prompt: '公开报道中的24吨指的是什么？',
    answer: '把24吨写为车辆载量',
    expected: ['车辆载量'],
    choices: ['实际泄漏量', '车辆载量', '转运量'],
  },
  氨泄漏成因核对: {
    prompt: '调查报告把哪个现象列为管帽脱落的原因？',
    answer: '融霜作业中的液锤使回气集管端部管帽脱落',
    expected: ['融霜作业中的液锤'],
    choices: ['储罐长期锈蚀', '雨水管网倒灌', '融霜作业中的液锤'],
  },
  管网污染证据核对: {
    prompt: '调查确认了哪条传输路径？',
    answer: '经市政排水设施进入管网',
    expected: ['排水设施进入市政管网'],
    choices: ['排水设施进入市政管网', '直接排入饮用水取水口', '随雨水直接进入珠江'],
  },
};

function classroomCaseQuestionFor(caseData, action) {
  if (!caseData || caseData.builtin === false || typeof action?.actionValue !== 'string') return null;
  if (caseData.sourceUrl && action.reviewQuestion) {
    const { answer, choices, prompt } = action.reviewQuestion;
    return action.actionValue.includes(answer) ? { answer, choices, prompt, expected: [answer] } : null;
  }
  if (caseData.sourceUrl && Object.hasOwn(evidenceQuestions, action.eventAction)) {
    const question = evidenceQuestions[action.eventAction];
    return action.actionValue.includes(question.answer) ? question : null;
  }
  // The fifth built-in case can have a different database ID on older installations.
  const fifth = caseData.eventName === wasteCaseName;
  const id = fifth ? 5 : caseData.eventId;
  const spec = id === 5 && !fifth ? null : questionsByCase[id];
  if (!spec) return null;
  const text = action.actionValue;
  let question;
  switch (action.eventAction) {
    case '选择物资':
      question = id === 5 ? {
        prompt: '废液初步判断含油，但具体成分仍待核实。应依据什么选定手部防护？',
        answer: wasteGlove, expected: [wasteGlove],
        choices: ['按废液外观直接选用普通橡胶手套', wasteGlove, '凭耐油标识直接选用手套'],
        explanation: {
          text: '外观可以提供调查线索。选型需要结合污染物、接触方式和时长，核对具体手套的制造商数据。现场进入仍须经过专业评估。',
          href: handProtectionSource, label: 'OSHA 手部防护选型参考',
        },
      } : {
        prompt: '根据本案例的教学情景，选出应急人员需准备的防护装备。',
        answer: spanOf(text, spec.protection), expected: spec.protection,
        choices: withAlternatives(spec.protection, spec.gloveDistractors || ['未经相容性核验的普通橡胶手套', '仅有防苯耐油标识的手套'], text),
        explanation: id === 2
          ? { text: pxGloveExplanation, href: pxGloveSource, label: '二甲苯安全数据表 · 第 8 节' }
          : { text: spec.gloveExplanation, href: handProtectionSource, label: 'OSHA 手部防护选型参考' },
      };
      break;
    case '执行源头控制': {
      const { answer, choices, correctIndex = 0 } = spec.control;
      question = { prompt: '本案例中，现场人员采取了哪项主要控源措施？', answer, expected: [choices[correctIndex]], choices };
      break;
    }
    case '调动资源分析':
      question = spec.resources ? {
        prompt: '本案例记录中，需要协调哪些支援单位？',
        answer: spanOf(text, spec.resources), expected: spec.resources,
        choices: withAlternatives(spec.resources, ['市市场监督管理部门', '市气象部门'], text),
      } : {
        prompt: '本案例研判后，先调动哪支应急力量？',
        answer: '厂内应急救援队伍力量和资源', expected: ['厂内应急救援队伍'],
        choices: ['市级跨区联合救援队伍', '厂内应急救援队伍', '邻近企业的应急救援队伍'],
      };
      break;
    case '确定响应级别': {
      const recorded = text.match(/启动[^，。；]*?预案\s*([ⅠⅡⅢⅣ])\s*级响应/);
      if (!recorded || `${recorded[1]}级` !== spec.response) return null;
      question = {
        prompt: id === 4 ? '本案例的企业应急预案启动了哪一级响应？' : '本案例的属地政府应急预案启动了哪一级响应？',
        answer: recorded[0],
        expected: [spec.response], choices: ['Ⅰ级', 'Ⅱ级', 'Ⅲ级', 'Ⅳ级'],
      };
      break;
    }
    case '确定隔离点和疏散路线': {
      const { kilometres, options, answer, choices } = spec.evacuation;
      if (options) {
        const recorded = text.match(/事故中心点\s*(\d+(?:\.\d+)?)\s*(?:km|公里)(?=\s*范围)/i);
        if (!recorded || Number(recorded[1]) !== kilometres) return null;
        question = {
          prompt: '本案例安排转移事故中心点多大范围内的群众？',
          answer: recorded[0].slice('事故中心点'.length).trim(), expected: [`${kilometres} 公里`],
          choices: options.map(distance => `${distance} 公里`),
        };
      } else {
        question = { prompt: '本案例安排撤离的对象是谁？', answer, expected: ['厂内员工'], choices };
      }
      break;
    }
    case '开展处置': {
      const sections = [...text.matchAll(/(?:^|\n)\s*\d+[、.]\s*([^：:\n]+)[：:]/g)];
      if (sections.length !== spec.disposal.length || sections.some((section, index) => section[1].trim() !== spec.disposal[index])) return null;
      question = {
        prompt: '选出本案例记录的现场处置工作类别。', answer: text.slice(sections[0].index).trim(),
        expected: spec.disposal, choices: withAlternatives(spec.disposal, ['设备例行巡检', '事后损失评估'], text),
      };
      break;
    }
    case '调用设备':
      question = {
        prompt: '选出本案例调用的监测设备。', answer: spanOf(text, spec.devices), expected: spec.devices,
        choices: withAlternatives(spec.devices, ['便携式噪声计', '手持风速仪'], text),
      };
      break;
  }
  return question?.answer && text.includes(question.answer) ? question : null;
}

module.exports = { classroomCaseQuestionFor };
