import { handle, json } from "@/lib/api/respond";
import { search } from "@/lib/db/search";
import { parseQuery } from "@/lib/validation/common";
import { SearchQuery } from "@/lib/validation/resources";

/** GET /api/search?q= — global type-ahead (FR-013). */
export const GET = handle(async (request: Request) => {
  const { q, limit } = parseQuery(SearchQuery, request.url);
  return json({ results: await search(q, limit) });
});
