import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts", "src/app/api/**/*.ts"],
      // Thin adapters over live services (Supabase Auth, Postgres); exercised by E2E and production, not unit tests.
      exclude: [
        "src/lib/db/client.ts",
        "src/lib/db/server.ts",
        "src/lib/db/admin.ts",
        "src/lib/db/postgres.ts",
        "src/types/**",
      ],
      // Constitution: coverage must remain above 85%.
      thresholds: { lines: 85, functions: 85, statements: 85, branches: 80 },
    },
  },
});
