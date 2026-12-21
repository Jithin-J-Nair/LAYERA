import { HttpException, HttpStatus } from "@nestjs/common";

export function ok<T>(data: T, meta?: Record<string, unknown>) {
  return { data, meta: meta ?? {} };
}

export function fail(status: HttpStatus, code: string, message: string): never {
  throw new HttpException({ error: { code, message } }, status);
}

export function requireAuth(req: any): { userId: string; email: string; role: string } {
  const u = (req as any).user;
  if (!u) fail(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
  return u;
}

export function requireRole(req: any, roles: string[]) {
  const u = requireAuth(req);
  if (!roles.includes(u.role)) fail(HttpStatus.FORBIDDEN, "FORBIDDEN", `Requires role: ${roles.join(", ")}`);
  return u;
}
