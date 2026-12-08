import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, BookOpen, Boxes, Pencil, Trash2, GraduationCap } from "lucide-react";
import { PageHeader, SectionCard, Kpi } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useStore, type Program } from "@/data/mockStore";
import { parentFields, parentInitial } from "@/components/ops/parentFields";
import { EntityDialog, EmptyRow, ConfirmDelete } from "@/components/ops/ops-ui";
import { describeDeletion } from "@/lib/ops/deletion";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";

export const Route = createFileRoute("/ops/programs/$programId")({
  head: () => ({
    meta: [
      { title: "Program detail — Operations Admin" },
      { name: "description", content: "Subjects, batches and enrolment rollup for a single degree program." },
      { property: "og:title", content: "Program detail — Operations Admin" },
      { property: "og:description", content: "Everything configured under one program." },
    ],
  }),
  component: ProgramDetailPage,
});

function ProgramDetailPage() {
  const { programId } = Route.useParams();
  const navigate = useNavigate();
  const { data, saveProgram, deleteProgram } = useStore();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const program = data.programs.find((p) => p.id === programId);
  if (!program) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 text-center">
        <p className="text-muted-foreground">This program no longer exists.</p>
        <Link to="/ops/programs" className="mt-3 inline-block font-medium text-accent-purple">Back to programs</Link>
      </div>
    );
  }

  const delReport = describeDeletion(data, "program", program.id);
  const dept = data.departments.find((d) => d.id === program.departmentId);
  const school = data.schools.find((s) => s.id === program.schoolId);
  const subjects = data.subjects.filter((s) => s.departmentId === program.departmentId);
  const batches = data.batches.filter((b) => b.programId === program.id);
  const students = data.students.filter((s) => s.programId === program.id);

  const fields = [
    { key: "name", label: "Program name", type: "text" as const },
    { key: "code", label: "Program code", type: "text" as const },
    ...parentFields(data),
    {
      key: "degreeType", label: "Degree type", type: "select" as const,
      options: [
        { value: "UG", label: "Undergraduate" },
        { value: "PG", label: "Postgraduate" },
        { value: "Diploma", label: "Diploma" },
        { value: "PhD", label: "Doctoral" },
      ],
    },
    { key: "durationYears", label: "Duration (years)", type: "number" as const },
    { key: "totalCredits", label: "Total credits", type: "number" as const },
  ];

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <Link to="/ops/programs" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Programs
      </Link>

      <PageHeader
        title={program.name}
        subtitle={`${program.degreeType} · ${program.durationYears} years · ${program.totalCredits} credits`}
        action={
          <div className="flex gap-2">
            <RecentActivityButton module="programs" />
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
        <Kpi label="Subjects" value={subjects.length} accent="purple" />
        <Kpi label="Batches" value={batches.length} accent="indigo" />
        <Kpi label="Students" value={students.length} accent="green" />
        <Kpi label="Credits" value={program.totalCredits} accent="coral" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Placement" icon={<GraduationCap className="h-4 w-4" />}>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Institute</span>
              {school ? (
                <Link to="/ops/institutes/$instituteId" params={{ instituteId: school.id }} className="font-medium text-accent-purple">
                  {school.name}
                </Link>
              ) : <span>—</span>}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Department</span>
              {dept ? (
                <Link to="/ops/departments/$deptId" params={{ deptId: dept.id }} className="font-medium text-accent-purple">
                  {dept.name}
                </Link>
              ) : <span>—</span>}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Code</span>
              <Badge variant="secondary">{program.code}</Badge>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Batches" icon={<Boxes className="h-4 w-4" />}
          action={<Link to="/ops/batches"><Button variant="ghost" size="sm">Manage</Button></Link>}>
          <ul className="divide-y">
            {batches.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2.5">
                <Link to="/ops/batches/$batchId" params={{ batchId: b.id }} className="font-medium hover:text-accent-purple">
                  {b.name}
                </Link>
                <span className="text-xs text-muted-foreground">{b.studentIds.length} students</span>
              </li>
            ))}
          </ul>
          {batches.length === 0 && <EmptyRow text="No batches assigned to this program yet." />}
        </SectionCard>

        <SectionCard title="Subjects" icon={<BookOpen className="h-4 w-4" />} className="lg:col-span-2"
          action={<Link to="/ops/subjects"><Button variant="ghost" size="sm">Manage</Button></Link>}>
          <div className="flex flex-wrap gap-1.5">
            {subjects.map((s) => (
              <Link key={s.id} to="/ops/subjects/$subjectId" params={{ subjectId: s.id }}>
                <Badge variant="secondary" className="hover:bg-accent-purple-soft/60">{s.code} · {s.name}</Badge>
              </Link>
            ))}
            {subjects.length === 0 && <span className="text-sm text-muted-foreground">No subjects configured yet.</span>}
          </div>
        </SectionCard>
      </div>

      <EntityDialog
        title="Edit program"
        fields={fields}
        initial={{
          name: program.name,
          code: program.code,
          ...parentInitial(data, program.departmentId),
          schoolId: program.schoolId,
          degreeType: program.degreeType,
          durationYears: String(program.durationYears),
          totalCredits: String(program.totalCredits),
        }}
        open={editing}
        onOpenChange={setEditing}
        onSubmit={(v) =>
          saveProgram({
            id: program.id,
            name: v.name,
            code: v.code,
            schoolId: v.schoolId,
            departmentId: v.departmentId,
            degreeType: v.degreeType as Program["degreeType"],
            durationYears: Number(v.durationYears) || program.durationYears,
            totalCredits: Number(v.totalCredits) || program.totalCredits,
          })
        }
      />

      <ConfirmDelete
        open={deleting}
        onOpenChange={setDeleting}
        entity="Program"
        name={program.name}
        dependents={delReport.blocking}
        cascading={delReport.cascading}
        detaching={delReport.detaching}
        blocked={delReport.blocked}
        onConfirm={() => {
          deleteProgram(program.id);
          setDeleting(false);
          navigate({ to: "/ops/programs" });
        }}
      />
    </div>
  );
}
