import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Link2, Search, UserCog, Users2, Crown } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Pagination, usePagination, MultiSelect } from "@/components/ops/ops-ui";
import { useStore, batchSubjectTeachers, schoolDeanIds } from "@/data/mockStore";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";

export const Route = createFileRoute("/ops/assignments")({
  head: () => ({
    meta: [
      { title: "Assignments — Operations Admin" },
      {
        name: "description",
        content: "Assign faculty to subjects, enroll batches and appoint HoDs and deans — one at a time or in bulk.",
      },
      { property: "og:title", content: "Assignments — Operations Admin" },
      { property: "og:description", content: "Faculty, subject, batch and leadership mapping at scale." },
    ],
  }),
  component: OpsAssignmentsPage,
});

function OpsAssignmentsPage() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Assignments"
        subtitle="Faculty ↔ subject ↔ batch mapping, plus department heads and deans"
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="faculty" />
            <BulkImportActions kind="assignments" to="/ops/assignments/import" />
          </div>
        }
      />
      <Tabs defaultValue="teaching">
        <TabsList>
          <TabsTrigger value="teaching" className="gap-2"><Link2 className="h-4 w-4" /> Teaching</TabsTrigger>
          <TabsTrigger value="leadership" className="gap-2"><Crown className="h-4 w-4" /> Leadership</TabsTrigger>
        </TabsList>
        <TabsContent value="teaching" className="mt-5">
          <TeachingGrid />
        </TabsContent>
        <TabsContent value="leadership" className="mt-5">
          <LeadershipPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TeachingGrid() {
  const { data, setBatchSubject, bulkAssign, setSubjectFaculty, setSubjectBatchFaculty } = useStore();
  const [deptFilter, setDeptFilter] = useState("all");
  const [semFilter, setSemFilter] = useState("all");
  const [facultyFilter, setFacultyFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkFaculty, setBulkFaculty] = useState("");
  const [bulkBatch, setBulkBatch] = useState("");

  const faculty = data.users;
  const semesters = [...new Set(data.subjects.map((s) => s.semester))].sort((a, b) => a - b);
  const deptName = (id: string) => data.departments.find((d) => d.id === id)?.name ?? "No department";

  const subjects = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.subjects.filter((s) => {
      if (deptFilter !== "all" && s.departmentId !== deptFilter) return false;
      if (semFilter !== "all" && String(s.semester) !== semFilter) return false;
      if (facultyFilter === "unassigned" && (s.facultyIds?.length ?? 0) > 0) return false;
      if (facultyFilter !== "all" && facultyFilter !== "unassigned" && !s.facultyIds?.includes(facultyFilter)) return false;
      if (batchFilter === "gap") {
        const enrolled = data.batches.filter((b) => b.subjectIds.includes(s.id));
        if (!enrolled.some((b) => batchSubjectTeachers(data, s.id, b.id).length === 0)) return false;
      } else if (batchFilter !== "all") {
        const b = data.batches.find((x) => x.id === batchFilter);
        if (!b?.subjectIds.includes(s.id)) return false;
      }
      if (needle && !`${s.code} ${s.name}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [data, deptFilter, semFilter, facultyFilter, batchFilter, q]);

  const pg = usePagination(subjects, 25);
  const shown = pg.pageItems;
  const allSelected = shown.length > 0 && shown.every((s) => selected.includes(s.id));
  const selectedSubjects = data.subjects.filter((s) => selected.includes(s.id));
  const bulkBatchOptions = data.batches;

  function applyBulkFaculty(mode: "add" | "remove") {
    if (!bulkFaculty || !selected.length) return;
    const name = faculty.find((f) => f.id === bulkFaculty)?.name ?? "Teacher";
    bulkAssign(
      selected.map((subjectId) =>
        mode === "add" ? { subjectId, addFacultyIds: [bulkFaculty] } : { subjectId, removeFacultyIds: [bulkFaculty] },
      ),
    );
    toast.success(
      mode === "add"
        ? `${name} added to ${selected.length} subject(s).`
        : `${name} removed from ${selected.length} subject(s).`,
    );
  }
  function applyBulkBatch(mode: "add" | "remove") {
    if (!bulkBatch || !selected.length) return;
    bulkAssign(
      selected.map((subjectId) =>
        mode === "add" ? { subjectId, addBatchIds: [bulkBatch] } : { subjectId, removeBatchIds: [bulkBatch] },
      ),
    );
    if (mode === "remove") selected.forEach((subjectId) => setSubjectBatchFaculty(subjectId, bulkBatch, []));
    toast.success(`${selected.length} subject(s) ${mode === "add" ? "enrolled into" : "removed from"} the batch.`);
  }
  function applyBulkBatchTeacher() {
    if (!bulkBatch || !bulkFaculty || !selected.length) return;
    const name = faculty.find((f) => f.id === bulkFaculty)?.name ?? "Teacher";
    const batchName = data.batches.find((b) => b.id === bulkBatch)?.name ?? "batch";
    bulkAssign(selected.map((subjectId) => ({ subjectId, addBatchIds: [bulkBatch] })));
    selected.forEach((subjectId) => {
      const current = batchSubjectTeachers(data, subjectId, bulkBatch).map((u) => u.id);
      if (!current.includes(bulkFaculty)) setSubjectBatchFaculty(subjectId, bulkBatch, [...current, bulkFaculty]);
    });
    toast.success(`${name} now teaches ${batchName} for ${selected.length} subject(s).`);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-5">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Search subject or code" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={deptFilter} onValueChange={setDeptFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            {data.departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={semFilter} onValueChange={setSemFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All semesters</SelectItem>
            {semesters.map((s) => <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={facultyFilter} onValueChange={setFacultyFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any faculty</SelectItem>
            <SelectItem value="unassigned">Unassigned only</SelectItem>
            {faculty.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={batchFilter} onValueChange={setBatchFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any batch</SelectItem>
            <SelectItem value="gap">Batch without teacher</SelectItem>
            {data.batches.map((b) => (
              <SelectItem key={b.id} value={b.id}>{b.name} · {deptName(b.departmentId)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-accent-purple/40 bg-accent-purple-soft/30 p-3">
          <Badge className="bg-accent-purple text-primary-foreground">{selected.length} selected</Badge>
          <div className="flex items-center gap-2">
            <Select value={bulkFaculty} onValueChange={setBulkFaculty}>
              <SelectTrigger className="h-9 w-[220px]"><SelectValue placeholder="Pick a teacher…" /></SelectTrigger>
              <SelectContent>
                {faculty.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" onClick={() => applyBulkFaculty("add")} disabled={!bulkFaculty}>Add to all</Button>
            <Button size="sm" variant="outline" onClick={() => applyBulkFaculty("remove")} disabled={!bulkFaculty}>Remove from all</Button>
          </div>
          <div className="flex items-center gap-2">
            <Select value={bulkBatch} onValueChange={setBulkBatch}>
              <SelectTrigger className="h-9 w-[220px]"><SelectValue placeholder="Batch…" /></SelectTrigger>
              <SelectContent>
                {bulkBatchOptions.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name} · {deptName(b.departmentId)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={() => applyBulkBatch("add")} disabled={!bulkBatch}>Enroll</Button>
            <Button size="sm" variant="ghost" onClick={() => applyBulkBatch("remove")} disabled={!bulkBatch}>Remove</Button>
            <Button size="sm" variant="outline" onClick={applyBulkBatchTeacher} disabled={!bulkBatch || !bulkFaculty}>
              Set teacher for batch
            </Button>
          </div>
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setSelected([])}>Clear</Button>
        </div>
      )}

      <SectionCard title={`Subject mapping (${subjects.length})`}>
        <div className="mb-3 flex items-center gap-2 text-sm">
          <Checkbox
            checked={allSelected}
            onCheckedChange={(v) =>
              setSelected(v ? [...new Set([...selected, ...shown.map((s) => s.id)])] : [])
            }
          />
          <span className="text-muted-foreground">Select all shown</span>
        </div>
        <div className="space-y-3">
          {shown.map((s) => {
            const enrolledBatches = data.batches.filter((b) => b.subjectIds.includes(s.id));
            const available = data.batches.filter((b) => !b.subjectIds.includes(s.id));
            const availableByDept = [...new Set(available.map((b) => b.departmentId))].map((did) => ({
              id: did,
              name: deptName(did),
              items: available.filter((b) => b.departmentId === did),
            }));
            const checked = selected.includes(s.id);
            return (
              <div key={s.id} className={cn("rounded-xl border p-4", checked && "border-accent-purple/50 bg-accent-purple-soft/20")}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      className="mt-1"
                      checked={checked}
                      onCheckedChange={(v) =>
                        setSelected((prev) => (v ? [...prev, s.id] : prev.filter((x) => x !== s.id)))
                      }
                    />
                    <div>
                      <div className="font-medium">
                        <span className="font-mono text-xs">{s.code}</span> — {s.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {data.departments.find((d) => d.id === s.departmentId)?.name} · Sem {s.semester}
                      </div>
                    </div>
                  </div>
                  <MultiSelect
                    options={faculty.map((f) => ({ value: f.id, label: f.name }))}
                    value={s.facultyIds ?? (s.facultyId ? [s.facultyId] : [])}
                    onChange={(ids) => setSubjectFaculty(s.id, ids)}
                    placeholder="Add teachers"
                    emptyLabel="No teacher assigned"
                    ariaLabel={`Teachers for ${s.code}`}
                  />
                </div>

                <div className="mt-4 rounded-lg border bg-muted/30 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium">
                      Batches — {enrolledBatches.length} enrolled
                    </div>
                    <Select value="" onValueChange={(batchId) => setBatchSubject(batchId, s.id, true)}>
                      <SelectTrigger className="h-8 w-[240px]" aria-label={`Add a batch to ${s.code}`}>
                        <SelectValue placeholder="Add batch…" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableByDept.map((grp) => (
                          <SelectGroup key={grp.id}>
                            <SelectLabel>{grp.name}</SelectLabel>
                            {grp.items.map((b) => (
                              <SelectItem key={b.id} value={b.id}>
                                {b.name} · Year {b.year}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        ))}
                        {available.length === 0 && (
                          <div className="px-2 py-1.5 text-sm text-muted-foreground">Every batch is enrolled.</div>
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="mt-3 space-y-2">
                    {enrolledBatches.map((b) => {
                      const teacherIds = batchSubjectTeachers(data, s.id, b.id).map((u) => u.id);
                      return (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-2.5"
                        >
                          <div className="min-w-[180px]">
                            <div className="text-sm font-medium">{b.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {deptName(b.departmentId)} · Year {b.year} · {b.studentIds.length} students
                            </div>
                          </div>
                          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                            <div className={cn(teacherIds.length === 0 && "rounded-md bg-destructive/10 px-2 py-1")}>
                              <MultiSelect
                                options={faculty.map((f) => ({ value: f.id, label: f.name }))}
                                value={teacherIds}
                                onChange={(ids) => setSubjectBatchFaculty(s.id, b.id, ids)}
                                placeholder="Add teachers"
                                emptyLabel="No teacher assigned"
                                ariaLabel={`Teachers for ${s.code} in ${b.name}`}
                              />
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSubjectBatchFaculty(s.id, b.id, []);
                                setBatchSubject(b.id, s.id, false);
                              }}
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    {enrolledBatches.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        No batch is enrolled in this subject yet — use “Add batch” above.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {shown.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No subjects match these filters.</p>
          )}
        </div>
        <div className="mt-3">
          <Pagination {...pg} onPageChange={pg.setPage} label="subjects" />
        </div>
      </SectionCard>


      {selectedSubjects.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Bulk actions apply to: {selectedSubjects.slice(0, 8).map((s) => s.code).join(", ")}
          {selectedSubjects.length > 8 ? ` +${selectedSubjects.length - 8} more` : ""}
        </p>
      )}
    </div>
  );
}

function LeadershipPanel() {
  const { data, setDepartmentHod, setSchoolDean } = useStore();
  const staff = data.users;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <SectionCard title="Deans (per institute)">
        <div className="space-y-3">
          {data.schools.map((sc) => (
            <div key={sc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
              <div>
                <div className="font-medium">{sc.name}</div>
                <div className="text-xs text-muted-foreground">
                  {data.departments.filter((d) => d.schoolId === sc.id).length} departments
                </div>
              </div>
              <Select
                value={schoolDeanIds(sc)[0] ?? "none"}
                onValueChange={(v) => setSchoolDean(sc.id, v === "none" ? null : v)}
              >
                <SelectTrigger className="w-[240px]"><SelectValue placeholder="Appoint dean" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No dean</SelectItem>
                  {staff.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ))}
          {data.schools.length === 0 && <EmptyHint icon={<Users2 className="h-4 w-4" />} text="No institutes yet." />}
        </div>
      </SectionCard>

      <SectionCard title="Heads of department">
        <div className="space-y-3">
          {data.departments.map((dep) => (
            <div key={dep.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
              <div>
                <div className="font-medium">{dep.name}</div>
                <div className="text-xs text-muted-foreground">
                  {data.schools.find((s) => s.id === dep.schoolId)?.name ?? "Unassigned institute"}
                </div>
              </div>
              <Select
                value={dep.hodId ?? "none"}
                onValueChange={(v) => setDepartmentHod(dep.id, v === "none" ? null : v)}
              >
                <SelectTrigger className="w-[240px]"><SelectValue placeholder="Appoint HoD" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No head</SelectItem>
                  {staff.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ))}
          {data.departments.length === 0 && <EmptyHint icon={<UserCog className="h-4 w-4" />} text="No departments yet." />}
        </div>
      </SectionCard>
    </div>
  );
}

function EmptyHint({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
      {icon} {text}
    </div>
  );
}
