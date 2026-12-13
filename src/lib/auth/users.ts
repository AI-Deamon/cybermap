import type { Db } from "@/lib/db";

/**
 * Creates the users row on first sign-in with role community_member, and refreshes the
 * GitHub username on later sign-ins without touching the role.
 */
export async function upsertUserFromAuth(
  db: Db,
  input: { supabaseUserId: string; githubUsername: string | null },
): Promise<{ id: string; created: boolean }> {
  const [row] = await db.query<{ id: string; created: boolean }>(
    `insert into users (supabase_user_id, github_username, role_id)
     select $1, $2, id from roles where name = 'community_member'
     on conflict (supabase_user_id) do update set github_username = excluded.github_username
     returning id, (xmax = 0) as created`,
    [input.supabaseUserId, input.githubUsername],
  );
  return row!;
}
