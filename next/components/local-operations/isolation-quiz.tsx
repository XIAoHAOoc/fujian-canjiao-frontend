import { useState } from 'react';
import { Button, Radio } from 'antd';
import s from '../../styles/isolation-quiz.module.css';

type Scenario = {
  substance: string;
  direction: number;
  period: number;
  windSpeed: number;
  protection: number;
};

const dispersionReference = '第 7.3.1 节，印刷第 147–148 页';

function scenarioQuestions({ substance, direction, period, windSpeed, protection }: Scenario, materialNumber: number, otherPeriodProtection: number | null) {
  const downwind = direction % 360;
  const changedWind = (downwind + 90) % 360;
  const outside = protection + 20 + materialNumber % 11 * 10;
  const currentPeriod = period === 1 ? '日间' : '夜间';
  const otherPeriod = period === 1 ? '夜间' : '日间';
  const ongoing = materialNumber % 2 === 0;
  const comparison = otherPeriodProtection === null
    ? `${otherPeriod}同工况缺少参考距离`
    : `${otherPeriod}参考防护 ${otherPeriodProtection} m`;

  return [
    {
      title: ongoing
        ? `现场确认${substance}仍从管线持续外泄。后续推演应如何描述释放过程？`
        : `假设${substance}在设备破裂时短时释放，之后已确认无持续释放源。后续推演应如何描述？`,
      correct: ongoing ? '按持续释放研判烟羽，继续核实泄漏持续时间' : '按短时释放研判烟团，继续追踪已释放物质',
      wrong: ongoing
        ? ['按瞬时烟团推演，忽略后续外泄', '依照地图黄圈大小选定释放方式']
        : ['按恒定源强持续外泄推演', '泄漏源停止后，立即结束对已释放物质的跟踪'],
      explanation: '持续泄漏与短时释放对应不同的扩散情景。要先核实源项是否仍在释放，范围图本身无法回答这个问题。',
      reference: '第 7.1 节和第 7.3.1 节，印刷第 124、147 页',
    },
    {
      title: `同一泄漏规模、风速 ${windSpeed} m/s，${substance}${currentPeriod}参考防护 ${protection} m，${comparison}。时段转换时，警戒复核还缺什么？`,
      correct: '核查实际大气稳定度和监测结果，再复核警戒',
      wrong: ['风速相同，直接沿用上一时段警戒边界', otherPeriodProtection === null
        ? '按两个时段的平均条件估填缺失距离'
        : '只比较两组参考距离，直接按数值修改警戒边界'],
      explanation: '风速相同也可能出现不同的垂直混合条件。昼夜可用于比较查表情景，实际稳定度须用现场资料核查。',
      reference: dispersionReference,
    },
    {
      title: `下风方向从 ${downwind}° 转到 ${changedWind}°。假设${substance}情景的原集合点位于新下风侧、距源 ${outside} m，已在黄圈外。收到撤离指令后，怎样处理路线和集合点？`,
      correct: '上报风向变化，请指挥复核原方案，按更新路线撤离',
      wrong: ['原集合点在黄圈外，照原方案走', '只避开红圈，自行改到最近的集合点'],
      explanation: '风向变化会改变输送方向。还要结合地面条件和监测复核受影响区域，再由现场指挥确定撤离路线与集合点。',
      reference: dispersionReference,
    },
    {
      title: `${substance}疏散途中，得知有人倒在未检测的地下泵房。作为撤离学生，应如何处置？`,
      correct: '在安全位置立即报告被困点，由专业队伍检测和救援',
      wrong: ['先到泵房入口辨认气味，再决定是否报警', '等有两名同学结伴，再进去把人带出来'],
      explanation: '教材中的中毒窒息事故因盲目施救扩大了伤亡。报告位置和人数，把检测、防护和进入救援交给专业队伍。',
      reference: '第 11.4.3 节案例 5，印刷第 271–272 页',
    },
  ].map((question, index) => {
    const options = [...question.wrong];
    options.splice((materialNumber + index) % 3, 0, question.correct);
    return { ...question, options };
  });
}

export default function IsolationQuiz({ scenario, materialNumber, otherPeriodProtection, onPractice }: {
  scenario: Scenario;
  materialNumber: number;
  otherPeriodProtection: number | null;
  onPractice: () => void;
}) {
  const questions = scenarioQuestions(scenario, materialNumber, otherPeriodProtection);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState('');
  const [checked, setChecked] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const complete = step === questions.length;
  const question = questions[step];
  const correct = checked && answer === question?.correct;
  const advance = () => {
    setStep(step + 1);
    setAnswer('');
    setChecked(false);
  };

  return <section className={s.quiz} aria-label="地图上的隔离与疏散问答">
    <header className={s.heading}>
      <strong>隔离与疏散问答</strong>
      <span>{complete ? `已完成 ${questions.length} 题` : `第 ${step + 1} / ${questions.length} 题`}</span>
      <button type="button" className={s.toggle} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? '收起' : '展开'}
      </button>
    </header>
    {expanded && <div className={s.body}>
      {complete ? <div className={s.actions}>
        <Button onClick={() => setStep(0)}>重新作答</Button>
        <Button type="primary" onClick={onPractice}>进入隔离疏散方案实训</Button>
      </div> : <form onSubmit={event => { event.preventDefault(); if (answer && !correct) setChecked(true); }}>
        <fieldset className={s.question}>
          <legend>{question.title}</legend>
          <Radio.Group className={s.options} name="isolation-answer" value={answer} disabled={correct}
            onChange={event => { setAnswer(event.target.value); setChecked(false); }}>
            {question.options.map(option => <Radio key={option} value={option}
              className={checked && option === answer ? (correct ? s.correct : s.incorrect) : undefined}>{option}</Radio>)}
          </Radio.Group>
        </fieldset>
        {checked && <div role="status" className={s.feedback}>
          {correct ? <>{question.explanation}<small className={s.reference}>《化工安全概论》第三版 · {question.reference}</small></>
            : '这项需要调整，请对照题目提供的现场条件重试。'}
        </div>}
        <div className={s.actions}>
          {correct ? <Button type="primary" onClick={advance}>{step === questions.length - 1 ? '完成问答' : '下一题'}</Button>
            : <Button type="primary" htmlType="submit" disabled={!answer}>检查答案</Button>}
        </div>
      </form>}
    </div>}
  </section>;
}
