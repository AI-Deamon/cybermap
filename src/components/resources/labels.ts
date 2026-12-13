import type { FreeAccessStatus } from "@/types/database";

export const ACCESS_LABEL: Record<FreeAccessStatus, string> = {
  free: "Free",
  "free-with-registration": "Free with registration",
  "free-with-limitations": "Free with limitations",
  paid: "Paid",
  unknown: "Unknown",
};

export const titleCase = (s: string) => s.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
