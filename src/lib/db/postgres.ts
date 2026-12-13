import "server-only";
import postgres from "postgres";
import { getServerEnv } from "@/lib/env";
import type { Db } from "./types";

type Sql = postgres.Sql | postgres.TransactionSql;

function wrap(sql: Sql, inTx: boolean): Db {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rows = await sql.unsafe(text, params as any[]);
      return rows as unknown as T[];
    },
    async transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
      if (inTx) return fn(wrap(sql, true));
      return (sql as postgres.Sql).begin((tx) => fn(wrap(tx, true))) as Promise<T>;
    },
  };
}

export function createPostgresDb(): Db {
  const { DATABASE_URL } = getServerEnv();
  // Supabase's transaction pooler does not support prepared statements.
  const sql = postgres(DATABASE_URL, { prepare: false, max: 5, idle_timeout: 20 });
  return wrap(sql, false);
}
