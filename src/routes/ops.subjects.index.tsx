import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pencil, ChevronRight } from "lucide-react";
import { DeleteRecordButton } from "@/components/ops/DeleteRecordButton";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { useStore, type Subject } from "@/data/mockStore";
import { parentInitial } from "@/components/ops/parentFields";
import { NewButton, EmptyRow, Pagination, usePagination, MultiSelect, teamLabel } from "@/components/ops/ops-ui";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";

export const Route = createFileRoute("/ops/subjects/")({
  head: () => ({
    meta: [
      { title: "Subjects — Operations Admin" },
      { name: "description", content: "Create subjects, set the owning department and teaching team, and author chapters, topics and materials." },
      { property: "og:title", content: "Subjects — Operations Admin" },
      { property: "og:description", content: "Manage subjects and their academic content." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SubjectsPage,
});

function SubjectDialog({
  subject,
  trigger,
  open,
  onOpenChange,
}: {
  subject?: Subject;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  const { data, saveSubject, partnerData, activeCampusId } = useStore();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [campusId, setCampusId] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [programId, setProgramId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [copyContent, setCopyContent] = useState(false);
  const [copyFromId, setCopyFromId] = useState("");
  const [semester, setSemester] = useState("1");
  const [team, setTeam] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setCode(subject?.code ?? "");
    setName(subject?.name ?? "");
    const seeded = parentInitial(partnerData, subject?.departmentId);
    setCampusId(subject ? seeded.campusId : activeCampusId ?? "");
    setSchoolId(seeded.schoolId);
    setDepartmentId(subject?.departmentId ?? "");
    setProgramId(subject?.programId ?? "");
    setSemesterId(subject?.semesterId ?? "");
    setCopyContent(false);
    setCopyFromId("");
    setSemester(String(subject?.semester ?? 1));
    setTeam(subject?.facultyIds ?? (subject?.facultyId ? [subject.facultyId] : []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const facultyOptions = data.users.map((u) => ({ value: u.id, label: u.name }));
  const campusOptions = partnerData.campuses.map((c) => ({ value: c.id, label: `${c.name} · ${c.code}` }));
  const schoolOptions = partnerData.schools
    .filter((sc) => !campusId || sc.campusId === campusId)
    .map((sc) => ({ value: sc.id, label: sc.name }));
  const deptOptions = partnerData.departments
    .filter((d) => {
      if (schoolId) return d.schoolId === schoolId;
      if (campusId) return partnerData.schools.find((sc) => sc.id === d.schoolId)?.campusId === campusId;
      return true;
    })
    .map((d) => ({ value: d.id, label: d.name }));
  const programOptions = partnerData.programs
    .filter((p) => departmentId && (p.departmentId === departmentId || p.departmentIds?.includes(departmentId)))
    .map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  const termOptions = data.semesters.map((s) => ({ value: s.id, label: `${s.code} · ${s.label}` }));
  const programSubjects = data.subjects.filter((s) => s.id !== subject?.id && s.programId === programId);
  const copySourceOptions = (programId && programSubjects.length > 0
    ? programSubjects
    : data.subjects.filter((s) => s.id !== subject?.id && s.departmentId === departmentId)
  ).map((s) => ({ value: s.id, label: `${s.code} · ${s.name}` }));

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{subject ? "Edit subject" : "New subject"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Subject code</Label>
            <Input value={code} placeholder="CS201" onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Subject name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Campus</Label>
            <Select
              value={campusId}
              onValueChange={(v) => { setCampusId(v); setSchoolId(""); setDepartmentId(""); }}
            >
              <SelectTrigger><SelectValue placeholder="Select campus" /></SelectTrigger>
              <SelectContent>
                {campusOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Institute</Label>
            <Select value={schoolId} onValueChange={(v) => { setSchoolId(v); setDepartmentId(""); }}>
              <SelectTrigger><SelectValue placeholder="Select institute" /></SelectTrigger>
              <SelectContent>
                {schoolOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Department</Label>
            <Select value={departmentId} onValueChange={(v) => { setDepartmentId(v); setProgramId(""); }}>
              <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                {deptOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Program</Label>
            <Select value={programId} onValueChange={setProgramId} disabled={!departmentId}>
              <SelectTrigger><SelectValue placeholder={departmentId ? "Select program" : "Pick a department first"} /></SelectTrigger>
              <SelectContent>
                {programOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            {departmentId && programOptions.length === 0 && (
              <p className="text-[11px] text-muted-foreground">No programs under this department yet.</p>
            )}
          </div>
          {programId && (
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">Academic term</Label>
              <Select value={semesterId} onValueChange={setSemesterId}>
                <SelectTrigger><SelectValue placeholder="Select academic term" /></SelectTrigger>
                <SelectContent>
                  {termOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {programId && !subject && (
            <div className="grid gap-2">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={copyContent}
                  onCheckedChange={(v) => { setCopyContent(!!v); if (!v) setCopyFromId(""); }}
                />
                Copy content from an existing subject
              </label>
              {copyContent && (
                <Select value={copyFromId} onValueChange={setCopyFromId}>
                  <SelectTrigger><SelectValue placeholder="Select a subject to copy from" /></SelectTrigger>
                  <SelectContent>
                    {copySourceOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              {copyContent && copySourceOptions.length === 0 && (
                <p className="text-[11px] text-muted-foreground">No other subjects under this program yet.</p>
              )}
            </div>
          )}
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Teachers</Label>
            <MultiSelect
              options={facultyOptions}
              value={team}
              onChange={setTeam}
              placeholder="Add teachers"
              emptyLabel="No teachers yet"
              ariaLabel="Pick teachers"
            />
            <p className="text-[11px] text-muted-foreground">
              Everyone who teaches this subject. Per-batch teachers are set on the subject page.
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Semester</Label>
            <Input type="number" value={semester} placeholder="3" onChange={(e) => setSemester(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            onClick={() => {
              if (!code || !name || !departmentId) return;
              saveSubject({
                id: subject?.id,
                code,
                name,
                departmentId,
                programId: programId || undefined,
                semesterId: semesterId || undefined,
                facultyIds: team,
                semester: Number(semester) || 1,
                copyFromId: copyContent && copyFromId ? copyFromId : undefined,
              });
              setOpen(false);
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SubjectsPage() {
  const { data } = useStore();
  const [editing, setEditing] = useState<Subject | null>(null);
  const [q, setQ] = useState("");
  const [facultyFilter, setFacultyFilter] = useState("all");

  const facultyOptions = data.users.map((u) => ({ value: u.id, label: u.name }));

  const filtered = data.subjects.filter((s) => {
    const text = s.name.toLowerCase().includes(q.toLowerCase()) || s.code.toLowerCase().includes(q.toLowerCase());
    if (!text) return false;
    if (facultyFilter === "all") return true;
    if (facultyFilter === "none") return (s.facultyIds?.length ?? 0) === 0;
    return s.facultyIds?.includes(facultyFilter);
  });

  const pg = usePagination(filtered, 25);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Subjects"
        subtitle="Manage subjects, teaching teams and academic content"
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="subjects" />
            <BulkImportActions kind="subjects" to="/ops/subjects/import" />
            <SubjectDialog trigger={<NewButton label="New subject" />} />
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search subjects"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="max-w-sm"
        />
        <Select value={facultyFilter} onValueChange={setFacultyFilter}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Filter by teacher" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All teachers</SelectItem>
            <SelectItem value="none">No teacher assigned</SelectItem>
            {facultyOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <SectionCard title={`Subjects (${filtered.length})`}>
        <ul className="divide-y">
          {pg.pageItems.map((s) => {
            const chapters = data.chapters.filter((c) => c.subjectId === s.id);
            const chapterIds = new Set(chapters.map((c) => c.id));
            const topicCount = data.topics.filter((t) => chapterIds.has(t.chapterId)).length;
            const materialCount = data.contentMaterials.filter((m) => m.subjectId === s.id).length;
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link to="/ops/subjects/$subjectId" params={{ subjectId: s.id }} className="font-medium hover:text-accent-purple">
                    <span className="font-mono text-xs">{s.code}</span> — {s.name}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Badge variant="secondary">{data.departments.find((d) => d.id === s.departmentId)?.name ?? "—"}</Badge>
                    <span>{teamLabel(s.facultyIds ?? [], data.users)}</span>
                    <span>·</span>
                    <span>{chapters.length} chapters · {topicCount} topics · {materialCount} materials</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(s)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DeleteRecordButton kind="subject" id={s.id} />
                  <Link to="/ops/subjects/$subjectId" params={{ subjectId: s.id }}>
                    <Button variant="ghost" size="icon" aria-label="Open">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
        {filtered.length === 0 && <EmptyRow text="No subjects match your filters." />}
        <Pagination {...pg} onPageChange={pg.setPage} label="subjects" />
      </SectionCard>

      <SubjectDialog
        key={editing?.id ?? "none"}
        subject={editing ?? undefined}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
      />
    </div>
  );
}
