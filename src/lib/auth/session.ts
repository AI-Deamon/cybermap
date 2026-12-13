import type { RoleName } from "@/types/database";
import { getDb } from "@/lib/db";

export interface SessionUser {
  /** users.id */
  id: string;
  supabaseUserId: string;
  githubUsername: string | null;
  role: RoleName;
}

type Resolver = () => Promise<SessionUser | null>;

let override: Resolver | null = null;

/** Test hook: replace how the current user is resolved. Pass null to restore. */
export function setSessionResolver(fn: Resolver | null): void {
  override = fn;
}

export async function lookupUser(supabaseUserId: string): Promise<SessionUser | null> {
  const db = await getDb();
  const [row] = await db.query<{ id: string; github_username: string | null; role: RoleName }>(
    `select u.id, u.github_username, r.name as role
       from users u join roles r on r.id = u.role_id where u.supabase_user_id = $1`,
    [supabaseUserId],
  );
  return row
    ? { id: row.id, supabaseUserId, githubUsername: row.github_username, role: row.role }
    : null;
}

/** The signed-in user for this request, or null for anonymous visitors. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (override) return override();
  const { isFixtureMode } = await import("@/lib/db");
  if (isFixtureMode()) {
    // E2E only: sign in by setting the e2e_user cookie to a fixture user's supabase_user_id.
    const { cookies } = await import("next/headers");
    const sid = (await cookies()).get("e2e_user")?.value;
    return sid ? lookupUser(sid) : null;
  }
  const { createSupabaseServerClient } = await import("@/lib/db/server");
  const supabase = await createSupabaseServerClient();
  // getUser() validates the JWT with Supabase Auth; never trust getSession() on the server.
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return lookupUser(data.user.id);
}
