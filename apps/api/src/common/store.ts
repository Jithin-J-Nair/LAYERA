// Data store: PostgreSQL when DATABASE_URL is set, else file-based JSON (dev fallback).
// All reads/writes go through this module so the API works with or without Docker.

import * as fs from "fs";
import * as path from "path";
import { Pool } from "pg";
import type { Facility, Level, Space, Tenant, RoutingNode, RoutingEdge, SourceRecord, AuditEntry, AnalyticsEvent } from "@layera/shared-types";

const REPO_ROOT = path.resolve(process.cwd(), process.cwd().endsWith("/apps/api") ? "../.." : ".");
const DATA_ROOT = path.resolve(REPO_ROOT, "data/tokyo-station");
const RUNTIME_DIR = path.resolve(REPO_ROOT, "data/runtime");
const DATABASE_URL = process.env.DATABASE_URL;

let pool: Pool | null = null;
if (DATABASE_URL) {
  pool = new Pool({ connectionString: DATABASE_URL });
}

function readJson<T>(p: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(p, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(p: string, data: unknown) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2));
}

function runtimePath(name: string) {
  return path.join(RUNTIME_DIR, name);
}

// In-memory caches loaded from data/ + runtime overrides
let facilities: Facility[] = [];
let levels: Level[] = [];
let spaces: Space[] = [];
let tenants: Tenant[] = [];
let nodes: RoutingNode[] = [];
let edges: RoutingEdge[] = [];
let sources: SourceRecord[] = [];
let audit: AuditEntry[] = [];
let analytics: AnalyticsEvent[] = [];
let imports: Record<string, any> = {};

export function loadStore() {
  facilities = readJson(path.join(DATA_ROOT, "geometry/facility.json"), []);
  if (!Array.isArray(facilities)) facilities = [facilities as unknown as Facility];
  // runtime overrides (admin edits persist here in file mode)
  const rtFac = readJson<Facility[]>(runtimePath("facilities.json"), []);
  if (rtFac.length) facilities = rtFac;
  levels = readJson(path.join(DATA_ROOT, "geometry/levels.json"), []);
  const rtLvl = readJson<Level[]>(runtimePath("levels.json"), []);
  if (rtLvl.length) levels = rtLvl;
  spaces = [];
  for (const f of ["spaces-b1.json", "spaces-1f.json", "spaces-2f.json", "spaces-3f.json", "spaces-b2.json"]) {
    spaces.push(...readJson<Space[]>(path.join(DATA_ROOT, "geometry", f), []));
  }
  const rtSpaces = readJson<Space[]>(runtimePath("spaces.json"), []);
  if (rtSpaces.length) spaces = rtSpaces;
  tenants = readJson(path.join(DATA_ROOT, "tenants/tenants.json"), []);
  const rtTen = readJson<Tenant[]>(runtimePath("tenants.json"), []);
  if (rtTen.length) tenants = rtTen;
  nodes = readJson(path.join(DATA_ROOT, "routing/nodes.json"), []);
  edges = readJson(path.join(DATA_ROOT, "routing/edges.json"), []);
  sources = readJson(path.join(DATA_ROOT, "provenance/sources.json"), []);
  audit = readJson<AuditEntry[]>(runtimePath("audit.json"), []);
  analytics = readJson<AnalyticsEvent[]>(runtimePath("analytics.json"), []);
  imports = readJson<Record<string, any>>(runtimePath("imports.json"), {});
}

function persist() {
  // The PostGIS repository is not wired yet. Keep prototype mutations durable in file mode
  // even when DATABASE_URL is present; health reports that SQL is configured but unused.
  writeJson(runtimePath("facilities.json"), facilities);
  writeJson(runtimePath("levels.json"), levels);
  writeJson(runtimePath("spaces.json"), spaces);
  writeJson(runtimePath("tenants.json"), tenants);
  writeJson(runtimePath("audit.json"), audit.slice(-500));
  writeJson(runtimePath("analytics.json"), analytics.slice(-2000));
  writeJson(runtimePath("imports.json"), imports);
}

export const store = {
  get facilities() { return facilities; },
  get levels() { return levels; },
  get spaces() { return spaces; },
  get tenants() { return tenants; },
  get nodes() { return nodes; },
  get edges() { return edges; },
  get sources() { return sources; },
  get audit() { return audit; },
  get analytics() { return analytics; },
  get imports() { return imports; },
  upsertFacility(f: Facility) {
    const i = facilities.findIndex((x) => x.id === f.id);
    if (i >= 0) facilities[i] = f; else facilities.push(f);
    persist();
  },
  upsertTenant(t: Tenant) {
    const i = tenants.findIndex((x) => x.id === t.id);
    if (i >= 0) tenants[i] = t; else tenants.push(t);
    persist();
  },
  addAudit(e: AuditEntry) { audit.push(e); persist(); },
  addAnalytics(e: AnalyticsEvent) { analytics.push(e); persist(); },
  setImport(id: string, v: any) { imports[id] = v; persist(); },
  getImport(id: string) { return imports[id]; },
  pool,
};
