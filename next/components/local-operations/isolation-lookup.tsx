import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Descriptions, Form, InputNumber, Select, Space } from 'antd';
import Script from 'next/script';
import { classroomBasePath } from './classroom-config';
import { useLoad } from './common';
import s from '../../styles/local-operations.module.css';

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

function RangeMap({ api, result, center, picking, onPick }: {
  api: any; result: Result | null; center: Coordinate; picking: boolean; onPick: (point: Coordinate) => void;
}) {
  const settings = useLoad(api, '/ops/presentation');
  const base = classroomBasePath;
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mapState, setMapState] = useState<any>(null);
  const tileUrl = settings.data?.mapTileUrl;
  const settingsReady = !!settings.data || !!settings.error;

  useEffect(() => { if ((window as any).maptalks) setReady(true); }, []);
  useEffect(() => {
    if (!ready || !host.current || !settingsReady) return;
    const m = (window as any).maptalks;
    const baseLayer = tileUrl ? new m.TileLayer('imagery', { urlTemplate: tileUrl }) : undefined;
    const map = new m.Map(host.current, { center: [119.30845466, 26.02760201], zoom: 15, baseLayer, attribution: false });
    const overlay = new m.VectorLayer('isolation-preview').addTo(map);
    const observer = new ResizeObserver(() => map.checkSize());
    observer.observe(host.current);
    setMapState({ m, map, overlay });
    return () => { observer.disconnect(); map.remove(); };
  }, [ready, tileUrl, settingsReady]);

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
    const { m, map, overlay } = mapState;
    overlay.clear();
    const origin = result ? [result.lon, result.lat] : center;
    new m.Marker(origin, { symbol: { markerType: 'ellipse', markerWidth: 12, markerHeight: 12, markerFill: '#fff', markerLineColor: '#103448', markerLineWidth: 3 } }).addTo(overlay);
    if (!result) { map.setCenter(origin); return; }
    const ranges: [number, string][] = [[result.protection, '#ffc000'], [result.isolation, '#ff6250']];
    for (const [radius, color] of ranges) {
      if (radius > 0) new m.Circle(origin, radius, { symbol: { lineColor: color, lineWidth: 3, polygonFill: color, polygonOpacity: .16 } }).addTo(overlay);
    }
    const outerRadius = Math.max(result.isolation, result.protection);
    if (!outerRadius) { map.setCenter(origin); return; }
    const target = destination(result.lon, result.lat, outerRadius * .8, result.direction);
    // Keep the endpoint in the origin's longitude world when the preview straddles 180°.
    target[0] = result.lon + ((target[0] - result.lon + 540) % 360) - 180;
    new m.LineString([origin, target], {
      arrowStyle: 'classic', arrowPlacement: 'vertex-last', symbol: { lineColor: '#38e7ff', lineWidth: 4 }
    }).addTo(overlay);
    map.fitExtent(overlay.getExtent(), 0, { animation: false });
  }, [mapState, center, result]);

  return <>
    <Script src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive" onReady={() => setReady(true)} onError={() => setFailed(true)} />
    {failed && <Alert type="warning" message="地图组件暂不可用，仍可输入坐标并查看距离。" />}
    <div ref={host} aria-label="隔离疏散范围地图" style={{ height: 365, background: '#234751', borderRadius: 6 }} />
  </>;
}

export default function IsolationLookup({ api, e }: { api: any; e?: any }) {
  const [form] = Form.useForm<Scenario>();
  const substance = Form.useWatch('substance', form) ?? '氯';
  const windSpeeds: number[] = isolationWindSpeeds(substance);
  const [result, setResult] = useState<Result | null>(null);
  const [picking, setPicking] = useState(false);
  const [center, setCenter] = useState<Coordinate>(defaultCenter);
  const [missing, setMissing] = useState(false);
  const coordinate = (point: Coordinate) => {
    form.setFieldsValue({ lon: point[0], lat: point[1] });
    setCenter(point);
    setResult(null);
    setMissing(false);
    setPicking(false);
  };
  const run = (values: Scenario) => {
    const distances = lookupIsolation(values.substance, values.leakage, values.period, values.windSpeed);
    setResult(distances ? { ...values, ...distances } : null);
    setMissing(!distances);
    setPicking(false);
  };
  const useEventLocation = Number.isFinite(e?.lon) && Number.isFinite(e?.lat) && Math.abs(e.lat) <= 85;
  return <div className={s.stack}>
    <Alert showIcon type="info" message={`原站物质目录 · ${substances.length} 个选项、${scenarioCount.toLocaleString('zh-CN')} 组距离`}
      description={`各物质均提供风速 ${reference.windSpeed} m/s 的原站距离。氯、无水氨、二氧化硫、硫化氢另有实查风速。所有结果对应未指定容器的条件，实际事件的距离须由专业人员核定。`} />
    <div className={s.two}>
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
            <Button aria-pressed={picking} onClick={() => setPicking(active => !active)}>{picking ? '取消地图选点' : '在地图上选点'}</Button>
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
      </Card>
      <Card title="地图与距离">
        {result && <Descriptions style={{ marginBottom: 14 }} size="small" bordered column={1} title={`${result.substance} · ${leakages.find(item => item.value === result.leakage).label} · ${periods.find(item => item.value === result.period).label}`}>
          <Descriptions.Item label="隔离距离">{result.isolation} m</Descriptions.Item>
          <Descriptions.Item label="防护距离">{result.protection} m</Descriptions.Item>
          <Descriptions.Item label="样本来源">{reference.source} · {result.windSpeed} m/s</Descriptions.Item>
        </Descriptions>}
        {picking && <p role="status">点击地图设置泄漏点，也可直接填写经纬度。</p>}
        <RangeMap api={api} result={result} center={center} picking={picking} onPick={coordinate} />
        <p style={{ marginTop: 12 }}>红圈为隔离距离，黄圈为防护距离，蓝箭头为下风方向。</p>
      </Card>
    </div>
  </div>;
}
