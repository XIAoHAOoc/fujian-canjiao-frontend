import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Input, Popconfirm, Radio, Space, Tag } from 'antd';

export type PracticeStatus = 'draft' | 'submitted' | 'returned' | 'reviewed';
export type PracticeReview = { action: 'grade' | 'return'; score: number | null; feedback: string; reviewedAt: string };
type EvidenceOption = { id: string; label: string; coordinate?: [number, number]; note?: string; source?: string };
type Question = { id: string; label: string; type: 'single' | 'multiple' | 'text' | 'map'; options?: EvidenceOption[]; maxLength?: number; evidenceSource?: string };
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

// A compact, offline-capable coordinate plot, rather than an inferred river route or basemap.
function EvidenceMap({ question, value, disabled = false, onChange }: {
  question: Question; value: string[]; disabled?: boolean; onChange?: (answer: string[]) => void;
}) {
  const options = (question.options || []).filter(option => option.coordinate);
  if (!options.length) return null;
  const lons = options.map(option => option.coordinate![0]), lats = options.map(option => option.coordinate![1]);
  const west = Math.min(...lons) - .5, east = Math.max(...lons) + .5;
  const south = Math.min(...lats) - .3, north = Math.max(...lats) + .3;
  const selected = options.find(option => value.includes(option.id));
  return <Space direction="vertical" style={{ width: '100%', maxWidth: 660 }}>
    <div role="group" aria-label="地理参照经纬网（北向上）" style={{
      position: 'relative', height: 250, border: '1px solid #9aafba', borderRadius: 8,
      color: '#183d4a', backgroundColor: '#edf6f7', overflow: 'hidden'
    }}>
      <span style={{ position: 'absolute', right: 10, top: 8, fontSize: 12 }}>北 ↑</span>
      <div style={{ position: 'absolute', inset: '32px 32px 40px 68px', border: '1px solid #86a2ae',
        backgroundImage: 'linear-gradient(to right, #c9dce1 1px, transparent 1px), linear-gradient(to bottom, #c9dce1 1px, transparent 1px)',
        backgroundSize: '25% 25%' }}>
        {[0, .5, 1].map(fraction => <span key={'x'+fraction} style={{ position: 'absolute', top: '100%', left: fraction*100+'%', transform: 'translateX(-50%)', fontSize: 11, whiteSpace: 'nowrap' }}>
          {(west + (east-west)*fraction).toFixed(2)}°E
        </span>)}
        {[0, .5, 1].map(fraction => <span key={'y'+fraction} style={{ position: 'absolute', right: '100%', top: fraction*100+'%', transform: 'translateY(-50%)', paddingRight: 6, fontSize: 11, whiteSpace: 'nowrap' }}>
          {(north - (north-south)*fraction).toFixed(2)}°N
        </span>)}
        {options.map((option, index) => {
          const [lon, lat] = option.coordinate!, active = value.includes(option.id);
          const markerStyle = { position: 'absolute' as const, left: (lon-west)/(east-west)*100+'%',
            top: (north-lat)/(north-south)*100+'%', transform: 'translate(-50%, -50%)' };
          return onChange
            ? <Button key={option.id} shape="circle" size="large" aria-label={option.label} aria-pressed={active}
                disabled={disabled} type={active?'primary':'default'} style={markerStyle} onClick={()=>onChange([option.id])}>{index+1}</Button>
            : <span key={option.id} aria-label={option.label+(active?'（已选）':'')} style={{ ...markerStyle, borderRadius: 20, width: 34, height: 34, lineHeight: '34px',
                textAlign: 'center', background: active?'#1677ff':'#fff', color: active?'#fff':'#183d4a', border: '1px solid #86a2ae' }}>{index+1}</span>;
        })}
      </div>
    </div>
    <span>课堂经纬网示意，不显示真实河道、采样位置或测量比例尺。</span>
    {onChange ? <Radio.Group aria-label={question.label} disabled={disabled} value={value[0]}
      onChange={event=>onChange([event.target.value])}>
      <Space direction="vertical">{options.map((option,index)=><Radio key={option.id} value={option.id}>{index+1}. {option.label}</Radio>)}</Space>
    </Radio.Group> : <span>所选地理参照：{selected?.label || '未选择'}</span>}
    {selected && <Alert type="info" message={selected.label}
      description={<>{selected.coordinate!.map((coordinate,index)=>coordinate.toFixed(4)+(index?'°N':'°E')).join('，')}。{selected.note} {selected.source && <a href={selected.source} target="_blank" rel="noreferrer">地理参照来源</a>}</>} />}
    {question.evidenceSource && <a href={question.evidenceSource} target="_blank" rel="noreferrer">案例调查资料</a>}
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
        {q.type === 'map' ? <EvidenceMap question={q} value={answer as string[]} /> : <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{q.type === 'text' ? answer : q.options?.filter(option => answer.includes(option.id)).map(option => option.label).join('；')}</p>}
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
        : q.type === 'map' ? <EvidenceMap question={q} value={response.answers[q.id] as string[]} disabled={busy} onChange={value=>change(q.id,value)} />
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
