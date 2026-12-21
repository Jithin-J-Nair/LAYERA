export type XY = [number, number];
export type FloorPlanSource = {
  id: string;
  spaces: { rings: XY[][] }[];
  outline: XY[][][];
  drawings: XY[][];
  fixtures: { rings: XY[][] }[];
  openings: { line: XY[] }[];
};
export type ViewBox = { x: number; y: number; width: number; height: number };

export function collectFloorCoordinates(floor: FloorPlanSource): XY[] {
  const points: XY[] = [
    ...floor.spaces.flatMap((space) => space.rings.flat()),
    ...floor.outline.flat(2),
    ...floor.drawings.flat(),
    ...floor.fixtures.flatMap((fixture) => fixture.rings.flat()),
    ...floor.openings.flatMap((opening) => opening.line),
  ];
  return points.filter(
    (point): point is XY =>
      Array.isArray(point) &&
      point.length >= 2 &&
      Number.isFinite(point[0]) &&
      Number.isFinite(point[1]),
  );
}

export function getFloorViewBox(floor: FloorPlanSource, padding = 0.035): ViewBox {
  const points = collectFloorCoordinates(floor);
  if (!points.length) throw new Error(`Floor ${floor.id} has no finite geometry to render`);
  if (!Number.isFinite(padding) || padding < 0) throw new Error('Padding must be finite and non-negative');
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = Math.max(maxX - minX, maxY - minY) * padding;
  const view = { x: minX - pad, y: -maxY - pad, width: maxX - minX + 2 * pad, height: maxY - minY + 2 * pad };
  if (!Object.values(view).every(Number.isFinite) || view.width <= 0 || view.height <= 0) {
    throw new Error(`Floor ${floor.id} has invalid geometry bounds`);
  }
  return view;
}

export function toSvgPoints(ring: XY[]): string {
  return ring.map(([x, y]) => `${Number(x.toFixed(2))},${Number((-y).toFixed(2))}`).join(' ');
}

/** Display-only common transform. It fits source XY coordinates; it does not assert metre accuracy. */
export function getSourceDisplayTransform(floors: FloorPlanSource[], targetSize = 6.4, rendererUnitScale = 0.018) {
  const points = floors.flatMap(collectFloorCoordinates);
  if (!points.length) throw new Error('Source bundle has no finite coordinates');
  if (![targetSize, rendererUnitScale].every((n) => Number.isFinite(n) && n > 0)) throw new Error('Display scale values must be finite and positive');
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = targetSize / (Math.max(maxX - minX, maxY - minY) * rendererUnitScale);
  return { minX, maxX, minY, maxY, scale, centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2 };
}
