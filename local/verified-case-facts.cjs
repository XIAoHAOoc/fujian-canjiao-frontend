const lessons = require('./verified-case-lessons.cjs');
const archiveReviewNote = '事件信息依据公开资料整理。六幕演示保留教学情景，配图、点位、范围圈和操作题均为课堂示意。';
const evidenceReviewNote = '案例附公开来源。每幕包含情景阅读、证据核对与选择题，标注“课堂研判”或“课堂假设”的内容用于练习。封面与配图为教学示意。';

const facts = {
  1: {
    eventName: '福建泉港肖厝码头“11·4”裂解碳九泄漏事件',
    eventTime: '2018年11月4日凌晨',
    eventLocation: '福建省泉州市泉港区肖厝码头',
    eventBackground: '福建东港石油化工实业有限公司在装船作业期间发生裂解碳九泄漏。泉州市政府季度通报记载，事发时间为0时58分，1时21分切断泄漏源，估算泄漏量约69.1吨。',
    consequence: '事发海域、渔排和岸滩受到油污影响。应急人员开展清污、危险废物处置和大气应急监测；11月14日完成残留油污清理，11月27日终止应急响应。',
    source: '泉州市人民政府《2018年第四季度突发环境事件应对情况》',
    sourceUrl: 'https://www.quanzhou.gov.cn/zfb/xxgk/ztxxgk/hjbh/tfhjsj/201901/t20190131_1413896.htm',
    sourceNote: archiveReviewNote,
  },
  2: {
    eventName: '福建漳州古雷腾龙芳烃“4·6”爆炸着火事故',
    eventTime: '2015年4月6日18时56分',
    eventLocation: '福建省漳州市古雷港经济开发区，腾龙芳烃二甲苯装置',
    pollutantName: '二甲苯装置泄漏物料及燃烧烟气',
    cas: '',
    eventBackground: '二甲苯装置开工引料期间，压力和流量波动造成液击，有焊接缺陷的管线焊口断裂。泄漏物料进入炉膛后发生爆炸，随后储罐内物料着火。',
    consequence: '造成6人受伤，另有13名周边群众留院观察，直接经济损失9457万元。调查认定为重大生产安全责任事故。',
    source: '福建省应急管理厅《腾龙芳烃（漳州）有限公司“4·6”爆炸着火重大事故调查报告》',
    sourceUrl: 'https://yjt.fj.gov.cn/zwgk/sgxxgk_gb/sgdcbg/202501/t20250102_6601366.htm',
    sourceNote: evidenceReviewNote,
  },
  3: {
    eventName: '湖北枣阳G106宝林山路段甲醇槽罐车侧翻泄漏',
    eventTime: '2017年2月16日1时34分',
    eventLocation: '湖北省枣阳市，106国道宝林山路段',
    pollutionType: '化学品泄漏，涉及空气暴露及次生污染风险',
    eventBackground: '一辆载有24吨甲醇的槽罐车在宝林山路段侧翻并发生泄漏。24吨是车辆载量，公开救援报道未给出实际泄漏量。',
    consequence: '消防与交警实施警戒和交通管制，协助转运剩余物料。约3小时后险情排除，道路恢复通行。报道未公布水体受污染的监测结论。',
    source: '国家应急广播网《湖北枣阳一满载甲醇槽罐车侧翻泄漏 消防紧急排险》',
    sourceUrl: 'https://www.cneb.gov.cn/2017/02/16/ARTI1487215456878397.shtml',
    sourceNote: evidenceReviewNote,
  },
  4: {
    eventName: '上海翁牌冷藏“8·31”重大氨泄漏事故',
    eventTime: '2013年8月31日10时50分左右',
    eventLocation: '上海市宝山城市工业园区丰翔路1258号',
    eventType: '生产运行类事件',
    pollutantName: '氨（液氨制冷系统）',
    eventBackground: '翁牌冷藏的制冷系统在热氨融霜作业中发生氨泄漏。调查指出，融霜操作引发液锤，回气集管管帽脱落，氨从管道泄出。',
    consequence: '事故造成15人死亡、7人重伤、18人轻伤。调查报告记载了人员搜救、医疗救治和周边环境应急监测。',
    source: '上海市人民政府《上海翁牌冷藏实业有限公司“8·31”重大氨泄漏事故调查报告》',
    sourceUrl: 'https://www.shanghai.gov.cn/nw39224/20200821/0001-39224_36933.html',
    sourceNote: evidenceReviewNote,
  },
  5: {
    eventName: '广州天河、黄埔“3·8”石化废液偷排事件',
    eventTime: '2018年3月8日至9日',
    eventLocation: '广东省广州市黄埔区科学城、天河区车陂路一带的市政排水管网',
    sceneObject: '市政排水管网及污水处理厂',
    eventBackground: '含苯、甲苯和二甲苯的石化废液被违法排入市政管网。广州日报根据一审案件报道的排放量为98.68吨。',
    consequence: '大沙地、猎德两座污水处理厂进水出现异常，沿线及厂区周边有刺激性气味。污水处理厂采取应急处置，一审报道记载该处置避免了受污染水流入珠江。',
    source: '广州市生态环境局转载的警方调查报道；广州日报一审案件报道',
    sourceUrl: 'https://sthjj.gz.gov.cn/zwgk/zyhbdchtkzlygd/xwbd/content/post_2907054.html',
    supportingSourceUrl: 'https://news.iqilu.com/china/gedi/2019/1127/4383343.shtml',
    sourceNote: evidenceReviewNote,
  },
};

function withVerifiedCaseFacts(definition, stageNames) {
  const id = definition.eventId;
  const details = facts[id];
  if (!details) return definition;
  const lesson = lessons[id];
  const reviewed = {
    ...definition,
    ...details,
    ...(lesson && {
      stages: stageNames.map(([key, name], index) => {
        const [description, ...steps] = lesson[index];
        const actions = steps.map((action, step) => ({ ...action, id: `${index + 1}.${step + 1}` }));
        return { key, name, description, actions };
      }),
    }),
  };
  if (id === 1) {
    const scene = reviewed.stages[0];
    reviewed.stages = [{...scene, description: '依据泉州市公开资料梳理肖厝码头的装船作业与泄漏发现经过。后续各幕用于练习应急研判。', actions: scene.actions.map(action => {
      if (action.id === '1.1') return {...action, actionValue: details.eventBackground};
      if (action.id === '1.2') return {...action, actionValue: '装船作业期间出现裂解碳九泄漏，附近群众反映有异味。公开记录采用了不同的时间节点，研读时应区分输油管异常、确认泄漏和切断泄漏源。'};
      return action;
    })}, ...reviewed.stages.slice(1)];
  }
  return reviewed;
}

module.exports = { withVerifiedCaseFacts };
