import type { RoleName } from "@/types/database";
import { hasRole } from "./roles";
import { getSessionUser, type SessionUser } from "./session";

export class AuthError extends Error {
  constructor(
    public readonly status: 401 | 403,
    message: string,
  ) {
    super(message);
  }
}

/** The signed-in user, or AuthError(401). */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError(401, "Sign in required");
  return user;
}

/** The signed-in user if they hold `min` or higher; AuthError(401/403) otherwise (FR-012). */
export async function requireRole(min: RoleName): Promise<SessionUser> {
  const user = await requireUser();
  if (!hasRole(user.role, min)) throw new AuthError(403, "Insufficient role");
  return user;
}
