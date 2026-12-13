// T113: performance check against a running server (default http://127.0.0.1:3000).
// Targets (plan.md): page load <2s, API p95 <200ms, search <500ms. Map frame rate is measured in
// the browser by tests/e2e/perf.spec.ts.
const base = process.env.PERF_BASE_URL ?? "http://127.0.0.1:3000";

async function time(path: string): Promise<number> {
  const start = performance.now();
  const res = await fetch(base + path);
  await res.arrayBuffer();
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return performance.now() - start;
}
const p95 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * 0.95) - 1]!;

async function main() {
  const { domains } = await (await fetch(`${base}/api/domains`)).json();
  const { topics } = await (await fetch(`${base}/api/topics?domain_id=${domains[0].id}`)).json();
  const checks: { name: string; paths: string[]; limit: number; stat: "max" | "p95" }[] = [
    {
      name: "page load",
      paths: ["/", "/map", `/topics/${topics[0].id}`, "/contribute"],
      limit: 2000,
      stat: "max",
    },
    {
      name: "API",
      paths: [
        "/api/domains",
        `/api/topics?domain_id=${domains[0].id}`,
        `/api/resources?topic_id=${topics[0].id}`,
        "/api/contribution-projects",
      ],
      limit: 200,
      stat: "p95",
    },
    {
      name: "search",
      paths: ["/api/search?q=xs", "/api/search?q=network", "/api/search?q=crypto"],
      limit: 500,
      stat: "p95",
    },
  ];
  for (const p of checks[0]!.paths) await time(p); // warm up
  let failed = false;
  for (const c of checks) {
    const samples: number[] = [];
    for (let i = 0; i < 20; i++) for (const p of c.paths) samples.push(await time(p));
    const value = c.stat === "max" ? Math.max(...samples) : p95(samples);
    const ok = value < c.limit;
    failed ||= !ok;
    console.log(
      `${ok ? "ok  " : "FAIL"} ${c.name.padEnd(10)} ${c.stat} ${value.toFixed(0)}ms (limit ${c.limit}ms, ${samples.length} requests)`,
    );
  }
  process.exit(failed ? 1 : 0);
}
main();
