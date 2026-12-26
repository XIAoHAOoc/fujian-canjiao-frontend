import { useRef, useState } from 'react';
import { Button } from 'antd';
import { CaretRightOutlined, CheckCircleFilled, InfoCircleOutlined } from '@ant-design/icons';
import HarborViewer, { HarborHandle } from './harbor-viewer';
import s from '../../styles/harbor-exercise.module.css';

type Choice = { key: string; label: string; code?: string };
export type Reconstruction = { source: string | null; cause: string | null; events: (string | null)[]; amount: string | null };
export type Assessment = {
  source: boolean; cause: boolean; order: boolean[]; amount: boolean; survey: boolean; timeline: boolean; complete: boolean;
};
export const exercise: {
  equipment: Choice[]; causes: Choice[]; amounts: Choice[]; events: Choice[];
  moments: {time:number; label:string}[]; blank: () => Reconstruction;
  assess: (input?: Reconstruction) => Assessment;
} = require('../../../local/harbor-reconstruction.cjs');
const { equipment, causes, amounts, moments, events } = exercise;
const readable = (options: Choice[], value: string | null) => options.find(item => item.key === value)?.label || '未填写';

export function HarborSummary({ value }: { value?: Reconstruction }) {
  if (!value) return <p className={s.legacy}>这份成果提交于三维实训上线前，未记录事故还原题。</p>;
  return <div className={s.summary}>
    <div><strong>泄漏部位</strong>{readable(equipment, value.source)}</div>
    <div><strong>核定泄漏量</strong>{readable(amounts, value.amount)}</div>
    <div><strong>受力原因</strong>{readable(causes, value.cause)}</div>
    <ol>{moments.map(({ label }, i) => <li key={label}>
      <b>{label}</b>{readable(events, value.events[i])}
    </li>)}</ol>
  </div>;
}

type Props = {
  survey: boolean; data: Reconstruction; onChange: (v: Reconstruction) => void;
  onNext: () => void; readOnly?: boolean; revisit?: boolean;
};
export default function HarborExercise({ survey, data, onChange, onNext, readOnly, revisit }: Props) {
  const [checked, setChecked] = useState(false);
  const [point, setPoint] = useState(0);
  const viewer = useRef<HarborHandle>(null);
  const result = exercise.assess(data);
  const passed = survey ? result.survey : result.timeline;
  const done = readOnly || passed && checked;
  function change(partial: Partial<Reconstruction>) {
    if (readOnly) return;
    setChecked(false);
    onChange({ ...data, ...partial });
  }
  function choices(title: string, list: Choice[], field: 'source' | 'cause' | 'amount') {
    return <div role="group" aria-label={title} className={s[field]}>
      {list.map(({ key, label, code }) => <button type="button" key={key} aria-pressed={data[field] === key}
        disabled={readOnly} onClick={() => change({ [field]: key })}>
        {code && <span>{code}</span>}{label}
      </button>)}
    </div>;
  }
  const mistake = result.order.findIndex(item => !item);
  function hint() {
    if (survey) {
      if (!data.source) return '在模型中点击一个字母，或从下方选择最先出现液流的部件。';
      if (!result.source) return '沿液流向上追到起点。对照管身和两端法兰，观察哪里出现裂口。';
      if (!data.cause) return '选择导致软管受拉的原因。';
      if (!result.cause) return '比较同时退潮和装货时的船端高度。绳索固定后，软管还有多少弯曲余量？';
      return '破口在软管管壁。退潮和吃水加深使甲板进一步降低，系固限制了软管下移。';
    }
    if (mistake >= 0) return moments[mistake].label + ' 这个节点还需核对。回看液流、作业人员和阀组，区分发现与止漏。';
    if (!data.amount) return '请选出最终调查认定的裂解碳九泄漏量。';
    if (data.amount === 'initial') return '6.97 吨来自不实初报，请核对视频中调查更正后的数值。';
    if (data.amount === 'waste') return '102.36 吨包含吸油毡、围油栏等清污废物，不能用它表示泄漏量。';
    return '开始至发现约 15 分钟，发现至止漏约 8 分钟，合计约 23 分钟。调查核定泄漏量为 69.1 吨。';
  }
  function look(i: number) {
    setPoint(i); viewer.current?.go(moments[i].time);
  }
  return <div className={s.exercise}>
    <div className={s.main}>
      <HarborViewer ref={viewer} mode={survey ? 'survey' : 'order'} startAt={survey ? 34 : moments[0].time}
        onTime={survey ? undefined : time => setPoint(time < 63 ? 0 : time < 72.32 ? 1 : time < 76 ? 2 : -1)}
        selected={data.source || ''} onSelect={readOnly ? undefined : key => change({ source: key })} />
      <div className={s.modelNote}>{survey ?
        '虚线对照初始管形。潮差、设备尺寸和裂口位置均为教学示意。' :
        '选择时间节点回看现场。推演时间经过压缩，按事故时刻判断间隔。'}</div>
    </div>
    <div className={s.task}>
      {survey ? <>
        <h3>泄漏最先从哪里出现？</h3>
        <p>点「查看外泄」，追踪液流的起点，再点模型上的字母记录部件。</p>
        {choices('泄漏部位', equipment, 'source')}
        <h3>软管为什么会被拉紧？</h3>
        <p>对比初始管形与三种受力条件。</p>
        {choices('受力原因', causes, 'cause')}
      </> : <>
        <h3>复原泄漏与处置经过</h3>
        <p>点时刻回看现场，为三个时刻匹配作业记录。</p>
        <ol className={s.times}>{moments.map(({ label }, i) => <li key={label}>
          <button type="button" aria-label={'回看 ' + label} aria-pressed={point === i} onClick={() => look(i)}>
            <CaretRightOutlined />{label}</button>
          <select aria-label={label + ' 事故记录'} value={data.events[i] || ''} disabled={readOnly}
            onChange={e => change({ events: data.events.map((v, j) => j === i ? e.target.value || null : v) })}>
            <option value="">选择发生的事件</option>
            {events.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </li>)}</ol>
        <h3>调查核定的泄漏量是多少？</h3>
        <p>区分初报、最终泄漏量和清污废物总量。</p>
        {choices('核定泄漏量', amounts, 'amount')}
      </>}
      {(checked || done) && <div role="status" className={passed ? s.success : s.again}>
        {passed ? <CheckCircleFilled /> : <InfoCircleOutlined />} {hint()}
        {!passed && <button type="button" className={s.retry} onClick={() => {
          if (survey) viewer.current?.go(!result.source ? 59.2 : 47.5, !result.source ? 'leak' : 'side');
          else if (mistake >= 0) look(mistake);
          else viewer.current?.go(83);
        }}>{survey ? '回看对应部位' : mistake >= 0 ? '定位到该节点' : '回看调查结论'}</button>}
      </div>}
      <Button block type="primary" onClick={() => done ? onNext() : setChecked(true)}>
        {done ? (survey ? '进入过程还原' : revisit ? '返回实训成果' : '进入监测研判') : (survey ? '核对勘察' : '核对事故经过')}
      </Button>
    </div>
  </div>;
}
