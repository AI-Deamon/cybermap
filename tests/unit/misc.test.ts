import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AiUnavailableError, askModel, setAiTimeoutForTests } from "@/lib/ai/client";
import { toOrQuery } from "@/lib/ai/retrieve";
import { handle } from "@/lib/api/respond";
import { AuthError } from "@/lib/auth/require-role";
import { aiModels, getAiEnv, getPublicEnv } from "@/lib/env";
import { errorFields, log } from "@/lib/log";
import { safeFetch } from "@/lib/security/safe-fetch";
import { clientIp, hashClientKey } from "@/lib/security/client-key";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  setAiTimeoutForTests(null);
});

describe("respond.handle", () => {
  it("maps AuthError, ZodError and unknown errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = (err: unknown) =>
      handle(async () => {
        throw err;
      })();
    expect((await h(new AuthError(401, "x"))).status).toBe(401);
    expect((await h(new AuthError(403, "x"))).status).toBe(403);
    expect((await h(z.string().safeParse(1).error)).status).toBe(422);
    expect((await h(new Error("boom"))).status).toBe(500);
  });
});

describe("log", () => {
  it("writes one JSON line per level and skips debug in tests", () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    log("debug", "hidden");
    log("info", "a", { n: 1 });
    log("warn", "b");
    log("error", "c");
    expect(out).toHaveBeenCalledTimes(1);
    expect(JSON.parse(out.mock.calls[0]![0] as string)).toMatchObject({
      level: "info",
      event: "a",
      n: 1,
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(err).toHaveBeenCalledTimes(1);
    expect(errorFields("plain")).toEqual({ error: "plain" });
    expect(errorFields(new TypeError("t"))).toMatchObject({ error: "t", name: "TypeError" });
  });
});

describe("env", () => {
  it("parses public and AI settings and orders models without duplicates", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    expect(getPublicEnv().NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(getAiEnv().AI_BASE_URL).toBe("https://openrouter.ai/api/v1");
    expect(aiModels({ AI_MODEL: "a", AI_FALLBACK_MODELS: "b, a ,c," })).toEqual(["a", "b", "c"]);
  });
});

describe("client key", () => {
  it("uses the first forwarded hop and hashes with the salt", () => {
    expect(
      clientIp(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } })),
    ).toBe("1.2.3.4");
    expect(clientIp(new Request("http://x", { headers: { "x-real-ip": "5.6.7.8" } }))).toBe(
      "5.6.7.8",
    );
    expect(clientIp(new Request("http://x"))).toBe("unknown");
    expect(hashClientKey("1.2.3.4", "a")).not.toBe(hashClientKey("1.2.3.4", "b"));
  });
});

describe("retrieval query", () => {
  it("builds an OR prefix query from words of 2+ characters", () => {
    expect(toOrQuery("How does XSS work? a")).toBe("how:* | does:* | xss:* | work:*");
    expect(toOrQuery("? !")).toBeNull();
  });
});

describe("askModel failure modes", () => {
  it("is unavailable when no API key is set", async () => {
    vi.stubEnv("AI_API_KEY", "");
    await expect(askModel([])).rejects.toMatchObject({ reason: "not_configured" });
  });

  it("is unavailable on empty content or network failure", async () => {
    vi.stubEnv("AI_API_KEY", "k");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ choices: [] }))),
    );
    await expect(askModel([])).rejects.toBeInstanceOf(AiUnavailableError);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    await expect(askModel([])).rejects.toMatchObject({ reason: "error" });
  });
});

describe("safeFetch default resolver", () => {
  it("resolves localhost with real DNS and blocks it", async () => {
    expect((await safeFetch("http://localhost:9/")).error).toBe("blocked_address");
  });
});

describe("memory limiter", () => {
  it("allows N per window per key, then reports Retry-After", async () => {
    const { createMemoryLimiter } = await import("@/lib/security/rate-limit");
    let now = 0;
    const limit = createMemoryLimiter(2, 60_000, () => now);
    expect(limit("a").ok).toBe(true);
    expect(limit("a").ok).toBe(true);
    expect(limit("a")).toEqual({ ok: false, retryAfter: 60 });
    expect(limit("b").ok).toBe(true);
    now = 60_001;
    expect(limit("a").ok).toBe(true);
  });
});
