import { stageLocalGeoJson, type StagedSpace } from "./index";

type Format = "GEOJSON" | "IMDF" | "SVG" | "PDF" | "UNKNOWN";
export interface AssetInspection { format: Format; accepted: boolean; bytes: number; action: string; }

/** Identify by content signatures, not a user-supplied extension or MIME header. */
export function inspectFloorplanAsset(filename: string, bytes: Uint8Array): AssetInspection {
  const name = filename.toLowerCase();
  const head = new TextDecoder().decode(bytes.slice(0, 512)).replace(/^\uFEFF/, "").trimStart();
  let format: Format = "UNKNOWN";
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) format = "PDF";
  else if (/^<\?xml[\s\S]*?<svg\b|^<svg\b/i.test(head)) format = "SVG";
  else if (name.endsWith(".imdf") || name.endsWith(".zip")) {
    // ZIP signatures are accepted as an IMDF package candidate. Contents must be unpacked and validated by a trusted worker.
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) format = "IMDF";
  } else if (name.endsWith(".geojson") || name.endsWith(".json")) {
    try { const parsed = JSON.parse(new TextDecoder().decode(bytes)); if (parsed?.type === "FeatureCollection") format = "GEOJSON"; } catch { /* invalid JSON remains unknown */ }
  }
  const actions: Record<Format, string> = {
    GEOJSON: "Validate schema and stage Polygon features as unverified drafts.",
    IMDF: "Treat as an IMDF archive candidate. Extract in an isolated worker, validate the manifest and feature collections, then map levels before staging.",
    SVG: "Retain as a review source only. Requires licensed source, human scale/orientation calibration, and editor tracing; SVG paths are not asserted as surveyed geometry.",
    PDF: "Retain as a review source only. Requires licensed source, human scale/orientation calibration, and editor tracing; PDF artwork is not asserted as surveyed geometry.",
    UNKNOWN: "Reject; file signature or content is not a supported floor-plan format."
  };
  return { format, accepted: format !== "UNKNOWN", bytes: bytes.byteLength, action: actions[format] };
}

/** Stage valid, already-extracted IMDF Unit GeoJSON features. Never turns them into verified geometry.
 * MultiPolygon, interior rings, and unrecognised level references are rejected rather than simplified.
 */
export function stageImdfUnits(collection: unknown, options: { facilityId: string; allowedLevelIds: string[]; now?: string }): { spaces: StagedSpace[]; warnings: string[] } {
  if (!collection || typeof collection !== "object" || (collection as any).type !== "FeatureCollection" || !Array.isArray((collection as any).features)) {
    throw new Error("Expected an extracted IMDF Unit FeatureCollection");
  }
  const units = (collection as any).features.filter((f: any) => f?.feature_type === "unit" || f?.properties?.feature_type === "unit" || f?.properties?.imdf_type === "unit");
  if (!units.length) throw new Error("No IMDF Unit features found; non-Unit feature collections cannot be staged as spaces");
  const kindFor = (category: unknown): string => {
    const c = typeof category === "string" ? category.toLowerCase() : "";
    if (/walkway|corridor|pedestrian/.test(c)) return "CORRIDOR";
    if (/stairs?/.test(c)) return "STAIRS";
    if (/elevator|lift/.test(c)) return "ELEVATOR";
    if (/escalator/.test(c)) return "ESCALATOR";
    if (/platform|rail/.test(c)) return "PLATFORM";
    if (/entrance/.test(c)) return "ENTRANCE";
    if (/exit/.test(c)) return "EXIT";
    if (/restroom|toilet/.test(c)) return "RESTROOM";
    if (/shop|retail|food|restaurant/.test(c)) return "SHOP";
    return "UNMAPPED";
  };
  const features = units.map((f: any, i: number) => {
    const p = f.properties ?? {};
    const names = p.name && typeof p.name === "object" ? p.name : {};
    const fallback = typeof p.name === "string" ? p.name : "";
    const id = String(f.id ?? p.id ?? "").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 64);
    return { ...f, type: "Feature", id, properties: { ...p, id, levelId: p.level_id ?? p.levelId ?? "", name: (names.en ?? names["en-US"] ?? fallback) || `IMDF Unit ${i + 1}`, nameJa: names.ja ?? names["ja-JP"] ?? fallback, kind: kindFor(p.category) } };
  });
  const result = stageLocalGeoJson({ type: "FeatureCollection", features }, options);
  return { ...result, warnings: ["IMDF Unit features only were considered; archive extraction, manifest relations, Occupant joins and non-Unit semantic features must be validated separately.", "All staged geometry remains UNVERIFIED; source permission, level mapping, coordinate reference/scale and geometry topology require human review.", ...result.warnings] };
}
