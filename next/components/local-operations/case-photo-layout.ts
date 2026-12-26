type PixelPoint = { key: string; x: number; y: number; width?: number };
type Rectangle = { x: number; y: number; width: number; height: number };
export type PhotoCardPlacement = Rectangle & { key: string; anchorX: number; anchorY: number };
export type PhotoMarkerPlacement = PixelPoint & { dx: number; dy: number };

const intersects = (a: Rectangle, b: Rectangle, gap: number) =>
  a.x < b.x + b.width + gap && a.x + a.width + gap > b.x &&
  a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;

export function separateCasePhotoMarkers(points: PixelPoint[]): PhotoMarkerPlacement[] {
  const placed: PhotoMarkerPlacement[] = [];
  const offsets = [[0,0],[0,-32],[0,32],[-44,0],[44,0],[-44,-32],[44,-32],[-44,32],[44,32]];
  for (const { key, x, y, width } of points) {
    const [dx,dy] = offsets.find(([dx,dy]) => placed.every(marker =>
      Math.abs(marker.x - (x+dx)) >= ((marker.width ?? 36) + (width ?? 36)) / 2 + 6 ||
      Math.abs(marker.y - (y+dy)) >= 32)) || [0,0];
    placed.push({ key, x: Math.round(x+dx), y: Math.round(y+dy), width, dx, dy });
  }
  return placed;
}

// Keep the cards inside the visible map and leave the numbered markers clickable.
export function placeCasePhotoCards(points: PixelPoint[], area: Rectangle, allMarkers = points): PhotoCardPlacement[] {
  const width = 210;
  const height = 198;
  if (area.width < width || area.height < height) return [];

  const visible = points.filter(({ x, y }) =>
    x >= area.x - 12 && x <= area.x + area.width + 12 &&
    y >= area.y - 12 && y <= area.y + area.height + 12);
  const markers = allMarkers.map(({ x, y, width = 36 }) => ({ x: x - width / 2, y: y - 16, width, height: 32 }));
  const placements: PhotoCardPlacement[] = [];

  for (const point of visible) {
    const { key, x, y, width: markerWidth = 36 } = point;
    const sideGap = markerWidth / 2 + 7;
    const candidates = [
      [x - width - sideGap, y - height / 2], [x + sideGap, y - height / 2],
      [x - width / 2, y - height - 24], [x - width / 2, y + 24],
      [x - width - sideGap, y - height - 24], [x + sideGap, y - height - 24],
      [x - width - sideGap, y + 24], [x + sideGap, y + 24],
    ];
    for (const [left, top] of candidates) {
      const rect = {
        x: Math.round(Math.max(area.x, Math.min(area.x + area.width - width, left))),
        y: Math.round(Math.max(area.y, Math.min(area.y + area.height - height, top))),
        width, height,
      };
      if (markers.some(marker => intersects(rect, marker, 4)) ||
          placements.some(card => intersects(rect, card, 8))) continue;
      placements.push({ ...rect, key, anchorX: Math.round(x), anchorY: Math.round(y) });
      break;
    }
  }
  return placements;
}
