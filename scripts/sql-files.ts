import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** SQL files in `dir`, sorted by name, with their contents. */
export function sqlFiles(dir: string): { name: string; sql: string }[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((name) => ({ name, sql: readFileSync(join(dir, name), "utf8") }));
}
