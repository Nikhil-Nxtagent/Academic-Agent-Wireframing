import { INACTIVE_TAG as __OFF } from "@/data/mockStore";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Building2, Pencil, Trash2, ChevronRight, MapPin } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { useStore, deansOfSchool, type School } from "@/data/mockStore";
import {
  EntityDialog, NewButton, EmptyState, ConfirmDelete, dependentLabel, Pagination, usePagination,
} from "@/components/ops/ops-ui";
import { describeDeletion } from "@/lib/ops/deletion";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";

export const Route = createFileRoute("/ops/institutes/")({
  head: () => ({
    meta: [
      { title: "Institutes — Operations Admin" },
      { name: "description", content: "Create institutes and see the departments and deans assigned to each." },
      { property: "og:title", content: "Institutes — Operations Admin" },
      { property: "og:description", content: "Manage institutes, deans and departments." },
    ],
  }),
  component: InstitutesPage,
});

function InstitutesPage() {
  const { data, saveSchool, deleteSchool, activeCampusId, setSchoolActive } = useStore();
  const [editing, setEditing] = useState<School | null>(null);
  const [deleting, setDeleting] = useState<School | null>(null);

  // Anyone who can lead an institute; deans first so the common pick is on top.
  const leaderOptions = [
    ...[...data.users]
      .slice()
      .sort((a, b) => (a.role === "dean" ? -1 : b.role === "dean" ? 1 : 0))
      .map((u) => ({ value: u.id, label: u.designation ? `${u.name} · ${u.designation}` : u.name })),
  ];

  // Every institute lives on a campus of the active partner.
  const campusOptions = data.campuses.map((c) => ({ value: c.id, label: `${c.name} · ${c.code}` }));
  const defaultCampusId = activeCampusId ?? data.campuses[0]?.id ?? "";

  const fields = [
    { key: "name", label: "Institute name", type: "text" as const, placeholder: "School of Engineering" },
    { key: "code", label: "Institute code", type: "text" as const, placeholder: "SOE" },
    { key: "campusId", label: "Campus", type: "select" as const, options: campusOptions },
    { key: "description", label: "Description", type: "textarea" as const, placeholder: "What this institute covers" },
    { key: "deanIds", label: "Deans (optional)", type: "multiselect" as const, options: leaderOptions, placeholder: "Select deans" },
  ];

  const delReport = deleting ? describeDeletion(data, "school", deleting.id) : null;

  const pg = usePagination(data.schools, 25);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Institutes"
        subtitle="Manage institutes, assign deans and departments"
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="institutes" />
            <BulkImportActions kind="schools" to="/ops/institutes/import" />
            <EntityDialog
              title="New institute"
              fields={fields}
              initial={{ campusId: defaultCampusId, deanIds: "" }}
              trigger={<NewButton label="New institute" />}
              onSubmit={(v) =>
                v.name &&
                saveSchool({
                  name: v.name,
                  code: v.code,
                  description: v.description,
                  campusId: v.campusId || defaultCampusId,
                  deanIds: v.deanIds.split(";").filter(Boolean),
                })
              }
            />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {pg.pageItems.map((s) => {
          const deps = data.departments.filter((d) => d.schoolId === s.id);
          const deans = deansOfSchool(data, s.id);
          return (
            <SectionCard
              key={s.id}
              title={s.name}
              icon={<Building2 className="h-4 w-4" />}
              action={
                <div className="flex items-center gap-1">
                  <label className="mr-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Switch checked={s.active !== false} aria-label={`${s.name} active`} onCheckedChange={(v) => { setSchoolActive(s.id, v); toast.success(`${s.name} ${v ? "activated" : "deactivated"}`); }} />
                    Active
                  </label>
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(s)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setDeleting(s)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <Link to="/ops/institutes/$instituteId" params={{ instituteId: s.id }}>
                    <Button variant="ghost" size="icon" aria-label="Open">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              }
            >
              <Link
                to="/ops/institutes/$instituteId"
                params={{ instituteId: s.id }}
                className="text-sm font-medium text-accent-purple"
              >
                Open institute
              </Link>
              {s.code && <Badge variant="secondary" className={`ml-2 ${s.active === false ? __OFF : ""}`}>{s.code}</Badge>}
              {s.active === false && <Badge variant="outline" className="ml-2">Inactive</Badge>}
              <Badge variant="outline" className={`ml-2 gap-1 ${data.campuses.find((c) => c.id === s.campusId)?.active === false ? __OFF : ""}`}>
                <MapPin className="h-3 w-3" />
                {data.campuses.find((c) => c.id === s.campusId)?.name ?? "No campus"}
              </Badge>
              {s.description && <p className="mt-2 text-sm text-muted-foreground">{s.description}</p>}

              <div className="mt-4 text-xs uppercase tracking-wide text-muted-foreground">Departments</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {deps.map((d) => (
                  <Link key={d.id} to="/ops/departments/$deptId" params={{ deptId: d.id }}>
                    <Badge variant="secondary" className="hover:bg-accent-purple-soft/60">{d.name}</Badge>
                  </Link>
                ))}
                {deps.length === 0 && (
                  <Link to="/ops/departments" className="text-sm text-accent-purple">Add the first department</Link>
                )}
              </div>
              <div className="mt-4 text-xs uppercase tracking-wide text-muted-foreground">Deans</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {deans.map((d) => <Badge key={d.id}>{d.name}</Badge>)}
                {deans.length === 0 && <span className="text-sm text-muted-foreground">No dean assigned</span>}
              </div>
            </SectionCard>
          );
        })}
      </div>

      <div className="mt-4">
        <Pagination {...pg} onPageChange={pg.setPage} label="institutes" />
      </div>

      {data.schools.length === 0 && (
        <EmptyState
          title="No institutes yet"
          hint="Institutes sit at the top of the structure — departments, programs and subjects hang off them."
          action={
            <EntityDialog
              title="New institute"
              fields={fields}
              initial={{ campusId: defaultCampusId, deanIds: "" }}
              trigger={<NewButton label="New institute" />}
              onSubmit={(v) =>
                v.name &&
                saveSchool({
                  name: v.name,
                  code: v.code,
                  description: v.description,
                  campusId: v.campusId || defaultCampusId,
                  deanIds: v.deanIds.split(";").filter(Boolean),
                })
              }
            />
          }
          secondary={
            <Link to="/ops/setup/import">
              <Button variant="outline">Bulk import structure</Button>
            </Link>
          }
        />
      )}

      <EntityDialog
        key={editing?.id ?? "none"}
        title="Edit institute"
        fields={fields}
        initial={{
          name: editing?.name ?? "",
          code: editing?.code ?? "",
          campusId: editing?.campusId ?? defaultCampusId,
          description: editing?.description ?? "",
          deanIds: editing ? deansOfSchool(data, editing.id).map((dean) => dean.id).join(";") : "",
        }}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(v) =>
          editing && v.name &&
          saveSchool({
            id: editing.id,
            name: v.name,
            code: v.code,
            campusId: v.campusId || editing.campusId,
            description: v.description,
            deanIds: v.deanIds.split(";").filter(Boolean),
          })
        }
      />

      <ConfirmDelete
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        entity="Institute"
        name={delReport?.name ?? deleting?.name ?? ""}
        dependents={delReport?.blocking ?? []}
        cascading={delReport?.cascading ?? []}
        detaching={delReport?.detaching ?? []}
        blocked={!!delReport?.blocked}
        onConfirm={() => {
          if (deleting) deleteSchool(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
