const {learningTime: stamp}=require('../../../local/case-learning.cjs');
const {caseDisplay} = require('../../../local/case-display.cjs');
import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { Alert, Button, Empty, Input, InputNumber, Popconfirm, Radio, Select, Space } from 'antd';
import { classroomBasePath } from './classroom-config';
import { attachCoordinateGrid } from './case-coordinate-grid';
import { download, Loaded, useLoad } from './common';
import GuidedPractice, { GuidedAnswers, GuidedResponse, PracticeFeedback, PracticeRecord, lockedPractice, practiceStatusLabels } from './guided-case-practice';
import { apiAllowed } from './subsystems';
import HarborExercise, { exercise, HarborSummary, Reconstruction } from './harbor-exercise';
import HarborViewer from './harbor-viewer';
import s from '../../styles/case-practice.module.css';

type Medium = 'air' | 'water';
type Point = [number, number];
type Notes = { point: Point | null; time: string; method: string; reason: string };
type Response = { answer: number | null; air: Notes; water: Notes; uncertainty: string; reconstruction?: Reconstruction };
type RecordView = PracticeRecord<Response>;
type Api = (path: string, options?: any) => Promise<any>;

const { quangangMonitoringQuestion: question } = caseDisplay(require('../../../local/case-textbook-questions.cjs'));
const { fields, media, missingItems, validPoint } = require('../../../local/case-practice-content.cjs');
const { quangangIncidentSource, verifiedCaseMapPoints, quangangActionText } = caseDisplay(require('../../../local/verified-case-map.cjs'));
const mediaKeys: Medium[] = ['air', 'water'];
const noteKeys: (keyof Omit<Notes, 'point'>)[] = ['time', 'method', 'reason'];
const center: Point = [118.978, 25.183];
const references: { key: string; coordinate: Point; name: string; locationNote: string; source: string }[] =
  [...new Map<string, any>(['emergency', 'site'].flatMap(key =>
    caseDisplay(verifiedCaseMapPoints(quangangIncidentSource, { key })).map(item => [item.key, item] as [string, any]),
  )).values()];
const coordinates = (point: Point | null) => point ? point.map(value => value.toFixed(6)).join('，') : '待选点';

function PracticeMap({ response, imagery, attribution, onPick, chooseMedium }: {
  response: Response; imagery: string; attribution: string; onPick?: (point: Point) => void; chooseMedium?: Medium;
}) {
  const host = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLCanvasElement>(null);
  const map = useRef<any>(null);
  const layer = useRef<any>(null);
  const handlePick = useRef(onPick);
  const [sdk, setSdk] = useState<any>(null);
  const [tiles, setTiles] = useState(false);
  useEffect(() => { handlePick.current = onPick; }, [onPick]);
  useEffect(() => {
    let attempts = 0;
    const timer = window.setInterval(() => {
      const loaded = (window as any).maptalks;
      if (loaded) { setSdk(loaded); window.clearInterval(timer); }
      else if (++attempts >= 150) window.clearInterval(timer);
    }, 100);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!sdk || !host.current) return;
    setTiles(false);
    const tileLayer = imagery ? new sdk.TileLayer('practice-imagery', { urlTemplate: imagery, crossOrigin: 'Anonymous' }) : null;
    const tileLoaded = () => setTiles(true);
    tileLayer?.on('tileload', tileLoaded);
    const instance = new sdk.Map(host.current, { center, zoom: 13, minZoom: 10, maxZoom: 18, baseLayer: tileLayer, attribution: false });
    map.current = instance;
    const detachGrid = attachCoordinateGrid(instance,grid.current,sdk);
    layer.current = new sdk.VectorLayer('practice-markers').addTo(instance);
    instance.on('click', event => {
      const { x, y } = event.coordinate;
      handlePick.current?.([Number(x.toFixed(6)), Number(y.toFixed(6))]);
    });
    const resize = new ResizeObserver(() => instance.checkSize());
    resize.observe(host.current);
    return () => { resize.disconnect(); detachGrid(); map.current = null; layer.current = null; instance.remove(); };
  }, [sdk, imagery]);
  useEffect(() => {
    if (!sdk || !layer.current) return;
    const marker = (point: Point, label: string, color: string, size: number, dy: number) => new sdk.Marker(point, { symbol: {
      markerType: 'ellipse', markerWidth: size, markerHeight: size, markerFill: color, markerLineColor: '#fff',
      markerLineWidth: 2, textName: label, textFill: '#fff', textHaloFill: '#103344', textHaloRadius: dy?2:0, textDy:dy,
      textWeight: 'bold', textSize:dy?13:12,
    } });
    const points = onPick ? references.flatMap(({ coordinate }, index) =>
      mediaKeys.some(t=>coordinates(response[t].point)===coordinates(coordinate)) ? [] :
        [marker(coordinate, String(index+1), '#6046a9', 22, 0)]) : [];
    const samePoint = coordinates(response.air.point)===coordinates(response.water.point);
    for (const type of mediaKeys) {
      const point = response[type].point;
      if (point) points.push(type==='air'
        ? marker(point,'空气监测点','#e08816',samePoint?24:16,-21)
        : marker(point,'水体监测点','#0085bd',samePoint?12:16,21));
    }
    layer.current.clear();
    layer.current.addGeometry(points);
  }, [sdk, imagery, !!onPick, response.air.point, response.water.point]);
  const chosen = [response.air.point, response.water.point].filter((point): point is Point => point !== null);
  function fitChosen() {
    if (!map.current || !chosen.length) return;
    const xs = chosen.map(point => point[0]);
    const ys = chosen.map(point => point[1]);
    const extent = new sdk.Extent(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    const zoom = extent.getWidth() || extent.getHeight() ? Math.min(16, map.current.getFitZoom(extent, true) - 1) : 16;
    map.current.setCenterAndZoom(extent.getCenter(), zoom);
  }
  useEffect(() => {
    if (sdk && !onPick) fitChosen();
  }, [sdk, imagery, onPick, response.air.point, response.water.point]);
  return <>
    <div className={`${s.map} ${chooseMedium ? s.picking : ''}`}>
      <canvas ref={grid} aria-hidden="true"/>
      <div ref={host} aria-label="QG区案例监测选点地图" />
    </div>
    <div className={s.mapCaption}>
      <span>{tiles ? attribution : sdk ? '离线坐标图 · 卫星影像加载后自动显示' : '正在加载地图，可查看下方地理参照。'}</span>
      <Space wrap>
        {!!chosen.length && <Button size="small" disabled={!sdk} onClick={fitChosen}>定位已选点</Button>}
        <Button size="small" disabled={!sdk} onClick={() => map.current?.setCenterAndZoom(center, 13)}>回到案例区域</Button>
      </Space>
    </div>
    <details className={s.references} open={onPick && !tiles ? true : undefined}>
      <summary>地理参照与来源</summary>
      <ul>{references.map((point,index) => <li key={point.key}>
        <strong>{onPick&&<span className={s.pointNumber}>{index+1}</span>}{point.name}</strong> · {coordinates(point.coordinate)}<br />
        {point.locationNote} <a href={point.source} target="_blank" rel="noreferrer">资料来源</a>
        {onPick && chooseMedium && <Button size="small" onClick={() => onPick(point.coordinate)}>用此坐标练习选择{media[chooseMedium]}点</Button>}
      </li>)}</ul>
    </details>
  </>;
}

type Submission = PracticeRecord<Response | GuidedResponse> & { userId: string; username: string; displayName: string; objectiveResults?: { id: string; correct: boolean }[] };
const submissionKey = (record: Submission) => record.userId + '/' + record.caseVersion;

function ReviewEditor({ api, endpoint, record, onSaved }: { api: Api; endpoint: string; record: Submission; onSaved: () => void }) {
  const [score,setScore]=useState<number | null>(null);
  const [feedback,setFeedback]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  async function save(action: 'grade' | 'return') {
    if (lock.current) return;
    lock.current=true;setBusy(true);setError('');
    try {
      await api(endpoint,{method:'PUT',body:{version:record.version,action,score:action==='grade'?score:null,feedback}});
      onSaved();
    } catch (err:any) { setError(err.message); }
    finally {lock.current=false;setBusy(false);}
  }
  return <section aria-label="教师评阅">
    <h3>教师评阅</h3>
    <label>成绩（0～100 分） <InputNumber aria-label="成绩" min={0} max={100} precision={0} value={score} disabled={busy} onChange={value=>setScore(typeof value==='number'?value:null)}/></label>
    <p><label>反馈与改进建议 <Input.TextArea aria-label="评阅反馈" rows={3} maxLength={2000} showCount disabled={busy} value={feedback} onChange={event=>setFeedback(event.target.value)}/></label></p>
    {error&&<Alert type="error" showIcon message={error}/>}
    <Space wrap>
      <Popconfirm title="确认保存评分？" onConfirm={()=>void save('grade')}><Button type="primary" disabled={busy||score===null||!Number.isInteger(score)||score<0||score>100||!feedback.trim()}>保存评分</Button></Popconfirm>
      <Popconfirm title="退回后学生可以修改并重交，确认退回？" onConfirm={()=>void save('return')}><Button disabled={busy||!feedback.trim()}>退回修改</Button></Popconfirm>
    </Space>
  </section>;
}

export function PracticeSubmissions({ api, caseId, user }: { api: Api; caseId: number; user: any }) {
  const records = useLoad(api, '/ops/cases/' + caseId + '/practice/submissions');
  const settings = useLoad(api, '/ops/presentation');
  const [selected, setSelected] = useState('');
  const [exporting,setExporting]=useState(false);
  const [exportError,setExportError]=useState('');
  return <div className={s.review}>
    <Script src={classroomBasePath + '/vendors/maptalks/maptalks.min.js'} strategy="afterInteractive" />
    <Loaded state={records}>{(items: Submission[]) => {
      const current = items.find(item => submissionKey(item) === selected) || items[0];
      const response = current?.response as Response;
      const reviewEndpoint = current && '/ops/cases/'+caseId+'/practice/submissions/'+encodeURIComponent(current.userId)+'/'+current.caseVersion+'/review';
      return <>
        <div className={s.reviewToolbar}>
          {!!items.length && <Select showSearch aria-label="查看学生提交" optionFilterProp="label" value={submissionKey(current)}
            options={items.map(row => ({ value: submissionKey(row), label: row.displayName + '（' + row.username + '） · v' + row.caseVersion + ' · ' + practiceStatusLabels[row.status] }))}
            onChange={setSelected}/>}
          <span>已提交 {items.length} 份</span>
          <Button onClick={records.reload} loading={records.loading}>刷新成果</Button>
          <Button disabled={!items.length||exporting} loading={exporting} onClick={async()=>{
            setExporting(true);setExportError('');
            try{await download(api,'/ops/cases/'+caseId+'/practice/submissions?format=xlsx','案例'+caseId+'-实训评阅.xlsx');}catch(err:any){setExportError(err.message);}finally{setExporting(false);}
          }}>导出评阅结果</Button>
        </div>
        {exportError&&<Alert type="error" message={exportError}/>}
        {!current ? <Empty description="还没有学生提交实训成果，草稿仅学生本人可见" /> : <>
          <PracticeFeedback record={current}/>
          {current.status==='returned' && !current.submittedAt && <Alert type="info" message="显示上次提交的快照，学生未重交的修改仅本人可见。"/>}
          {current.template.kind==='guided' ? <GuidedAnswers template={current.template} response={current.response as GuidedResponse} objectiveResults={current.objectiveResults}/> : <>
          <p>提交于 {stamp(current.submittedAt)}　案例研判 · {question.choices[response.answer]}</p>
          <section><h3>三维勘察与事故还原</h3><HarborSummary value={response.reconstruction} /></section>
          <PracticeMap response={response} imagery={settings.data?.mapTileUrl || ''} attribution={settings.data?.mapAttribution || ''} />
          <div className={s.notes}>{mediaKeys.map(type => <section key={type}>
            <h3>{media[type]}监测点</h3>
            <p>{coordinates(response[type].point)}</p>
            <dl>{noteKeys.map(key => <div key={key}><dt>{fields[key]}</dt><dd>{response[type][key]}</dd></div>)}</dl>
          </section>)}</div>
          <section><h3>待核实事项</h3><p>{response.uncertainty}</p></section>
          </>}
          {current.status==='submitted' && !records.loading && reviewEndpoint && apiAllowed(user,'cases.write','PUT',reviewEndpoint) &&
            <ReviewEditor key={submissionKey(current)+'/'+current.version} api={api} endpoint={reviewEndpoint} record={current} onSaved={records.reload}/>}
        </>}
      </>;
    }}</Loaded>
  </div>;
}

function StudentPractice({ api, endpoint, initial, imagery, attribution, onExit }: {
  api: Api; endpoint: string; initial: RecordView; imagery: string; attribution: string; onExit: () => void;
}) {
  const [saved, setSaved] = useState(initial);
  const [response, setResponse] = useState(initial.response);
  const [rehearsal, setRehearsal] = useState<Reconstruction | null>(null);
  const [stage, setStage] = useState(() => {
    if (lockedPractice(initial) || initial.status==='returned') return 4;
    const checks = exercise.assess(initial.response.reconstruction);
    if (!checks.survey) return 0;
    if (!checks.timeline) return 1;
    if (initial.response.answer !== question.correct) return 2;
    return initial.response.air.point && initial.response.water.point ? 4 : 3;
  });
  const [medium, setMedium] = useState<Medium>(initial.response.air.point ? 'water' : 'air');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mapError, setMapError] = useState('');
  const [modelMap, setModelMap] = useState(false);
  const [checked, setChecked] = useState(false);
  const [choice, setChoice] = useState(response.answer);
  const [showMissing, setShowMissing] = useState(false);
  const lock = useRef(false);
  const dirty = JSON.stringify(response) !== JSON.stringify(saved.response);
  const complete = lockedPractice(saved);
  const passed = response.answer === question.correct;
  const reconstruction = rehearsal || response.reconstruction || exercise.blank();
  const checks = exercise.assess(reconstruction);
  const marked = references.filter(({ coordinate }) => mediaKeys.some(type =>
    response[type].point?.every((n,i) => Math.abs(n-coordinate[i]) < .000001))).map(item => item.key);
  const steps = ['三维勘察','过程还原','监测研判','地图选点','复盘与自检'];
  const unlocked = complete && !rehearsal ? 4 : !checks.survey ? 0 : !checks.timeline || rehearsal ? 1 : passed ? 4 : 2;
  const missing: string[] = missingItems(response);
  const exit = useRef(onExit);
  useEffect(() => { exit.current = onExit; }, [onExit]);

  async function save(submit = false) {
    if (lock.current || complete) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const result: RecordView = await api(endpoint, { method: 'PUT', body: {
        version: saved.version, caseVersion: saved.caseVersion, response, submit,
      } });
      setSaved(result);
      setResponse(current => current === response ? result.response : current);
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!dirty || busy || error || complete) return;
    const timer = window.setTimeout(() => void save(), 450);
    return () => window.clearTimeout(timer);
  }, [dirty, busy, error, complete, response, saved]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  function pick(point: Point) {
    if (!validPoint(point)) { setMapError('请回到QG区案例区域，在码头及周边选择课堂点位。'); return; }
    setMapError('');
    setResponse(current => ({ ...current, [medium]: { ...current[medium], point } }));
    if (medium === 'air' && !response.water.point) setMedium('water');
  }
  return <div className={s.practice}>
    <PracticeFeedback record={saved}/>
    <nav aria-label="自主实训步骤" className={s.steps}>
      {steps.map((label, index) => <button type="button" key={label} aria-current={stage === index ? 'step' : undefined}
        disabled={index > unlocked || (complete && !rehearsal && index < 2 && !response.reconstruction)}
        onClick={() => setStage(index)}><b>0{index+1}</b>{label}</button>)}
    </nav>
    {complete && <div className={s.replay}>
      {rehearsal ? <><span>本次重练仅供复习，不会修改原有成绩和提交记录。</span>
        <Button onClick={() => { setRehearsal(null); setStage(4); }}>退出重练</Button></> :
        <><span>实训已完成</span><Button onClick={() => { setRehearsal(exercise.blank()); setStage(0); }}>重练三维还原</Button></>}
    </div>}
    {stage < 2 && <HarborExercise key={String(stage) + (rehearsal ? 'review' : '')}
      survey={stage === 0} data={reconstruction} readOnly={complete && !rehearsal} revisit={complete}
      onChange={value => rehearsal ? setRehearsal(value) : setResponse(current => ({ ...current, reconstruction: value }))}
      onNext={() => {
        if (stage === 0) setStage(1);
        else if (complete) { setRehearsal(null); setStage(4); }
        else setStage(2);
      }} />}
    {stage === 2 && <section>
      <h3>案例线索</h3>
      <p>{quangangActionText['6.1']}</p>
      <p>{question.prompt}</p>
      <Radio.Group value={choice} disabled={passed || complete} onChange={event => {
        setChecked(false);
        setChoice(event.target.value);
      }}>
        <Space direction="vertical">{question.choices.map((option, index) => <Radio key={option} value={index}>{option}</Radio>)}</Space>
      </Radio.Group>
      {(checked || passed) && <Alert showIcon type={passed ? 'success' : 'warning'}
        message={passed ? question.rationale : '再想一想：异味和油膜分别来自哪种监测介质？'} description={passed ? question.source : undefined}/>}
      <Space wrap>
        <Button disabled={choice == null || complete || passed} onClick={() => {
          setChecked(true);
          setResponse(current => ({ ...current, answer: choice }));
        }}>检查答案</Button>
        <Button type="primary" disabled={!passed} onClick={() => setStage(3)}>进入地图选点</Button>
      </Space>
    </section>}
    {stage === 3 && <section>
      <h3>选择两类监测点</h3>
      <p>{complete?'回看已提交的空气和水体监测点。':modelMap?
        '先选点位类型，再点模型上的村落或水域。这里使用公开地理参照，实际应急采样坐标未公开。':
        '先选点位类型，再点击地图。紫色编号对应下方地理参照，重新选点可替换当前位置。'}</p>
      <Space wrap>
        {mediaKeys.map(type => <Button key={type} type={medium === type ? 'primary' : 'default'} disabled={complete}
          onClick={() => { setMedium(type); setMapError(''); }}>{media[type]}点 · {response[type].point ? '已选' : '待选'}</Button>)}
        <Button disabled={!response[medium].point || complete} onClick={() =>
          setResponse(current => ({ ...current, [medium]: { ...current[medium], point: null } }))}>撤销{media[medium]}点</Button>
        {!complete && <Button onClick={() => setModelMap(!modelMap)}>{modelMap ? '切换到地图微调' : '从三维场景选点'}</Button>}
      </Space>
      <p aria-live="polite">空气点 · {coordinates(response.air.point)}　水体点 · {coordinates(response.water.point)}</p>
      {mapError && <Alert type="warning" message={mapError}/>}
      {modelMap && !complete ? <>
        <HarborViewer mode="locate" startAt={110} selected={marked.join(',')} onSelect={key => {
          const ref = references.find(item => item.key === key);
          if (ref) pick(ref.coordinate);
        }} />
        <Space wrap aria-label="地理参照快捷选点">
          {references.map(item => <Button key={item.key} type={marked.includes(item.key) ? 'primary' : 'default'}
            size="small" onClick={() => pick(item.coordinate)}>{item.name}</Button>)}
        </Space>
        <small>影像参照 Esri · Maxar · Earthstar Geographics · GIS User Community。切换到地图可查各点来源。</small>
      </> : <PracticeMap response={response} imagery={imagery} attribution={attribution} onPick={complete ? undefined : pick} chooseMedium={complete ? undefined : medium} />}
      <Button type="primary" disabled={!response.air.point || !response.water.point} onClick={() => setStage(4)}>{complete ? '查看复盘' : '填写复盘'}</Button>
    </section>}
    {stage === 4 && <section>
      <h3>三维勘察与事故还原</h3>
      <HarborSummary value={response.reconstruction} />
      <h3>监测复盘卡</h3>
      <div className={s.notes}>{mediaKeys.map(type => <fieldset key={type}>
        <legend>{media[type]}监测</legend>
        <p>{coordinates(response[type].point)}</p>
        {noteKeys.map(key => <label key={key}>{fields[key]}
          <Input.TextArea rows={2} maxLength={600} readOnly={complete} value={response[type][key]}
            onChange={event => {
              const value = event.target.value;
              setResponse(current => ({ ...current, [type]: { ...current[type], [key]: value } }));
            }} />
        </label>)}
      </fieldset>)}</div>
      <label>还有哪项信息需要核实？
        <Input.TextArea rows={2} maxLength={600} readOnly={complete} value={response.uncertainty}
          onChange={event => setResponse({ ...response, uncertainty: event.target.value })} />
      </label>
      {showMissing && missing.length > 0 && <Alert showIcon type="warning" message="补齐下列内容后再提交"
        description={<ul>{missing.map(item => <li key={item}>{item}</li>)}</ul>}/>}
      {showMissing && missing.length === 0 && !complete && <Alert showIcon type="success" message="填写完整，可以提交" />}
      <Space wrap>
        <Button onClick={() => setStage(3)}>{complete ? '回看地图' : '返回地图补充点位'}</Button>
        {!complete && <Button onClick={() => setShowMissing(true)}>检查填写</Button>}
        {!complete && <Button type="primary" disabled={busy} onClick={() => {
          setShowMissing(true);
          if (!missing.length) void save(true);
        }}>提交教师评阅</Button>}
      </Space>
    </section>}
    {error && <Alert type="error" showIcon message={error} />}
    <footer><span aria-live="polite">{busy ? '正在保存…' : dirty ? '草稿待保存' : complete ? practiceStatusLabels[saved.status] + ' · ' + stamp(saved.submittedAt) : saved.updatedAt ? '草稿已保存' : '填写后自动保存草稿'}</span>
      {error && dirty && <Popconfirm title="返回会放弃本次未保存的修改" okText="返回案例" cancelText="继续填写"
        onConfirm={() => exit.current()}><Button>放弃未保存的修改</Button></Popconfirm>}
      <Button disabled={busy} onClick={async () => {
        if (!dirty || await save()) exit.current();
      }}>{dirty ? '保存并返回' : '返回案例'}</Button>
    </footer>
  </div>;
}

export default function CasePractice({ api, caseId, imagery, attribution, onExit }: {
  api: Api; caseId: number; imagery: string; attribution: string; onExit: () => void;
}) {
  const endpoint = `/ops/cases/${caseId}/practice`;
  const record = useLoad(api, endpoint);
  return <>
    <Loaded state={record}>{(data: PracticeRecord<Response | GuidedResponse>) => data.template.kind==='guided'
      ? <GuidedPractice api={api} endpoint={endpoint} initial={data as PracticeRecord<GuidedResponse>} onExit={onExit}/>
      : <StudentPractice api={api} endpoint={endpoint} initial={data as RecordView} imagery={imagery} attribution={attribution} onExit={onExit} />}</Loaded>
    {(record.loading || record.error) && <Button onClick={onExit}>返回案例</Button>}
  </>;
}
