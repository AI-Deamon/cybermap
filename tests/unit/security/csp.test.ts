import { describe, expect, it } from "vitest";
import { buildCsp } from "@/lib/security/csp";

describe("buildCsp (T112)", () => {
  it("uses the nonce, forbids framing and plugins, and allows Supabase connections", () => {
    const csp = buildCsp("abc123", { supabaseUrl: "https://x.supabase.co" });
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("connect-src 'self' https://x.supabase.co");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows eval only in development", () => {
    expect(buildCsp("n", { dev: true })).toContain("'unsafe-eval'");
  });
});
