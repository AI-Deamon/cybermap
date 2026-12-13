import { afterEach, describe, expect, it } from "vitest";
import { hasRole } from "@/lib/auth/roles";
import { AuthError, requireRole, requireUser } from "@/lib/auth/require-role";
import { setSessionResolver } from "@/lib/auth/session";
import type { RoleName } from "@/types/database";

const as = (role: RoleName | null) =>
  setSessionResolver(async () =>
    role ? { id: "u1", supabaseUserId: "s1", githubUsername: "x", role } : null,
  );

afterEach(() => setSessionResolver(null));

describe("hasRole", () => {
  it("orders roles community_member < reviewer < maintainer < administrator", () => {
    expect(hasRole("community_member", "reviewer")).toBe(false);
    expect(hasRole("reviewer", "reviewer")).toBe(true);
    expect(hasRole("maintainer", "reviewer")).toBe(true);
    expect(hasRole("administrator", "maintainer")).toBe(true);
    expect(hasRole("maintainer", "administrator")).toBe(false);
    expect(hasRole(null, "community_member")).toBe(false);
  });
});

describe("requireRole / requireUser", () => {
  it("throws 401 for anonymous visitors", async () => {
    as(null);
    await expect(requireUser()).rejects.toMatchObject({ status: 401 });
    await expect(requireRole("community_member")).rejects.toBeInstanceOf(AuthError);
  });

  it("throws 403 when the role is too low", async () => {
    as("community_member");
    await expect(requireRole("reviewer")).rejects.toMatchObject({ status: 403 });
  });

  it("returns the user when the role is high enough", async () => {
    as("maintainer");
    await expect(requireRole("reviewer")).resolves.toMatchObject({ role: "maintainer" });
  });
});
