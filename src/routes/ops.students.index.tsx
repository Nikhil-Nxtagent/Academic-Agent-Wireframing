import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronRight, Pencil, Upload, Users } from "lucide-react";
import { DeleteRecordButton } from "@/components/ops/DeleteRecordButton";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import {
  useStore, batchesForStudent, batchKindLabel, activeSemesterId, batchTermId, termLabel,
  type Student,
} from "@/data/mockStore";
import { useParentPickers } from "@/components/ops/parentFields";
import type { FormValues } from "@/components/ops/ops-ui";
import { EntityDialog, NewButton, EmptyRow, Pagination, usePagination } from "@/components/ops/ops-ui";

export const Route = createFileRoute("/ops/students/")({
  head: () => ({
    meta: [
      { title: "Students — Operations Admin" },
      { name: "description", content: "Create students, bulk-select them and assign or move them between batches." },
      { property: "og:title", content: "Students — Operations Admin" },
      { property: "og:description", content: "Student records and batch assignment." },
    ],
  }),
  component: StudentsPage,
});

function StudentsPage() {
  const { data, saveStudent, assignStudentsToBatch, removeStudentFromBatch } = useStore();
  const [editing, setEditing] = useState<Student | null>(null);
  const [q, setQ] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [targetBatch, setTargetBatch] = useState("");

  const deptOptions = data.departments.map((d) => ({ value: d.id, label: d.name }));
  const { parentData, parentFields, parentBlank, parentInitialFor } = useParentPickers();
  const fields = [
    { key: "name", label: "Full name", type: "text" as const },
    { key: "email", label: "Email", type: "email" as const },
    { key: "rollNo", label: "Roll number", type: "text" as const },
    ...parentFields,
    {
      key: "programId", label: "Program (optional)", type: "select" as const,
      options: parentData.programs.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
      optionsFor: (v: FormValues) => parentData.programs
        .filter((p) => !v.departmentId || p.departmentId === v.departmentId)
        .map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
    },
    {
      key: "batchIds", label: "Batches", type: "multiselect" as const,
      options: parentData.batches.map((b) => ({ value: b.id, label: b.name })),
      optionsFor: (v: FormValues) => parentData.batches
        .filter((b) => !v.departmentId || b.departmentId === v.departmentId)
        .map((b) => ({ value: b.id, label: b.name })),
    },
  ];

  const batchesOf = (studentId: string) => batchesForStudent(data, studentId);

  const query = q.trim().toLowerCase();
  const filtered = data.students.filter((s) => {
    const mine = batchesOf(s.id);
    if (deptFilter !== "all" && s.departmentId !== deptFilter) return false;
    if (batchFilter === "none" && mine.length > 0) return false;
    if (batchFilter !== "all" && batchFilter !== "none" && !mine.some((b) => b.id === batchFilter)) return false;
    if (!query) return true;
    return (
      s.name.toLowerCase().includes(query) ||
      s.email.toLowerCase().includes(query) ||
      (s.rollNo ?? "").toLowerCase().includes(query)
    );
  });

  const pg = usePagination(filtered, 100);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Students"
        subtitle="Create student records and assign them to batches"
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="students" />
            <Button asChild variant="outline">
              <Link to="/ops/students/import"><Upload className="mr-2 h-4 w-4" /> Bulk import</Link>
            </Button>
            <EntityDialog
              title="New student"
              fields={fields}
              trigger={<NewButton label="New student" />}
              initial={parentBlank}
              onSubmit={(v) =>
                v.name && v.email && v.departmentId && (() => {
                  saveStudent({ name: v.name, email: v.email, rollNo: v.rollNo, departmentId: v.departmentId,
                    programId: v.programId || undefined, batchIds: (v.batchIds ?? "").split(";").filter(Boolean) });
                })()
              }
            />
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input className="max-w-xs" placeholder="Search name, email or roll no" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={deptFilter} onValueChange={setDeptFilter}>
          <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            {data.departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={batchFilter} onValueChange={setBatchFilter}>
          <SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All batches</SelectItem>
            <SelectItem value="none">No batch</SelectItem>
            {data.batches.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name} · {termLabel(data, batchTermId(data, b))}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => setSelected(filtered.map((s) => s.id))}>
          Select all {filtered.length.toLocaleString()}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            setSelected((p) => Array.from(new Set([...p, ...pg.pageItems.map((s) => s.id)])))
          }
        >
          Select this page
        </Button>
      </div>

      {selected.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border bg-accent-purple-soft/40 p-3">
          <Users className="h-4 w-4 text-accent-purple" />
          <span className="text-sm font-medium">{selected.length} selected</span>
          <Select value={targetBatch} onValueChange={setTargetBatch}>
            <SelectTrigger className="w-[260px]"><SelectValue placeholder="Choose a batch" /></SelectTrigger>
            <SelectContent>
              {data.batches
                // Only terms that are still running can take new students.
                .filter((b) => batchTermId(data, b) === activeSemesterId(data))
                .map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name} · {batchKindLabel(b.kind)}</SelectItem>
                ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            disabled={!targetBatch}
            onClick={() => {
              assignStudentsToBatch(targetBatch, selected);
              setSelected([]);
            }}
          >
            Add to batch
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!targetBatch}
            onClick={() => {
              selected.forEach((id) => removeStudentFromBatch(targetBatch, id));
              setSelected([]);
            }}
          >
            Remove from batch
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
        </div>
      )}

      <SectionCard title={`Students (${filtered.length.toLocaleString()})`}>
        <ul className="divide-y">
          {pg.pageItems.map((s) => {
            const mine = batchesOf(s.id);
            return (
              <li
                key={s.id}
                className="relative flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/50"
              >
                <Link
                  to="/ops/students/$studentId"
                  params={{ studentId: s.id }}
                  aria-label={`Open ${s.name}`}
                  className="absolute inset-0 z-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="relative z-10 flex items-center gap-3">
                  <Checkbox
                    checked={selected.includes(s.id)}
                    onClick={(e) => e.stopPropagation()}
                    onCheckedChange={(v) =>
                      setSelected((p) => (v ? [...p, s.id] : p.filter((id) => id !== s.id)))
                    }
                    aria-label={`Select ${s.name}`}
                  />
                  <div className="pointer-events-none">
                    <div className="font-medium">{s.name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {s.rollNo && (<><span>{s.rollNo}</span><span>·</span></>)}
                      <span>{s.email}</span>
                      <span>·</span>
                       <span>{data.programs.find((p) => p.id === s.programId)?.code ?? "No program"}</span>
                      <span>·</span>
                      <span>{s.enrolledSubjectIds.length} subjects</span>
                    </div>
                  </div>
                </div>
                <div className="relative z-10 flex flex-wrap items-center justify-end gap-2">
                  {mine.length === 0 ? (
                    <Badge variant="outline">No batch</Badge>
                  ) : (
                    mine.slice(0, 3).map((b) => (
                      <Badge key={b.id} variant="secondary" title={batchKindLabel(b.kind)}>{b.name}</Badge>
                    ))
                  )}
                  {mine.length > 3 && <Badge variant="outline">+{mine.length - 3}</Badge>}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Edit"
                    onClick={(e) => { e.stopPropagation(); e.preventDefault(); setEditing(s); }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DeleteRecordButton kind="student" id={s.id} stopRowNavigation />
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </li>
            );
          })}
        </ul>
        {filtered.length === 0 && <EmptyRow text="No students match your filters." />}
        <Pagination
          page={pg.page}
          pageCount={pg.pageCount}
          pageSize={pg.pageSize}
          total={pg.total}
          from={pg.from}
          to={pg.to}
          onPageChange={pg.setPage}
          onPageSizeChange={pg.setPageSize}
          pageSizeOptions={[100, 250, 500]}
          label="students"
        />
      </SectionCard>

      <EntityDialog
        key={editing?.id ?? "none"}
        title="Edit student"
        fields={fields}
        initial={{
          ...parentInitialFor(editing?.departmentId),
          name: editing?.name ?? "",
          email: editing?.email ?? "",
          rollNo: editing?.rollNo ?? "",
          programId: editing?.programId ?? "",
          batchIds: editing ? batchesOf(editing.id).map((b) => b.id).join(";") : "",
        }}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(v) =>
          editing &&
          saveStudent({
            id: editing.id,
            name: v.name,
            email: v.email,
            rollNo: v.rollNo,
            departmentId: v.departmentId,
            programId: v.programId || undefined,
            batchIds: (v.batchIds ?? "").split(";").filter(Boolean),
          })
        }
      />
    </div>
  );
}
