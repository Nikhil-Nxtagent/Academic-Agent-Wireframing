import { createFileRoute } from "@tanstack/react-router";
import { useStore } from "@/data/mockStore";
import { useAccess } from "@/lib/access";
import { OrgCard, PageHeader, Pager, SearchBox, Stat, usePagedSearch } from "@/components/super/super-ui";

export const Route = createFileRoute("/super/")({
  head: () => ({
    meta: [
      { title: "Super Admin Dashboard — Academic Agent" },
      { name: "description", content: "Overview of organisations, organisation admins and their access." },
      { property: "og:title", content: "Super Admin Dashboard — Academic Agent" },
      { property: "og:description", content: "Organisations, admins and assignments at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { institutions } = useStore();
  const access = useAccess();
  const list = usePagedSearch(institutions, (i) => [i.name, i.shortName, i.code]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader title="Dashboard" subtitle="Every organisation with its admins and what they can access." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Organisations" value={institutions.length} />
        <Stat label="Organisation admins" value={access.admins.length} />
        <Stat label="Active admins" value={access.admins.filter((a) => a.active).length} />
      </div>
      <SearchBox value={list.query} onChange={list.setQuery} placeholder="Search organisations by name or code…" />
      <div className="space-y-4">
        {list.pageItems.length === 0 && (
          <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">No organisations match "{list.query}".</div>
        )}
        {list.pageItems.map((inst) => <OrgCard key={inst.id} inst={inst} />)}
      </div>
      <Pager {...list} total={list.filtered.length} noun="organisations" />
    </div>
  );
}
