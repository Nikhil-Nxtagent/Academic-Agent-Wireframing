import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { Users, GraduationCap, BookOpen, ClipboardList, TrendingUp, AlertTriangle, Search, Layers, CheckCircle2, Clock, Info, X, ListChecks } from "lucide-react";
import {
  useStore, visibleDepartmentIds, previousSemesterId,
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/faculty")({
  head: () => ({ meta: [{ title: "Faculty — Admin" }] }),
  component: FacultyPage,
});

function avg(nums: number[]) {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((s, n) => s + n, 0) / nums.length);
}

function FacultyPage() {
  const { data, currentUser, currentSemesterId } = useStore();

  // HoD-only page — render a friendly restricted-state instead of throwing,
  // so the route never falls into the global error boundary.
  if (currentUser.role !== "hod") {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8">
        <PageHeader title="Faculty" />
        <SectionCard title="Restricted">
          <p className="text-sm text-muted-foreground">
            The Faculty tab is available to HoDs. Switch to an HoD user from the
            header to view the faculty leaderboard and details.
          </p>
        </SectionCard>
      </div>
    );
  }

  const allDepIds = visibleDepartmentIds(currentUser, data);
  const depSet = new Set(allDepIds);
  const prevSemId = previousSemesterId(data, currentSemesterId);
  const currentSem = data.semesters.find((s) => s.id === currentSemesterId);

  // All faculty in HoD's departments
  const facultyUsers = useMemo(
    () =>
      data.users.filter(
        (u) =>
          u.role === "faculty" &&
          (u.assignments.departmentIds ?? []).some((d) => depSet.has(d)),
      ),
    [data.users, depSet],
  );

  const deptSubjects = useMemo(
    () => data.subjects.filter((s) => depSet.has(s.departmentId)),
    [data.subjects, depSet],
  );
  const deptSubjectIdSet = new Set(deptSubjects.map((s) => s.id));

  const curAssessments = useMemo(
    () =>
      data.assessments.filter(
        (a) => a.semesterId === currentSemesterId && deptSubjectIdSet.has(a.subjectId),
      ),
    [data.assessments, currentSemesterId, deptSubjectIdSet],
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
        (p) => p.semesterId === currentSemesterId && deptSubjectIdSet.has(p.subjectId),
      ),
    [data.learningProgress, currentSemesterId, deptSubjectIdSet],
  );
  const prevAttempts = useMemo(() => {
    if (!prevSemId) return [];
    const assIds = new Set(
      data.assessments
        .filter((a) => a.semesterId === prevSemId && deptSubjectIdSet.has(a.subjectId))
        .map((a) => a.id),
    );
    return data.attempts.filter(
      (a) => a.semesterId === prevSemId && assIds.has(a.assessmentId),
    );
  }, [data.assessments, data.attempts, prevSemId, deptSubjectIdSet]);

  type Row = {
    id: string;
    name: string;
    email: string;
    subjectCount: number;
    subjectCodes: string[];
    sections: number;
    students: number;
    avgScore: number;
    practice: number;
    graded: number;
    pending: number;
    atRisk: number;
    delta: number | null;
    cohortsCreated: number;
    actionsCreated: number;
    actionsClosed: number;
    practiceHours: number;
    subjectPractice: Array<{ subjectId: string; code: string; name: string; hours: number }>;
  };

  const rows: Row[] = useMemo(() => {
    return facultyUsers
      .map((f) => {
        const fSubjIds = (f.assignments.subjectIds ?? []).filter((id) => deptSubjectIdSet.has(id));
        if (fSubjIds.length === 0) return null;
        const fSubjSet = new Set(fSubjIds);
        const fSubjects = data.subjects.filter((s) => fSubjSet.has(s.id));
        const fAssIds = new Set(curAssessments.filter((a) => fSubjSet.has(a.subjectId)).map((a) => a.id));
        const fAtts = curAttempts.filter((a) => fAssIds.has(a.assessmentId));
        const fScored = fAtts.filter((a) => a.score != null);
        const fStudents = data.students.filter((s) =>
          s.enrolledSubjectIds.some((id) => fSubjSet.has(id)),
        );
        const fProg = curProgress.filter((p) => fSubjSet.has(p.subjectId));
        const fAtRisk = fStudents.filter((s) => {
          const sp = fProg.filter((p) => p.studentId === s.id);
          if (!sp.length) return false;
          return avg(sp.map((p) => p.completion)) < 50;
        }).length;
        const sections = new Set(fStudents.map((s) => s.sectionId)).size;
        const cur = avg(fScored.map((a) => a.score as number));
        const prevScored = prevAttempts.filter((a) => {
          const ass = data.assessments.find((x) => x.id === a.assessmentId);
          return ass && fSubjSet.has(ass.subjectId) && a.score != null;
        });
        const prev = avg(prevScored.map((a) => a.score as number));

        // Cohort + action-item activity (custom cohorts only)
        const fCohorts = data.cohorts.filter((c) => c.facultyId === f.id && c.kind === "custom");
        const fCohortIds = new Set(fCohorts.map((c) => c.id));
        const fActions = data.cohortActions.filter((a) => fCohortIds.has(a.cohortId));
        const fActionsClosed = fActions.filter((a) => a.status === "done").length;

        // Per-subject practice hours from learningProgress.practiceMinutes
        const subjectPractice = fSubjects.map((s) => {
          const mins = fProg
            .filter((p) => p.subjectId === s.id)
            .reduce((sum, p) => sum + (p.practiceMinutes ?? 0), 0);
          return { subjectId: s.id, code: s.code, name: s.name, hours: Math.round(mins / 60) };
        }).sort((a, b) => b.hours - a.hours);
        const practiceHours = subjectPractice.reduce((s, x) => s + x.hours, 0);

        return {
          id: f.id,
          name: f.name,
          email: f.email,
          subjectCount: fSubjects.length,
          subjectCodes: fSubjects.map((s) => s.code),
          sections,
          students: fStudents.length,
          avgScore: cur,
          practice: avg(fProg.map((p) => p.completion)),
          graded: fScored.length,
          pending: fAtts.length - fScored.length,
          atRisk: fAtRisk,
          delta: prev ? cur - prev : null,
          cohortsCreated: fCohorts.length,
          actionsCreated: fActions.length,
          actionsClosed: fActionsClosed,
          practiceHours,
          subjectPractice,
        } satisfies Row;
      })
      .filter((r): r is Row => r !== null);
  }, [facultyUsers, data, curAssessments, curAttempts, curProgress, prevAttempts, deptSubjectIdSet]);

  // Summary KPIs
  const totalFaculty = rows.length;
  const avgFacultyScore = avg(rows.filter((r) => r.avgScore > 0).map((r) => r.avgScore));
  const avgFacultyPractice = avg(rows.filter((r) => r.practice > 0).map((r) => r.practice));
  const subjectsCovered = new Set(rows.flatMap((r) => r.subjectCodes)).size;
  const totalAtRisk = rows.reduce((s, r) => s + r.atRisk, 0);
  const totalPracticeHours = rows.reduce((s, r) => s + r.practiceHours, 0);
  const maxPracticeHours = Math.max(1, ...rows.map((r) => r.practiceHours));
  const topPerformer = [...rows].sort((a, b) => b.avgScore - a.avgScore)[0];
  const needsAttention = [...rows]
    .filter((r) => r.avgScore > 0)
    .sort((a, b) => a.avgScore - b.avgScore)[0];

  // Closure rate display helpers
  const closurePct = (closed: number, total: number) => (total === 0 ? null : Math.round((closed / total) * 100));
  const closureToneClass = (pct: number | null) => {
    if (pct == null) return "text-muted-foreground";
    if (pct >= 70) return "text-accent-green";
    if (pct >= 40) return "text-accent-yellow";
    return "text-accent-coral";
  };
  const closureBgClass = (pct: number | null) => {
    if (pct == null) return "bg-muted text-muted-foreground hover:bg-muted/80";
    if (pct >= 70) return "bg-accent-green-soft text-accent-green hover:bg-accent-green-soft/80";
    if (pct >= 40) return "bg-accent-yellow-soft text-accent-yellow hover:bg-accent-yellow-soft/80";
    return "bg-accent-coral-soft text-accent-coral hover:bg-accent-coral-soft/80";
  };

  // Table controls
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [riskFilter, setRiskFilter] = useState<"all" | "yes" | "no">("all");
  const [activityFilter, setActivityFilter] = useState<"all" | "yes" | "no">("all");
  const [sortBy, setSortBy] = useState<keyof Row>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState(1);
  const [dialogFacultyId, setDialogFacultyId] = useState<string | null>(null);
  const [dialogTab, setDialogTab] = useState<"cohorts" | "actions" | "closed">("cohorts");

  // Practice hours section controls
  type PhSort = "hoursDesc" | "hoursAsc" | "nameAsc" | "nameDesc" | "subjectsDesc";
  const [phQuery, setPhQuery] = useState("");
  const [phSubject, setPhSubject] = useState<string>("all");
  const [phSort, setPhSort] = useState<PhSort>("hoursDesc");
  const [phPageSize, setPhPageSize] = useState<number>(5);
  const [phPage, setPhPage] = useState(1);

  useEffect(() => setPage(1), [query, pageSize, sortBy, sortDir, subjectFilter, riskFilter, activityFilter]);
  useEffect(() => setPhPage(1), [phQuery, phSubject, phSort, phPageSize]);

  const resetFilters = () => {
    setQuery("");
    setSubjectFilter("all");
    setRiskFilter("all");
    setActivityFilter("all");
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q
      ? rows.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.email.toLowerCase().includes(q) ||
            r.subjectCodes.some((c) => c.toLowerCase().includes(q)),
        )
      : rows;
    if (subjectFilter !== "all") {
      const sub = deptSubjects.find((s) => s.id === subjectFilter);
      if (sub) list = list.filter((r) => r.subjectCodes.includes(sub.code));
    }
    if (riskFilter !== "all") {
      list = list.filter((r) => (riskFilter === "yes" ? r.atRisk > 0 : r.atRisk === 0));
    }
    if (activityFilter !== "all") {
      list = list.filter((r) => (activityFilter === "yes" ? r.cohortsCreated > 0 : r.cohortsCreated === 0));
    }
    return [...list].sort((a, b) => {
      const av = a[sortBy] as number | string;
      const bv = b[sortBy] as number | string;
      if (typeof av === "number" && typeof bv === "number") {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      return sortDir === "asc"
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [rows, query, sortBy, sortDir, subjectFilter, riskFilter, activityFilter, deptSubjects]);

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

  const SortHead = ({ k, children, align = "left" }: { k: keyof Row; children: React.ReactNode; align?: "left" | "right" | "center" }) => (
    <TableHead className={align === "right" ? "text-right" : align === "center" ? "text-center" : ""}>
      <button
        type="button"
        onClick={() => toggleSort(k)}
        className="inline-flex items-center gap-1 hover:text-foreground"
      >
        {children}
        {sortBy === k && <span className="text-[10px]">{sortDir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </TableHead>
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Faculty"
        subtitle={`${totalFaculty} faculty · ${subjectsCovered} subjects · ${currentSem?.label ?? ""}`}
        action={<SemesterSelector />}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Total Faculty" value={totalFaculty} accent="purple" icon={<Users className="h-5 w-5" />} />
        <Kpi label="Avg Performance" value={`${avgFacultyScore}%`} accent="indigo" icon={<ClipboardList className="h-5 w-5" />} />
        <Kpi label="Practice Hours" value={totalPracticeHours.toLocaleString()} accent="indigo" icon={<Clock className="h-5 w-5" />} />
        <Kpi label="Students At-Risk" value={totalAtRisk} accent="coral" icon={<AlertTriangle className="h-5 w-5" />} />
      </div>


      <div className="mt-6">
        <SectionCard title="Faculty list" icon={<Users className="h-4 w-4" />} iconTone="purple">
          <TooltipProvider delayDuration={150}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search faculty, email, subject…"
                  className="pl-8"
                />
              </div>
              <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                <SelectTrigger className="h-9 w-[200px]"><SelectValue placeholder="Subject" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All subjects</SelectItem>
                  {deptSubjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.code} — {s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={riskFilter} onValueChange={(v) => setRiskFilter(v as "all" | "yes" | "no")}>
                <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="At-risk" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">At-risk: All</SelectItem>
                  <SelectItem value="yes">Has at-risk</SelectItem>
                  <SelectItem value="no">No at-risk</SelectItem>
                </SelectContent>
              </Select>
              <Select value={activityFilter} onValueChange={(v) => setActivityFilter(v as "all" | "yes" | "no")}>
                <SelectTrigger className="h-9 w-[170px]"><SelectValue placeholder="Activity" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Activity: All</SelectItem>
                  <SelectItem value="yes">Has custom cohorts</SelectItem>
                  <SelectItem value="no">No custom cohorts</SelectItem>
                </SelectContent>
              </Select>
              {(query || subjectFilter !== "all" || riskFilter !== "all" || activityFilter !== "all") && (
                <Button variant="ghost" size="sm" onClick={resetFilters} className="gap-1">
                  <X className="h-3.5 w-3.5" /> Reset
                </Button>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>
                {total === 0
                  ? "No faculty match."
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
                  <SortHead k="name">Faculty</SortHead>
                  <SortHead k="subjectCount" align="right">Subjects</SortHead>
                  <SortHead k="students" align="right">Students</SortHead>
                  <SortHead k="avgScore" align="right">Avg Score</SortHead>
                  <SortHead k="practiceHours" align="right">Practice hrs</SortHead>
                  <SortHead k="cohortsCreated" align="center">Activity</SortHead>
                  <SortHead k="atRisk" align="right">At-Risk</SortHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.map((r) => {
                  const pct = closurePct(r.actionsClosed, r.actionsCreated);
                  const barPct = Math.round((r.practiceHours / maxPracticeHours) * 100);
                  return (
                    <TableRow key={r.id}>
                      <TableCell>
                        <div className="font-medium">{r.name}</div>
                        <div className="text-xs text-muted-foreground">{r.email}</div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 tabular-nums hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <span className="font-medium">{r.subjectCount}</span>
                              <Info className="h-3 w-3 text-muted-foreground" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="left" className="max-w-xs">
                            {r.subjectCount === 0 ? (
                              <div className="text-xs">No subjects assigned</div>
                            ) : (
                              <ul className="space-y-0.5 text-xs">
                                {r.subjectPractice.map((s) => (
                                  <li key={s.subjectId}>
                                    <span className="font-medium">{s.code}</span>
                                    <span className="opacity-80"> — {s.name}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.students}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{r.avgScore}%</TableCell>
                      <TableCell className="text-right tabular-nums">
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded bg-muted">
                            <div className="h-full bg-accent-indigo" style={{ width: `${barPct}%` }} />
                          </div>
                          <span className="font-medium">{r.practiceHours.toLocaleString()}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        <div className="inline-flex items-center gap-1 rounded-lg border border-accent-purple/20 bg-accent-purple-soft/40 px-1.5 py-1">
                          <button
                            type="button"
                            disabled={r.cohortsCreated === 0}
                            onClick={() => { setDialogFacultyId(r.id); setDialogTab("cohorts"); }}
                            title="View cohorts"
                            className="inline-flex items-center gap-1.5 rounded-md bg-background px-2 py-1 text-xs text-foreground transition-colors hover:bg-background/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Users className="h-3.5 w-3.5 text-accent-purple" />
                            <span>Cohorts</span>
                            <span className="font-semibold tabular-nums">{r.cohortsCreated}</span>
                          </button>
                          <button
                            type="button"
                            disabled={r.actionsCreated === 0}
                            onClick={() => { setDialogFacultyId(r.id); setDialogTab("actions"); }}
                            title="View action items"
                            className="inline-flex items-center gap-1.5 rounded-md bg-background px-2 py-1 text-xs text-foreground transition-colors hover:bg-background/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <ListChecks className="h-3.5 w-3.5 text-accent-indigo" />
                            <span>Actions</span>
                            <span className="font-semibold tabular-nums">{r.actionsCreated}</span>
                          </button>
                          <button
                            type="button"
                            disabled={r.actionsCreated === 0}
                            onClick={() => { setDialogFacultyId(r.id); setDialogTab("closed"); }}
                            title="View closed actions"
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed",
                              closureBgClass(pct),
                            )}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Closed</span>
                            <span className="font-semibold tabular-nums">{r.actionsClosed}/{r.actionsCreated}</span>
                            {pct != null && <span className="opacity-80">({pct}%)</span>}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.atRisk > 0 ? <Badge variant="destructive">{r.atRisk}</Badge> : <span className="text-muted-foreground">0</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {paged.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-sm text-muted-foreground">
                      No faculty to show.
                    </TableCell>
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
          </TooltipProvider>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard
          title="Practice hours by subject"
          icon={<Layers className="h-4 w-4" />}
          iconTone="indigo"
        >
          <p className="mb-4 text-xs text-muted-foreground">
            Cumulative practice time per subject under each faculty this semester. Use this to spot which faculty are driving stronger practice habits.
          </p>
          {(() => {
            // Filter
            const q = phQuery.trim().toLowerCase();
            const selectedSub = phSubject === "all" ? null : deptSubjects.find((s) => s.id === phSubject) ?? null;
            let list = rows.filter((r) => {
              if (selectedSub && !r.subjectCodes.includes(selectedSub.code)) return false;
              if (!q) return true;
              if (r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)) return true;
              return r.subjectPractice.some(
                (s) => s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q),
              );
            });
            // Sort
            list = [...list].sort((a, b) => {
              switch (phSort) {
                case "hoursAsc": return a.practiceHours - b.practiceHours;
                case "nameAsc": return a.name.localeCompare(b.name);
                case "nameDesc": return b.name.localeCompare(a.name);
                case "subjectsDesc": return b.subjectCount - a.subjectCount;
                case "hoursDesc":
                default: return b.practiceHours - a.practiceHours;
              }
            });
            const phTotal = list.length;
            const phTotalPages = phPageSize === 0 ? 1 : Math.max(1, Math.ceil(phTotal / phPageSize));
            const phCurPage = Math.min(phPage, phTotalPages);
            const phStart = phPageSize === 0 ? 0 : (phCurPage - 1) * phPageSize;
            const phEnd = phPageSize === 0 ? phTotal : Math.min(phTotal, phStart + phPageSize);
            const paged = phPageSize === 0 ? list : list.slice(phStart, phEnd);
            const subjectMax = Math.max(
              1,
              ...paged.flatMap((r) =>
                (selectedSub ? r.subjectPractice.filter((s) => s.code === selectedSub.code) : r.subjectPractice).map((s) => s.hours),
              ),
            );
            const isFiltered = phQuery !== "" || phSubject !== "all" || phSort !== "hoursDesc";
            return (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full max-w-xs">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={phQuery}
                        onChange={(e) => setPhQuery(e.target.value)}
                        placeholder="Search faculty or subject…"
                        className="pl-8"
                      />
                    </div>
                    <Select value={phSubject} onValueChange={setPhSubject}>
                      <SelectTrigger className="h-9 w-[200px]"><SelectValue placeholder="Subject" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All subjects</SelectItem>
                        {deptSubjects.map((s) => (
                          <SelectItem key={s.id} value={s.id}>{s.code} — {s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={phSort} onValueChange={(v) => setPhSort(v as PhSort)}>
                      <SelectTrigger className="h-9 w-[220px]"><SelectValue placeholder="Sort" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hoursDesc">Practice hrs (high → low)</SelectItem>
                        <SelectItem value="hoursAsc">Practice hrs (low → high)</SelectItem>
                        <SelectItem value="nameAsc">Faculty name (A–Z)</SelectItem>
                        <SelectItem value="nameDesc">Faculty name (Z–A)</SelectItem>
                        <SelectItem value="subjectsDesc">Subject count (high → low)</SelectItem>
                      </SelectContent>
                    </Select>
                    {isFiltered && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { setPhQuery(""); setPhSubject("all"); setPhSort("hoursDesc"); }}
                        className="gap-1"
                      >
                        <X className="h-3.5 w-3.5" /> Reset
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      {phTotal === 0
                        ? "No faculty match."
                        : phPageSize === 0
                          ? `Showing all ${phTotal}`
                          : `Showing ${phStart + 1}–${phEnd} of ${phTotal}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <span>Rows</span>
                      <Select value={String(phPageSize)} onValueChange={(v) => setPhPageSize(Number(v))}>
                        <SelectTrigger className="h-8 w-[88px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5">5</SelectItem>
                          <SelectItem value="10">10</SelectItem>
                          <SelectItem value="25">25</SelectItem>
                          <SelectItem value="0">All</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                {paged.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No faculty match.</p>
                ) : (
                  <div className="space-y-5">
                    {paged.map((r) => {
                      const visibleSubjects = selectedSub
                        ? r.subjectPractice.filter((s) => s.code === selectedSub.code)
                        : r.subjectPractice;
                      return (
                        <div key={r.id}>
                          <div className="mb-2 flex items-baseline justify-between gap-3">
                            <div>
                              <div className="text-sm font-semibold">{r.name}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {r.subjectCount} subject{r.subjectCount === 1 ? "" : "s"} · {r.students} students
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-base font-semibold tabular-nums text-accent-indigo">
                                {r.practiceHours.toLocaleString()} hrs
                              </div>
                              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">total</div>
                            </div>
                          </div>
                          <div className="space-y-1">
                            {visibleSubjects.map((s) => {
                              const w = Math.round((s.hours / subjectMax) * 100);
                              return (
                                <div key={s.subjectId} className="flex items-center gap-3">
                                  <div className="w-44 shrink-0 truncate" title={s.name}>
                                    <div className="truncate text-xs font-medium text-foreground">{s.name}</div>
                                    <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{s.code}</div>
                                  </div>
                                  <div className="h-1.5 flex-1 overflow-hidden rounded bg-muted">
                                    <div className="h-full bg-accent-indigo" style={{ width: `${w}%` }} />
                                  </div>
                                  <div className="w-16 text-right text-xs tabular-nums">
                                    {s.hours.toLocaleString()} hrs
                                  </div>
                                </div>
                              );
                            })}
                            {visibleSubjects.length === 0 && (
                              <p className="text-xs text-muted-foreground">No subjects.</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {phTotalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Button variant="outline" size="sm" disabled={phCurPage <= 1} onClick={() => setPhPage((p) => Math.max(1, p - 1))}>Previous</Button>
                    <div className="text-xs text-muted-foreground">Page {phCurPage} of {phTotalPages}</div>
                    <Button variant="outline" size="sm" disabled={phCurPage >= phTotalPages} onClick={() => setPhPage((p) => Math.min(phTotalPages, p + 1))}>Next</Button>
                  </div>
                )}
              </>
            );
          })()}
        </SectionCard>
      </div>

      <FacultyActivityDialog
        facultyId={dialogFacultyId}
        tab={dialogTab}
        onTabChange={setDialogTab}
        onClose={() => setDialogFacultyId(null)}
      />
    </div>
  );
}

function statusTone(status: "planned" | "in_progress" | "done") {
  if (status === "done") return "bg-accent-green-soft text-accent-green";
  if (status === "in_progress") return "bg-accent-indigo-soft text-accent-indigo";
  return "bg-muted text-muted-foreground";
}
function statusLabel(status: "planned" | "in_progress" | "done") {
  return status === "in_progress" ? "In progress" : status === "done" ? "Done" : "Planned";
}

function FacultyActivityDialog({
  facultyId,
  tab,
  onTabChange,
  onClose,
}: {
  facultyId: string | null;
  tab: "cohorts" | "actions" | "closed";
  onTabChange: (t: "cohorts" | "actions" | "closed") => void;
  onClose: () => void;
}) {
  const { data } = useStore();
  const faculty = facultyId ? data.users.find((u) => u.id === facultyId) : null;
  const cohorts = useMemo(
    () => (facultyId ? data.cohorts.filter((c) => c.facultyId === facultyId && c.kind === "custom") : []),
    [data.cohorts, facultyId],
  );
  const cohortIds = new Set(cohorts.map((c) => c.id));
  const actions = useMemo(
    () => data.cohortActions.filter((a) => cohortIds.has(a.cohortId)),
    [data.cohortActions, cohortIds],
  );
  const closedActions = actions.filter((a) => a.status === "done");

  const cohortById = (id: string) => cohorts.find((c) => c.id === id);

  const renderActions = (list: typeof actions, showOutcome = false) => {
    if (list.length === 0) {
      return (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {showOutcome ? "No actions closed yet." : "No action items created."}
        </p>
      );
    }
    // group by cohort
    const byCohort = cohorts
      .map((c) => ({ cohort: c, items: list.filter((a) => a.cohortId === c.id) }))
      .filter((g) => g.items.length > 0);
    return (
      <div className="space-y-4">
        {byCohort.map(({ cohort, items }) => (
          <div key={cohort.id}>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {cohort.name}
            </div>
            <ul className="space-y-2">
              {items.map((a) => (
                <li key={a.id} className="rounded border bg-card/40 p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{a.title}</div>
                      {a.notes && <div className="mt-0.5 text-xs text-muted-foreground">{a.notes}</div>}
                      {showOutcome && a.outcome && (
                        <div className="mt-0.5 text-xs italic text-muted-foreground">Outcome: {a.outcome}</div>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", statusTone(a.status))}>
                        {statusLabel(a.status)}
                      </span>
                      {a.dueDate && (
                        <span className="text-[10px] text-muted-foreground">
                          Due {new Date(a.dueDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  };

  return (
    <Dialog open={!!facultyId} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{faculty?.name ?? "Faculty"}</DialogTitle>
          <DialogDescription>Cohort activity this semester</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => onTabChange(v as "cohorts" | "actions" | "closed")}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="cohorts">Cohorts ({cohorts.length})</TabsTrigger>
            <TabsTrigger value="actions">Actions ({actions.length})</TabsTrigger>
            <TabsTrigger value="closed">Closed ({closedActions.length}/{actions.length})</TabsTrigger>
          </TabsList>
          <div className="mt-3 max-h-[60vh] overflow-y-auto">
            <TabsContent value="cohorts" className="mt-0">
              {cohorts.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No custom cohorts yet.</p>
              ) : (
                <ul className="space-y-2">
                  {cohorts.map((c) => {
                    const cActs = actions.filter((a) => a.cohortId === c.id);
                    const cClosed = cActs.filter((a) => a.status === "done").length;
                    return (
                      <li key={c.id} className="rounded border bg-card/40 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold">{c.name}</div>
                            {c.description && (
                              <div className="mt-0.5 text-xs text-muted-foreground">{c.description}</div>
                            )}
                            <div className="mt-1 text-[11px] text-muted-foreground">
                              {c.studentIds.length} student{c.studentIds.length === 1 ? "" : "s"} · Created {new Date(c.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                          <div className="shrink-0 text-right text-xs">
                            <div className="tabular-nums">{cActs.length} actions</div>
                            <div className="tabular-nums text-muted-foreground">{cClosed} closed</div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
            <TabsContent value="actions" className="mt-0">
              {renderActions(actions)}
            </TabsContent>
            <TabsContent value="closed" className="mt-0">
              {renderActions(closedActions, true)}
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// Suppress unused import warnings for icons reserved for future use.
void GraduationCap;
void BookOpen;
void CheckCircle2;
