// Typed API client for LAYERA /api/v1. Used by web + admin + mobile webview.

import type { Facility, Level, Space, Tenant, RouteResult, SceneManifest, SourceRecord, AuditEntry } from "@layera/shared-types";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export class ApiClient {
  base: string;
  token: string | null = null;
  constructor(base: string) {
    this.base = base.replace(/\/$/, "");
  }
  setToken(t: string | null) { this.token = t; }

  async req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = { "Content-Type": "application/json", ...(init.headers as Record<string, string> || {}) };
    if (this.token) headers["Authorization"] = `Bearer ${this.token}`;
    const res = await fetch(`${this.base}${path}`, { ...init, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, (data as any)?.error?.code ?? "ERROR", (data as any)?.error?.message ?? `HTTP ${res.status}`);
    return (data as any)?.data ?? data;
  }

  listFacilities = () => this.req<Facility[]>("/facilities");
  getFacility = (id: string) => this.req<Facility>(`/facilities/${id}`);
  listLevels = (id: string) => this.req<Level[]>(`/facilities/${id}/levels`);
  listSpaces = (id: string, levelId?: string) => this.req<Space[]>(`/facilities/${id}/spaces${levelId ? `?levelId=${levelId}` : ""}`);
  getRoutingGraph = (id: string) => this.req<{ nodes: any[]; edges: any[]; confidence: string; warning: string }>(`/facilities/${id}/routing-graph`);
  searchPlaces = (q: string, facilityId?: string) => this.req<Tenant[]>(`/places?q=${encodeURIComponent(q)}${facilityId ? `&facilityId=${facilityId}` : ""}`);
  getPlace = (id: string) => this.req<Tenant>(`/places/${id}`);
  calculateRoute = (body: { facilityId: string; from: string; to: string; mode?: string; alternatives?: boolean }) =>
    this.req<RouteResult | RouteResult[]>(`/routes/calculate`, { method: "POST", body: JSON.stringify(body) });
  getSceneManifest = (facilityId: string) => this.req<SceneManifest>(`/scene/${facilityId}/manifest`);
  getSceneLevel = (facilityId: string, levelId: string) => this.req<any>(`/scene/${facilityId}/levels/${levelId}`);
  listSources = () => this.req<SourceRecord[]>("/sources");
  login = (email: string, password: string) => this.req<{ token: string; user: any }>(`/auth/login`, { method: "POST", body: JSON.stringify({ email, password }) });
  // admin
  createFacility = (body: any) => this.req<Facility>(`/admin/facilities`, { method: "POST", body: JSON.stringify(body) });
  updateFacility = (id: string, body: any) => this.req<Facility>(`/admin/facilities/${id}`, { method: "PATCH", body: JSON.stringify(body) });
  createPlace = (body: any) => this.req<Tenant>(`/admin/places`, { method: "POST", body: JSON.stringify(body) });
  updatePlace = (id: string, body: any) => this.req<Tenant>(`/admin/places/${id}`, { method: "PATCH", body: JSON.stringify(body) });
  publishMap = (facilityId: string) => this.req<any>(`/admin/maps/publish`, { method: "POST", body: JSON.stringify({ facilityId }) });
  getAnalytics = () => this.req<any>(`/admin/analytics`);
  getAuditLogs = () => this.req<AuditEntry[]>(`/admin/audit-logs`);
  importFloorplan = (body: any) => this.req<any>(`/admin/floorplans/import`, { method: "POST", body: JSON.stringify(body) });
  getImport = (id: string) => this.req<any>(`/admin/imports/${id}`);
  assistantChat = (body: { message: string; facilityId?: string; locale?: string }) => this.req<any>(`/assistant/chat`, { method: "POST", body: JSON.stringify(body) });
}
