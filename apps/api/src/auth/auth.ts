import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import * as jwt from "jsonwebtoken";
import * as bcrypt from "bcryptjs";

const SECRET = process.env.JWT_SECRET;
if (process.env.NODE_ENV === "production" && (!SECRET || SECRET.length < 32)) throw new Error("JWT_SECRET must be set to at least 32 characters in production");
const signingKey = SECRET || "dev-only-secret-change-before-deploy";

export interface AuthUser { userId: string; email: string; role: string }
export function signToken(user: AuthUser) { return jwt.sign(user, signingKey, { expiresIn: "8h", issuer: "layera-api", audience: "layera" }); }
export async function checkPassword(password: string, hash: string) { return bcrypt.compare(password, hash); }
export async function hashPassword(password: string) { return bcrypt.hash(password, 12); }

@Injectable()
export class JwtGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const header = req.headers.authorization as string | undefined;
    if (!header?.startsWith("Bearer ")) throw new UnauthorizedException({ error: { code: "UNAUTHORIZED", message: "Authentication required" } });
    try {
      req.user = jwt.verify(header.slice(7), signingKey, { issuer: "layera-api", audience: "layera" }) as AuthUser;
      return true;
    } catch { throw new UnauthorizedException({ error: { code: "INVALID_TOKEN", message: "Token is expired or invalid" } }); }
  }
}
