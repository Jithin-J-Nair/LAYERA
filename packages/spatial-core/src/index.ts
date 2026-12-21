export * from "./calibration";
export * from "./geometry-3d";

// LAYERA spatial-core: coordinate transforms, geometry validation, level model.
// Facility-local CRS: metres, origin at facility anchor (Tokyo Station anchor below).
// WGS84 <-> local uses equirectangular approximation valid for <2km extents.

export const TOKYO_STATION_ANCHOR = { lat: 35.6812, lng: 139.7671 };

const R = 6371000;
const DEG = Math.PI / 180;

export function wgs84ToLocal(lat: number, lng: number, anchor = TOKYO_STATION_ANCHOR): [number, number] {
  const x = (lng - anchor.lng) * DEG * R * Math.cos(anchor.lat * DEG);
  const y = (lat - anchor.lat) * DEG * R;
  return [x, y];
}

export function localToWgs84(x: number, y: number, anchor = TOKYO_STATION_ANCHOR): [number, number] {
  const lat = anchor.lat + (y / R) / DEG;
  const lng = anchor.lng + (x / (R * Math.cos(anchor.lat * DEG))) / DEG;
  return [lat, lng];
}

export function polygonArea(poly: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a / 2);
}

export function polygonCentroid(poly: [number, number][]): [number, number] {
  let cx = 0, cy = 0;
  for (const [x, y] of poly) { cx += x; cy += y; }
  return [cx / poly.length, cy / poly.length];
}

export function polygonBounds(poly: [number, number][]): [number, number, number, number] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

/** Shoelace sign check + self-intersection (segment crossing) for simple polygons. */
export function isValidPolygon(poly: [number, number][]): { valid: boolean; reason: string } {
  if (poly.length < 3) return { valid: false, reason: "polygon needs >=3 points" };
  const seen = new Set<string>();
  for (const [x, y] of poly) {
    const k = `${x.toFixed(3)},${y.toFixed(3)}`;
    if (seen.has(k)) return { valid: false, reason: "duplicate vertex" };
    seen.add(k);
  }
  const seg = (a: [number, number], b: [number, number], c: [number, number], d: [number, number]) => {
    const o = (p: [number, number], q: [number, number], r: [number, number]) =>
      (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const o1 = o(a, b, c), o2 = o(a, b, d), o3 = o(c, d, a), o4 = o(c, d, b);
    return o1 * o2 < 0 && o3 * o4 < 0;
  };
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
      if (seg(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n]))
        return { valid: false, reason: "self-intersecting" };
    }
  }
  if (polygonArea(poly) < 0.01) return { valid: false, reason: "degenerate area" };
  return { valid: true, reason: "ok" };
}

export function pointInPolygon(pt: [number, number], poly: [number, number][]): boolean {
  let inside = false;
  const [x, y] = pt;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Japanese / romaji search normalization: NFKC, lowercase, katakana->hiragana, half-width handling. */
export function normalizeSearchText(s: string): string {
  let t = s.normalize("NFKC").toLowerCase().trim();
  // katakana -> hiragana
  t = t.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  // long vowel mark handling: keep as-is but collapse spaces
  t = t.replace(/\s+/g, " ");
  return t;
}

export function searchScore(query: string, fields: string[]): number {
  const q = normalizeSearchText(query);
  if (!q) return 0;
  let best = 0;
  for (const f of fields) {
    const n = normalizeSearchText(f);
    if (n === q) best = Math.max(best, 100);
    else if (n.startsWith(q)) best = Math.max(best, 80);
    else if (n.includes(q)) best = Math.max(best, 60);
    else {
      // token overlap
      const qt = q.split(" ");
      const hit = qt.filter((t) => n.includes(t)).length;
      best = Math.max(best, (hit / qt.length) * 40);
    }
  }
  return best;
}
