import Link from "next/link";

export default function HomePage() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-4xl font-bold">CyberMap</h1>
      <p className="mt-4 text-lg text-[var(--muted)]">
        Free, verified cybersecurity learning resources, organised as a map of domains, topics and
        subtopics.
      </p>
      <p className="mt-8 flex gap-4">
        <Link className="rounded bg-[var(--accent)] px-4 py-2 font-semibold text-black" href="/map">
          Explore the map
        </Link>
        <Link className="rounded border border-[var(--muted)] px-4 py-2" href="/contribute">
          Contribute to open source
        </Link>
      </p>
    </section>
  );
}
