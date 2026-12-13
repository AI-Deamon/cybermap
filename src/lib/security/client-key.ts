import { createHash } from "node:crypto";

/** First hop of X-Forwarded-For (set by Vercel), else X-Real-IP. */
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** data-model.md ResourceReport.reporter_key_hash: salted SHA-256 of the IP. The raw IP is never stored. */
export function hashClientKey(ip: string, salt = process.env.IP_HASH_SALT ?? ""): string {
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}
