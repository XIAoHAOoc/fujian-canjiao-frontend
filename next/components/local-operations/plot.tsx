import { Empty } from 'antd';
import s from '../../styles/local-operations.module.css';
export function Plot({ data, xLabel, yLabel, time = false }: any) {
  if (!data?.length) return <Empty description="暂无可绘制的数据" />;
  const minX = Math.min(...data.map(p => p.x)), maxX = Math.max(...data.map(p => p.x)), minY = Math.min(0, ...data.map(p => p.y)), maxY = Math.max(...data.map(p => p.y));
  const x = v => 70 + (v - minX) / (maxX - minX || 1) * 640, y = v => 230 - (v - minY) / (maxY - minY || 1) * 190;
  const tick = v => time ? new Date(v).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : Number(v).toPrecision(4);
  return <svg className={s.plot} viewBox="0 0 760 290" role="img" aria-label={`${xLabel}与${yLabel}曲线`}><line x1="70" y1="230" x2="720" y2="230" stroke="#b8c8d6" /><line x1="70" y1="30" x2="70" y2="230" stroke="#b8c8d6" />{[0, .5, 1].map(t => <g key={t}><line x1="70" x2="720" y1={y(minY + (maxY - minY) * t)} y2={y(minY + (maxY - minY) * t)} stroke="#e0e9f0" /><text x="64" y={y(minY + (maxY - minY) * t) + 4} textAnchor="end" fontSize="11" fill="#62758a">{Number(minY + (maxY - minY) * t).toPrecision(4)}</text></g>)}<polyline fill="none" stroke="#1b7ea6" strokeWidth="2.5" points={data.map(p => `${x(p.x)},${y(p.y)}`).join(' ')} />{data.length < 60 && data.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.y)} r="3.5" fill="#1b7ea6"><title>{tick(p.x)}：{p.y} {yLabel}</title></circle>)}<text x="70" y="250" fontSize="11" fill="#62758a">{tick(minX)}</text><text x="710" y="250" textAnchor="end" fontSize="11" fill="#62758a">{tick(maxX)}</text><text x="390" y="278" textAnchor="middle" fontSize="12" fill="#314f66">{xLabel}</text><text x="14" y="18" fontSize="12" fill="#314f66">{yLabel}</text></svg>;
}
