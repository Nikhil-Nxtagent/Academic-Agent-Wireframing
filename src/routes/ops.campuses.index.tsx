import { INACTIVE_TAG as __OFF } from "@/data/mockStore";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MapPin, Pencil, ChevronRight } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NewButton, EmptyState, Pagination, usePagination } from "@/components/ops/ops-ui";
import { NewCampusDialog } from "@/components/ops/NewCampusDialog";
import { DeleteRecordButton } from "@/components/ops/DeleteRecordButton";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";
import { useStore, type Campus } from "@/data/mockStore";

export const Route = createFileRoute("/ops/campuses/")({
  head: () => ({
    meta: [
      { title: "Campuses — Operations Admin" },
      { name: "description", content: "Add campuses under a partner university and see the institutes on each one." },
      { property: "og:title", content: "Campuses — Operations Admin" },
      { property: "og:description", content: "Manage the campuses of a partner university." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CampusesPage,
});

function CampusesPage() {
  const { data, institution, setCampusActive } = useStore();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Campus | null>(null);
  const pg = usePagination(data.campuses, 25);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Campuses"
        subtitle={`Campuses of ${institution.name} — every institute belongs to one`}
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="campuses" />
            <BulkImportActions kind="campuses" to="/ops/campuses/import" />
            <NewButton label="New campus" onClick={() => setCreating(true)} />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {pg.pageItems.map((c) => {
          const schools = data.schools.filter((s) => s.campusId === c.id);
          const deptCount = data.departments.filter((d) =>
            schools.some((s) => s.id === d.schoolId),
          ).length;
          return (
            <SectionCard
              key={c.id}
              title={c.name}
              icon={<MapPin className="h-4 w-4" />}
              action={
                <div className="flex items-center gap-1">
                  <label className="mr-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Switch checked={c.active !== false} aria-label={`${c.name} active`} onCheckedChange={(v) => { setCampusActive(c.id, v); toast.success(`${c.name} ${v ? "activated" : "deactivated"}`); }} />
                    Active
                  </label>
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(c)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DeleteRecordButton kind="campus" id={c.id} />
                  <Link to="/ops/campuses/$campusId" params={{ campusId: c.id }}>
                    <Button variant="ghost" size="icon" aria-label="Open">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className={c.active === false ? __OFF : ""}>{c.code}</Badge>
                {c.active === false && <Badge variant="outline">Inactive</Badge>}
                {c.city && <span className="text-sm text-muted-foreground">{c.city}</span>}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {schools.length} {schools.length === 1 ? "institute" : "institutes"} · {deptCount}{" "}
                {deptCount === 1 ? "department" : "departments"}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {schools.map((s) => (
                  <Link key={s.id} to="/ops/institutes/$instituteId" params={{ instituteId: s.id }}>
                    <Badge variant="secondary" className={`hover:bg-accent-purple-soft/60 ${s.active === false || c.active === false ? __OFF : ""}`}>{s.name}</Badge>
                  </Link>
                ))}
                {schools.length === 0 && (
                  <Link to="/ops/institutes" className="text-sm text-accent-purple">
                    Add the first institute
                  </Link>
                )}
              </div>
            </SectionCard>
          );
        })}
      </div>

      <div className="mt-4">
        <Pagination {...pg} onPageChange={pg.setPage} label="campuses" />
      </div>

      {data.campuses.length === 0 && (
        <EmptyState
          title="No campuses yet"
          hint="A campus sits between the partner university and its institutes."
          action={<NewButton label="New campus" onClick={() => setCreating(true)} />}
        />
      )}

      <NewCampusDialog open={creating} onOpenChange={setCreating} />
      <NewCampusDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} campus={editing} />
    </div>
  );
}
