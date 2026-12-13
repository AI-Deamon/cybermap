import { setSessionResolver } from "@/lib/auth/session";
import type { RoleName } from "@/types/database";

export interface TestUser {
  id: string;
  supabaseUserId: string;
  role: RoleName;
}

/** Make route handlers see `user` as the signed-in user. */
export function signInAs(user: TestUser) {
  setSessionResolver(async () => ({ ...user, githubUsername: "tester" }));
}

/** Make route handlers see an anonymous visitor. */
export function signOut() {
  setSessionResolver(async () => null);
}

/** Build a Request for calling a route handler directly. */
export function req(path: string, init: RequestInit & { json?: unknown; ip?: string } = {}) {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) headers.set("content-type", "application/json");
  if (init.ip) headers.set("x-forwarded-for", init.ip);
  return new Request(`http://localhost${path}`, {
    ...init,
    method: init.method ?? (init.json !== undefined ? "POST" : "GET"),
    headers,
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });
}

/** Next 15 dynamic route context. */
export const ctx = <P extends Record<string, string>>(params: P) => ({
  params: Promise.resolve(params),
});
