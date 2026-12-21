import { describe, expect, it } from 'vitest';
import sourceData from '../../../data/tokyo-station/open-data/tokyo-indoor-derived.json';
import { collectFloorCoordinates, getFloorViewBox, getSourceDisplayTransform, toSvgPoints, type FloorPlanSource } from './source-floorplan-geometry';

const b1 = sourceData.floors.find((floor) => floor.id === 'B1') as unknown as FloorPlanSource;

describe('source floor-plan geometry', () => {
  it('includes source spaces, outlines, drawings, fixtures and openings in finite bounds', () => {
    expect(b1.spaces).toHaveLength(1532);
    expect(collectFloorCoordinates(b1).length).toBeGreaterThan(50_000);
    const view = getFloorViewBox(b1);
    expect(Object.values(view).every(Number.isFinite)).toBe(true);
    expect(view.width).toBeGreaterThan(1000);
    expect(view.height).toBeGreaterThan(2000);
  });

  it('maps source y-up coordinates into SVG y-down without changing x', () => {
    expect(toSvgPoints([[12.345, 67.891], [-2, -3]])).toBe('12.35,-67.89 -2,3');
  });

  it('uses a single display-only transform across floors without claiming metric accuracy', () => {
    const transform = getSourceDisplayTransform(sourceData.floors as unknown as FloorPlanSource[]);
    expect(transform.scale).toBeGreaterThan(0);
    expect(transform.maxX - transform.minX).toBeGreaterThan(900);
    expect((transform.maxY - transform.minY) * transform.scale * 0.018).toBeCloseTo(6.4, 1);
  });

  it('rejects empty or invalid geometry rather than emitting NaN view boxes', () => {
    expect(() => getFloorViewBox({ ...b1, spaces: [], outline: [], drawings: [], fixtures: [], openings: [] })).toThrow(/no finite geometry/);
    expect(() => getFloorViewBox(b1, Number.NaN)).toThrow(/Padding/);
  });
});
