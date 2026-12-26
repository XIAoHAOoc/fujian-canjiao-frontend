import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { classroomBasePath } from './classroom-config';
import { useLoad } from './common';
export default function OriginalMapBackdrop({ api }: any) {
  const host = useRef<HTMLDivElement>(null), [ready, setReady] = useState(false), [unavailable, setUnavailable] = useState(false);
  const settings = useLoad(api, '/ops/presentation'), base = classroomBasePath;
  useEffect(() => { if ((window as any).maptalks) setReady(true); }, []);
  useEffect(() => {
    if (!ready || !settings.data || !host.current) return;
    if (!settings.data.mapTileUrl) { setUnavailable(true); return; }
    const m = (window as any).maptalks;
    const layer = new m.TileLayer('original-imagery', { urlTemplate: settings.data.mapTileUrl, attribution: false });
    const map = new m.Map(host.current, { center: [119.30845466, 26.02760201], zoom: 16, minZoom: 8, maxZoom: 18, baseLayer: layer, attribution: false });
    let loaded = false; layer.on('tileload', () => { loaded = true; setUnavailable(false); });
    const timer = setTimeout(() => { if (!loaded) setUnavailable(true); }, 15000), observer = new ResizeObserver(() => map.checkSize());
    observer.observe(host.current);
    return () => { clearTimeout(timer); observer.disconnect(); map.remove(); };
  }, [ready, settings.data]);
  const markReady = () => { if ((window as any).maptalks) setReady(true); };
  return <><Script id="original-backdrop-maptalks" src={`${base}/vendors/maptalks/maptalks.min.js`} strategy="afterInteractive"
    onLoad={markReady} onReady={markReady} onError={() => setUnavailable(true)} /><div ref={host} style={{ position: 'absolute', inset: 0 }} aria-label="原版业务卫星底图" />{(unavailable || settings.error) && <span style={{ position: 'absolute', bottom: 5, right: 12, zIndex: 3, pointerEvents: 'none', background: '#102a36dd', color: '#d3edf3', padding: '3px 8px', fontSize: 12 }}>卫星底图暂不可用，业务操作可继续</span>}</>;
}
