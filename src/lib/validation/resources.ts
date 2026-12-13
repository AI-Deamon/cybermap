import { z } from "zod";
import {
  ACCESS_REQUIREMENTS,
  FREE_ACCESS_STATUSES,
  RESOURCE_TYPES,
  SKILL_LEVELS,
} from "@/types/database";
import { uuid } from "./common";

/** FR-005 filters for GET /api/resources (data-model.md Resource.* enums). */
export const ResourceFilters = z.object({
  topic_id: uuid.optional(),
  skill_level: z.enum(SKILL_LEVELS).optional(),
  resource_type: z.enum(RESOURCE_TYPES).optional(),
  access_requirements: z.enum(ACCESS_REQUIREMENTS).optional(),
  free_access_status: z.enum(FREE_ACCESS_STATUSES).optional(),
});
export type ResourceFilters = z.infer<typeof ResourceFilters>;

export const SearchQuery = z.object({
  q: z.string().trim().min(2, "Type at least 2 characters").max(100),
  limit: z.coerce.number().int().min(1).max(25).default(10),
});
