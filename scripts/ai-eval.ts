// T110 / SC-004: asks every question in tests/eval/ai-questions.json through the real pipeline
// (retrieve → model → grounding) and passes when ≥80% of answers link at least one relevant resource.
// Run against production data (DATABASE_URL), or the seed catalog with E2E_FIXTURES=1 and no DATABASE_URL.
import { readFileSync } from "node:fs";
import { askModel } from "@/lib/ai/client";
import { ground } from "@/lib/ai/grounding";
import { buildMessages } from "@/lib/ai/prompt";
import { retrieve } from "@/lib/ai/retrieve";

interface Case {
  question: string;
  relevant_urls: string[];
}
const PASS_RATE = 0.8;

async function main() {
  const cases: Case[] = JSON.parse(readFileSync("tests/eval/ai-questions.json", "utf8"));
  let hits = 0;
  let errors = 0;
  for (const c of cases) {
    const retrieved = await retrieve(c.question);
    let linked: string[] = [];
    try {
      linked = retrieved.length
        ? ground(await askModel(buildMessages(c.question, retrieved)), retrieved).resources.map(
            (r) => r.url,
          )
        : [];
    } catch (err) {
      errors++;
      console.log(`ERR  ${c.question} (${err instanceof Error ? err.message : err})`);
      continue;
    }
    const hit = linked.some((u) => c.relevant_urls.includes(u));
    if (hit) hits++;
    console.log(`${hit ? "hit " : "miss"} ${c.question}  → ${linked.length} link(s)`);
  }
  const rate = hits / cases.length;
  console.log(
    `\n${hits}/${cases.length} relevant (${(rate * 100).toFixed(1)}%), ${errors} errors. SC-004 needs ≥${PASS_RATE * 100}%.`,
  );
  process.exit(rate >= PASS_RATE ? 0 : 1);
}
main();
