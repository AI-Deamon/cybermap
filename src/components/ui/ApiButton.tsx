"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** A button that calls a JSON API, then refreshes the page. Shows the server's error message inline. */
export function ApiButton({
  url,
  method = "PUT",
  body,
  label,
  confirm: confirmText,
  className = "",
  getBody,
}: {
  url: string;
  method?: "PUT" | "POST" | "DELETE";
  body?: unknown;
  label: string;
  confirm?: string;
  className?: string;
  /** Read extra body fields at click time (e.g. a notes field). Return null to cancel. */
  getBody?: () => Record<string, unknown> | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    if (confirmText && !window.confirm(confirmText)) return;
    const extra = getBody ? getBody() : {};
    if (extra === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: method === "DELETE" ? undefined : JSON.stringify({ ...(body as object), ...extra }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message ?? data.error ?? `Failed (${res.status})`);
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className={`rounded border border-white/20 px-2 py-1 text-sm disabled:opacity-50 ${className}`}
      >
        {busy ? "…" : label}
      </button>
      {error && (
        <span role="alert" className="text-xs text-[var(--warn)]">
          {error}
        </span>
      )}
    </span>
  );
}
