import Link from "next/link";
import type { ReactNode } from "react";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/roles";

async function currentUser(): Promise<SessionUser | null> {
  try {
    return await getSessionUser();
  } catch {
    return null; // Auth not configured (e.g. local preview): behave as anonymous.
  }
}

export async function Header({ search }: { search?: ReactNode }) {
  const user = await currentUser();
  return (
    <header className="border-b border-white/10 bg-[var(--panel)]">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-3"
      >
        <Link href="/" className="text-lg font-bold">
          CyberMap
        </Link>
        <ul className="flex gap-4 text-sm">
          <li>
            <Link href="/map">Map</Link>
          </li>
          <li>
            <Link href="/contribute">Contribute</Link>
          </li>
          <li>
            <Link href="/submit">Submit a resource</Link>
          </li>
          {user && (
            <li>
              <Link href="/me/submissions">My submissions</Link>
            </li>
          )}
          {hasRole(user?.role, "reviewer") && (
            <li>
              <Link href="/admin/submissions">Dashboard</Link>
            </li>
          )}
        </ul>
        <div className="ml-auto flex items-center gap-4">
          {search}
          {user ? (
            <form action="/auth/signout" method="post" className="flex items-center gap-2 text-sm">
              <span className="text-[var(--muted)]">@{user.githubUsername ?? "you"}</span>
              <button type="submit" className="underline">
                Sign out
              </button>
            </form>
          ) : (
            <Link href="/sign-in" className="text-sm underline">
              Sign in
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
