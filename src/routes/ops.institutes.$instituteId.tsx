import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Building2, Layers, GraduationCap, Users, Pencil, Trash2, ArrowLeft, X } from "lucide-react";
import { PageHeader, SectionCard, Kpi } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStore, deansOfSchool } from "@/data/mockStore";
import { EntityDialog, EmptyRow, ConfirmDelete, dependentLabel } from "@/components/ops/ops-ui";
import { describeDeletion } from "@/lib/ops/deletion";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";

export const Route = createFileRoute("/ops/institutes/$instituteId")({
  head: () => ({
    meta: [
      { title: "Institute detail — Operations Admin" },
      { name: "description", content: "Departments, programs, dean and faculty rollup for a single institute." },
      { property: "og:title", content: "Institute detail — Operations Admin" },
      { property: "og:description", content: "Everything configured under one institute." },
    ],
  }),
  component: InstituteDetailPage,
});

const NO_DEAN = "__none";

function InstituteDetailPage() {
  const { instituteId } = Route.useParams();
  const navigate = useNavigate();
  const { data, saveSchool, deleteSchool, setSchoolDean, addSchoolDean, removeSchoolDean } = useStore();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const school = data.schools.find((s) => s.id === instituteId);
  if (!school) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 text-center">
        <p className="text-muted-foreground">This institute no longer exists.</p>
        <Link to="/ops/institutes" className="mt-3 inline-block font-medium text-accent-purple">
          Back to institutes
        </Link>
      </div>
    );
  }

  const departments = data.departments.filter((d) => d.schoolId === school.id);
  const deptIds = departments.map((d) => d.id);
  const programs = data.programs.filter((p) => deptIds.includes(p.departmentId));
  const subjects = data.subjects.filter((s) => deptIds.includes(s.departmentId));
  // Staff attached straight to the institute count too, not only those reached via a department.
  const faculty = data.users.filter(
    (u) =>
      u.role === "faculty" &&
      ((u.assignments.departmentIds ?? []).some((id) => deptIds.includes(id)) ||
        (u.assignments.schoolIds ?? []).includes(school.id)),
  );
  const batches = data.batches.filter((b) => deptIds.includes(b.departmentId));
  const students = data.students.filter((s) => deptIds.includes(s.departmentId));
  const deans = deansOfSchool(data, school.id);

  // Any staff member can be made dean of an institute.
  const leaderOptions = data.users;

  const delReport = describeDeletion(data, "school", school.id);

  const fields = [
    { key: "name", label: "Institute name", type: "text" as const },
    { key: "code", label: "Institute code", type: "text" as const },
    { key: "description", label: "Description", type: "textarea" as const },
  ];

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <Link to="/ops/institutes" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Institutes
      </Link>

      <PageHeader
        title={school.name}
        subtitle={school.description || "Institute configuration and rollup"}
        action={
          <div className="flex gap-2">
            <RecentActivityButton module="institutes" />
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
        <Kpi label="Departments" value={departments.length} accent="purple" />
        <Kpi label="Programs" value={programs.length} accent="indigo" />
        <Kpi label="Subjects" value={subjects.length} accent="green" />
        <Kpi label="Students" value={students.length} accent="coral" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Leadership" icon={<Building2 className="h-4 w-4" />}>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">
            Deans ({deans.length})
          </div>
          <ul className="mt-1.5 divide-y rounded-lg border">
            {deans.map((u, i) => (
              <li key={u.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{u.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{u.email}</span>
                </span>
                <span className="flex items-center gap-1">
                  {i === 0 ? (
                    <Badge variant="secondary">Primary</Badge>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => setSchoolDean(school.id, u.id)}>
                      Make primary
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${u.name}`}
                    onClick={() => removeSchoolDean(school.id, u.id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </span>
              </li>
            ))}
            {deans.length === 0 && (
              <li className="px-3 py-2 text-sm text-muted-foreground">No dean assigned yet.</li>
            )}
          </ul>
          <Select value={NO_DEAN} onValueChange={(v) => v !== NO_DEAN && addSchoolDean(school.id, v)}>
            <SelectTrigger className="mt-2">
              <SelectValue placeholder="Add a dean" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_DEAN}>— Add a dean —</SelectItem>
              {leaderOptions
                .filter((u) => !deans.some((d) => d.id === u.id))
                .map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}{u.designation ? ` · ${u.designation}` : ""}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <p className="mt-2 text-xs text-muted-foreground">
            Every dean here sees all departments, subjects and cohorts inside this institute.
          </p>
          {school.code && <Badge variant="secondary" className="mt-4">{school.code}</Badge>}
        </SectionCard>

        <SectionCard title="Departments" icon={<Layers className="h-4 w-4" />}
          action={<Link to="/ops/departments"><Button variant="ghost" size="sm">Manage</Button></Link>}>
          <ul className="divide-y">
            {departments.map((d) => {
              const hod = data.users.find(
                (u) => u.role === "hod" && (u.assignments.departmentIds ?? []).includes(d.id),
              );
              return (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link to="/ops/departments/$deptId" params={{ deptId: d.id }} className="font-medium hover:text-accent-purple">
                    {d.name}
                  </Link>
                  <span className="text-xs text-muted-foreground">HoD: {hod?.name ?? "unassigned"}</span>
                </li>
              );
            })}
          </ul>
          {departments.length === 0 && <EmptyRow text="No departments under this institute yet." />}
        </SectionCard>

        <SectionCard title="Programs" icon={<GraduationCap className="h-4 w-4" />}
          action={<Link to="/ops/programs"><Button variant="ghost" size="sm">Manage</Button></Link>}>
          <div className="flex flex-wrap gap-1.5">
            {programs.map((p) => (
              <Link key={p.id} to="/ops/programs/$programId" params={{ programId: p.id }}>
                <Badge variant="secondary" className="hover:bg-accent-purple-soft/60">{p.code} · {p.name}</Badge>
              </Link>
            ))}
            {programs.length === 0 && <span className="text-sm text-muted-foreground">No programs mapped yet.</span>}
          </div>
        </SectionCard>

        <SectionCard title="People" icon={<Users className="h-4 w-4" />}>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Faculty</div>
              <div className="mt-1 font-medium">{faculty.length}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Batches</div>
              <div className="mt-1 font-medium">{batches.length}</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/ops/faculty"><Button variant="outline" size="sm">Faculty</Button></Link>
            <Link to="/ops/batches"><Button variant="outline" size="sm">Batches</Button></Link>
            <Link to="/ops/students"><Button variant="outline" size="sm">Students</Button></Link>
          </div>
        </SectionCard>
      </div>

      <EntityDialog
        title="Edit institute"
        fields={fields}
        initial={{ name: school.name, code: school.code ?? "", description: school.description ?? "" }}
        open={editing}
        onOpenChange={setEditing}
        onSubmit={(v) =>
          v.name && saveSchool({ id: school.id, name: v.name, code: v.code, description: v.description })
        }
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
          deleteSchool(school.id);
          setDeleting(false);
          navigate({ to: "/ops/institutes" });
        }}
      />
    </div>
  );
}
