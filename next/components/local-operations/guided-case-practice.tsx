import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Input, Popconfirm, Radio, Space, Tag } from 'antd';

export type PracticeStatus = 'draft' | 'submitted' | 'returned' | 'reviewed';
export type PracticeReview = { action: 'grade' | 'return'; score: number | null; feedback: string; reviewedAt: string };
type Question = { id: string; label: string; type: 'single' | 'multiple' | 'text'; options?: { id: string; label: string }[]; maxLength?: number };
export type PracticeTemplate = { kind: 'harbor' | 'guided'; id: string; version: number; title: string; introduction?: string; questions?: Question[] };
export type GuidedResponse = { templateVersion: number; answers: Record<string, string | string[]> };
export type PracticeRecord<T> = {
  caseVersion: number; latestCaseVersion: number; version: number; template: PracticeTemplate; response: T;
  updatedAt: string | null; submittedAt: string | null; status: PracticeStatus; review: PracticeReview | null;
};
export const practiceStatusLabels: Record<PracticeStatus, string> = { draft: '草稿', submitted: '待评阅', returned: '已退回', reviewed: '已评分' };
export const lockedPractice = (record: PracticeRecord<unknown>) => record.status === 'submitted' || record.status === 'reviewed';

export function PracticeFeedback({ record }: { record: PracticeRecord<unknown> }) {
  const review = record.review;
  return <Space direction="vertical" style={{ width: '100%' }}>
    <Space wrap><Tag color={record.status === 'reviewed' ? 'success' : record.status === 'returned' ? 'warning' : 'default'}>{practiceStatusLabels[record.status]}</Tag>
      <span>案例 v{record.caseVersion} · 实训模板 v{record.template.version}</span></Space>
    {record.latestCaseVersion !== record.caseVersion && <Alert type="info" message="继续原案例版本的实训记录；新版不会覆盖此成果。" />}
    {review && <Alert showIcon type={record.status === 'returned' ? 'warning' : 'info'}
      message={record.status === 'reviewed' ? '教师评分：'+review.score+' / 100' : record.status === 'returned' ? '教师退回了本次实训，请按反馈修改并重新提交' : '上次评阅反馈'}
      description={<span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{review.feedback}</span>} />}
  </Space>;
}

export function GuidedAnswers({ template, response, objectiveResults = [] }: {
  template: PracticeTemplate; response: GuidedResponse; objectiveResults?: { id: string; correct: boolean }[];
}) {
  return <Space direction="vertical" style={{ width: '100%' }}>
    {(template.questions || []).map(q => {
      const answer = response.answers[q.id], result = objectiveResults.find(item => item.id === q.id);
      return <section key={q.id}>
        <h3>{q.label} {result && <Tag color={result.correct ? 'success' : 'warning'}>{result.correct ? '客观题正确' : '客观题需订正'}</Tag>}</h3>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{q.type === 'text' ? answer : q.options?.filter(option => answer.includes(option.id)).map(option => option.label).join('；')}</p>
      </section>;
    })}
  </Space>;
}

export default function GuidedPractice({ api, endpoint, initial, onExit }: {
  api: (path: string, options?: any) => Promise<any>; endpoint: string; initial: PracticeRecord<GuidedResponse>; onExit: () => void;
}) {
  const [saved, setSaved] = useState(initial);
  const [response, setResponse] = useState(initial.response);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState(false);
  const lock = useRef(false);
  const closed = lockedPractice(saved);
  const dirty = JSON.stringify(response) !== JSON.stringify(saved.response);
  const questions = saved.template.questions || [];
  const missing = questions.filter(q => q.type === 'text' ? !(response.answers[q.id] as string).trim() : !response.answers[q.id].length);
  const change = (id: string, answer: string | string[]) => setResponse(current => ({ ...current, answers: { ...current.answers, [id]: answer } }));
  async function save(submit = false) {
    if (lock.current || closed) return false;
    lock.current = true; setBusy(true); setError('');
    try {
      const result: PracticeRecord<GuidedResponse> = await api(endpoint, { method: 'PUT', body: { version:saved.version, caseVersion:saved.caseVersion, response, submit } });
      setSaved(result);
      setResponse(current => current === response ? result.response : current);
      return true;
    } catch (err: any) { setError(err.message); return false; }
    finally { lock.current = false; setBusy(false); }
  }
  useEffect(() => {
    if (!dirty || busy || error || closed) return;
    const timer = window.setTimeout(() => void save(), 450);
    return () => window.clearTimeout(timer);
  }, [dirty,busy,error,closed,response,saved]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty,busy]);
  return <Space direction="vertical" size="large" style={{ width: '100%' }}>
    <PracticeFeedback record={saved} />
    <p>{saved.template.introduction}</p>
    {closed ? <GuidedAnswers template={saved.template} response={saved.response} /> : questions.map((q, index) => <section key={q.id}>
      <h3>{index+1}. {q.label}</h3>
      {q.type === 'text' ? <Input.TextArea aria-label={q.label} rows={4} maxLength={q.maxLength} showCount disabled={busy}
        value={response.answers[q.id] as string} onChange={event=>change(q.id,event.target.value)} />
        : q.type === 'single' ? <Radio.Group aria-label={q.label} disabled={busy} value={(response.answers[q.id] as string[])[0]}
          onChange={event=>change(q.id,[event.target.value])}><Space direction="vertical">{q.options?.map(option=><Radio key={option.id} value={option.id}>{option.label}</Radio>)}</Space></Radio.Group>
        : <Checkbox.Group aria-label={q.label} disabled={busy} value={response.answers[q.id] as string[]}
          onChange={values=>change(q.id,values.map(String))}><Space direction="vertical">{q.options?.map(option=><Checkbox key={option.id} value={option.id}>{option.label}</Checkbox>)}</Space></Checkbox.Group>}
    </section>)}
    {checked && !closed && <Alert showIcon type={missing.length ? 'warning' : 'success'} message={missing.length ? '请补齐下列题目' : '填写完整，可以提交'}
      description={missing.length ? <ul>{missing.map(q=><li key={q.id}>{q.label}</li>)}</ul> : '专业解释与客观题由教师评阅。'} />}
    {error && <Alert showIcon type="error" message={error} />}
    <Space wrap>
      {!closed && <><Button disabled={busy} onClick={()=>setChecked(true)}>检查填写</Button>
        <Button disabled={busy || !dirty} onClick={()=>void save()}>保存草稿</Button>
        <Button type="primary" loading={busy} onClick={()=>{setChecked(true);if(!missing.length)void save(true);}}>提交教师评阅</Button></>}
      <Button disabled={busy} onClick={async()=>{if(!dirty || await save())onExit();}}>{dirty?'保存并返回':'返回案例'}</Button>
      {dirty && error && <Popconfirm title="返回会放弃未保存的更改" onConfirm={onExit}><Button>放弃未保存更改</Button></Popconfirm>}
    </Space>
    <span role="status">{busy?'正在保存…':dirty?'草稿待保存':closed?practiceStatusLabels[saved.status]:saved.updatedAt?'草稿已保存':'填写后自动保存草稿'}</span>
  </Space>;
}
