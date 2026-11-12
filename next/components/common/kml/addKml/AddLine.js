import * as maptalks from 'maptalks';

let drawTool = null;
export function addLine(map, layer, id) {
  if (id == 1 && drawTool) {
    drawTool.disable(); // 停止绘制工具  
  } else {
    if (map && layer) {
      drawTool = new maptalks.DrawTool({
        mode: 'Point',
        'symbol': {
          'lineColor': '#ffcc33',
          'lineWidth': 2,
        },
      }).addTo(map);
      drawTool.setMode('FreeHandLineString').enable();
      drawTool.on('drawend', function (param) {
        layer.addGeometry(param.geometry);
      });
    }
  }
  return drawTool;
}
