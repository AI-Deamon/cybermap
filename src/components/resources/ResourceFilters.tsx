"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ACCESS_REQUIREMENTS,
  FREE_ACCESS_STATUSES,
  PUBLISHABLE_ACCESS,
  RESOURCE_TYPES,
  SKILL_LEVELS,
} from "@/types/database";
import { titleCase } from "./labels";

const FILTERS = [
  { key: "skill_level", label: "Skill level", options: SKILL_LEVELS },
  { key: "resource_type", label: "Type", options: RESOURCE_TYPES },
  { key: "access_requirements", label: "Access", options: ACCESS_REQUIREMENTS },
  {
    key: "free_access_status",
    label: "Free access",
    options: FREE_ACCESS_STATUSES.filter((s) =>
      (PUBLISHABLE_ACCESS as readonly string[]).includes(s),
    ),
  },
] as const;

/** FR-005 filters, kept in the URL so filtered views can be shared and deep-linked. */
export function ResourceFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return (
    <form
      aria-label="Filter resources"
      className="flex flex-wrap gap-3"
      onSubmit={(e) => e.preventDefault()}
    >
      {FILTERS.map((f) => (
        <label key={f.key} className="flex flex-col text-xs">
          {f.label}
          <select
            className="mt-1 rounded border border-white/20 bg-[var(--panel)] px-2 py-1 text-sm"
            value={params.get(f.key) ?? ""}
            onChange={(e) => set(f.key, e.target.value)}
          >
            <option value="">Any</option>
            {f.options.map((o) => (
              <option key={o} value={o}>
                {titleCase(o)}
              </option>
            ))}
          </select>
        </label>
      ))}
    </form>
  );
}
