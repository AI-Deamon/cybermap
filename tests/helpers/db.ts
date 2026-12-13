import type { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/lib/db/types";
import { setDb } from "@/lib/db";
import { createPgliteDb } from "@/lib/db/pglite";

export interface TestDb {
  db: Db;
  pg: PGlite;
  close(): Promise<void>;
}

/** A fresh database with all migrations applied, installed as the app's Db. */
export async function createTestDb(opts: { seed?: boolean } = {}): Promise<TestDb> {
  const { pg, db } = await createPgliteDb(opts);
  setDb(db);
  return {
    db,
    pg,
    async close() {
      setDb(null);
      await pg.close();
    },
  };
}

/** Run a query as a Supabase client role, as RLS would see it. */
export async function asRole<T>(
  pg: PGlite,
  role: "anon" | "authenticated",
  supabaseUserId: string | null,
  sql: string,
): Promise<T[]> {
  await pg.exec(`select set_config('request.jwt.claim.sub', '${supabaseUserId ?? ""}', false)`);
  await pg.exec(`set role ${role}`);
  try {
    return (await pg.query<T>(sql)).rows;
  } finally {
    await pg.exec("reset role");
    await pg.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

// ---------------------------------------------------------------- factories

let n = 0;
const uniq = () => `${Date.now().toString(36)}${(n++).toString(36)}`;

export type RoleName = "community_member" | "reviewer" | "maintainer" | "administrator";

export async function makeUser(db: Db, role: RoleName = "community_member") {
  const supabaseUserId = crypto.randomUUID();
  const [row] = await db.query<{ id: string }>(
    `insert into users (supabase_user_id, github_username, role_id)
     select $1, $2, id from roles where name = $3 returning id`,
    [supabaseUserId, `user_${uniq()}`, role],
  );
  return { id: row!.id, supabaseUserId, role };
}

export async function makeDomain(db: Db, name = `Domain ${uniq()}`, sortOrder = 0) {
  const [row] = await db.query<{ id: string }>(
    `insert into domains (name, description, sort_order) values ($1, $2, $3) returning id`,
    [name, `${name} description`, sortOrder],
  );
  return row!.id;
}

export async function makeTopic(db: Db, domainId: string, name = `Topic ${uniq()}`) {
  const [row] = await db.query<{ id: string }>(
    `insert into topics (name, domain_id, description) values ($1, $2, $3) returning id`,
    [name, domainId, `${name} description`],
  );
  return row!.id;
}

export async function makeSubtopic(db: Db, topicId: string, name = `Subtopic ${uniq()}`) {
  const [row] = await db.query<{ id: string }>(
    `insert into subtopics (name, topic_id, description) values ($1, $2, $3) returning id`,
    [name, topicId, `${name} description`],
  );
  return row!.id;
}

export interface ResourceInput {
  title?: string;
  url?: string;
  status?: "draft" | "published" | "flagged" | "archived";
  resourceType?: string;
  skillLevel?: string;
  freeAccessStatus?: string;
  accessRequirements?: string;
  description?: string;
  lastCheckResult?: "pass" | "fail" | null;
  lastVerified?: string | null;
  topicIds?: string[];
}

export async function makeResource(db: Db, input: ResourceInput = {}) {
  const id = uniq();
  const [row] = await db.query<{ id: string }>(
    `insert into resources (title, url, description, learning_outcome, resource_type, skill_level,
       access_requirements, free_access_status, status, last_check_result, last_verified, citation)
     values ($1, $2, $3, 'You will understand the basics', $4, $5, $6, $7, $8, $9, $10, 'Example author')
     returning id`,
    [
      input.title ?? `Resource ${id}`,
      input.url ?? `https://example.org/${id}`,
      input.description ?? "A free learning resource",
      input.resourceType ?? "tutorial",
      input.skillLevel ?? "beginner",
      input.accessRequirements ?? "none",
      input.freeAccessStatus ?? "free",
      input.status ?? "published",
      input.lastCheckResult ?? null,
      input.lastVerified === undefined ? new Date().toISOString().slice(0, 10) : input.lastVerified,
    ],
  );
  for (const [i, topicId] of (input.topicIds ?? []).entries()) {
    await db.query(
      `insert into resource_topics (resource_id, topic_id, is_primary) values ($1, $2, $3)`,
      [row!.id, topicId, i === 0],
    );
  }
  return row!.id;
}

export async function makeProject(
  db: Db,
  input: { name?: string; difficulty?: string; status?: string } = {},
) {
  const id = uniq();
  const [row] = await db.query<{ id: string }>(
    `insert into contribution_projects (name, description, repo_url, difficulty, language, status, last_verified)
     values ($1, 'An open-source security project', $2, $3, 'Python', $4, current_date) returning id`,
    [
      input.name ?? `Project ${id}`,
      `https://github.com/example/${id}`,
      input.difficulty ?? "beginner",
      input.status ?? "published",
    ],
  );
  return row!.id;
}
