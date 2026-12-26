import { useCallback, useRef, useState } from 'react';
import { Alert, Button, Modal } from 'antd';
import { BlockOutlined, PlayCircleOutlined } from '@ant-design/icons';
import timeline from '../../../local/harbor-timeline.json';
import { classroomBasePath } from './classroom-config';
import HarborViewer, { HarborHandle, stamp, chapterAt } from './harbor-viewer';
import s from '../../styles/case-film.module.css';

type Props = { src: string; title: string; initialModel?: boolean; onClose: () => void; onPractice?: () => void };
const { chapters } = timeline;

export default function CaseFilm({ src, title, initialModel = false, onClose, onPractice }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const viewer = useRef<HarborHandle>(null);
  const position = useRef(initialModel ? chapters[0].focus : 0);
  const [active, setActive] = useState(0);
  const [model, setModel] = useState(initialModel);
  const [failed, setFailed] = useState(false);
  const record = useCallback((time: number) => {
    position.current = time;
    setActive(chapterAt(time));
  }, []);
  function watch(t: number) {
    record(Math.max(0, Math.min(timeline.duration - .1, t)));
    setModel(false); setFailed(false);
    const el = video.current;
    if (!el) return;
    el.currentTime = position.current;
    void el.play().catch(() => { if (el.error) setFailed(true); });
  }
  function inspect() {
    video.current?.pause();
    record(Math.min(timeline.duration - .04, video.current?.currentTime ?? chapters[active].focus));
    setModel(true);
  }
  return <Modal open title={<span className={s.heading}>{title}</span>} width={1150} footer={null} onCancel={onClose} centered>
    <div className={s.film}>
      <div className={s.toolbar}>
        <div role="group" aria-label="演示模式">
          <button type="button" aria-pressed={!model} onClick={() => { if (model) watch(viewer.current?.read() ?? position.current); }}>
            <PlayCircleOutlined /> 视频演示</button>
          <button type="button" aria-pressed={model} onClick={() => !model && inspect()}>
            <BlockOutlined /> 三维勘察</button>
        </div>
        <span>三维教学复原 · 2 分 50 秒</span>
        {onPractice && <Button size="small" onClick={onPractice}>进入自主实训</Button>}
      </div>
      {model ? <HarborViewer ref={viewer} startAt={position.current} onFrame={watch} onTime={record} /> :
        <video className={s.player} aria-label="QG区案例视频演示" controls autoPlay playsInline ref={video} src={src}
          onLoadedMetadata={e => { if (position.current) e.currentTarget.currentTime = position.current; }}
          onError={() => setFailed(true)} onTimeUpdate={e => record(e.currentTarget.currentTime)} />}
      {!model && failed && <Alert type="error" showIcon message="视频暂时无法播放"
        description="可切换到三维勘察，或在新标签页中打开影片。"
        action={<Button onClick={() => { setFailed(false); video.current?.load(); }}>重试</Button>} />}
      <nav className={s.chapters} aria-label="视频章节">
        {chapters.map(({ time, label, focus }, i) => <button key={time} type="button"
          aria-current={active === i ? 'true' : undefined} onClick={() => model ? viewer.current?.go(focus) : watch(time)}>
          <small>{stamp(time)}</small>{label}
        </button>)}
      </nav>
      <p className={s.note}><strong>观察要点</strong>{chapters[active].note}</p>
      <div className={s.sources}>
        <details>
          <summary>资料依据与模型说明</summary>
          <p>依据公开通报和港区影像复原。地名已缩写。高度、尺寸、作业人员、机位和油膜路径均为示意，不能作为现场测绘或污染预测。视频和勘察不计入自学已读。</p>
          <p>影像参照 Esri · Maxar · Earthstar Geographics · GIS User Community。原文含实际地名。</p>
          {timeline.sources.map(({ href, label }) => <a key={href} target="_blank" rel="noreferrer" href={href}>{label}</a>)}
        </details>
        <div className={s.materials}>
          <a href={classroomBasePath + '/classroom/worksheets/xc-harbor.html'} target="_blank"
            rel="noreferrer" onClick={() => video.current?.pause()}>实训观察单</a>
          <a href={src.replace('.mp4', '.zh.vtt')} download="XC码头三维复原.zh.vtt">下载字幕</a>
          <a href={src} target="_blank" rel="noreferrer" onClick={() => video.current?.pause()}>在新标签页播放</a>
        </div>
      </div>
    </div>
  </Modal>;
}
