import { handle, json } from "@/lib/api/respond";
import { listDomains } from "@/lib/db/taxonomy";

/** GET /api/domains — tier 1 of 3 (FR-001). Domains are flat. */
export const GET = handle(async () => json({ domains: await listDomains() }));
