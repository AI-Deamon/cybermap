/** Content-Security-Policy for pages, with a per-request nonce Next.js applies to its own scripts. */
export function buildCsp(
  nonce: string,
  opts: { supabaseUrl?: string; dev?: boolean } = {},
): string {
  const connect = ["'self'", opts.supabaseUrl].filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.dev ? " 'unsafe-eval'" : ""}`,
    // React style attributes and the D3 map set inline styles.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://avatars.githubusercontent.com",
    "font-src 'self'",
    `connect-src ${connect}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self' https://github.com" + (opts.supabaseUrl ? ` ${opts.supabaseUrl}` : ""),
    "object-src 'none'",
    ...(opts.dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
