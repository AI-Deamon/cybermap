import { getDb } from "@/lib/db";
import { upsertUserFromAuth } from "./users";

export interface ExchangedUser {
  id: string;
  githubUsername: string | null;
}

/** Only same-site relative paths are allowed as post-sign-in destinations (no open redirect). */
export function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  return next;
}

/**
 * Finishes GitHub sign-in: exchanges the OAuth code for a session, then creates or refreshes
 * the users row. Returns the redirect target.
 */
export async function completeSignIn(
  url: URL,
  exchange: (code: string) => Promise<ExchangedUser | null>,
): Promise<string> {
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));
  const fail = `/sign-in?error=auth_failed&next=${encodeURIComponent(next)}`;
  if (!code) return fail;
  const user = await exchange(code).catch(() => null);
  if (!user) return fail;
  await upsertUserFromAuth(await getDb(), {
    supabaseUserId: user.id,
    githubUsername: user.githubUsername,
  });
  return next;
}
