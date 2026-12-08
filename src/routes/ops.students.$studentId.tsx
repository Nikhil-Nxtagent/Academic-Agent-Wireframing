import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle, ArrowLeft, BookOpen, Boxes, Pencil, Trash2, Users } from "lucide-react";
import { PageHeader, SectionCard, Kpi } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import {
  useStore, batchesForStudent, subjectIdsForStudent, batchSubjectTeachers,
  batchesProvidingSubject, batchKindLabel, activeSemesterId, batchTermId, termLabel,
} from "@/data/mockStore";
import { EntityDialog, ConfirmDelete } from "@/components/ops/ops-ui";
import { describeDeletion } from "@/lib/ops/deletion";

export const Route = createFileRoute("/ops/students/$studentId")({
  head: () => ({
    meta: [
      { title: "Student detail — Operations Admin" },
      { name: "description", content: "Review and edit a student's batch, subject enrolment and profile." },
      { property: "og:title", content: "Student detail — Operations Admin" },
      { property: "og:description", content: "Student profile, batch membership and subject enrolment." },
    ],
  }),
  component: StudentDetail,
});

function StudentDetail() {
  const { studentId } = useParams({ from: "/ops/students/$studentId" });
  const navigate = useNavigate();
  const { data, saveStudent, deleteStudent, assignStudentsToBatch, removeStudentFromBatch } = useStore();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [moveTo, setMoveTo] = useState("");

  const student = data.students.find((s) => s.id === studentId);
  if (!student) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-muted-foreground">Student not found.</div>
    );
  }

  const delReport = describeDeletion(data, "student", studentId);
  const department = data.departments.find((d) => d.id === student.departmentId);
  const program = data.programs.find((p) => p.id === student.programId);
  const memberships = batchesForStudent(data, student.id);
  const currentTermId = activeSemesterId(data);
  // Current term on top, older terms below as read-only history.
  const sortedMemberships = [...memberships].sort((a, b) => {
    const aCur = batchTermId(data, a) === currentTermId ? 0 : 1;
    const bCur = batchTermId(data, b) === currentTermId ? 0 : 1;
    return aCur - bCur || a.name.localeCompare(b.name);
  });
  
  const deptSubjects = data.subjects.filter((s) => s.departmentId === student.departmentId);
  const enrolled = subjectIdsForStudent(data, student);
  const manual = student.enrolledSubjectIds;
  const enrolledSubjects = data.subjects.filter((s) => enrolled.includes(s.id));

  /** Teachers named for this subject in any of the student's batches, else the subject team. */
  const teachersFor = (subjectId: string) => {
    const perBatch = memberships
      .flatMap((b) => batchSubjectTeachers(data, subjectId, b.id))
      .filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i);
    if (perBatch.length > 0) return perBatch;
    const subject = data.subjects.find((s) => s.id === subjectId);
    if (!subject) return [];
    const teamIds = subject.facultyIds ?? (subject.facultyId ? [subject.facultyId] : []);
    const team = teamIds.map((id) => data.users.find((u) => u.id === id)).filter((u): u is NonNullable<typeof u> => !!u);
    if (team.length > 0) return team;
    return data.users.filter((u) => (u.assignments.subjectIds ?? []).includes(subjectId));
  };

  const unstaffed = enrolledSubjects.filter((s) => teachersFor(s.id).length === 0);
  const gaps: string[] = [];
  if (memberships.length === 0) gaps.push("This student is not in any batch.");
  if (enrolled.length === 0) gaps.push("This student is not enrolled in any subject.");
  if (unstaffed.length > 0) gaps.push(`${unstaffed.length} enrolled subject(s) have no assigned faculty.`);

  const deptOptions = data.departments.map((d) => ({ value: d.id, label: d.name }));
  const programOptions = data.programs.filter((p) => p.departmentId === student.departmentId).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  const fields = [
    { key: "name", label: "Full name", type: "text" as const },
    { key: "email", label: "Email", type: "email" as const },
    { key: "rollNo", label: "Roll number", type: "text" as const },
    { key: "departmentId", label: "Department", type: "select" as const, options: deptOptions },
    { key: "programId", label: "Program (optional)", type: "select" as const, options: programOptions },
    { key: "batchIds", label: "Batches", type: "multiselect" as const, options: data.batches.map((b) => ({ value: b.id, label: b.name })) },
  ];

  const toggleSubject = (subjectId: string, on: boolean) =>
    saveStudent({
      id: student.id,
      name: student.name,
      email: student.email,
      rollNo: student.rollNo,
      departmentId: student.departmentId,
      programId: student.programId,
      enrolledSubjectIds: on ? [...enrolled, subjectId] : enrolled.filter((id) => id !== subjectId),
    });

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-4">
        <Link to="/ops/students">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" /> All students
          </Button>
        </Link>
      </div>

      <PageHeader
        title={student.name}
        subtitle={[student.rollNo, student.email, department?.name, program?.name].filter(Boolean).join(" · ")}
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="students" />
            <Button variant="outline" className="gap-2" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
            <Button variant="outline" className="gap-2" onClick={() => setDeleting(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </div>
        }
      />

      {gaps.length > 0 && (
        <div className="mb-6 flex flex-wrap items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <ul className="space-y-0.5">
            {gaps.map((g) => <li key={g}>{g}</li>)}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label="Batches"
          value={memberships.length === 0 ? "—" : memberships.length === 1 ? (memberships[0]?.name ?? "—") : memberships.length}
          accent="purple"
        />
        <Kpi label="Subjects enrolled" value={enrolled.length} accent="indigo" />
        <Kpi label="Department" value={department?.name ?? "—"} accent="green" />
        <Kpi label="Program" value={program?.code ?? "—"} accent="coral" />
      </div>

      <div className="mt-6">
        <SectionCard title="Batch membership" icon={<Boxes className="h-4 w-4" />}>
          <p className="mb-2 text-xs text-muted-foreground">
            This term first, then the student's history. Past terms stay on record and keep their results.
          </p>
          {memberships.length > 0 ? (
            <div className="space-y-2">
              {sortedMemberships.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        to="/ops/batches/$batchId"
                        params={{ batchId: b.id }}
                        className="font-medium hover:text-accent-purple hover:underline"
                      >
                        {b.name}
                      </Link>
                      <Badge variant="secondary">{batchKindLabel(b.kind)}</Badge>
                      <Badge variant={batchTermId(data, b) === currentTermId ? "default" : "outline"}>
                        {termLabel(data, batchTermId(data, b))}
                        {batchTermId(data, b) === currentTermId ? "" : " · past"}
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      Year {b.year} · {data.departments.find((d) => d.id === b.departmentId)?.name} ·{" "}
                      {b.studentIds.length} students · {b.subjectIds.length} subjects
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => removeStudentFromBatch(b.id, student.id)}>
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">This student has not been placed in a batch yet.</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Select value={moveTo} onValueChange={setMoveTo}>
              <SelectTrigger className="w-[260px]">
                <SelectValue placeholder="Add to a batch" />
              </SelectTrigger>
              <SelectContent>
                {data.batches
                  .filter((b) => !b.studentIds.includes(student.id))
                  .map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name} · {batchKindLabel(b.kind)} · {termLabel(data, batchTermId(data, b))}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              disabled={!moveTo}
              onClick={() => {
                assignStudentsToBatch(moveTo, [student.id]);
                setMoveTo("");
              }}
            >
              Add to batch
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            A student can be in several batches at once. Adding them to one never removes the others.
          </p>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="Subject enrolment" icon={<BookOpen className="h-4 w-4" />}>
          {deptSubjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This student's department has no subjects yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {deptSubjects.map((s) => {
                const sources = batchesProvidingSubject(data, student.id, s.id);
                return (
                  <Label key={s.id} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm">
                    <Checkbox
                      checked={manual.includes(s.id)}
                      disabled={sources.length > 0}
                      onCheckedChange={(v) => toggleSubject(s.id, !!v)}
                    />
                    <span className="flex-1">
                      <span className="font-mono text-xs">{s.code}</span> — {s.name}
                    </span>
                    {sources.map((b) => (
                      <Badge key={b.id} variant="secondary">{b.name}</Badge>
                    ))}
                    <Link
                      to="/ops/subjects/$subjectId"
                      params={{ subjectId: s.id }}
                      className="text-xs text-accent-purple hover:underline"
                    >
                      Open
                    </Link>
                  </Label>
                );
              })}
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            A batch tag shows which batch brings that subject in — remove the student from that batch to drop it.
            Untagged ticks are subjects added to this student directly.
          </p>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="Assigned faculty" icon={<Users className="h-4 w-4" />}>
          {enrolledSubjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">Enrol this student in a subject to see their teachers.</p>
          ) : (
            <ul className="divide-y">
              {enrolledSubjects.map((s) => {
                const teachers = teachersFor(s.id);
                return (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span>
                      <span className="font-mono text-xs">{s.code}</span> — {s.name}
                    </span>
                    {teachers.length > 0 ? (
                      <span className="flex flex-wrap justify-end gap-x-3 gap-y-1">
                        {teachers.map((t) => (
                          <Link
                            key={t.id}
                            to="/ops/faculty/$facultyId"
                            params={{ facultyId: t.id }}
                            className="text-sm hover:text-accent-purple hover:underline"
                          >
                            {t.name}
                          </Link>
                        ))}
                      </span>
                    ) : (
                      <Badge variant="outline">No faculty assigned</Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <EntityDialog
        title="Edit student"
        fields={fields}
        initial={{
          name: student.name,
          email: student.email,
          rollNo: student.rollNo ?? "",
          departmentId: student.departmentId,
          programId: student.programId ?? "",
          batchIds: memberships.map((b) => b.id).join(";"),
        }}
        open={editing}
        onOpenChange={setEditing}
        onSubmit={(v) =>
          saveStudent({
            id: student.id,
            name: v.name,
            email: v.email,
            rollNo: v.rollNo,
            departmentId: v.departmentId,
            programId: v.programId || undefined,
            batchIds: (v.batchIds ?? "").split(";").filter(Boolean),
          })
        }
      />

      <ConfirmDelete
        open={deleting}
        onOpenChange={setDeleting}
        entity="Student"
        name={student.name}
        dependents={delReport.blocking}
        cascading={delReport.cascading}
        detaching={delReport.detaching}
        blocked={delReport.blocked}
        onConfirm={() => {
          deleteStudent(student.id);
          navigate({ to: "/ops/students" });
        }}
      />
    </div>
  );
}
