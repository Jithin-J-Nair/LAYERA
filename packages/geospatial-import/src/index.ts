export * from "./formats";
export * from "./svg";

import type { Space } from "@layera/shared-types";

export type ImportGeometry = {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id?: string | number;
    properties?: Record<string, unknown> | null;
    geometry: { type: string; coordinates: unknown } | null;
  }>;
};

export type StagedSpace = Pick<Space, "id" | "facilityId" | "levelId" | "name" | "nameJa" | "kind" | "polygon" | "confidence" | "gated" | "tenantId" | "createdAt" | "updatedAt">;

const KINDS = new Set(["SHOP", "CORRIDOR", "PLATFORM", "GATE", "ENTRANCE", "EXIT", "RESTROOM", "ELEVATOR", "ESCALATOR", "STAIRS", "INFO", "SEATING", "SERVICE", "UNMAPPED"]);
const ID = /^[a-zA-Z0-9_-]{1,64}$/;

/** Convert only explicitly local-coordinate GeoJSON Polygon features into review drafts.
 * No reprojection, scale inference, geometry repair, snapping, or metric claims are made.
 */
export function stageLocalGeoJson(input: unknown, options: { facilityId: string; allowedLevelIds: string[]; now?: string }): { spaces: StagedSpace[]; warnings: string[] } {
  if (!input || typeof input !== "object" || (input as any).type !== "FeatureCollection" || !Array.isArray((input as any).features)) throw new Error("Expected a GeoJSON FeatureCollection");
  const fc = input as ImportGeometry;
  if (fc.features.length < 1 || fc.features.length > 5000) throw new Error("FeatureCollection must contain 1 to 5000 features");
  if (!ID.test(options.facilityId)) throw new Error("Invalid facility id");
  const allowed = new Set(options.allowedLevelIds);
  const now = options.now ?? new Date().toISOString();
  const ids = new Set<string>();
  const spaces: StagedSpace[] = fc.features.map((feature, index) => {
    if (!feature || feature.type !== "Feature" || !feature.geometry || feature.geometry.type !== "Polygon") throw new Error(`Feature ${index} must contain a Polygon geometry`);
    const props = feature.properties ?? {};
    const id = String(props.id ?? feature.id ?? "");
    const levelId = String(props.levelId ?? "");
    const name = typeof props.name === "string" ? props.name.trim() : "";
    const nameJa = typeof props.nameJa === "string" ? props.nameJa.trim() : name;
    const kind = typeof props.kind === "string" ? props.kind.toUpperCase() : "";
    if (!ID.test(id) || ids.has(id)) throw new Error(`Feature ${index} has a missing, invalid, or duplicate properties.id`);
    if (!allowed.has(levelId)) throw new Error(`Feature ${id} references an unknown levelId`);
    if (!name || name.length > 200 || nameJa.length > 200) throw new Error(`Feature ${id} must have names no longer than 200 characters`);
    if (!KINDS.has(kind)) throw new Error(`Feature ${id} has unsupported kind`);
    const rings = feature.geometry.coordinates as unknown;
    if (!Array.isArray(rings) || rings.length !== 1 || !Array.isArray(rings[0])) throw new Error(`Feature ${id} must have one exterior ring; holes are not currently supported`);
    const raw = rings[0] as unknown[];
    if (raw.length < 4 || raw.length > 10000) throw new Error(`Feature ${id} polygon ring must contain 4 to 10000 coordinates`);
    const polygon: [number, number][] = raw.map((point: any) => {
      if (!Array.isArray(point) || point.length < 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) || Math.abs(point[0]) > 1_000_000 || Math.abs(point[1]) > 1_000_000) throw new Error(`Feature ${id} has invalid local coordinates`);
      return [point[0], point[1]];
    });
    if (polygon[0][0] !== polygon[polygon.length - 1][0] || polygon[0][1] !== polygon[polygon.length - 1][1]) throw new Error(`Feature ${id} polygon ring must be closed`);
    const distinct = new Set(polygon.slice(0, -1).map(([x, y]) => `${x},${y}`));
    if (distinct.size < 3) throw new Error(`Feature ${id} polygon must have at least 3 distinct vertices`);
    ids.add(id);
    return { id, facilityId: options.facilityId, levelId, name, nameJa, kind: kind as any, polygon: polygon.slice(0, -1), confidence: "UNVERIFIED", gated: null, tenantId: null, createdAt: now, updatedAt: now };
  });
  return { spaces, warnings: ["Coordinates are accepted as supplied local units; no CRS transform, scale validation, or georeferencing was performed.", "All imported records remain UNVERIFIED review drafts and are not published or routable.", "Source ownership and reuse permission must be independently reviewed before publication."] };
}
