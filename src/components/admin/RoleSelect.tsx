"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ROLE_NAMES, type RoleName } from "@/types/database";

export function RoleSelect({
  userId,
  role,
  username,
}: {
  userId: string;
  role: RoleName;
  username: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const change = async (next: string) => {
    if (!window.confirm(`Change @${username} to ${next.replace("_", " ")}?`)) return;
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: next }),
    });
    if (!res.ok) setError((await res.json().catch(() => ({}))).message ?? "Failed");
    else {
      setError(null);
      router.refresh();
    }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <select
        aria-label={`Role for @${username}`}
        defaultValue={role}
        onChange={(e) => change(e.target.value)}
        className="rounded border border-white/20 bg-[var(--bg)] px-2 py-1"
      >
        {ROLE_NAMES.map((r) => (
          <option key={r} value={r}>
            {r.replace("_", " ")}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="text-xs text-[var(--warn)]">
          {error}
        </span>
      )}
    </span>
  );
}
