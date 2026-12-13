import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";

/**
 * SSRF-safe fetcher for the link checker (research.md → SSRF). It:
 * - allows http(s) only
 * - checks every resolved address at connect time (also stops DNS rebinding)
 * - re-checks every redirect hop, at most 3
 * - has a 10s overall timeout and reads at most 1 MB of body
 * - tries HEAD, then falls back to GET when the server rejects HEAD
 */

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  blocked.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const)
  blocked.addSubnet(net, prefix, "ipv6");

/** True for private, loopback, link-local, CGNAT, metadata, documentation and multicast addresses. */
export function isBlockedAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return blocked.check(ip, "ipv4");
  if (family === 6) {
    const lower = ip.toLowerCase();
    // IPv4-mapped (::ffff:a.b.c.d or ::ffff:hhhh:hhhh) and IPv4-compatible forms: judge the embedded IPv4.
    const mapped = lower.match(/^(?:0{0,4}:){0,5}(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return blocked.check(mapped[1]!, "ipv4");
    const hex = lower.match(/^(?:0{0,4}:){0,5}ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const a = parseInt(hex[1]!, 16),
        b = parseInt(hex[2]!, 16);
      return blocked.check(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`, "ipv4");
    }
    return blocked.check(ip, "ipv6");
  }
  return true; // not an IP at all
}

export type LookupFn = (hostname: string) => Promise<LookupAddress[]>;

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  /** Test hook: DNS resolver. */
  lookup?: LookupFn;
  /** Test hook: overrides the address check (e.g. to reach a local test server). */
  isAllowedAddress?: (ip: string) => boolean;
}

export interface SafeFetchResult {
  ok: boolean;
  status: number | null;
  finalUrl: string;
  redirects: number;
  bytes: number;
  error?:
    | "blocked_scheme"
    | "blocked_address"
    | "too_many_redirects"
    | "timeout"
    | "network"
    | "too_large";
}

const defaultLookup: LookupFn = (hostname) =>
  new Promise((resolve, reject) =>
    dnsLookup(hostname, { all: true, verbatim: true }, (err, addrs) =>
      err ? reject(err) : resolve(addrs),
    ),
  );

class FetchFailure extends Error {
  constructor(public readonly kind: NonNullable<SafeFetchResult["error"]>) {
    super(kind);
  }
}

/** One request, no redirects followed. Resolves with the status and Location header. */
function requestOnce(
  url: URL,
  method: "HEAD" | "GET",
  opts: Required<Pick<SafeFetchOptions, "maxBytes" | "lookup" | "isAllowedAddress">>,
  signal: AbortSignal,
): Promise<{ status: number; location: string | null; bytes: number }> {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.request(
      url,
      {
        method,
        signal,
        headers: {
          "user-agent": "CyberMapLinkCheck/1.0 (+https://github.com/cybermap)",
          accept: "*/*",
        },
        // Every connection's address is checked here, after DNS, so a rebinding answer can't slip through.
        lookup: (hostname, options, cb) => {
          const host = hostname.replace(/^\[|\]$/g, "");
          const literal = isIP(host);
          const resolved: Promise<LookupAddress[]> = literal
            ? Promise.resolve([{ address: host, family: literal }])
            : opts.lookup(host);
          resolved.then(
            (addrs) => {
              const bad =
                addrs.length === 0 || addrs.some((a) => !opts.isAllowedAddress(a.address));
              if (bad) return cb(new FetchFailure("blocked_address"), "", 4);
              // Node asks for all addresses (Happy Eyeballs) when options.all is set.
              if ((options as { all?: boolean }).all)
                return (cb as unknown as (e: null, a: LookupAddress[]) => void)(null, addrs);
              cb(null, addrs[0]!.address, addrs[0]!.family);
            },
            (err) => cb(err, "", 4),
          );
        },
      },
      (res) => {
        let bytes = 0;
        res.on("data", (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > opts.maxBytes) {
            res.destroy();
            reject(new FetchFailure("too_large"));
          }
        });
        res.on("end", () =>
          resolve({ status: res.statusCode ?? 0, location: res.headers.location ?? null, bytes }),
        );
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end();
  });
}

/** Reachable server: 2xx/3xx, or a server that refuses bots (401/403/429) but clearly exists. */
const REACHABLE = (s: number) => (s >= 200 && s < 400) || s === 401 || s === 403 || s === 429;

export async function safeFetch(
  input: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const opts = {
    maxBytes: options.maxBytes ?? 1_000_000,
    lookup: options.lookup ?? defaultLookup,
    isAllowedAddress: options.isAllowedAddress ?? ((ip: string) => !isBlockedAddress(ip)),
  };
  const maxRedirects = options.maxRedirects ?? 3;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
  let url: URL;
  let redirects = 0;
  let bytes = 0;
  const result = (r: Partial<SafeFetchResult>): SafeFetchResult => ({
    ok: false,
    status: null,
    finalUrl: url?.href ?? input,
    redirects,
    bytes,
    ...r,
  });
  try {
    try {
      url = new URL(input);
    } catch {
      return result({ error: "blocked_scheme" });
    }
    let method: "HEAD" | "GET" = "HEAD";
    for (;;) {
      if (url.protocol !== "http:" && url.protocol !== "https:")
        return result({ error: "blocked_scheme" });
      if (url.username || url.password) return result({ error: "blocked_scheme" });
      // Node skips the lookup hook for IP-literal hosts, so check those here.
      const literal = url.hostname.replace(/^\[|\]$/g, "");
      if (isIP(literal) && !opts.isAllowedAddress(literal))
        return result({ error: "blocked_address" });
      const res = await requestOnce(url, method, opts, controller.signal);
      bytes += res.bytes;
      if (res.status >= 300 && res.status < 400 && res.location) {
        if (redirects >= maxRedirects)
          return result({ status: res.status, error: "too_many_redirects" });
        redirects++;
        url = new URL(res.location, url);
        continue;
      }
      if (
        method === "HEAD" &&
        (res.status === 405 || res.status === 501 || res.status === 403 || res.status === 404)
      ) {
        method = "GET"; // some servers mishandle HEAD
        continue;
      }
      return result({ ok: REACHABLE(res.status), status: res.status });
    }
  } catch (err) {
    if (err instanceof FetchFailure) return result({ error: err.kind });
    const cause = (err as { cause?: unknown })?.cause;
    if (cause instanceof FetchFailure) return result({ error: cause.kind });
    if (controller.signal.aborted) return result({ error: "timeout" });
    return result({ error: "network" });
  } finally {
    clearTimeout(timer);
  }
}
