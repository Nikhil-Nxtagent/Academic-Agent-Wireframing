import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Pencil, Trash2, UserCog } from "lucide-react";
import { PageHeader, SectionCard, Kpi } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { useStore } from "@/data/mockStore";
import { EntityDialog, ConfirmDelete, dependentLabel, Pagination, usePagination, teamLabel } from "@/components/ops/ops-ui";
import { campusSchoolFields, schoolInitial } from "@/components/ops/parentFields";
import { describeDeletion } from "@/lib/ops/deletion";

const NO_HOD = "__none";

export const Route = createFileRoute("/ops/departments/$deptId")({
  head: () => ({
    meta: [
      { title: "Department detail — Operations Admin" },
      { name: "description", content: "Faculty, subjects, batches and students inside a department." },
      { property: "og:title", content: "Department detail — Operations Admin" },
      { property: "og:description", content: "Department roster and academic setup." },
    ],
  }),
  component: DepartmentDetail,
});

function DepartmentDetail() {
  const { deptId } = useParams({ from: "/ops/departments/$deptId" });
  const navigate = useNavigate();
  const { data, saveDepartment, deleteDepartment, setDepartmentHod } = useStore();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const dept = data.departments.find((d) => d.id === deptId);

  const faculty = data.users.filter(
    (u) => u.role === "faculty" && (u.assignments.departmentIds ?? []).includes(dept?.id ?? ""),
  );
  const subjects = data.subjects.filter((s) => s.departmentId === dept?.id);
  const batches = data.batches.filter((b) => b.departmentId === dept?.id);
  const students = data.students.filter((s) => s.departmentId === dept?.id);
  const school = data.schools.find((s) => s.id === dept?.schoolId);
  const hod = data.users.find((u) => u.role === "hod" && (u.assignments.departmentIds ?? []).includes(dept?.id ?? ""));
  // Anyone on staff can be made head of a department.
  const hodCandidates = data.users;

  const delReport = describeDeletion(data, "department", deptId);

  const facultyPg = usePagination(faculty, 25);
  const subjectsPg = usePagination(subjects, 25);
  const batchesPg = usePagination(batches, 25);

  if (!dept) {
    return <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-muted-foreground">Department not found.</div>;
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-4">
        <Link to="/ops/departments">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" /> All departments
          </Button>
        </Link>
      </div>
      <PageHeader
        title={dept.name}
        subtitle={school?.name}
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="departments" />
            <Button variant="outline" className="gap-2" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
            <Button variant="outline" className="gap-2" onClick={() => setDeleting(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Faculty" value={faculty.length} accent="green" />
        <Kpi label="Subjects" value={subjects.length} accent="purple" />
        <Kpi label="Batches" value={batches.length} accent="coral" />
        <Kpi label="Students" value={students.length} accent="indigo" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Leadership" icon={<UserCog className="h-4 w-4" />}>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Head of Department</div>
          <Select
            value={hod?.id ?? NO_HOD}
            onValueChange={(v) => setDepartmentHod(dept.id, v === NO_HOD ? null : v)}
          >
            <SelectTrigger className="mt-1.5"><SelectValue placeholder="Assign an HoD" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_HOD}>— No HoD —</SelectItem>
              {hodCandidates.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                    {u.name}{u.designation ? ` · ${u.designation}` : ""}
                  </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="mt-4 text-xs uppercase tracking-wide text-muted-foreground">Institute</div>
          <div className="mt-1.5">
            {school ? (
              <Link to="/ops/institutes/$instituteId" params={{ instituteId: school.id }} className="font-medium text-accent-purple">
                {school.name}
              </Link>
            ) : <span className="text-sm text-muted-foreground">Unassigned</span>}
          </div>
        </SectionCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Faculty roster">
          <ul className="divide-y">
            {facultyPg.pageItems.map((f) => (
              <li key={f.id} className="flex items-center justify-between py-2.5 text-sm">
                <Link to="/ops/faculty/$facultyId" params={{ facultyId: f.id }} className="hover:text-accent-purple">
                  {f.name}
                </Link>
                <span className="text-xs text-muted-foreground">
                  {(f.assignments.subjectIds ?? []).length} subjects
                </span>
              </li>
            ))}
            {faculty.length === 0 && <li className="py-3 text-sm text-muted-foreground">No faculty yet.</li>}
          </ul>
          <Pagination {...facultyPg} onPageChange={facultyPg.setPage} label="faculty" />
        </SectionCard>

        <SectionCard title="Subjects">
          <ul className="divide-y">
            {subjectsPg.pageItems.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <Link to="/ops/subjects/$subjectId" params={{ subjectId: s.id }} className="hover:text-accent-purple">
                  <span className="font-mono text-xs">{s.code}</span> — {s.name}
                </Link>
                <span className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{teamLabel(s.facultyIds ?? [], data.users)}</span>
                  <Badge variant="secondary">Sem {s.semester}</Badge>
                </span>
              </li>
            ))}
            {subjects.length === 0 && <li className="py-3 text-sm text-muted-foreground">No subjects yet.</li>}
          </ul>
          <Pagination {...subjectsPg} onPageChange={subjectsPg.setPage} label="subjects" />
        </SectionCard>

        <SectionCard title="Batches">
          <ul className="divide-y">
            {batchesPg.pageItems.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2.5 text-sm">
                <Link to="/ops/batches/$batchId" params={{ batchId: b.id }} className="hover:text-accent-purple">
                  {b.name}
                </Link>
                <span className="text-xs text-muted-foreground">{b.studentIds.length} students</span>
              </li>
            ))}
            {batches.length === 0 && <li className="py-3 text-sm text-muted-foreground">No batches yet.</li>}
          </ul>
          <Pagination {...batchesPg} onPageChange={batchesPg.setPage} label="batches" />
        </SectionCard>
      </div>

      <EntityDialog
        title="Edit department"
        fields={[
          { key: "name", label: "Department name", type: "text" },
          ...campusSchoolFields(data),
        ]}
        initial={{ name: dept.name, ...schoolInitial(data, dept.schoolId) }}
        open={editing}
        onOpenChange={setEditing}
        onSubmit={(v) => v.name && v.schoolId && saveDepartment({ id: dept.id, name: v.name, schoolId: v.schoolId })}
      />

      <ConfirmDelete
        open={deleting}
        onOpenChange={setDeleting}
        entity={delReport.entity}
        name={delReport.name}
        dependents={delReport.blocking}
        cascading={delReport.cascading}
        detaching={delReport.detaching}
        blocked={delReport.blocked}
        onConfirm={() => {
          deleteDepartment(dept.id);
          setDeleting(false);
          navigate({ to: "/ops/departments" });
        }}
      />
    </div>
  );
}
