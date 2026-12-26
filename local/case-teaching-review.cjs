const { withPxGloveTeaching } = require('./px-glove-teaching.cjs');

const wasteCaseName = 'G省G市R企业违法偷排石化废液突发水环境污染事件';
const methanolGlove = '经核验适用于甲醇的化学防护手套';
const ammoniaGlove = '经核验适用于液氨接触条件的化学防护手套';
const wasteGlove = '依据危害评估和相容性数据选定化学防护手套';
const handProtectionSource = 'https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.138';

const corrections = {
  1: {
    影响范围分析: [['漫迷油气气味', '弥漫油气气味']],
    调用设备: [['化学需氨量', '化学需氧量']],
    开展处置: [['采用高压水枪，对事故区范围内的空气进行喷洒稀释挥发的油气。', '根据现场监测和处置方案，控制油气挥发对周边空气的影响。']],
  },
  2: {
    环境排查: [[
      '现场人员开展排查工作：\n一是对码头周围环境进行排查，规避可燃物，\n二是进入发现碳九泄漏的位置附近，确定具体的泄漏源头，找出泄漏根本原因；\n三是排查确定油品泄漏扩散的水域面积；\n四是确定周边环境敏感点是否受到影响。',
      '围绕PX装置区爆炸着火开展排查：结合中控报警和现场信息核对起火装置及受影响储罐，研判烟气可能影响的厂界和周边敏感点，排查消防废水可能进入的雨水管网及受纳水体。具体影响范围需结合监测确认。',
    ]],
    开展处置: [['采用高压水枪，对事故区范围内的大气进行喷洒稀释挥发的二甲苯等混合污染物。', '根据监测结果及现场方案控制可燃、有害蒸气暴露，并跟踪处置过程中产生的消防废水。']],
    调用设备: [[
      '大气需重点监测的指标为二甲苯和VOCs，水体需重点监测的指标为油类物质。',
      '空气重点关注二甲苯并筛查VOCs，水体重点监测石油类。VOCs筛查读数不能直接当作二甲苯浓度，定量需采用能区分二甲苯的测定方法。',
    ]],
  },
  3: {
    选择物资: [[
      '现场人员马上佩戴正压式呼吸器、防护镜、橡胶手套，穿好防化服，为进入事故区域做好个人防护准备。',
      `教学情景中，应急人员按现场风险评估准备正压式空气呼吸器、防护镜、${methanolGlove}和防化服。`,
    ]],
    调用物资: [['防护眼镜、橡胶手套等个人防护物资', `防护眼镜、${methanolGlove}等个人防护物资`]],
    开展处置: [
      ['采用高压水枪，对事故区范围内的大气及泄露的甲醇液体进行喷洒稀释，防止挥发的甲醇蒸汽引起爆炸。', '依据空气监测结果和现场方案控制甲醇蒸气暴露及火灾爆炸风险，并收集处置废水。'],
      ['通过在沟渠、污染河段投放大量的活性碳，并通知水厂采用深度处理工艺，避免甲醇危害居民用水安全。', '监测沟渠和受影响河段的甲醇，向下游供水单位通报风险。污染水的处理方式需结合污染物性质、监测结果及处理效果确定。'],
    ],
    调用设备: [[
      '调用设备包括：便携式甲醇检测仪、便携式水质检测仪。',
      '调用设备包括：便携式甲醇检测仪、便携式水质检测仪。水体中甲醇的定量须另用经验证的专用方法，常规水质读数不能直接换算为甲醇浓度。',
    ]],
  },
  4: {
    选择物资: [[
      '现场人员马上佩戴正压式呼吸器、防护镜、防碱手套、胶鞋，穿好耐腐蚀防化服，为进入事故区域做好个人防护准备。',
      `教学情景中，应急人员按现场风险评估准备正压式空气呼吸器、防护镜、${ammoniaGlove}、化学防护靴和耐腐蚀防化服。`,
    ]],
    调用物资: [['正压式呼吸器、防护镜、防碱手套、胶鞋、耐腐蚀防化服等个人防护物资', `正压式空气呼吸器、防护镜、${ammoniaGlove}、化学防护靴和耐腐蚀防化服等个人防护物资`]],
    影响范围分析: [[
      '通过现场排查，甲醇泄漏量预估15吨，且甲醇已从事发道路段沟渠入河口扩散到下游水域，预测接近约2公里，泄漏的甲醇挥发形成甲醇蒸汽，引起了周边1公里内居民出现头晕、头痛等身体不适症状。由于区域内气压较低，风力较小，气味难以消散，导致500米内区域弥漫异味。',
      '初步排查发现，液氨泄漏产生的氨气使部分厂内员工出现不适，部分污染进入厂内雨污水管网。当时暂未发现污染进入厂外水体，需继续监测厂界空气和外排口。地图上的500米圆圈表示案例标注的异味示意范围，实际影响边界须结合气象和监测结果判断。',
    ]],
    调用设备: [['大气需重点监测的指标为氨气，水体需重点监测的指标为氨。', '空气重点监测氨，水体重点监测氨氮。水质仪是否可用于氨氮测定，须核对实际配置及测定方法。']],
  },
  5: {
    选择物资: [[
      '通过G市生态环境局和公安部门人员的详细盘问，为R企业委托其进行石化废液偷排。经初步分析，该石化废液可能为含油的废液。现场人员马上佩戴防护面罩、防护手套、胶鞋，准备进入事故区域。',
      `调查指向R企业委托他人偷排石化废液。初步判断废液可能含油，具体成分和浓度仍待核实。进入前由专业人员评估暴露风险，手部防护应${wasteGlove}。资料不足时应暂缓常规进入。`,
    ]],
    调用物资: [['防化服、防护面罩、防护手套等个人防护物资', '根据任务和已确认的危害核定的防化服、面部防护和化学防护手套等个人防护物资']],
    开展处置: [['对转移在临时应急池的废液投加活性炭进行处理，降低浓度稀释排放。', '对转入临时应急池的废液进行检测和分类，依据检测结果确定合规的处理或转运方案。']],
    调用设备: [['水体需重点监测的指标为油类物资。', '水体重点监测石油类。该指标用于跟踪油污染，废液中其他成分需另行筛查。']],
  },
};

const unverifiedPhotos = {
  3: ['橡胶手套.jpg'],
  4: ['防碱手套.jpg', '胶鞋.jpg'],
  5: ['防护手套.jpg', '防苯耐油手套.jpg', '胶鞋.jpg'],
};

const methanolDisposalIntro = [
  '应急领导小组联合专家组开始制定详细的现场处置方案，围绕源头控制、扩散拦截、降低浓度、转移废物四个环节，迅速控制甲醇储罐的泄漏，对污染扩散途径进行拦截和稀释，缓解大气和水体的污染态势，迅速转移和处置处置废弃物和消防废水，避免造成二次污染。',
  '本幕分为源头控制、降低浓度、扩散拦截和污染处置。学习重点是同时追踪甲醇进入空气与水体的途径，以及如何用监测结果判断后续处置效果。',
];

function withCaseTeachingReview(caseData) {
  if (!caseData?.stages || caseData.builtin === false) return caseData;
  const id = caseData.eventName === wasteCaseName ? 5 : caseData.eventId;
  if (id === 5 && caseData.eventName !== wasteCaseName) return caseData;
  const rules = corrections[id];
  if (!rules) return caseData;
  const reviewed = withPxGloveTeaching(caseData);
  return {
    ...reviewed,
    stages: reviewed.stages.map(stage => ({
      ...stage,
      ...(id === 3 && stage.description === methanolDisposalIntro[0] ? { description: methanolDisposalIntro[1] } : {}),
      actions: stage.actions.map(action => {
        const actionValue = (rules[action.eventAction] || []).reduce(
          (value, [before, after]) => value?.replace(before, after), action.actionValue,
        );
        const reviewedAction = { ...action, actionValue };
        if (action.eventAction === '隔离和撒离') reviewedAction.eventAction = '隔离和撤离';
        if (id === 2 && action.eventAction === '确定响应级别' &&
            action.actionDetailsA === '启动G区人民政府突发环境事件应急预案Ⅰ级响应') {
          reviewedAction.actionDetailsA = '启动G市人民政府突发环境事件应急预案Ⅰ级响应';
        }
        if (actionValue !== action.actionValue && unverifiedPhotos[id] &&
            ['选择物资', '调用物资'].includes(action.eventAction)) {
          for (const key of ['actionImageA', 'actionImageB', 'actionImageC', 'actionImageD']) {
            if (Array.isArray(action[key])) {
              reviewedAction[key] = action[key].filter(path => !unverifiedPhotos[id].some(file => path.endsWith('/' + file)));
            }
          }
        }
        return reviewedAction;
      }),
    })),
  };
}

module.exports = { withCaseTeachingReview, methanolGlove, ammoniaGlove, wasteGlove, wasteCaseName, handProtectionSource };
