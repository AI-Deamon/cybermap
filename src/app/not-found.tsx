import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-2xl font-bold">Not found</h1>
      <p className="mt-2 text-[var(--muted)]">
        That page doesn&apos;t exist or isn&apos;t published.
      </p>
      <Link href="/map" className="mt-4 inline-block underline">
        Back to the map
      </Link>
    </section>
  );
}
