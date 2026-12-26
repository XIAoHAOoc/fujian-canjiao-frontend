// Draw underneath the map so a missing imagery tile still has a geographic
// reference. The SDK projects the grid and the case markers using the same view.
export function attachCoordinateGrid(map: any, canvas: HTMLCanvasElement, sdk: any) {
  const context = canvas?.getContext('2d');
  if (!context) return () => {};
  let frame = 0;
  function draw() {
    frame = 0;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const extent = map.getExtent();
    const { xmin, xmax, ymin, ymax } = extent;
    const span = xmax - xmin;
    if (!(span > 0 && ymax > ymin) || ![xmin,xmax,ymin,ymax].every(Number.isFinite)) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(width*pixelRatio), h = Math.round(height*pixelRatio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = context!;
    ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    ctx.clearRect(0,0,width,height);
    const spacing = span * 100 / width;
    const magnitude = Math.pow(10, Math.floor(Math.log10(spacing)));
    const step = [1,2,5,10].find(v=>v*magnitude>=spacing)! * magnitude;
    const places = Math.max(0, Math.min(6,-Math.floor(Math.log10(step))));
    const project = (lon:number,lat:number) => map.coordToContainerPoint(new sdk.Coordinate(lon,lat));
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(121, 188, 197, .19)';
    ctx.fillStyle = '#94bdc5';
    ctx.font = '11px Consolas, monospace';
    ctx.beginPath();
    for (let i = Math.ceil(xmin/step); i <= Math.floor(xmax/step); i++) {
      const lon = i * step;
      const top = project(lon,ymax), bottom = project(lon,ymin);
      ctx.moveTo(top.x,top.y);
      ctx.lineTo(bottom.x,bottom.y);
      if (bottom.x>4 && bottom.x<width-70 && Math.abs(top.x-bottom.x)<1)
        ctx.fillText(Math.abs(lon).toFixed(places)+(lon<0?'°W':'°E'),bottom.x+5,height-8);
    }
    for (let i = Math.ceil(ymin/step); i <= Math.floor(ymax/step); i++) {
      const lat=i * step;
      const left=project(xmin,lat), right=project(xmax,lat);
      ctx.moveTo(left.x,left.y);
      ctx.lineTo(right.x,right.y);
      if (left.y>18 && left.y<height-24 && Math.abs(left.y-right.y)<1)
        ctx.fillText(Math.abs(lat).toFixed(places)+(lat<0?'°S':'°N'),6,left.y-5);
    }
    ctx.stroke();
  }
  const schedule = () => { if (!frame) frame = window.requestAnimationFrame(draw); };
  const events = 'moveend moving zooming zoomend resize rotating rotateend';
  map.on(events, schedule);
  schedule();
  return () => {
    map.off(events, schedule);
    window.cancelAnimationFrame(frame);
  };
}
