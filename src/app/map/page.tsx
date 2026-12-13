import { MapExplorer } from "@/components/map/MapExplorer";
import { listDomains } from "@/lib/db/taxonomy";

export const metadata = { title: "Topic map · CyberMap" };
export const dynamic = "force-dynamic";

export default async function MapPage() {
  const domains = await listDomains();
  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-bold">Cybersecurity topic map</h1>
      <p className="mb-6 mt-2 text-[var(--muted)]">
        {domains.length} domains. Select one to explore its topics and subtopics.
      </p>
      <MapExplorer domains={domains} />
    </section>
  );
}
