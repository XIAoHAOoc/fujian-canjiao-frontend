import { useEffect, useMemo, useState } from 'react';

const { layoutDistance, maxLineVertices } = require('../../../local/monitoring-layout.cjs');
type Point = [number, number];
export type MapShape = 'Point' | 'LineString' | 'Polygon' | 'Circle';
type Tool = 'distance' | 'area' | 'route' | 'annotation';
type Sketch = { tool: Tool; shape: MapShape; points: Point[]; finished: boolean };

const minimum: Record<MapShape, number> = { Point: 1, LineString: 2, Polygon: 3, Circle: 2 };
const pointLimit = { Point: 1, LineString: maxLineVertices, Polygon: maxLineVertices, Circle: 2 };
const metresBetween = ([lon, lat]: Point, [endLon, endLat]: Point) =>
  layoutDistance({ lon, lat }, { lon: endLon, lat: endLat });
const displayNumber = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });

export function useMapDrawing(mapRef: React.RefObject<any>, layers: React.RefObject<any>, mapRevision: number, scope: string) {
  const [sketch, setSketch] = useState<Sketch | null>(null);
  const [error, setError] = useState('');
  const drawing = !!sketch && !sketch.finished;
  const clear = () => { setSketch(null); setError(''); };
  const start = (tool: Tool, shape: MapShape) => {
    setSketch({ tool, shape, points: [], finished: false });
    setError('');
  };
  const undo = () => {
    setSketch(current => current && { ...current, points: current.points.slice(0, -1) });
    setError('');
  };

  useEffect(() => { setSketch(null); setError(''); }, [scope]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !drawing) return;
    const click = ({ coordinate }) => {
      if (!coordinate) return;
      const point: Point = [coordinate.x, coordinate.y];
      if (!point.every(Number.isFinite) || Math.abs(point[0]) > 180 || Math.abs(point[1]) > 85) return;
      setError('');
      setSketch(current => {
        if (!current || current.finished || current.points.length >= pointLimit[current.shape]) return current;
        if (current.points.some(vertex => metresBetween(vertex, point) < .1)) return current;
        return { ...current, points: [...current.points, point] };
      });
    };
    map.setCursor('crosshair');
    map.on('click', click);
    return () => { map.off('click', click); map.resetCursor(); };
  }, [drawing, mapRevision, mapRef]);

  const result = useMemo(() => {
    if (!sketch?.points.length || !mapRevision) return null;
    const { points, shape, tool } = sketch;
    const m = (window as any).maptalks;
    const color = tool === 'distance' || tool === 'area' ? '#ffe478' : '#38e7ff';
    const vertexSymbol = { markerType: 'ellipse', markerFill: color, markerLineColor: '#122a36', markerLineWidth: 2, markerWidth: 11, markerHeight: 11 };
    const shapeStyle = { interactive: false, symbol: { lineColor: color, lineWidth: 4, polygonFill: color, polygonOpacity: .22 } };
    const radius = shape === 'Circle' && points.length === 2 ? metresBetween(points[0], points[1]) : 0;
    const geometry = shape === 'Point'
      ? new m.Marker(points[0], { interactive: false, symbol: { ...vertexSymbol, markerWidth: 16, markerHeight: 16 } })
      : radius ? new m.Circle(points[0], radius, shapeStyle)
      : shape === 'Polygon' && points.length >= 3 ? new m.Polygon(points, shapeStyle)
      : points.length >= 2 ? new m.LineString(points, shapeStyle) : null;
    const area = shape === 'Polygon' && points.length >= 3 ? geometry.getArea() : 0;
    const length = shape === 'LineString' && geometry ? geometry.getLength() : 0;
    const readout = radius ? `半径 ${displayNumber.format(radius)} m`
      : area ? `面积 ${displayNumber.format(area >= 1e6 ? area / 1e6 : area)} ${area >= 1e6 ? 'km²' : 'm²'}`
      : length ? `长度 ${displayNumber.format(length >= 1000 ? length / 1000 : length)} ${length >= 1000 ? 'km' : 'm'}` : '';
    const vertices = shape === 'Point' ? [] : points.map((point, index) => new m.Marker(point, {
      interactive: false,
      symbol: { ...vertexSymbol, textName: String(index + 1), textFill: '#fff', textHaloFill: '#122a36', textHaloRadius: 2, textDy: -14, textSize: 13 },
    }));
    return { geometry, vertices, area, radius, readout };
  }, [sketch, mapRevision]);

  useEffect(() => {
    const layer = layers.current.draft;
    if (!layer) return;
    layer.clear();
    if (result?.geometry) result.geometry.addTo(layer);
    if (result?.vertices.length) layer.addGeometry(result.vertices);
  }, [layers, mapRevision, result]);

  const finish = () => {
    if (!sketch || !result || sketch.points.length < minimum[sketch.shape]) return;
    if (sketch.shape === 'Polygon' && !(result.area > 0)) {
      setError('所选点未围成有效区域，请撤销后重新选点。');
      return;
    }
    if (sketch.shape === 'Circle' && (result.radius < 1 || result.radius > 100000)) {
      setError('半径须在 1 米至 100 公里之间，请撤销后重新选择圆边。');
      return;
    }
    setSketch({ ...sketch, finished: true });
  };
  const saveable = sketch?.finished && (sketch.tool === 'route' || sketch.tool === 'annotation');
  const payload = saveable && result
    ? sketch.shape === 'Circle'
      ? { circle: { lon: sketch.points[0][0], lat: sketch.points[0][1], radius: result.radius } }
      : { geometry: result.geometry.toGeoJSON().geometry }
    : null;
  return {
    sketch, drawing, error, payload, start, clear, undo, finish,
    readout: result?.readout,
    minimum: sketch ? minimum[sketch.shape] : 0,
    limit: sketch ? pointLimit[sketch.shape] : 0,
  };
}
