import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { GraduationCap, Pencil, Trash2, ChevronRight } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NewButton, EmptyState, ConfirmDelete, Pagination, usePagination } from "@/components/ops/ops-ui";
import { describeDeletion } from "@/lib/ops/deletion";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { useStore, campusesOfProgram, type Program } from "@/data/mockStore";
import { useParentPickers } from "@/components/ops/parentFields";
import { ProgramDialog, type ProgramFormValues } from "@/components/ops/ProgramDialog";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";

export const Route = createFileRoute("/ops/programs/")({
  head: () => ({
    meta: [
      { title: "Programs — Operations Admin" },
      { name: "description", content: "Create degree programs, map them to departments and set credits and duration." },
      { property: "og:title", content: "Programs — Operations Admin" },
      { property: "og:description", content: "Degree programs for the client university." },
    ],
  }),
  component: ProgramsPage,
});

function ProgramsPage() {
  const { data, saveProgram, deleteProgram, activeCampusId } = useStore();
  const [editing, setEditing] = useState<Program | null>(null);
  const [deleting, setDeleting] = useState<Program | null>(null);
  const delReport = deleting ? describeDeletion(data, "program", deleting.id) : null;

  const { parentData } = useParentPickers();
  const blank: ProgramFormValues = {
    name: "", code: "", degreeType: "UG", durationYears: "4", totalCredits: "160",
    campusIds: activeCampusId ? [activeCampusId] : [], schoolIds: [], departmentIds: [],
  };
  const toInput = (v: ProgramFormValues) => ({
    name: v.name.trim(),
    code: v.code.trim(),
    schoolId: v.schoolIds[0],
    departmentId: v.departmentIds[0],
    campusIds: v.campusIds,
    schoolIds: v.schoolIds,
    departmentIds: v.departmentIds,
    degreeType: v.degreeType,
    durationYears: Number(v.durationYears) || 4,
    totalCredits: Number(v.totalCredits) || 160,
  });

  const newDialog = (
    <ProgramDialog
      title="New program"
      data={parentData}
      initial={blank}
      trigger={<NewButton label="New program" />}
      onSubmit={(v) => saveProgram(toInput(v))}
    />
  );

  const pg = usePagination(data.programs, 25);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Programs"
        subtitle="Degree programs students are enrolled into"
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="programs" />
            <BulkImportActions kind="programs" to="/ops/programs/import" />
            {parentData.departments.length > 0 ? newDialog : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {pg.pageItems.map((p) => {
          const dept = data.departments.find((d) => d.id === p.departmentId);
          const school = data.schools.find((s) => s.id === p.schoolId);
          const campuses = campusesOfProgram(data, p);
          const subjectCount = data.subjects.filter((s) => s.departmentId === p.departmentId).length;
          return (
            <SectionCard
              key={p.id}
              title={p.name}
              icon={<GraduationCap className="h-4 w-4" />}
              action={
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(p)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setDeleting(p)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <Link to="/ops/programs/$programId" params={{ programId: p.id }}>
                    <Button variant="ghost" size="icon" aria-label="Open">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              }
            >
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">{p.code}</Badge>
                <Badge variant="secondary">{p.degreeType}</Badge>
                <Badge variant="secondary">{p.durationYears} years</Badge>
                <Badge variant="secondary">{p.totalCredits} credits</Badge>
              </div>
              <div className="mt-3 text-sm text-muted-foreground">
                {dept ? (
                  <Link to="/ops/departments/$deptId" params={{ deptId: dept.id }} className="hover:text-accent-purple">
                    {dept.name}
                  </Link>
                ) : (
                  "No department"
                )}{" "}
                · {subjectCount} subjects configured
                <div className="mt-1 text-xs">
                  {campuses.length ? campuses.map((c) => `${c.name} · ${c.code}`).join(", ") : "No campus"}
                  {school ? ` · ${school.name}` : ""}
                </div>
              </div>
            </SectionCard>
          );
        })}
      </div>

      <div className="mt-4">
        <Pagination {...pg} onPageChange={pg.setPage} label="programs" />
      </div>

      {data.programs.length === 0 && (
        <EmptyState
          title={data.departments.length === 0 ? "Create a department first" : "No programs yet"}
          hint={
            data.departments.length === 0
              ? "Programs are mapped to a department, so departments come first."
              : "Programs define the degree, duration and credit load students are enrolled into."
          }
          action={
            data.departments.length === 0 ? (
              <Link to="/ops/departments"><Button>Go to departments</Button></Link>
            ) : (
              newDialog
            )
          }
          secondary={
            <Link to="/ops/setup/import"><Button variant="outline">Bulk import structure</Button></Link>
          }
        />
      )}

      <ProgramDialog
        key={editing?.id ?? "none"}
        title="Edit program"
        data={parentData}
        initial={
          editing
            ? {
                name: editing.name,
                code: editing.code,
                degreeType: editing.degreeType,
                durationYears: String(editing.durationYears),
                totalCredits: String(editing.totalCredits),
                campusIds: campusesOfProgram(data, editing).map((c) => c.id),
                schoolIds: editing.schoolIds?.length ? editing.schoolIds : [editing.schoolId].filter(Boolean),
                departmentIds: editing.departmentIds?.length ? editing.departmentIds : [editing.departmentId].filter(Boolean),
              }
            : blank
        }
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(v) => editing && saveProgram({ id: editing.id, ...toInput(v) })}
      />

      <ConfirmDelete
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        entity="Program"
        name={delReport?.name ?? deleting?.name ?? ""}
        dependents={delReport?.blocking ?? []}
        cascading={delReport?.cascading ?? []}
        detaching={delReport?.detaching ?? []}
        blocked={!!delReport?.blocked}
        onConfirm={() => {
          if (deleting) deleteProgram(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
