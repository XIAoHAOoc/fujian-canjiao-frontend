import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Descriptions, Form, InputNumber, Select, Space } from 'antd';
import Script from 'next/script';
import { classroomBasePath } from './classroom-config';
import { useLoad } from './common';
import IsolationQuiz from './isolation-quiz';
import s from '../../styles/local-operations.module.css';
import layout from '../../styles/isolation-lookup.module.css';

const { reference, lookupIsolation, isolationWindSpeeds } = require('../../../local/isolation-reference.cjs');
const { destination } = require('../../../local/models.cjs');
const leakages = [{ value: 1, label: '小型泄漏' }, { value: 2, label: '大型泄漏' }];
const periods = [{ value: 1, label: '日间' }, { value: 2, label: '夜间' }];
const substances = reference.substances.map(item => ({ value: item.name, label: `${item.name} · ${item.number}` }));
const scenarioCount = reference.available + reference.additionalAvailable;
type Coordinate = [number, number];
const defaultCenter: Coordinate = [119.308455, 26.027602];
type Scenario = { substance: string; leakage: number; period: number; windSpeed: number; lon: number; lat: number; direction: number };
type Result = Scenario & { isolation: number; protection: number };

function RangeMap({ api, result, center, picking, onPick, panel, viewport }: {
  api: any; result: Result | null; center: Coordinate; picking: boolean; onPick: (point: Coordinate) => void;
  panel: React.RefObject<HTMLDivElement>;
  viewport: React.RefObject<HTMLDivElement>;
}) {
  const settings = useLoad(api, '/ops/presentation');
  const base = classroomBasePath;
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tileStatus, setTileStatus] = useState<'loading' | 'visible' | 'unavailable'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [mapState, setMapState] = useState<any>(null);
  const tileUrl = settings.data?.mapTileUrl;
  const settingsReady = !!settings.data || !!settings.error;

  useEffect(() => { if ((window as any).maptalks) setReady(true); }, []);
  useEffect(() => {
    if (!ready || !host.current || !settingsReady) return;
    const m = (window as any).maptalks;
    const baseLayer = tileUrl ? new m.TileLayer('imagery', { urlTemplate: tileUrl }) : undefined;
    setTileStatus(baseLayer ? 'loading' : 'unavailable');
    const timer = baseLayer ? window.setTimeout(() => setTileStatus('unavailable'), 12000) : undefined;
    baseLayer?.once('tileload', () => {
      window.clearTimeout(timer);
      setTileStatus('visible');
    });
    const map = new m.Map(host.current, {
      center: defaultCenter, zoom: 15, minZoom: 3, maxZoom: 19, baseLayer, attribution: false,
      scaleControl: { position: { bottom: 54, right: 10 }, containerClass: layout.scale }
    });
    const overlay = new m.VectorLayer('isolation-preview').addTo(map);
    setMapState({ m, map, overlay });
    return () => { window.clearTimeout(timer); map.remove(); };
  }, [ready, tileUrl, settingsReady, attempt]);

  const pickHandler = useRef(onPick);
  pickHandler.current = onPick;
  useEffect(() => {
    if (!mapState || !picking) return;
    const { map } = mapState;
    const click = ({ coordinate }) => {
      const lon = ((coordinate.x % 360 + 540) % 360) - 180;
      if (Math.abs(coordinate.y) > 85) return;
      pickHandler.current([Number(lon.toFixed(6)), Number(coordinate.y.toFixed(6))]);
    };
    map.setCursor('crosshair');
    map.on('click', click);
    return () => { map.off('click', click); map.resetCursor(); };
  }, [mapState, picking]);

  useEffect(() => {
    if (!mapState) return;
    const { m, overlay } = mapState;
    overlay.clear();
    const origin = center;
    new m.Marker(origin, { symbol: { markerType: 'ellipse', markerWidth: 12, markerHeight: 12, markerFill: '#fff', markerLineColor: '#103448', markerLineWidth: 3 } }).addTo(overlay);
    const ranges: [number, string][] = result ? [[result.protection, '#ffc000'], [result.isolation, '#ff6250']] : [];
    for (const [radius, color] of ranges) {
      if (radius > 0) new m.Circle(origin, radius, { symbol: { lineColor: color, lineWidth: 3, polygonFill: color, polygonOpacity: .16 } }).addTo(overlay);
    }
    const outerRadius = result ? Math.max(result.isolation, result.protection) : 0;
    if (result && outerRadius > 0) {
      const target = destination(result.lon, result.lat, outerRadius * .8, result.direction);
      // Keep the endpoint in the origin's longitude world when the preview straddles 180°.
      target[0] = result.lon + ((target[0] - result.lon + 540) % 360) - 180;
      new m.LineString([origin, target], {
        arrowStyle: 'classic', arrowPlacement: 'vertex-last', symbol: { lineColor: '#38e7ff', lineWidth: 4 }
      }).addTo(overlay);
    }
  }, [mapState, center, result]);

  const moveToSource = useCallback((origin: Coordinate, fitRange = false) => {
    const container = host.current;
    if (!mapState || !container?.clientWidth || !container.clientHeight) return;
    const { m, map, overlay } = mapState;
    const bounds = container.getBoundingClientRect();
    const panelBounds = panel.current?.getBoundingClientRect();
    const covered = panelBounds && panelBounds.top < bounds.bottom
      ? Math.max(0, panelBounds.right - bounds.left) : 0;
    const visibleWidth = Math.max(1, container.clientWidth - covered);
    if (fitRange) {
      map.fitExtent(overlay.getExtent(), Math.log2(visibleWidth / container.clientWidth) - 0.4, { animation: false });
    } else map.setCenter(origin);
    if (covered > 0) {
      map.setCenter(map.containerPointToCoordinate(
        new m.Point(visibleWidth / 2, container.clientHeight / 2)
      ));
    }
  }, [mapState, panel]);

  useEffect(() => {
    const container = host.current;
    if (!mapState || !container) return;
    const observer = new ResizeObserver(() => {
      if (container.clientWidth && container.clientHeight) mapState.map.checkSize();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [mapState]);

  useEffect(() => { moveToSource(center); }, [center, moveToSource]);

  const markReady = () => { if ((window as any).maptalks) setReady(true); };
  return <div ref={viewport} className={layout.preview} data-imagery={tileStatus}>
    <Script id="isolation-range-maptalks" src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive"
      onLoad={markReady} onReady={markReady} onError={() => setFailed(true)} />
    <div ref={host} aria-label="隔离疏散范围地图" className={layout.canvas} />
    <div className={layout.mapStatus}>
      {failed ? <Alert type="warning" message="地图组件暂不可用，仍可输入坐标并查看距离。" />
        : tileStatus === 'loading' ? <span role="status">正在加载卫星影像…</span>
        : tileStatus === 'unavailable' ? <Alert type="warning" message="卫星影像暂未加载"
          action={tileUrl && <Button size="small" onClick={() => setAttempt(value => value + 1)}>重载影像</Button>} />
        : picking ? <span role="status">点击卫星图设置泄漏点</span> : null}
      {result && <div className={layout.mapResult}>
        <span><i className={layout.isolationDot} />隔离 {result.isolation} m</span>
        <span><i className={layout.protectionDot} />防护 {result.protection} m</span>
        <button type="button" className={layout.fitButton}
          onClick={() => moveToSource(center, result.isolation > 0 || result.protection > 0)}>适配范围</button>
      </div>}
    </div>
    {settings.data?.mapAttribution && <small className={layout.attribution}>{settings.data.mapAttribution}</small>}
  </div>;
}

export default function IsolationLookup({ api, e, onPractice }: { api: any; e?: any; onPractice: () => void }) {
  const [form] = Form.useForm<Scenario>();
  const substance = Form.useWatch('substance', form) ?? '氯';
  const windSpeeds: number[] = isolationWindSpeeds(substance);
  const [result, setResult] = useState<Result | null>(null);
  const [picking, setPicking] = useState(false);
  const [center, setCenter] = useState<Coordinate>(defaultCenter);
  const [missing, setMissing] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const revealMap = () => {
    const map = viewport.current;
    if (map && panel.current && map.getBoundingClientRect().bottom <= panel.current.getBoundingClientRect().top) {
      map.scrollIntoView({ block: 'start' });
    }
  };
  const coordinate = (point: Coordinate) => {
    form.setFieldsValue({ lon: point[0], lat: point[1] });
    setCenter(point);
    setResult(null);
    setMissing(false);
    setPicking(false);
  };
  const run = (values: Scenario) => {
    const distances = lookupIsolation(values.substance, values.leakage, values.period, values.windSpeed);
    setCenter(current => current[0] === values.lon && current[1] === values.lat ? current : [values.lon, values.lat]);
    setResult(distances ? { ...values, ...distances } : null);
    setMissing(!distances);
    setPicking(false);
    if (distances) revealMap();
  };
  const useEventLocation = Number.isFinite(e?.lon) && Number.isFinite(e?.lat) && Math.abs(e.lat) <= 85;
  const otherPeriod = result && lookupIsolation(result.substance, result.leakage, result.period === 1 ? 2 : 1, result.windSpeed);
  return <div className={layout.workspace}>
    <RangeMap api={api} result={result} center={center} picking={picking} onPick={coordinate} panel={panel} viewport={viewport} />
    {result && <div className={layout.quizDock}>
      <IsolationQuiz key={JSON.stringify(result)} scenario={result} onPractice={onPractice}
        materialNumber={substances.findIndex(item => item.value === result.substance) + 1}
        otherPeriodProtection={otherPeriod?.protection ?? null} />
    </div>}
    <div ref={panel} className={layout.panel}>
      <Card title="选择泄漏情景">
        <Form form={form} layout="vertical" initialValues={{ substance: '氯', leakage: 1, period: 1, windSpeed: reference.windSpeed, lon: defaultCenter[0], lat: defaultCenter[1], direction: 90 }}
          onFinish={run} onValuesChange={(changed, values) => {
            if (changed.substance && !isolationWindSpeeds(values.substance).includes(values.windSpeed)) {
              form.setFieldValue('windSpeed', reference.windSpeed);
            }
            setResult(null);
            setMissing(false);
          }}>
          <Form.Item name="substance" label="物质" rules={[{ required: true }]} extra="输入名称或编号可筛选。同一编号下按原站物质名称分别查询。">
            <Select aria-label="物质" showSearch optionFilterProp="label" options={substances} placeholder="输入物质名称或编号" />
          </Form.Item>
          <div className={s.two}>
            <Form.Item name="leakage" label="泄漏规模" rules={[{ required: true }]}><Select aria-label="泄漏规模" options={leakages} /></Form.Item>
            <Form.Item name="period" label="时段" rules={[{ required: true }]}><Select aria-label="时段" options={periods} /></Form.Item>
            <Form.Item name="lon" label="经度" rules={[{ required: true, type: 'number', min: -180, max: 180 }]}><InputNumber style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="lat" label="纬度" rules={[{ required: true, type: 'number', min: -85, max: 85 }]}><InputNumber style={{ width: '100%' }} /></Form.Item>
          </div>
          <Space wrap style={{ marginBottom: 16 }}>
            <Button aria-pressed={picking} onClick={() => { setPicking(!picking); if (!picking) revealMap(); }}>{picking ? '取消地图选点' : '在地图上选点'}</Button>
            {useEventLocation && <Button onClick={() => coordinate([e.lon, e.lat])}>采用当前事件坐标</Button>}
          </Space>
          <div className={s.two}>
            <Form.Item name="windSpeed" label="风速" rules={[{ required: true }]} extra="仅列已核实的风速。">
              <Select aria-label="风速" options={windSpeeds.map(value => ({ value, label: `${value} m/s` }))} />
            </Form.Item>
            <Form.Item name="direction" label="下风方向（度）" extra="北为 0°，东为 90°。方向只用于绘制箭头。"
              rules={[{ required: true, type: 'number', min: 0, max: 360 }]}><InputNumber style={{ width: '100%' }} /></Form.Item>
          </div>
          <Space wrap>
            <Button type="primary" htmlType="submit">查询距离并绘图</Button>
            <Button onClick={() => { form.resetFields(); setResult(null); setMissing(false); setPicking(false); setCenter(defaultCenter); }}>重置</Button>
          </Space>
        </Form>
        {missing && <Alert style={{ marginTop: 12 }} type="warning" message="原站在该条件下未提供距离，可在方案实训中填写核定依据。" />}
        {result && <Descriptions className={layout.result} size="small" bordered column={1} title={`${result.substance} · ${leakages.find(item => item.value === result.leakage).label} · ${periods.find(item => item.value === result.period).label}`}>
          <Descriptions.Item label="隔离距离">{result.isolation} m</Descriptions.Item>
          <Descriptions.Item label="防护距离">{result.protection} m</Descriptions.Item>
          <Descriptions.Item label="样本来源">{reference.source} · {result.windSpeed} m/s</Descriptions.Item>
        </Descriptions>}
        <p className={layout.legend}>查询时保留当前比例尺，便于对比不同物质。点击地图上的「适配范围」可查看全圈。蓝箭头表示下风方向。</p>
        <details className={layout.reference}>
          <summary>距离数据来源与适用范围</summary>
          原站目录收录 {substances.length} 个物质选项、{scenarioCount.toLocaleString('zh-CN')} 组距离。各物质均提供 {reference.windSpeed} m/s 参考距离，部分物质另有实查风速。参考距离对应未指定容器的条件，现场边界和路线需结合监测、道路和指挥要求核定。
        </details>
      </Card>
    </div>
  </div>;
}
