import type { RoleName } from "@/types/database";

const RANK: Record<RoleName, number> = {
  community_member: 1,
  reviewer: 2,
  maintainer: 3,
  administrator: 4,
};

/** True when `role` is `min` or higher. Higher roles include every lower capability. */
export function hasRole(role: RoleName | null | undefined, min: RoleName): boolean {
  if (!role) return false;
  return RANK[role] >= RANK[min];
}
