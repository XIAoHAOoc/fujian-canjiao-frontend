const {caseDisplay} = require('../../../local/case-display.cjs');
import { useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { Alert, Button, Empty, Spin } from 'antd';
import { useRouter } from 'next/router';
import { useLoad } from './common';
import { caseOrganizations } from './case-organization-data';
import type { CaseOrganizationData, OrganizationNode } from './case-organization-data';
import s from '../../styles/case-organization.module.css';

type QuizDisplay = {
  target: OrganizationNode;
  choice: string;
  result: 'wrong' | 'correct' | null;
  slot: RefObject<HTMLSpanElement>;
};

function findPath(node: OrganizationNode, name: string): OrganizationNode[] {
  if (node.name === name) return [node];
  for (const child of node.children ?? []) {
    const path = findPath(child, name);
    if (path.length) return [node, ...path];
  }
  return [];
}

function leafCount(node: OrganizationNode): number {
  return node.children?.reduce((count, child) => count + leafCount(child), 0) ?? 1;
}

function OrganizationBranch({ node, ancestors, selection, onSelect, branchLabel, quiz }: {
  node: OrganizationNode;
  ancestors: OrganizationNode[];
  selection: OrganizationNode[];
  onSelect: (path: OrganizationNode[]) => void;
  branchLabel: string;
  quiz?: QuizDisplay;
}) {
  const path = [...ancestors, node];
  const onPath = selection[ancestors.length] === node;
  const selected = onPath && selection.length === path.length;
  const childOnPath = onPath ? selection[path.length] : undefined;
  const children = node.children ?? [];
  const weights = children.map(leafCount);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const activeIndex = children.indexOf(childOnPath);
  const activeCenter = activeIndex < 0 ? 50 : 100 *
    (weights.slice(0, activeIndex).reduce((sum, weight) => sum + weight, 0) + weights[activeIndex] / 2) / total;
  const lineStyle = total ? {
    '--first-center': `${50 * weights[0] / total}%`,
    '--last-offset': `${50 * weights[weights.length - 1] / total}%`,
    '--path-start': `${Math.min(50, activeCenter)}%`,
    '--path-width': `${Math.abs(activeCenter - 50)}%`,
  } as CSSProperties : undefined;
  const nodeClass = `${s.node} ${children.length ? s.sectionNode : s.taskNode}`;
  const blank = quiz?.target === node ? quiz : undefined;
  const label = blank ? blank.choice || '待补全节点' : node.name;

  return <li data-on-path={onPath} style={{ flexGrow: total || 1 }}>
    {quiz ? <span className={`${nodeClass} ${s.staticNode} ${blank ? s.blankNode : ''}`} data-result={blank?.result ?? undefined}
      ref={blank?.slot} tabIndex={blank ? -1 : undefined}>
      {blank?.choice && <small>{blank.result === 'correct' ? '已补全' : '已填入'}</small>}
      {label}
    </span> : <button type="button" className={nodeClass} aria-pressed={selected} onClick={() => onSelect(path)}>{label}</button>}
    {!quiz && selected && <div className={`${s.duty} ${s.inlineDuty}`} aria-live="polite">
      <h3>{node.name} · 演练任务</h3>
      <p>{node.duty}</p>
    </div>}
    {children.length > 0 && <ul className={s.branches} style={lineStyle} data-active-branch={activeIndex >= 0} role="list" aria-label={`${label}${branchLabel}`}>
      {children.map(child => <OrganizationBranch key={child.name} node={child} ancestors={path} selection={selection} onSelect={onSelect} branchLabel={branchLabel} quiz={quiz} />)}
    </ul>}
  </li>;
}

function CaseOrganization({ chart }: { chart: CaseOrganizationData }) {
  const [view, setView] = useState<'study' | 'quiz' | 'history'>('study');
  const [selection, setSelection] = useState([chart.root]);
  const [choice, setChoice] = useState('');
  const [result, setResult] = useState<QuizDisplay['result']>(null);
  const slot = useRef<HTMLSpanElement>(null);
  const selected = selection[selection.length - 1];
  const answerPath = findPath(chart.root, chart.question.answer);
  const answerNode = answerPath[answerPath.length - 1];
  const quiz = view === 'quiz' && answerNode ? { target: answerNode, choice, result, slot } : undefined;
  const completed = result === 'correct';
  const { reference, explanation, handoff } = chart.question;
  const textbookCitation = `《化工安全概论》第三版 · ${reference.section} · 第 ${reference.pages} 页`;
  return <>
    <div className={s.viewControls} role="group" aria-label="选择组织资料">
      <button type="button" className={s.node} aria-pressed={view === 'study'} onClick={() => setView('study')}>学习架构</button>
      {answerNode && <button type="button" className={s.node} aria-pressed={view === 'quiz'} onClick={() => setView('quiz')}>填图练习</button>}
      <button type="button" className={s.node} aria-pressed={view === 'history'} onClick={() => setView('history')}>公开记录</button>
    </div>
    {view === 'history' ? <section aria-label="公开记录">
      <dl className={s.facts}>
        {chart.facts.map(({ label, text }) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}
      </dl>
      <p className={s.note}>{chart.limit}</p>
    </section> : <>
      <p className={s.note}>{chart.documentedHierarchy ? '连线依据公开记录中的指挥关系。' : '依据公开记录编排。连线表示课堂任务归类，实际隶属关系尚未核实。'}{!quiz && ' 点击节点查看职责，学完后可做填图练习。'}</p>
      <div className={`${s.workspace} ${quiz ? s.quizWorkspace : ''}`}>
        <div className={s.board}>
          <ul className={s.chart} role="list" aria-label="教学演练分工">
            <OrganizationBranch node={chart.root} ancestors={[]} selection={quiz ? answerPath : selection} onSelect={setSelection} branchLabel={chart.documentedHierarchy ? '下设' : '课堂分工'} quiz={quiz} />
          </ul>
        </div>
        {quiz ? <form className={`${s.duty} ${s.quizPanel}`} onSubmit={event => {
          event.preventDefault();
          if (choice && !completed) setResult(choice === chart.question.answer ? 'correct' : 'wrong');
        }}>
          <h2>补全架构图</h2>
          <fieldset disabled={completed}>
            <legend>{chart.question.prompt}</legend>
            <p className={s.quizHint}>单选。所选选项会放入图中的虚线框。</p>
            {chart.question.options.map(option => <label key={option} className={s.option} data-result={choice === option ? result ?? undefined : undefined}>
              <input type="radio" name="organization-answer" value={option} checked={choice === option} onChange={() => { setChoice(option); setResult(null); }} />
              <span>{option}</span>
            </label>)}
          </fieldset>
          <div className={s.feedback} role="status">
            {result === 'wrong' && <p>这个选项与空白节点的职责不符，请重新选择。</p>}
            {completed && <strong>✓ 回答正确，架构图已补全</strong>}
          </div>
          <div className={s.quizActions}>
            {completed ? <button type="button" className={s.node} onClick={() => { setChoice(''); setResult(null); }}>再练一次</button>
              : <button type="submit" className={`${s.node} ${s.primary}`} disabled={!choice}>检查答案</button>}
            <button type="button" className={`${s.node} ${s.showSlot}`} onClick={() => {
              slot.current?.scrollIntoView({ block: 'center' });
              slot.current?.focus({ preventScroll: true });
            }}>查看图中位置</button>
          </div>
          {completed && <div className={s.quizReview}>
            <p>{explanation}</p>
            <dl><dt>演练交接</dt><dd>{handoff}</dd></dl>
            <small className={s.textbookCitation}>{textbookCitation}</small>
          </div>}
        </form> : <section className={`${s.duty} ${s.inspector}`} aria-label="节点任务" aria-live="polite" aria-atomic="true">
          <h3>{selected.name} · 演练任务</h3>
          {selection.length > 1 && <ol className={s.path} aria-label="当前节点路径">
            {selection.map(node => <li key={node.name}>{node.name}</li>)}
          </ol>}
          <p>{selected.duty}</p>
        </section>}
      </div>
      {!quiz && <aside className={s.textbookNote} aria-label="教材阅读与应用">
        <h2>教材阅读与应用</h2>
        <p>{reference.principle}</p>
        <small className={s.textbookCitation}>{textbookCitation}</small>
      </aside>}
    </>}
    <ul className={s.sources} aria-label="公开资料来源">
      {chart.sources.map(({ label, url }) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{label}</a></li>)}
    </ul>
  </>;
}

export default function CaseOrganizationPage({ api, onChange }: {
  api: (url: string, options?: any) => Promise<any>;
  onChange: (module: string, query?: Record<string, string>) => void;
}) {
  const { query } = useRouter();
  const caseId = typeof query.caseId === 'string' && /^\d+$/.test(query.caseId) ? query.caseId : '';
  const returnView = query.caseView === 'overview' ? 'overview' : 'detail';
  const linked = typeof query.demo === 'string' && typeof query.event === 'string' && typeof query.experiment === 'string'
    ? { demo: query.demo, event: query.event, experiment: query.experiment } : undefined;
  const casePath = linked ? `/ops/teaching/diffusion/${encodeURIComponent(linked.experiment)}/demo?eventId=${encodeURIComponent(linked.event)}`
    : caseId ? '/ops/cases' : null;
  const state = useLoad(api, casePath);
  const caseItem = linked ? state.data?.definition : state.data?.find(item => String(item.eventId) === caseId);
  const source = caseItem?.sourceUrl;
  const chart = Object.hasOwn(caseOrganizations, source) ? caseDisplay(caseOrganizations[source]) : undefined;
  const returnQuery = (caseId && caseItem) || linked ? { ...linked, caseId, caseView: returnView } : {};

  return <section className={s.organization} aria-labelledby="case-organization-title">
    <header className={s.pageHeader}>
      <div><h1 id="case-organization-title">应急组织架构图</h1>{caseItem && <p className={s.caseName}>{caseDisplay(caseItem.eventName)}</p>}</div>
      <Button onClick={() => onChange('cases', returnQuery)}>{caseItem ? returnView === 'overview' ? '返回六幕目录' : '返回案例信息' : '返回案例列表'}</Button>
    </header>
    {state.error ? <Alert type="error" showIcon message={state.error} action={<Button onClick={state.reload}>重试</Button>} />
      : state.loading ? <p role="status"><Spin size="small" /> 正在加载案例…</p>
      : chart ? <CaseOrganization key={source} chart={chart} />
      : <Empty description={caseItem ? '本案例暂无应急组织架构图' : '请从案例列表选择要查看的案例'} />}
  </section>;
}
