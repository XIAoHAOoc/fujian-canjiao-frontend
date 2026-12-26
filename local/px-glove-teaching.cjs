const pxGloveChoice = '经核验适用于二甲苯的化学防护手套';
const pxGloveSource = 'https://www.itwreagents.com/download_file/sds/131769/gb/sds_131769_en.pdf#page=5';
const pxGloveExplanation = '按实际泄漏物料的安全数据表（SDS）第 8 节和手套制造商的资料，核对具体型号对二甲苯的渗透突破时间与材料降解数据，并判断是否满足预期的接触方式和时长。';

const corrections = {
  选择物资: {
    before: '现场人员马上佩戴空气呼吸器、防护镜、橡胶手套，穿好防化服，为进入事故区域做好个人防护准备。',
    after: `教学情景中，应急人员在进入事故区域前，按现场风险评估准备空气呼吸器、防护镜、${pxGloveChoice}和防化服。`,
  },
  调用物资: {
    before: '空气呼吸器、防护镜、橡胶手套，防化服等个人防护物资',
    after: `空气呼吸器、防护镜、${pxGloveChoice}、防化服等个人防护物资`,
  },
};

function withPxGloveTeaching(caseData) {
  if (caseData?.eventId !== 2 || caseData.builtin === false) return caseData;
  return {
    ...caseData,
    stages: caseData.stages.map(stage => ({
      ...stage,
      actions: stage.actions.map(action => {
        const correction = corrections[action.eventAction];
        if (!correction || !action.actionValue?.includes(correction.before)) return action;
        const updated = { ...action, actionValue: action.actionValue.replace(correction.before, correction.after) };
        // The legacy photo supplies no evidence of the glove's chemical compatibility.
        for (const key of ['actionImageA', 'actionImageB', 'actionImageC', 'actionImageD']) {
          if (Array.isArray(updated[key])) updated[key] = updated[key].filter(path => !path.endsWith('/橡胶手套.jpg'));
        }
        return updated;
      }),
    })),
  };
}

module.exports = { pxGloveChoice, pxGloveSource, pxGloveExplanation, withPxGloveTeaching };
