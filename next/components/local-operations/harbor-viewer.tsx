import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { CaretRightOutlined, PauseOutlined, ReloadOutlined, ZoomInOutlined, ZoomOutOutlined, AimOutlined,
  FullscreenOutlined, FullscreenExitOutlined } from '@ant-design/icons';
import { classroomBasePath } from './classroom-config';
import timeline from '../../../local/harbor-timeline.json';
import s from '../../styles/harbor-viewer.module.css';

const channel = 'qg-harbor-v2';
const root = classroomBasePath + '/jiao-xue/harbor/';
export const harborFilm = classroomBasePath + '/jiao-xue/films/quangang-1104.mp4?v=' + timeline.version;
export const stamp = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
export const chapterAt = (t: number) => timeline.chapters.reduce((i, chapter, index) => t >= chapter.time ? index : i, 0);
type Comparison = 'both' | 'tide' | 'cargo';
type Mode = 'explore' | 'survey' | 'order' | 'locate';
export type HarborHandle = { go: (time: number, camera?: string) => void; read: () => number };
type Props = {
  mode?: Mode; startAt?: number; selected?: string; onSelect?: (part: string) => void;
  onTime?: (time: number) => void; onFrame?: (time: number) => void;
};
const componentKeys = ['shore', 'hose', 'ship', 'valve'];
// Replay the same evidence as the film. These intervals never operate live equipment.
const { observations } = timeline;
type Observation = keyof typeof observations;
const focus: Record<string, string> = {
  pier: '泊位与岸上罐区之间由引桥和管廊连接。',
  yard: '岸上罐区经管廊向装船泊位输送物料。',
  bridge: '沿引桥找到通往码头的装船管线。标出的走向为教学示意。',
  tanks: '储罐、围堰和输送管线构成岸上作业区。点输送管廊，沿线查看装船泊位。',
  pump: '19:12 启动装船泵。次日 01:13 发现泄漏并停泵关阀。泵组构造和位置为示意。',
  gauge: '指针仅表示运行状态变化，不显示现场压力或流量读数。',
  vessel: '油轮靠泊后，船岸通过软管连接。',
  crane: '吊机故障，作业人员人工拖拽并系固软管。',
  ropes: '绳索将软管两端固定，限制其随船下移的余量。',
  shore: '岸侧接头固定在码头上，作为比较高度的参照。',
  ship: '船侧接头随船体升降。船舶吃水加深时，甲板相对水面降低。',
  hose: '对照管身与法兰，寻找喷流的起点。',
  valve: '发现后停泵关阀，实际停止外泄还有一段间隔。',
  report: '作业人员在 01:13 发现泄漏。',
  fish: '养殖渔排是受影响的水域，油膜形态为示意。',
  village: 'XC 村为地理参照，未标定实际采样坐标。',
  south: 'SX 村为地理参照，未标定实际采样坐标。',
  west: 'FQ 村为地理参照，未标定实际采样坐标。',
  pad: '吸油毡用于回收残余油污，后续还需处置清污废物。',
  waste: '清污废物包含废围油栏与吸油毡，须和泄漏量分开记录。',
};
const cameras = [
  ['auto', '跟随时间'], ['bay', '港区俯瞰'], ['yard', '岸上罐区'], ['pump', '装船泵组'], ['bridge', '引桥管线'],
  ['ship', '装船泊位'], ['crane', '码头吊机'],
  ['side', '船岸对照'], ['haul', '人工系固'], ['tie', '接头特写'], ['connection', '软管全景'], ['leak', '管壁近景'],
  ['flow', '船岸水面'], ['watch', '作业人员'], ['valve', '岸侧阀组'], ['spill', '海面俯瞰'],
  ['farm', '养殖渔排'], ['villages', '村落参照'], ['village', 'XC 村'], ['south', 'SX 村'], ['west', 'FQ 村'],
  ['recovery', '现场清污'], ['truck', '废物转运'],
];
function visibleAt(view: string, t: number) {
  if (view === 'haul') return t >= 21 && t < 23.8;
  if (view === 'watch') return t >= 61.64 && t < 68;
  if (view === 'recovery') return t >= 123 && t < 155;
  if (view === 'truck') return t >= 122 && t < 156;
  return t >= 17 || !['side','tie','connection','leak','flow'].includes(view);
}
function eventClock(t: number) {
  if (t < 8) return '港区全景';
  if (t < 17) return '11 月 3 日  16:00 许';
  if (t < 26) return '11 月 3 日  18:30 左右';
  if (t < 32) return '11 月 3 日  19:12';
  if (t < 56.84) return '11 月 4 日  凌晨';
  if (t < 61.64) return '11 月 4 日  00:58 许';
  if (t < 63) return '约 15 分钟后';
  if (t < 72.32) return '11 月 4 日  01:13';
  if (t < 86) return '11 月 4 日  01:21';
  return t < 114 ? '11 月 4 日' : t < 128 ? '空气监测' : t < 136 ? '11 月 5 日起' :
    t < 156 ? '清污期间' : t < 160 ? '11 月 14 日' : '11 月 27 日';
}

/** The locally hosted iframe only receives the current scene and camera. It never
 * receives the classroom user, notes, API or authentication data. */
const HarborViewer = forwardRef<HarborHandle, Props>(function HarborViewer({
  mode = 'explore', startAt = 6, selected, onSelect, onTime, onFrame,
}, ref) {
  const explore = mode === 'explore', survey = mode === 'survey', locate = mode === 'locate';
  const min = explore ? 0 : survey ? 29 : 53, max = explore ? timeline.duration - .04 : survey ? 75.96 : 85.96;
  const home = locate ? 'villages' : survey ? 'side' : 'auto';
  const panel = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const movie = useRef<HTMLVideoElement>(null);
  const [t, setTime] = useState(startAt);
  const [camera, setCamera] = useState(home);
  const [comparison, setComparison] = useState<Comparison>('both');
  const [labels, setLabels] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [segment, setSegment] = useState<Observation | null>(null);
  const [observed, setObserved] = useState<Partial<Record<Observation, boolean>>>({});
  const [prediction, setPrediction] = useState<'ended' | 'ongoing' | null>(null);
  const until = segment ? observations[segment].end : max;
  const [fullscreen, setFullscreen] = useState(false);
  const [expandable, setExpandable] = useState(false);
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [detail, setDetail] = useState('');
  const [reload, setReload] = useState(0);
  const scene = useRef({ t, camera, labels, comparison, mode, selected });
  scene.current = { t, camera, labels, comparison, mode, selected };
  const selectHandler = useRef(onSelect);
  selectHandler.current = onSelect;
  const send = (type: string, data: object = {}) =>
    frame.current?.contentWindow?.postMessage({ channel, type, ...data }, location.origin);
  useEffect(() => {
    setExpandable(Boolean(document.fullscreenEnabled && panel.current?.requestFullscreen));
    const sync = () => setFullscreen(document.fullscreenElement === panel.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  async function expand() {
    try {
      if (document.fullscreenElement === panel.current) await document.exitFullscreen();
      else await panel.current?.requestFullscreen();
    } catch {
      setDetail('浏览器暂时无法切换全屏，可继续在窗口内勘察。');
    }
  }
  function go(time: number, view = home) {
    const pos = Math.max(min, Math.min(max, time));
    setSegment(null);
    setPlaying(false); setComparison('both'); setDetail(''); setCamera(view); setTime(pos);
    send('reset');
    if (movie.current) movie.current.currentTime = pos;
  }
  function observe(key: Observation) {
    go(observations[key].begin, 'auto');
    setSegment(key);
    setPlaying(true);
  }
  function stopAtEnd() {
    if (segment) setObserved(previous => ({ ...previous, [segment]: true }));
    setSegment(null);
    setPlaying(false);
  }
  useImperativeHandle(ref, () => ({ go, read: () => scene.current.t }));
  function useFilm() {
    setPlaying(false); setFallback(true); setReady(false); setDetail('');
  }
  useEffect(() => {
    if (fallback) return;
    const timeout = window.setTimeout(useFilm, 60000);
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== location.origin ||
          event.data?.channel !== channel) return;
      const { type, key, target } = event.data;
      if (type === 'init') send('state', scene.current);
      if (type === 'ready') { window.clearTimeout(timeout); setReady(true); }
      if (type === 'fallback') useFilm();
      if (type === 'marker') {
        setPlaying(false);
        if (survey && componentKeys.includes(key)) selectHandler.current?.(key);
        if (locate && typeof key === 'string') selectHandler.current?.(key);
        if (explore && Object.prototype.hasOwnProperty.call(focus, key)) {
          setDetail(focus[key]);
          if (cameras.some(([name]) => name === target) && visibleAt(target, scene.current.t)) {
            setCamera(target); send('reset');
          }
        }
      }
    };
    window.addEventListener('message', receive);
    send('state', scene.current);
    return () => { window.clearTimeout(timeout); window.removeEventListener('message', receive); };
  }, [fallback, reload, mode]);
  useEffect(() => {
    if (!fallback) send('state', scene.current);
  }, [t, camera, labels, comparison, selected, ready, mode, fallback]);
  useEffect(() => { onTime?.(t); }, [t, onTime]);
  useEffect(() => {
    if (!playing) return;
    let id: number;
    let last = performance.now();
    const animate = (now: number) => {
      const elapsed = now - last;
      if (elapsed >= 39) {
        last = now;
        const next = Math.min(until, scene.current.t + Math.min(.18, elapsed / 1000) * speed);
        setTime(next);
        if (next >= until) { stopAtEnd(); return; }
      }
      id = requestAnimationFrame(animate);
    };
    if (!fallback) id = requestAnimationFrame(animate);
    else if (movie.current) {
      movie.current.playbackRate = speed;
      void movie.current.play().catch(err => { if (err.name !== 'AbortError') setPlaying(false); });
    }
    return () => { cancelAnimationFrame(id); movie.current?.pause(); };
  }, [playing, fallback, until, speed, segment]);
  function toggle() {
    if (playing) { setPlaying(false); return; }
    if (t >= max) go(min);
    setDetail(''); setComparison('both');
    setCamera('auto');
    send('reset');
    if (movie.current) movie.current.currentTime = t >= max ? min : t;
    setPlaying(true);
  }
  const compare = (kind: Comparison) => { go(50, 'side'); setLabels(true); setComparison(kind); };
  const disabled = !ready && !fallback;
  const lesson = t >= 29 && t <= 52;
  const plate = camera === 'side' && t === 30 ? 'initial' : t === 50 && camera === 'side' ? comparison : '';
  const isPhoto = fallback && Boolean(plate);
  const compareText = plate === 'initial' ? '初始' : comparison === 'tide' ? '仅退潮' :
    comparison === 'cargo' ? '仅装货' : plate === 'both' ? '共同作用' : '';
  const active = chapterAt(t);
  return <div ref={panel} className={s.viewer} data-harbor={mode}>
    <div className={s.viewport} data-ready={ready ? 'true' : fallback ? 'film' : 'loading'}>
      {!fallback ? <iframe key={reload} ref={frame} title="XC码头三维现场" onError={useFilm}
        src={root + 'index.html?v=' + timeline.version} onLoad={() => send('state', scene.current)} /> :
        <>
          <video ref={movie} muted playsInline preload="metadata" aria-label="三维分镜备选" src={harborFilm}
            style={{ visibility: isPhoto ? 'hidden' : 'visible' }}
            onLoadedMetadata={event => { event.currentTarget.currentTime = scene.current.t; }}
            onTimeUpdate={event => {
              if (!playing) return;
              const time = event.currentTarget.currentTime;
              if (event.currentTarget.seeking) return;
              setTime(Math.min(time, until));
              if (time >= until) {
                event.currentTarget.pause();
                event.currentTarget.currentTime = until;
                stopAtEnd();
              }
            }} onEnded={() => setPlaying(false)} onError={() => setMediaError(true)} />
          {isPhoto && <img src={root + 'comparison-' + plate + '.jpg?v=' + timeline.version} alt={compareText + '的船岸对照'}
            onError={() => { setComparison('both'); setCamera('auto'); }} />}
          {mediaError && !isPhoto && <div className={s.loading}>分镜加载失败，可重试三维或按题目文字继续。</div>}
        </>}
      {disabled && <div className={s.loading} role="status"><i />正在加载港区三维模型…</div>}
      {(ready || isPhoto) && <div className={s.corner}>{locate ? '地理参照' : compareText ? '对照实验 · ' + compareText : eventClock(t)}</div>}
      {ready && t >= 76 && t < 86 && <div className={s.evidence}>
        <span>调查核定泄漏量</span><strong>69.1 吨</strong><small>初报 6.97 吨有误</small>
      </div>}
      {(ready || fallback) && <div className={s.tools}>
        {ready && <>
        <button type="button" aria-label="放大三维模型" title="放大" onClick={() => send('zoom', { in: true })}><ZoomInOutlined /></button>
        <button type="button" aria-label="缩小三维模型" title="缩小" onClick={() => send('zoom', { in: false })}><ZoomOutOutlined /></button>
        <button type="button" aria-label="复位视角" title="复位视角" onClick={() => send('reset')}><AimOutlined /></button>
        </>}
        {expandable && <button type="button" onClick={expand} aria-label={fullscreen ? '退出全屏' : '全屏勘察'}
          title={fullscreen ? '退出全屏' : '全屏勘察'}>{fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}</button>}
      </div>}
    </div>
    {!locate && <div className={s.transport}>
      <button type="button" onClick={toggle} disabled={disabled || mediaError}
        aria-label={playing ? '暂停三维推演' : '播放三维推演'}>
        {playing ? <PauseOutlined /> : <CaretRightOutlined />}{playing ? '暂停' : '推演'}</button>
      <span className={s.clock}>{stamp(t)}</span>
      <input type="range" min={min} max={max} step={.04} value={t} aria-label="事故推演时间轴"
        aria-valuetext={stamp(t) + '，' + eventClock(t)} onChange={event => {
          const time = Number(event.target.value);
          setTime(time); setPlaying(false); setSegment(null); setDetail('');
          if (time < 29 || time > 52 || fallback) setComparison('both');
          if (movie.current) movie.current.currentTime = time;
          if (!visibleAt(camera, time)) setCamera('auto');
        }} />
      <span className={s.clock}>{stamp(Math.round(max))}</span>
      <select value={speed} aria-label="推演速度" className={s.speed} title="推演速度"
        onChange={event => setSpeed(Number(event.target.value))}>
        {[.25,.5,1,2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
      </select>
      {fullscreen && explore && <select value={active} aria-label="全屏章节"
        onChange={event => go(timeline.chapters[Number(event.target.value)].focus)}>
        {timeline.chapters.map(({ label }, i) => <option key={label} value={i}>{label}</option>)}
      </select>}
      {!fallback && <select value={camera} aria-label="选择三维机位" onChange={event => {
        setCamera(event.target.value); setDetail(''); setSegment(null); setPlaying(false); send('reset');
      }}>
        {cameras.filter(([key]) => (explore || ['auto','side','tie','connection','leak','flow','watch','pump','valve'].includes(key)) &&
          visibleAt(key, t))
          .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>}
      {!fallback && mode !== 'order' && <button type="button" aria-pressed={labels}
        onClick={() => setLabels(!labels)}>标注</button>}
    </div>}
    {(survey || explore && lesson) && <div className={s.experiment} aria-label="船岸受力对照实验">
      <span>受力对照</span>
      <button type="button" onClick={() => go(30,'side')} aria-pressed={t === 30}>初始</button>
      {(['tide','cargo','both'] as const).map((kind, i) => <button type="button" key={kind}
        onClick={() => compare(kind)} aria-pressed={t === 50 && comparison === kind}>
        {['仅退潮','仅装货','共同作用'][i]}</button>)}
      {survey && <button type="button" onClick={() => { go(58.56); setLabels(true); }} aria-pressed={t === 58.56}>查看外泄</button>}
    </div>}
    {mode === 'order' && <div className={s.observation} role="group" aria-label="处置观察练习">
      <div>
        <b>处置观察</b>
        {(['pump','valve'] as const).map(key => <button key={key} type="button" aria-pressed={segment === key}
          disabled={disabled || mediaError} onClick={() => observe(key)}>
          {observed[key] && <span aria-hidden="true">✓ </span>}{observations[key].label}</button>)}
        {prediction && <button type="button" disabled={disabled || mediaError} onClick={() => observe('residual')}>{observations.residual.label}</button>}
      </div>
      {segment ? <span role="status">{observations[segment].cue}{!playing && ' 已暂停，点推演继续。'}</span> :
        !observed.pump || !observed.valve ? <span>分别回看两处设备，再判断外泄状态。</span> :
        prediction && observed.residual ? <div role="status">
          <span>{prediction === 'ongoing' ? '判断正确。' : '再看水面，液流仍在减弱。'}01:13 发现并处置，约 8 分钟后才停止外泄。</span>
          <button type="button" onClick={() => { setObserved({}); setPrediction(null); go(63.72); }}>重新观察</button>
        </div> :
        <div><span>停泵关阀后，外泄立刻停止了吗？</span>
          <button type="button" disabled={disabled || mediaError} onClick={() => { setPrediction('ended'); observe('residual'); }}>立刻停止</button>
          <button type="button" disabled={disabled || mediaError} onClick={() => { setPrediction('ongoing'); observe('residual'); }}>仍有余流</button>
        </div>}
    </div>}
    <div className={s.help}>
      <span>{locate ? (fallback ? '当前使用分镜，请点下方地理参照或切换到地图选点。' : '点击模型中的地理参照选点，可在地图上继续调整。') : fallback ? (isPhoto ? '虚线为初始管形，箭头表示船端下移。' : '分镜模式 · 可拖动时间轴查看同一段演示') :
        detail || (lesson && comparison !== 'both' ? '单因素对照仅说明管形变化，不预测是否破裂。' :
          fullscreen && explore ? timeline.chapters[active].note :
          '拖动旋转，滚轮或双指缩放。' + (mode === 'order' ? '拖动时间轴查看处置先后。' : survey ? '点字母选择部件。' : '点击标注查看线索。'))}</span>
      {!fallback ? <button type="button" onClick={useFilm}>改看分镜</button> :
        <button type="button" onClick={() => { setMediaError(false);setFallback(false);setReload(v => v + 1); }}><ReloadOutlined /> 重试三维</button>}
      {onFrame && <button type="button" onClick={() => onFrame(t)}>从此处看视频</button>}
    </div>
  </div>;
});

export default HarborViewer;
