#!/usr/bin/env node
// Fails when any installed production dependency uses a license outside the
// MIT-compatible allowlist (constitution: Open Source Compliance).
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const ALLOWED = new Set([
  "MIT",
  "MIT-0",
  "ISC",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "Apache-2.0",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "Unlicense",
  "Python-2.0",
  "CC-BY-4.0",
]);

function licensesOf(pkg) {
  const raw = pkg.license ?? pkg.licenses;
  if (!raw) return [];
  if (typeof raw === "string") return raw.replace(/[()]/g, "").split(/\s+(?:OR|AND)\s+/);
  if (Array.isArray(raw)) return raw.map((l) => (typeof l === "string" ? l : l.type));
  return [raw.type];
}

function isAllowed(pkg) {
  const raw = typeof pkg.license === "string" ? pkg.license : "";
  const parts = licensesOf(pkg);
  if (parts.length === 0) return false;
  // "A OR B" is fine if any option is allowed; "A AND B" needs all allowed.
  return /\sAND\s/.test(raw)
    ? parts.every((l) => ALLOWED.has(l))
    : parts.some((l) => ALLOWED.has(l));
}

// Reviewed exceptions: weak-copyleft packages used unmodified (dev/build tooling, or a
// dynamically linked optional native library). Using them does not affect the MIT
// licensing of CyberMap's own code. Any new exception needs a PR with reviewer sign-off.
const EXCEPTIONS = new Map([
  ["axe-core", "MPL-2.0, dev-only accessibility testing"],
  ["@axe-core/playwright", "MPL-2.0, dev-only accessibility testing"],
  ["lightningcss", "MPL-2.0, CSS build tool used by Tailwind"],
  ["@img/sharp-libvips-", "LGPL-3.0, optional dynamically linked image library used by Next.js"],
]);
const isException = (name) =>
  [...EXCEPTIONS.keys()].some((k) =>
    k.endsWith("-") ? name.startsWith(k) : name === k || name.startsWith(`${k}-`),
  );

const root = process.cwd();
const store = join(root, "node_modules", ".pnpm");
const seen = new Map();
const dirs = existsSync(store) ? readdirSync(store) : [];
for (const entry of dirs) {
  const nm = join(store, entry, "node_modules");
  if (!existsSync(nm)) continue;
  for (const name of readdirSync(nm)) {
    const pkgDirs = name.startsWith("@")
      ? readdirSync(join(nm, name)).map((n) => join(nm, name, n))
      : [join(nm, name)];
    for (const dir of pkgDirs) {
      const file = join(dir, "package.json");
      if (!existsSync(file)) continue;
      try {
        const pkg = JSON.parse(readFileSync(file, "utf8"));
        if (pkg.name && pkg.version) seen.set(`${pkg.name}@${pkg.version}`, pkg);
      } catch {
        /* ignore unreadable manifests */
      }
    }
  }
}

const bad = [...seen.entries()].filter(([, pkg]) => !isAllowed(pkg));
const failures = bad.filter(([, pkg]) => !isException(pkg.name));
console.log(
  `license-check: ${seen.size} packages scanned, ${failures.length} outside the allowlist`,
);
for (const [id, pkg] of failures)
  console.log(`  ${id}: ${JSON.stringify(pkg.license ?? pkg.licenses ?? "none")}`);
process.exit(failures.length ? 1 : 0);
