// LAYERA shared types — canonical spatial model (see docs/SPATIAL_DATA_MODEL.md)

export type Confidence =
  | "VERIFIED"
  | "VERIFIED_DESCRIPTIVE"
  | "GEOREFERENCED_RECONSTRUCTED"
  | "APPROXIMATE"
  | "UNVERIFIED"
  | "DEMONSTRATION";

export type LicenseClass =
  | "OPENLY_LICENSED"
  | "PERMISSION_GRANTED"
  | "ATTRIBUTION_REQUIRED"
  | "RESTRICTED"
  | "UNKNOWN";

export interface Facility {
  id: string;
  name: string;
  nameJa: string;
  slug: string;
  description: string;
  latitude: number;
  longitude: number;
  bounds: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  operator: string;
  status: "DRAFT" | "REVIEW" | "APPROVED" | "PUBLISHED" | "ARCHIVED";
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Level {
  id: string;
  facilityId: string;
  buildingId?: string | null;
  code: string; // e.g. "B1", "1F"
  label: string;
  labelJa: string;
  elevationM: number; // relative elevation in metres (presentation offset is separate)
  elevationConfidence: Confidence;
  order: number;
  operator: string;
  area: string; // e.g. "Yaesu", "Marunouchi", "Central"
  visible: boolean;
  geometryRef: string | null;
  accessibility: { stepFree: boolean; notes: string };
  neighbors: string[]; // level ids physically connected
}

export interface Space {
  id: string;
  facilityId: string;
  levelId: string;
  name: string;
  nameJa: string;
  kind: "SHOP" | "CORRIDOR" | "PLATFORM" | "GATE" | "ENTRANCE" | "EXIT" | "RESTROOM" | "ELEVATOR" | "ESCALATOR" | "STAIRS" | "INFO" | "SEATING" | "SERVICE" | "UNMAPPED";
  polygon: [number, number][]; // local metres [x,y] in facility-local CRS
  polygonGeoJson?: GeoJsonPolygon;
  confidence: Confidence;
  gated: boolean | null; // true=ticket-gated, false=ungated, null=unknown
  tenantId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type GeoJsonPolygon = {
  type: "Polygon";
  coordinates: number[][][];
};

export interface Tenant {
  id: string;
  facilityId: string;
  spaceId: string | null;
  nameJa: string;
  nameEn: string;
  category: string;
  description: string;
  level: string;
  operator: string;
  openingHours: string | null; // null = not verified; never invented
  website: string | null;
  phone: string | null;
  accessibility: string;
  images: string[];
  lastVerifiedAt: string | null;
  sourceReference: string;
  verificationStatus: Confidence;
}

export interface Connector {
  id: string;
  facilityId: string;
  kind: "ELEVATOR" | "ESCALATOR" | "STAIRS" | "RAMP" | "PASSAGE" | "GATE";
  fromLevelId: string;
  toLevelId: string;
  stepFree: boolean;
  verified: boolean;
  notes: string;
}

export interface RoutingNode {
  id: string;
  facilityId: string;
  levelId: string;
  x: number;
  y: number;
  kind: "WAYPOINT" | "ENTRANCE" | "EXIT" | "ELEVATOR" | "ESCALATOR" | "STAIRS" | "GATE" | "PLATFORM" | "POI";
  label: string;
  spaceId: string | null;
}

export interface RoutingEdge {
  id: string;
  facilityId: string;
  from: string;
  to: string;
  distanceM: number;
  durationS: number;
  stepFree: boolean;
  hasStairs: boolean;
  hasEscalator: boolean;
  hasElevator: boolean;
  ticketGate: boolean;
  restricted: boolean;
  bidirectional: boolean;
  slope: "FLAT" | "UP" | "DOWN" | "UNKNOWN";
  widthM: number | null;
  verified: boolean;
}

export interface RouteStep {
  nodeId: string;
  levelId: string;
  instruction: string;
  distanceM: number;
  kind: string;
}

export interface RouteResult {
  nodes: string[];
  edges: string[];
  steps: RouteStep[];
  distanceM: number;
  durationS: number;
  levelChanges: number;
  stepFree: boolean;
  verified: boolean;
  alternatives?: RouteResult[];
}

export interface SourceRecord {
  id: string;
  title: string;
  url: string;
  organization: string;
  retrievedAt: string | null;
  publishedRevision: string | null;
  license: LicenseClass;
  reuseStatus: string;
  confidence: Confidence;
  geometryAccuracy: Confidence;
  processingMethod: string;
  notes: string;
}

export interface SceneManifest {
  facilityId: string;
  version: number;
  publishedAt: string;
  levels: { id: string; code: string; label: string; elevationM: number; confidence: Confidence; spaceCount: number }[];
  spaces: { id: string; levelId: string; kind: string; confidence: Confidence; tenantId: string | null; polygon: [number, number][] }[];
  connectors: Connector[];
  quality: { verifiedPct: number; approximatePct: number; demonstrationPct: number; unmappedPct: number };
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  entity: string;
  entityId: string;
  detail: string;
}

export interface AnalyticsEvent {
  id: string;
  at: string;
  type: string;
  facilityId: string | null;
  payload: Record<string, unknown>;
}
