import type { ReactNode } from "react";

/** Only http(s) URLs are linked; anything else (javascript:, data:, …) renders as text. */
export function safeHref(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function SafeLink({
  href,
  children,
  className,
  label,
}: {
  href: string | null | undefined;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const safe = safeHref(href);
  if (!safe) return <span className={className}>{children}</span>;
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={className}
      aria-label={label}
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
