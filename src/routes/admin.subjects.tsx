import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { BookOpen, ClipboardList, AlertTriangle, Search, Users } from "lucide-react";
import {
  useStore, visibleDepartmentIds,
} from "@/data/mockStore";
import { Kpi, PageHeader, SectionCard, SemesterSelector } from "@/components/admin/common";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/admin/subjects")({
  head: () => ({ meta: [{ title: "Subjects — Admin" }] }),
  component: SubjectsPage,
});

const AT_RISK_THRESHOLD = 60;

function avg(nums: number[]) {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((s, n) => s + n, 0) / nums.length);
}

function SubjectsPage() {
  const { data, currentUser, currentSemesterId } = useStore();
  if (currentUser.role !== "hod") {
    // eslint-disable-next-line @typescript-eslint/no-throw-literal
    throw redirect({ to: "/admin" });
  }

  const allDepIds = visibleDepartmentIds(currentUser, data);
  const depSet = new Set(allDepIds);
  const currentSem = data.semesters.find((s) => s.id === currentSemesterId);

  const deptSubjects = useMemo(
    () => data.subjects.filter((s) => depSet.has(s.departmentId)),
    [data.subjects, depSet],
  );
  const subjectIdSet = new Set(deptSubjects.map((s) => s.id));

  const curAssessments = useMemo(
    () =>
      data.assessments.filter(
        (a) => a.semesterId === currentSemesterId && subjectIdSet.has(a.subjectId),
      ),
    [data.assessments, currentSemesterId, subjectIdSet],
  );
  const curAttempts = useMemo(() => {
    const assIds = new Set(curAssessments.map((a) => a.id));
    return data.attempts.filter(
      (a) => a.semesterId === currentSemesterId && assIds.has(a.assessmentId),
    );
  }, [data.attempts, currentSemesterId, curAssessments]);
  const curProgress = useMemo(
    () =>
      data.learningProgress.filter(
        (p) => p.semesterId === currentSemesterId && subjectIdSet.has(p.subjectId),
      ),
    [data.learningProgress, currentSemesterId, subjectIdSet],
  );

  type Row = {
    key: string; // group key (code)
    id: string;
    code: string;
    name: string;
    semester: number;
    department: string;
    facultyNames: string[];
    facultyLabel: string;
    students: number;
    sections: number;
    avgScore: number;
    assessmentsDone: number;
    assessmentsPlanned: number;
    weakTopicsCount: number;
    atRisk: number;
  };

  const rows: Row[] = useMemo(() => {
    // Group subjects by code so co-taught subjects collapse into one row.
    const groups = new Map<string, typeof deptSubjects>();
    for (const s of deptSubjects) {
      const k = s.code;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(s);
    }

    return [...groups.entries()].map(([code, subs]) => {
      const subIdSet = new Set(subs.map((s) => s.id));
      const studentSet = new Map<string, (typeof data.students)[number]>();
      for (const st of data.students) {
        if (st.enrolledSubjectIds.some((sid) => subIdSet.has(sid))) studentSet.set(st.id, st);
      }
      const subStudents = [...studentSet.values()];
      const subAss = curAssessments.filter((a) => subIdSet.has(a.subjectId));
      const assIds = new Set(subAss.map((a) => a.id));
      const atts = curAttempts.filter((a) => assIds.has(a.assessmentId));
      const scored = atts.filter((a) => a.score != null);
      const prog = curProgress.filter((p) => subIdSet.has(p.subjectId));
      const sections = new Set(subStudents.map((s) => s.sectionId)).size;

      const facultyIds = Array.from(new Set(subs.flatMap((s) => s.facultyIds ?? (s.facultyId ? [s.facultyId] : []))));
      const facultyNames = facultyIds
        .map((fid) => data.users.find((u) => u.id === fid)?.name ?? null)
        .filter((n): n is string => Boolean(n));
      const facultyLabel = facultyNames.length ? facultyNames.join(", ") : "—";

      const department = data.departments.find((d) => d.id === subs[0].departmentId)?.name ?? "—";

      const atRisk = subStudents.filter((s) => {
        const sp = prog.filter((p) => p.studentId === s.id);
        if (!sp.length) return false;
        return avg(sp.map((p) => p.completion)) < 50;
      }).length;

      const weakSet = new Set<string>();
      for (const p of prog) for (const t of p.weakTopics) weakSet.add(t);

      const cur = avg(scored.map((a) => a.score as number));

      return {
        key: code,
        id: subs[0].id,
        code,
        name: subs[0].name,
        semester: subs[0].semester ?? 0,
        department,
        facultyNames,
        facultyLabel,
        students: subStudents.length,
        sections,
        avgScore: cur,
        assessmentsDone: new Set(atts.map((a) => a.assessmentId)).size,
        assessmentsPlanned: subAss.length,
        weakTopicsCount: weakSet.size,
        atRisk,
      } satisfies Row;
    });
  }, [deptSubjects, data, curAssessments, curAttempts, curProgress]);

  // KPIs
  const totalSubjects = rows.length;
  const avgSubjectScore = avg(rows.filter((r) => r.avgScore > 0).map((r) => r.avgScore));
  const subjectsAtRisk = rows.filter((r) => r.avgScore > 0 && r.avgScore < AT_RISK_THRESHOLD).length;

  // Filters & sort
  const semesters = useMemo(
    () => Array.from(new Set(rows.map((r) => r.semester))).filter((s) => s > 0).sort((a, b) => a - b),
    [rows],
  );
  const [query, setQuery] = useState("");
  const [semFilter, setSemFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<keyof Row>("avgScore");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [query, semFilter, pageSize, sortBy, sortDir]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows;
    if (q) {
      list = list.filter(
        (r) =>
          r.code.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.facultyLabel.toLowerCase().includes(q),
      );
    }
    if (semFilter !== "all") {
      const s = Number(semFilter);
      list = list.filter((r) => r.semester === s);
    }
    return [...list].sort((a, b) => {
      const av = a[sortBy] as number | string | string[];
      const bv = b[sortBy] as number | string | string[];
      const aa = Array.isArray(av) ? av.join(", ") : av;
      const bb = Array.isArray(bv) ? bv.join(", ") : bv;
      if (typeof aa === "number" && typeof bb === "number") {
        return sortDir === "asc" ? aa - bb : bb - aa;
      }
      return sortDir === "asc"
        ? String(aa).localeCompare(String(bb))
        : String(bb).localeCompare(String(aa));
    });
  }, [rows, query, semFilter, sortBy, sortDir]);

  const total = filtered.length;
  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = pageSize === 0 ? 0 : (currentPage - 1) * pageSize;
  const end = pageSize === 0 ? total : Math.min(total, start + pageSize);
  const paged = pageSize === 0 ? filtered : filtered.slice(start, end);

  const toggleSort = (key: keyof Row) => {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(key);
      setSortDir(typeof rows[0]?.[key] === "number" ? "desc" : "asc");
    }
  };

  const SortHead = ({ k, children, align = "left" }: { k: keyof Row; children: React.ReactNode; align?: "left" | "right" }) => (
    <TableHead className={align === "right" ? "text-right" : ""}>
      <button type="button" onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 hover:text-foreground">
        {children}
        {sortBy === k && <span className="text-[10px]">{sortDir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </TableHead>
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Subjects"
        subtitle={`${totalSubjects} subjects across ${allDepIds.length} department${allDepIds.length === 1 ? "" : "s"} · ${currentSem?.label ?? ""}`}
        action={<SemesterSelector />}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Kpi label="Total Subjects" value={totalSubjects} accent="indigo" icon={<BookOpen className="h-5 w-5" />} />
        <Kpi label="Avg Performance" value={`${avgSubjectScore}%`} accent="purple" icon={<ClipboardList className="h-5 w-5" />} />
        <Kpi label="Subjects At-Risk" value={subjectsAtRisk} accent="coral" icon={<AlertTriangle className="h-5 w-5" />} hint={`avg < ${AT_RISK_THRESHOLD}%`} />
      </div>

      <div className="mt-6">
        <SectionCard title="Subject performance" icon={<BookOpen className="h-4 w-4" />} iconTone="indigo">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search code, name, faculty…" className="pl-8" />
              </div>
              <Select value={semFilter} onValueChange={setSemFilter}>
                <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="Semester" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All semesters</SelectItem>
                  {semesters.map((s) => (
                    <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>
                {total === 0
                  ? "No subjects match."
                  : pageSize === 0
                    ? `Showing all ${total}`
                    : `Showing ${start + 1}–${end} of ${total}`}
              </span>
              <div className="flex items-center gap-2">
                <span>Rows</span>
                <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
                  <SelectTrigger className="h-8 w-[88px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="0">All</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead k="code">Code</SortHead>
                  <SortHead k="name">Subject</SortHead>
                  <SortHead k="semester" align="right">Sem</SortHead>
                  <SortHead k="facultyLabel">Faculty</SortHead>
                  <SortHead k="students" align="right">Students</SortHead>
                  <SortHead k="sections" align="right">Sections</SortHead>
                  <SortHead k="avgScore" align="right">Avg</SortHead>
                  <SortHead k="assessmentsDone" align="right">Assessments</SortHead>
                  <SortHead k="weakTopicsCount" align="right">Weak topics</SortHead>
                  <SortHead k="atRisk" align="right">At-Risk</SortHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.map((r) => (
                  <TableRow key={r.key}>
                    <TableCell className="font-mono text-xs">{r.code}</TableCell>
                    <TableCell>
                      <div className="font-medium">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.department}</div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.semester || "—"}</TableCell>
                    <TableCell className="text-sm">
                      {r.facultyNames.length <= 1 ? (
                        <span>{r.facultyLabel}</span>
                      ) : (
                        <div className="flex flex-col gap-0.5 text-xs">
                          {r.facultyNames.map((n) => (
                            <span key={n}>{n}</span>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.students}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.sections}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      <span className={r.avgScore > 0 && r.avgScore < AT_RISK_THRESHOLD ? "text-accent-coral" : ""}>
                        {r.avgScore}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.assessmentsDone} / {r.assessmentsPlanned}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.weakTopicsCount}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.atRisk > 0 ? <Badge variant="destructive">{r.atRisk}</Badge> : <span className="text-muted-foreground">0</span>}
                    </TableCell>
                  </TableRow>
                ))}
                {paged.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center text-sm text-muted-foreground">No subjects to show.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          {totalPages > 1 && (
            <div className="mt-3 flex items-center justify-between gap-2">
              <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
              <div className="text-xs text-muted-foreground">Page {currentPage} of {totalPages}</div>
              <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</Button>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

void Users;
