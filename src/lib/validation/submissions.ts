import { z } from "zod";
import {
  ACCESS_REQUIREMENTS,
  FREE_ACCESS_STATUSES,
  REPORT_REASONS,
  RESOURCE_TYPES,
  ROLE_NAMES,
  SKILL_LEVELS,
} from "@/types/database";

const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "URL must start with http:// or https://");

/** data-model.md Submission.* — what a signed-in member may submit (FR-007). */
export const SubmissionInput = z.object({
  title: z.string().trim().min(1).max(200),
  url: httpUrl,
  description: z.string().trim().max(2000).default(""),
  learning_outcome: z.string().trim().max(500).default(""),
  resource_type: z.enum(RESOURCE_TYPES),
  skill_level: z.enum(SKILL_LEVELS),
  access_requirements: z.enum(ACCESS_REQUIREMENTS).default("none"),
  free_access_status: z.enum(FREE_ACCESS_STATUSES),
  citation: z.string().trim().min(1, "Say who made this resource").max(300),
  domain_id: z.string().uuid().nullish(),
  topic_id: z.string().uuid().nullish(),
});
export type SubmissionInput = z.infer<typeof SubmissionInput>;

/** Submission.review_notes is required when the decision is reject (FR-024). */
export const ReviewInput = z
  .object({
    decision: z.enum(["approve", "reject"]),
    review_notes: z.string().trim().max(2000).optional(),
    topic_id: z.string().uuid().optional(),
  })
  .refine((v) => v.decision !== "reject" || (v.review_notes ?? "").length > 0, {
    message: "Rejection needs review notes",
    path: ["review_notes"],
  });

export const ReportInput = z.object({
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).optional(),
});

export const ReportResolution = z.object({
  status: z.enum(["reviewed", "dismissed"]),
  notes: z.string().trim().max(2000).optional(),
  flag_resource: z.boolean().default(false),
});

export const VerifyInput = z.object({
  result: z.enum(["pass", "fail", "needs_update"]),
  notes: z.string().trim().max(2000).optional(),
});

export const RoleChange = z.object({
  role: z.enum(ROLE_NAMES),
  reason: z.string().trim().max(500).optional(),
});
