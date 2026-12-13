import Link from "next/link";
import type { ReactNode } from "react";
import { hasRole } from "@/lib/auth/roles";
import { requirePageRole } from "@/lib/auth/page-guard";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requirePageRole("reviewer", "/admin/submissions");
  const links = [
    { href: "/admin/submissions", label: "Submissions", min: "reviewer" },
    { href: "/admin/reports", label: "Reports", min: "reviewer" },
    { href: "/admin/verification", label: "Verification", min: "maintainer" },
    { href: "/admin/audit", label: "Audit log", min: "maintainer" },
    { href: "/admin/users", label: "Users", min: "administrator" },
  ] as const;
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <nav
        aria-label="Dashboard"
        className="mb-6 flex flex-wrap gap-4 border-b border-white/10 pb-3 text-sm"
      >
        {links
          .filter((l) => hasRole(user.role, l.min))
          .map((l) => (
            <Link key={l.href} href={l.href} className="underline-offset-4 hover:underline">
              {l.label}
            </Link>
          ))}
        <span className="ml-auto text-[var(--muted)]">
          Signed in as {user.role.replace("_", " ")}
        </span>
      </nav>
      {children}
    </div>
  );
}
