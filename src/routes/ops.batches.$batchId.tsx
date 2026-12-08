import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, UserPlus, X, Pencil, Trash2, CalendarPlus, Save } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, SectionCard, Kpi } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import {
  useStore, batchSubjectTeachers, batchesForStudent, BATCH_KINDS, batchKindLabel,
  activeSemesterId, batchTermId, batchTermIds, batchIsInTerm, nextSemesterId, orderedTerms, termLabel,
} from "@/data/mockStore";
import { EntityDialog, ConfirmDelete, dependentLabel, Pagination, usePagination, MultiSelect } from "@/components/ops/ops-ui";
import { describeDeletion } from "@/lib/ops/deletion";
import { BatchContentAccessCard } from "@/components/ops/BatchContentAccess";


export const Route = createFileRoute("/ops/batches/$batchId")({
  head: () => ({
    meta: [
      { title: "Batch detail — Operations Admin" },
      { name: "description", content: "Add or move students between batches and enroll the batch into subjects." },
      { property: "og:title", content: "Batch detail — Operations Admin" },
      { property: "og:description", content: "Batch roster and subject enrollment." },
    ],
  }),
  component: BatchDetail,
});

function BatchDetail() {
  const { batchId } = useParams({ from: "/ops/batches/$batchId" });
  const navigate = useNavigate();
  const { data, assignStudentsToBatch, removeStudentFromBatch, setBatchSubject, saveBatch, deleteBatch, setSubjectBatchFaculty, rolloverBatch } = useStore();
  const facultyOptions = data.users
        .map((u) => ({ value: u.id, label: u.name }));
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");

  const batch = data.batches.find((b) => b.id === batchId);

  const members = data.students.filter((s) => !!batch?.studentIds.includes(s.id));
  // Students may belong to several batches, so anyone not already in this one is a candidate.
  const candidates = data.students.filter(
    (s) =>
      !!batch &&
      !batch.studentIds.includes(s.id) &&
      s.departmentId === batch.departmentId &&
      s.name.toLowerCase().includes(q.toLowerCase()),
  );
  const otherBatchesOf = (studentId: string) =>
    batchesForStudent(data, studentId).filter((b) => b.id !== batchId);
  const deptSubjects = data.subjects.filter((s) => s.departmentId === batch?.departmentId);

  const termId = batch ? batchTermId(data, batch) : activeSemesterId(data);
  const archived = !batch || !batchIsInTerm(data, batch, activeSemesterId(data));
  // Roll a batch forward into the next term on the calendar (if one is defined).
  const rollTargetId = nextSemesterId(data, termId);

  const delReport = describeDeletion(data, "batch", batchId);
  const membersPg = usePagination(members, 25);
  const candidatesPg = usePagination(candidates, 25);

  // Subject enrollment + teacher picks collect as a draft; the bottom Save bar commits them.
  const [draftSubjects, setDraftSubjects] = useState<string[] | null>(null);
  const [draftTeachers, setDraftTeachers] = useState<Record<string, string[]>>({});
  const [justSaved, setJustSaved] = useState(false);

  if (!batch) {
    return <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-muted-foreground">Batch not found.</div>;
  }

  const savedTeachers = (sid: string) => batchSubjectTeachers(data, sid, batch.id).map((u) => u.id);
  const enrolledIds = draftSubjects ?? batch.subjectIds;
  const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const subjectsDirty = !sameSet(enrolledIds, batch.subjectIds);
  const teachersDirty = Object.entries(draftTeachers).some(
    ([sid, ids]) => enrolledIds.includes(sid) && !sameSet(ids, batch.subjectIds.includes(sid) ? savedTeachers(sid) : []),
  );
  const dirty = subjectsDirty || teachersDirty;
  const toggleSubject = (sid: string, on: boolean) => {
    setJustSaved(false);
    setDraftSubjects((on ? [...new Set([...enrolledIds, sid])] : enrolledIds.filter((x) => x !== sid)));
  };
  const setTeachers = (sid: string, ids: string[]) => {
    setJustSaved(false);
    setDraftTeachers((t) => ({ ...t, [sid]: ids }));
  };
  const discard = () => { setDraftSubjects(null); setDraftTeachers({}); };
  const saveChanges = () => {
    for (const s of deptSubjects) {
      const was = batch.subjectIds.includes(s.id);
      const now = enrolledIds.includes(s.id);
      if (was !== now) setBatchSubject(batch.id, s.id, now);
    }
    for (const [sid, ids] of Object.entries(draftTeachers)) {
      if (enrolledIds.includes(sid)) setSubjectBatchFaculty(sid, batch.id, ids);
    }
    discard();
    setJustSaved(true);
    toast.success("Batch changes saved");
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-4">
        <Link to="/ops/batches">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" /> All batches
          </Button>
        </Link>
      </div>
      <PageHeader
        title={batch.name}
        subtitle={`${data.departments.find((d) => d.id === batch.departmentId)?.name ?? ""} · Year ${batch.year} · ${batchKindLabel(batch.kind)} · ${termLabel(data, termId)}${archived ? " (past term)" : ""}`}
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="batches" />
            {rollTargetId && (
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => {
                  const newId = rolloverBatch(batch.id, rollTargetId);
                  toast.success(`Continued into ${termLabel(data, rollTargetId)}`, {
                    description: "Same students, subjects and teachers — edit freely from here.",
                  });
                  if (newId) navigate({ to: "/ops/batches/$batchId", params: { batchId: newId } });
                }}
              >
                <CalendarPlus className="h-4 w-4" /> Continue into {termLabel(data, rollTargetId)}
              </Button>
            )}
            <Button className="gap-2" onClick={() => { setPicked([]); setAddOpen(true); }}>
              <UserPlus className="h-4 w-4" /> Add students
            </Button>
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
        <Kpi label="Students" value={members.length} accent="indigo" />
        <Kpi label="Subjects" value={batch.subjectIds.length} accent="purple" />
        <Kpi label="Program" value={data.programs.find((p) => p.id === batch.programId)?.code ?? "General"} accent="green" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title={`Enrolled students (${members.length})`}>
          <ul className="max-h-[420px] divide-y overflow-y-auto">
            {membersPg.pageItems.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <span>
                  {s.name}
                  <span className="ml-2 text-xs text-muted-foreground">{s.email}</span>
                </span>
                <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => removeStudentFromBatch(batch.id, s.id)}>
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
            {members.length === 0 && <li className="py-3 text-sm text-muted-foreground">No students in this batch.</li>}
          </ul>
          <Pagination {...membersPg} onPageChange={membersPg.setPage} label="students" />
        </SectionCard>

        <SectionCard title="Subject enrollment" iconTone="purple">
          <p className="mb-3 text-xs text-muted-foreground">
            Enrolling a batch adds the subject to every student in it, so it appears in their Academic Agent.
          </p>
          <div className="grid grid-cols-1 gap-2">
            {deptSubjects.map((s) => {
              const enrolled = enrolledIds.includes(s.id);
              const teachers = !enrolled
                ? []
                : draftTeachers[s.id] ?? (batch.subjectIds.includes(s.id) ? savedTeachers(s.id) : []);
              return (
                <div key={s.id} className="rounded-lg border p-2.5 text-sm">
                  <Label className="flex items-center gap-2">
                    <Checkbox
                      checked={enrolled}
                      onCheckedChange={(v) => toggleSubject(s.id, !!v)}
                    />
                    <span className="flex-1">
                      <span className="font-mono text-xs">{s.code}</span> — {s.name}
                    </span>
                    <Badge variant="secondary">Sem {s.semester}</Badge>
                  </Label>
                  {enrolled && (
                    <div className="mt-2 border-t pt-2 pl-6">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                          Teachers for this batch
                        </span>
                        {teachers.length === 0 && (
                          <span className="text-xs font-medium text-amber-600">No teacher assigned</span>
                        )}
                      </div>
                      <MultiSelect
                        options={facultyOptions}
                        value={teachers}
                        onChange={(ids) => setTeachers(s.id, ids)}
                        placeholder="Assign teachers"
                        emptyLabel="No teacher assigned"
                        ariaLabel={`Teachers of ${s.code} for ${batch.name}`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
            {deptSubjects.length === 0 && (
              <p className="text-sm text-muted-foreground">No subjects in this department yet.</p>
            )}
          </div>
        </SectionCard>
      </div>

      <BatchContentAccessCard batch={batch} />

      <div className="sticky bottom-4 z-10 mt-6 flex justify-end">
        <div
          className={`flex items-center gap-2 rounded-xl border bg-background/95 p-2 shadow-lg backdrop-blur transition-opacity ${dirty ? "opacity-100" : "opacity-70"}`}
        >
          <span className="px-2 text-xs text-muted-foreground">
            {dirty ? "You have unsaved changes" : justSaved ? "All changes saved" : "No pending changes"}
          </span>
          {dirty && (
            <Button variant="ghost" size="sm" onClick={discard}>Discard</Button>
          )}
          <Button size="sm" disabled={!dirty} onClick={saveChanges} className="gap-2">
            <Save className="h-4 w-4" />
            {justSaved ? "Saved" : "Save changes"}
          </Button>
        </div>
      </div>


      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-h-[85vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle>Add students to {batch.name}</DialogTitle>
          </DialogHeader>
          <Input placeholder="Search students" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="max-h-[45vh] space-y-1.5 overflow-y-auto">
            {candidatesPg.pageItems.map((s) => (
              <Label key={s.id} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
                <Checkbox
                  checked={picked.includes(s.id)}
                  onCheckedChange={(v) =>
                    setPicked((p) => (v ? [...p, s.id] : p.filter((id) => id !== s.id)))
                  }
                />
                <span>
                  {s.name}
                  {otherBatchesOf(s.id).length > 0 && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      already in {otherBatchesOf(s.id).map((b) => b.name).join(", ")}
                    </span>
                  )}
                </span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {data.programs.find((p) => p.id === s.programId)?.code ?? "No program"}
                </span>
              </Label>
            ))}
            {candidates.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">No eligible students found.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (picked.length) assignStudentsToBatch(batch.id, picked);
                setAddOpen(false);
              }}
            >
              Add {picked.length || ""} student{picked.length === 1 ? "" : "s"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EntityDialog
        title="Edit batch"
        fields={[
          { key: "name", label: "Batch name", type: "text" },
          { key: "year", label: "Year", type: "number" },
          {
            key: "departmentId", label: "Department", type: "select",
            options: data.departments.map((d) => ({ value: d.id, label: d.name })),
          },
          {
            key: "semesterIds", label: "Academic terms", type: "multiselect",
            options: orderedTerms(data).map((t) => ({
              value: t.id,
              label: `${t.label}${t.isCurrent ? " · Current" : ""}`,
            })),
          },
          {
            key: "programId", label: "Program (optional)", type: "select",
            options: data.programs.filter((p) => p.departmentId === batch.departmentId).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
          },
          {
            key: "kind", label: "Batch type", type: "select",
            options: BATCH_KINDS.map((k) => ({ value: k.value, label: k.label })),
          },
        ]}
        initial={{
          name: batch.name,
          year: String(batch.year),
          departmentId: batch.departmentId,
          semesterIds: batchTermIds(data, batch).join(";"),
          programId: batch.programId ?? "",
          kind: batch.kind ?? "core",
        }}
        open={editing}
        onOpenChange={setEditing}
        onSubmit={(v) =>
          v.name &&
          saveBatch({
            id: batch.id,
            name: v.name,
            year: Number(v.year) || batch.year,
            departmentId: v.departmentId || batch.departmentId,
            semesterIds: v.semesterIds?.split(";").filter(Boolean) ?? batchTermIds(data, batch),
            programId: v.programId || undefined,
            kind: (v.kind as typeof batch.kind) || batch.kind,
          })
        }
      />

      <ConfirmDelete
        open={deleting}
        onOpenChange={setDeleting}
        entity="Batch"
        name={batch.name}
        dependents={delReport.blocking}
        cascading={delReport.cascading}
        detaching={delReport.detaching}
        blocked={delReport.blocked}
        onConfirm={() => {
          deleteBatch(batch.id);
          setDeleting(false);
          navigate({ to: "/ops/batches" });
        }}
      />
    </div>
  );
}
