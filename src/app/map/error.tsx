"use client";

export default function MapError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="mx-auto max-w-3xl px-6 py-16" role="alert">
      <h1 className="text-xl font-semibold">The map couldn&apos;t load</h1>
      <button type="button" onClick={reset} className="mt-4 underline">
        Try again
      </button>
    </section>
  );
}
