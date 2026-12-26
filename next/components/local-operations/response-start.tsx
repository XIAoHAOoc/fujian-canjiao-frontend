import { useEffect, useRef, useState } from 'react';
import { Button } from 'antd';
import { questionsFor, responseReference, scenarios, tracks } from './response-start-questions';
import type { Question, Track } from './response-start-questions';
import s from '../../styles/response-start.module.css';

type Progress = Record<string, number>;

function QuestionForm({ question, last, onAdvance }: {
  question: Question;
  last: boolean;
  onAdvance: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const required = question.answers.length;
  const wrong = selected.filter(id => !question.answers.includes(id));
  const correct = checked && selected.length === required && wrong.length === 0;

  return <form onSubmit={event => {
    event.preventDefault();
    if (correct) onAdvance();
    else if (selected.length === required) setChecked(true);
  }}>
    {question.context && <p className={s.scenario}>{question.context}</p>}
    {question.rule && <details className={s.rules}>
      <summary>查看本题分级规则</summary>
      <p>{question.rule} 这套分级规则用于课堂演练。</p>
    </details>}
    <fieldset className={s.fieldset} disabled={correct}>
      <legend>{question.prompt}</legend>
      {required > 1 && <p className={s.count}>请选择 {required} 项 · 已选 {selected.length} 项</p>}
      <div className={s.answers}>
        {question.options.map(option => {
          const active = selected.includes(option.id);
          const incorrect = checked && active && wrong.includes(option.id);
          return <label key={option.id}
            className={`${s.option} ${active ? s.selected : ''} ${incorrect ? s.incorrect : ''} ${correct && active ? s.correct : ''}`}>
            <input type={required > 1 ? 'checkbox' : 'radio'} name="response-answer" checked={active}
              disabled={required > 1 && !active && selected.length >= required}
              onChange={() => {
                setChecked(false);
                if (required === 1) setSelected([option.id]);
                else setSelected(active ? selected.filter(id => id !== option.id) : [...selected, option.id]);
              }} />
            <span>{option.label}</span>
            {incorrect && <small>需要调整</small>}
            {correct && active && <small>正确</small>}
          </label>;
        })}
      </div>
    </fieldset>
    <div aria-live="polite">
      {checked && <p className={`${s.feedback} ${correct ? s.pass : s.error}`}>{correct ? question.explanation
        : `有 ${wrong.length} 项需要调整。请重新核对题设，再检查答案。`}</p>}
    </div>
    <footer className={s.actions}>
      <Button type="primary" htmlType="submit" disabled={selected.length !== required}>
        {correct ? (last ? '完成本项练习' : '进入下一环节') : '检查答案'}
      </Button>
    </footer>
  </form>;
}

export default function ResponseStart({userId, isStudent}: {userId: string; isStudent: boolean}) {
  const [track, setTrack] = useState<Track>('warning');
  const [scenarioId, setScenarioId] = useState(scenarios[0].id);
  const [started, setStarted] = useState(false);
  const [progress, setProgress] = useState<Progress>({});
  const storageKey = `fjcj.local.response-start.v1.${userId}`;
  const heading = useRef<HTMLHeadingElement>(null);
  const scenario = scenarios.find(item => item.id === scenarioId) ?? scenarios[0];
  const questions = questionsFor(track, scenario);
  const practiceKey = `${track}/${scenario.id}`;
  const step = Math.min(progress[practiceKey] ?? 0, questions.length);
  const complete = step === questions.length;
  const completedTracks = isStudent ? tracks.filter(item =>
    (progress[`${item.id}/${scenario.id}`] ?? 0) >= questionsFor(item.id, scenario).length
  ) : [];

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      if (saved && typeof saved === 'object') {
        setProgress(Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, number] => {
          const position = entry[1];
          return typeof position === 'number' && Number.isInteger(position) && position >= 0;
        })));
      }
    } catch {}
  }, [storageKey]);
  useEffect(() => {
    if (started) heading.current?.focus();
  }, [started, step, track]);

  const updateStep = (position: number) => {
    const updated = {...progress, [practiceKey]: position};
    setProgress(updated);
    try { localStorage.setItem(storageKey, JSON.stringify(updated)); } catch {}
  };

  return <div className={s.workspace}>
    <header className={s.header}>
      <h1>应急响应启动</h1>
      <p>选取警情，按现场证据完成演练。答对后可查看解析，再进入下一环节。</p>
      {isStudent && <p className={s.scenarioProgress} aria-live="polite">
        <strong>{scenario.name}</strong><span>已完成 {completedTracks.length}/{tracks.length} 项</span>
      </p>}
      <nav aria-label="练习类型" className={s.tracks}>
        {tracks.map(item => <button type="button" key={item.id} aria-pressed={item.id === track}
          onClick={() => { if (item.id !== track) { setTrack(item.id); setStarted(false); } }}>
          {item.label}
          {completedTracks.includes(item) && <span className={s.completionMark} role="img" aria-label="已完成">✓</span>}
        </button>)}
      </nav>
    </header>
    {started ? <section className={s.card} aria-label="答题演练">
      <div className={s.cardHeading}>
        <span>{scenario.group} · {scenario.name}</span>
        <Button onClick={() => setStarted(false)}>返回情景选择</Button>
      </div>
      <ol className={s.steps} aria-label="当前练习进度">
        {questions.map((question, index) => <li key={question.title}
          aria-current={step === index ? 'step' : undefined} data-done={step > index}>
          <span aria-hidden="true">{step > index ? '✓' : index + 1}</span>{question.title}
        </li>)}
      </ol>
      {complete ? <>
        <h2 ref={heading} tabIndex={-1}>已完成本项练习</h2>
        <p className={s.status}>已通过全部 {questions.length} 题。完成进度保存在当前浏览器。</p>
        <details className={s.rules}>
          <summary>回看本项解析</summary>
          <ol className={s.review}>{questions.map(question => <li key={question.title}>
            <strong>{question.title}</strong>
            <p>{question.explanation}</p>
          </li>)}</ol>
        </details>
        <footer className={s.actions}>
          <Button onClick={() => updateStep(0)}>重做本项</Button>
          <Button type="primary" onClick={() => setStarted(false)}>选择其他情景</Button>
        </footer>
      </> : <>
        <h2 ref={heading} tabIndex={-1}>{questions[step].title}</h2>
        <QuestionForm key={`${practiceKey}/${step}`} question={questions[step]} last={step === questions.length - 1}
          onAdvance={() => updateStep(step + 1)} />
      </>}
    </section> : <section className={s.card} aria-labelledby="response-scenarios">
      <h2 id="response-scenarios">警情接收</h2>
      {(['企业', '园区', '区域'] as const).map(group => <fieldset className={s.cases} key={group}>
        <legend>{group}</legend>
        <div className={s.caseOptions}>
          {scenarios.filter(item => item.group === group).map(item => {
            const answered = progress[`${track}/${item.id}`] ?? 0;
            const total = questionsFor(track, item).length;
            const finished = answered >= total;
            return <label key={item.id} className={`${s.caseOption} ${item.id === scenarioId ? s.selected : ''}`}>
              <input type="radio" name="response-scenario" checked={item.id === scenarioId} onChange={() => setScenarioId(item.id)} />
              <span>{item.name}</span>
              {finished && (isStudent
                ? <small className={s.completionMark}><span aria-hidden="true">✓</span> 已完成</small>
                : <small className={s.completed} aria-label="已完成">✓</small>)}
              {isStudent && answered > 0 && !finished && <small className={s.inProgress}>已通过 {answered}/{total} 题</small>}
            </label>;
          })}
        </div>
      </fieldset>)}
      <div className={s.scenario}>
        <h3>事件详情</h3>
        <p>{scenario.alarm}</p>
      </div>
      <footer className={s.actions}>
        <Button type="primary" onClick={() => setStarted(true)}>{complete ? '查看本项复盘' : step > 0 ? '继续练习' : '开始练习'}</Button>
      </footer>
    </section>}
    <footer className={s.source}>
      情景与答案按课堂演练设定。发布、报告和解除均在练习中模拟。
      <a href={responseReference} target="_blank" rel="noreferrer">流程依据 ·《国家突发环境事件应急预案》</a>
    </footer>
  </div>;
}
