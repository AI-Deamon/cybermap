import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isBlockedAddress, safeFetch } from "@/lib/security/safe-fetch";

describe("isBlockedAddress (T084)", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd00:ec2::254",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:169.254.169.254",
    "64:ff9b::a00:1",
    "not-an-ip",
  ])("blocks %s", (ip) => expect(isBlockedAddress(ip)).toBe(true));

  it.each(["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"])(
    "allows %s",
    (ip) => expect(isBlockedAddress(ip)).toBe(false),
  );
});

describe("safeFetch (T084)", () => {
  let server: http.Server;
  let base: string;
  const local = (ip: string) => ip === "127.0.0.1";
  const lookup = async (host: string) =>
    host === "internal.test"
      ? [{ address: "10.0.0.5", family: 4 }]
      : host === "meta.test"
        ? [{ address: "169.254.169.254", family: 4 }]
        : host === "v6.test"
          ? [{ address: "::1", family: 6 }]
          : [{ address: "127.0.0.1", family: 4 }];

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const u = new URL(req.url!, "http://x");
      if (u.pathname === "/ok") return res.end("fine");
      if (u.pathname === "/head-405") {
        if (req.method === "HEAD") {
          res.statusCode = 405;
          return res.end();
        }
        return res.end("ok");
      }
      if (u.pathname === "/gone") {
        res.statusCode = 404;
        return res.end();
      }
      if (u.pathname === "/to-internal") {
        res.writeHead(302, { location: "http://internal.test/" });
        return res.end();
      }
      if (u.pathname === "/loop") {
        const n = Number(u.searchParams.get("n") ?? 0);
        res.writeHead(302, { location: `/loop?n=${n + 1}` });
        return res.end();
      }
      if (u.pathname === "/slow") return setTimeout(() => res.end("late"), 2000);
      if (u.pathname === "/big") {
        if (req.method === "HEAD") {
          res.statusCode = 405;
          return res.end();
        }
        res.write(Buffer.alloc(600_000));
        res.write(Buffer.alloc(600_000));
        return res.end();
      }
      res.statusCode = 500;
      res.end();
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://localhost:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  const f = (path: string, extra = {}) =>
    safeFetch(`${base}${path}`, { lookup, isAllowedAddress: local, ...extra });

  it("fetches a reachable URL, falling back to GET when HEAD is rejected", async () => {
    expect(await f("/ok")).toMatchObject({ ok: true, status: 200 });
    expect(await f("/head-405")).toMatchObject({ ok: true, status: 200 });
    expect(await f("/gone")).toMatchObject({ ok: false, status: 404 });
  });

  it("blocks private, metadata and loopback targets by default", async () => {
    for (const url of [
      "http://internal.test/",
      "http://meta.test/latest/meta-data",
      "http://v6.test/",
      "http://127.0.0.1/",
      "http://[::1]/",
      "http://169.254.169.254/",
    ]) {
      expect((await safeFetch(url, { lookup })).error).toBe("blocked_address");
    }
  });

  it("blocks redirects into private ranges", async () => {
    expect(await f("/to-internal")).toMatchObject({
      ok: false,
      error: "blocked_address",
      redirects: 1,
    });
  });

  it("fails after more than 3 redirects", async () => {
    expect(await f("/loop")).toMatchObject({
      ok: false,
      error: "too_many_redirects",
      redirects: 3,
    });
  });

  it("rejects non-http(s) schemes and credentials in URLs", async () => {
    for (const url of [
      "file:///etc/passwd",
      "ftp://example.org/",
      "gopher://x/",
      "javascript:alert(1)",
      "not a url",
      "http://user:pw@example.org/",
    ]) {
      expect((await safeFetch(url, { lookup })).error).toBe("blocked_scheme");
    }
  });

  it("enforces the timeout and the 1 MB body cap", async () => {
    expect((await f("/slow", { timeoutMs: 200 })).error).toBe("timeout");
    expect(
      (await safeFetch(`${base}/big`, { lookup, isAllowedAddress: local, maxBytes: 1_000_000 }))
        .error,
    ).toBe("too_large");
  });
});
