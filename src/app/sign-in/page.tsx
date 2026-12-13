import { safeNextPath } from "@/lib/auth/callback";
import { SignInButton } from "./SignInButton";

export const metadata = { title: "Sign in · CyberMap" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next ?? null);
  return (
    <section className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-bold">Sign in</h1>
      <p className="mt-3 text-[var(--muted)]">
        You need a GitHub account to submit resources. Browsing, searching and reporting a broken
        link need no account.
      </p>
      {sp.error && (
        <p role="alert" className="mt-4 rounded border border-[var(--warn)] p-3 text-[var(--warn)]">
          Sign-in didn&apos;t complete. Please try again.
        </p>
      )}
      <div className="mt-6">
        <SignInButton next={next} />
      </div>
    </section>
  );
}
