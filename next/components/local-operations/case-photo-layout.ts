type PixelPoint = { key: string; x: number; y: number };
type Rectangle = { x: number; y: number; width: number; height: number };
export type PhotoCardPlacement = Rectangle & { key: string; anchorX: number; anchorY: number };
export type PhotoMarkerPlacement = PixelPoint & { dx: number; dy: number };

const intersects = (a: Rectangle, b: Rectangle, gap: number) =>
  a.x < b.x + b.width + gap && a.x + a.width + gap > b.x &&
  a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;

export function separateCasePhotoMarkers(points: PixelPoint[]): PhotoMarkerPlacement[] {
  const placed: PhotoMarkerPlacement[] = [];
  const offsets = [[0,0],[0,-32],[0,32],[-44,0],[44,0],[-44,-32],[44,-32],[-44,32],[44,32]];
  for (const { key, x, y } of points) {
    const [dx,dy] = offsets.find(([dx,dy]) => placed.every(marker =>
      Math.abs(marker.x - (x+dx)) >= 42 || Math.abs(marker.y - (y+dy)) >= 27)) || [0,0];
    placed.push({ key, x: Math.round(x+dx), y: Math.round(y+dy), dx, dy });
  }
  return placed;
}

// Keep the cards inside the visible map and leave the numbered markers clickable.
export function placeCasePhotoCards(points: PixelPoint[], area: Rectangle): PhotoCardPlacement[] {
  const width = 210;
  const height = 198;
  if (area.width < width || area.height < height) return [];

  const visible = points.filter(({ x, y }) =>
    x >= area.x - 12 && x <= area.x + area.width + 12 &&
    y >= area.y - 12 && y <= area.y + area.height + 12);
  const markers = visible.map(({ x, y }) => ({ x: x - 18, y: y - 14, width: 36, height: 28 }));
  const placements: PhotoCardPlacement[] = [];

  for (const point of visible) {
    const { key, x, y } = point;
    const candidates = [
      [x - width - 24, y - height / 2], [x + 24, y - height / 2],
      [x - width / 2, y - height - 24], [x - width / 2, y + 24],
      [x - width - 24, y - height - 24], [x + 24, y - height - 24],
      [x - width - 24, y + 24], [x + 24, y + 24],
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
