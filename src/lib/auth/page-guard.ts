import { notFound, redirect } from "next/navigation";
import type { RoleName } from "@/types/database";
import { hasRole } from "./roles";
import { getSessionUser, type SessionUser } from "./session";

/** For server pages: sign-in redirect when anonymous, 404 when the role is too low (FR-012). */
export async function requirePageRole(min: RoleName, next: string): Promise<SessionUser> {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  if (!hasRole(user.role, min)) notFound();
  return user;
}
