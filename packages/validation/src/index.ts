// LAYERA validation: Zod-free lightweight schema guards (no extra dep) + helpers.
// API uses these for request validation; frontend reuses for forms.

export function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

export function isId(v: unknown): v is string {
  return typeof v === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
}

export function sanitizeText(v: string, max = 2000): string {
  return v.replace(/[<>"']/g, "").slice(0, max).trim();
}

export function validateTenantInput(body: Record<string, unknown>): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isNonEmptyString(body.nameJa)) errors.push("nameJa is required");
  if (!isNonEmptyString(body.nameEn)) errors.push("nameEn is required");
  if (!isNonEmptyString(body.category)) errors.push("category is required");
  if (!isNonEmptyString(body.level)) errors.push("level is required");
  if (body.website != null && typeof body.website !== "string") errors.push("website must be string");
  if (body.website && !/^https?:\/\//.test(body.website as string)) errors.push("website must be http(s)");
  return { ok: errors.length === 0, errors };
}

export function validateRouteInput(body: Record<string, unknown>): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isNonEmptyString(body.from)) errors.push("from is required");
  if (!isNonEmptyString(body.to)) errors.push("to is required");
  const modes = ["FASTEST", "SHORTEST", "STEP_FREE", "WHEELCHAIR", "AVOID_STAIRS", "AVOID_ESCALATORS", "PREFER_ELEVATORS", "MIN_TRANSFERS"];
  if (body.mode != null && !modes.includes(body.mode as string)) errors.push(`mode must be one of ${modes.join(",")}`);
  return { ok: errors.length === 0, errors };
}

export function validateFacilityInput(body: Record<string, unknown>): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isNonEmptyString(body.name)) errors.push("name is required");
  if (!isNonEmptyString(body.slug)) errors.push("slug is required");
  if (body.latitude != null && (typeof body.latitude !== "number" || body.latitude < -90 || body.latitude > 90)) errors.push("latitude out of range");
  if (body.longitude != null && (typeof body.longitude !== "number" || body.longitude < -180 || body.longitude > 180)) errors.push("longitude out of range");
  return { ok: errors.length === 0, errors };
}
