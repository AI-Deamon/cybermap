import { handle, json } from "@/lib/api/respond";
import { listPublishedResources } from "@/lib/db/resources";
import { parseQuery } from "@/lib/validation/common";
import { ResourceFilters } from "@/lib/validation/resources";

/** GET /api/resources — published resources with FR-005 filters (FR-002, FR-016). */
export const GET = handle(async (request: Request) => {
  const filters = parseQuery(ResourceFilters, request.url);
  return json({ resources: await listPublishedResources(filters) });
});
