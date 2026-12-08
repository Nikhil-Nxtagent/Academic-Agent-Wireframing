import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, ChevronRight } from "lucide-react";
import { DeleteRecordButton } from "@/components/ops/DeleteRecordButton";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { useStore, type Department } from "@/data/mockStore";
import { campusSchoolFields, schoolInitial } from "@/components/ops/parentFields";
import { EntityDialog, NewButton, EmptyRow, Pagination, usePagination } from "@/components/ops/ops-ui";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";

export const Route = createFileRoute("/ops/departments/")({
  head: () => ({
    meta: [
      { title: "Departments — Operations Admin" },
      { name: "description", content: "Create and manage departments, their institute, HoD and faculty roster." },
      { property: "og:title", content: "Departments — Operations Admin" },
      { property: "og:description", content: "Manage institutional departments." },
    ],
  }),
  component: DepartmentsPage,
});

function DepartmentsPage() {
  const { data, saveDepartment, partnerData, activeCampusId } = useStore();
  const [editing, setEditing] = useState<Department | null>(null);
  const schoolFields = campusSchoolFields(partnerData);

  const pg = usePagination(data.departments, 25);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Departments"
        subtitle="Manage institutional departments"
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="departments" />
            <BulkImportActions kind="departments" to="/ops/departments/import" />
                    <EntityDialog
            title="New department"
            fields={[
              { key: "name", label: "Department name", type: "text", placeholder: "Computer Science" },
              ...schoolFields,
            ]}
            initial={{ campusId: activeCampusId ?? "", schoolId: "" }}
            trigger={<NewButton label="New department" />}
            onSubmit={(v) => v.name && v.schoolId && saveDepartment({ name: v.name, schoolId: v.schoolId })}
          />
          </div>
        }
      />

      <SectionCard title="All departments">
        <ul className="divide-y">
          {pg.pageItems.map((d) => {
            const hod = data.users.find(
              (u) => u.role === "hod" && (u.assignments.departmentIds ?? []).includes(d.id),
            );
            const facultyCount = data.users.filter(
              (u) => u.role === "faculty" && (u.assignments.departmentIds ?? []).includes(d.id),
            ).length;
            const subjectCount = data.subjects.filter((s) => s.departmentId === d.id).length;
            return (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link
                    to="/ops/departments/$deptId"
                    params={{ deptId: d.id }}
                    className="font-medium hover:text-accent-purple"
                  >
                    {d.name}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Badge variant="secondary">{data.schools.find((s) => s.id === d.schoolId)?.name ?? "—"}</Badge>
                    <span>{facultyCount} faculty</span>
                    <span>·</span>
                    <span>{subjectCount} subjects</span>
                    <span>·</span>
                    <span>HoD: {hod?.name ?? "unassigned"}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(d)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DeleteRecordButton kind="department" id={d.id} />
                  <Link to="/ops/departments/$deptId" params={{ deptId: d.id }}>
                    <Button variant="ghost" size="icon" aria-label="Open">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
        {data.departments.length === 0 && <EmptyRow text="No departments yet." />}
        <Pagination {...pg} onPageChange={pg.setPage} label="departments" />
      </SectionCard>

      <EntityDialog
        key={editing?.id ?? "none"}
        title="Edit department"
        fields={[
          { key: "name", label: "Department name", type: "text" },
          ...schoolFields,
        ]}
        initial={{ name: editing?.name ?? "", ...schoolInitial(partnerData, editing?.schoolId) }}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(v) =>
          editing && v.name && v.schoolId && saveDepartment({ id: editing.id, name: v.name, schoolId: v.schoolId })
        }
      />
    </div>
  );
}
