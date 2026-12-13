"use client";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/db/client";

export function SignInButton({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="rounded bg-[var(--accent)] px-4 py-2 font-semibold text-black disabled:opacity-60"
      onClick={async () => {
        setBusy(true);
        const supabase = createSupabaseBrowserClient();
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "github",
          options: { redirectTo },
        });
        if (error) setBusy(false);
      }}
    >
      {busy ? "Redirecting to GitHub…" : "Sign in with GitHub"}
    </button>
  );
}
