import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  GraduationCap, AlertTriangle, Users, ChevronDown, ChevronRight, BookOpen, Building,
} from "lucide-react";

import { Kpi, PageHeader, SectionCard, SemesterSelector } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  useStore, visibleStudents, visibleSubjectIds, visibleDepartmentIds, visibleSchoolIds,
  attemptsInSemester, progressInSemester, previousSemesterId, subjectTeacherNames,
} from "@/data/mockStore";
import { type GradeBandInput } from "@/components/admin/GradeBandCards";
import { FacultySubjectStrip, type SubjectPill } from "@/components/admin/FacultySubjectStrip";
import { HodDepartmentStrip, type DepartmentPill } from "@/components/admin/HodDepartmentStrip";
import { SchoolStrip, type SchoolPill } from "@/components/admin/SchoolStrip";

import { type PerfRow } from "@/components/admin/PerformanceCard";
import { PracticeCard, type PracticeSubjectCard, type PracticeStats } from "@/components/admin/PracticeCard";
import { AssessmentPerformanceCard } from "@/components/admin/AssessmentPerformanceCard";
import { type BellSeries } from "@/components/admin/GradeBandBellCurve";
import { StudentDrilldownDialog, type StudentDrilldown } from "@/components/admin/StudentDrilldownDialog";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Dashboard — Admin" }] }),
  component: DashboardPage,
  validateSearch: (s: Record<string, unknown>): { faculty?: string } => ({
    faculty: typeof s.faculty === "string" ? s.faculty : undefined,
  }),
});

function DashboardPage() {
  const { currentUser } = useStore();
  if (currentUser.role === "faculty") return <FacultyDashboard />;
  if (currentUser.role === "hod") return <HodDashboard />;
  return <LeadershipDashboard />;
}

// ----------------- FACULTY -----------------

function avgOf(nums: number[]) {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((s, n) => s + n, 0) / nums.length);
}

function FacultyDashboard() {
  const { data, currentUser, currentSemesterId } = useStore();
  const subIds = visibleSubjectIds(currentUser, data);
  const students = visibleStudents(currentUser, data);
  const prevSemId = previousSemesterId(data, currentSemesterId);
  const currentSem = data.semesters.find((s) => s.id === currentSemesterId);

  const [focusedSubjectId, setFocusedSubjectId] = useState<string>("all");
  const [drilldown, setDrilldown] = useState<StudentDrilldown | null>(null);

  const curAttemptsAll = attemptsInSemester(currentUser, data, currentSemesterId);
  const curProgressAll = progressInSemester(currentUser, data, currentSemesterId);
  const curAssessmentsAll = data.assessments.filter(
    (a) => a.semesterId === currentSemesterId && subIds.includes(a.subjectId),
  );
  const prevAttemptsAll = prevSemId ? attemptsInSemester(currentUser, data, prevSemId) : [];
  const prevProgressAll = prevSemId ? progressInSemester(currentUser, data, prevSemId) : [];

  // Per-subject pills (incl. "All")
  const subjectPills: SubjectPill[] = useMemo(() => {
    const pills: SubjectPill[] = [];
    pills.push({
      id: "all",
      code: "All",
      name: "All my subjects",
      sections: new Set(students.map((s) => s.sectionId)).size,
      students: students.length,
      performance: avgOf(curAttemptsAll.filter((a) => a.score != null).map((a) => a.score as number)),
      practice: avgOf(curProgressAll.map((p) => p.completion)),
    });
    for (const subId of subIds) {
      const sub = data.subjects.find((x) => x.id === subId);
      if (!sub) continue;
      const subStudents = students.filter((s) => s.enrolledSubjectIds.includes(subId));
      const subAssIds = new Set(curAssessmentsAll.filter((a) => a.subjectId === subId).map((a) => a.id));
      const subAttempts = curAttemptsAll.filter((a) => subAssIds.has(a.assessmentId) && a.score != null);
      const subProgress = curProgressAll.filter((p) => p.subjectId === subId);
      pills.push({
        id: subId,
        code: sub.code,
        name: sub.name,
        sections: new Set(subStudents.map((s) => s.sectionId)).size,
        students: subStudents.length,
        performance: avgOf(subAttempts.map((a) => a.score as number)),
        practice: avgOf(subProgress.map((p) => p.completion)),
      });
    }
    return pills;
  }, [subIds, students, data, curAttemptsAll, curProgressAll, curAssessmentsAll]);

  // Focused slice
  const focused = useMemo(() => {
    const isAll = focusedSubjectId === "all";
    const scopedSubIds = isAll ? subIds : [focusedSubjectId];
    const scopedSubSet = new Set(scopedSubIds);
    const scopedStudents = isAll
      ? students
      : students.filter((s) => s.enrolledSubjectIds.includes(focusedSubjectId));

    const scopedAssIds = new Set(
      curAssessmentsAll.filter((a) => scopedSubSet.has(a.subjectId)).map((a) => a.id),
    );
    const scopedAttempts = curAttemptsAll.filter((a) => scopedAssIds.has(a.assessmentId));
    const scopedProgress = curProgressAll.filter((p) => scopedSubSet.has(p.subjectId));

    const prevScopedAssIds = new Set(
      data.assessments.filter((a) => a.semesterId === prevSemId && scopedSubSet.has(a.subjectId)).map((a) => a.id),
    );
    const prevScopedAttempts = prevAttemptsAll.filter((a) => prevScopedAssIds.has(a.assessmentId));
    const prevScopedProgress = prevProgressAll.filter((p) => scopedSubSet.has(p.subjectId));

    return {
      isAll,
      scopedSubIds,
      scopedStudents,
      scopedAttempts,
      scopedProgress,
      prevScopedAttempts,
      prevScopedProgress,
    };
  }, [focusedSubjectId, subIds, students, curAttemptsAll, curProgressAll, prevAttemptsAll, prevProgressAll, data.assessments, prevSemId]);

  // Grade-band inputs (per-student avg)
  const gradeBandInputs: GradeBandInput[] = useMemo(() => {
    const out: GradeBandInput[] = [];
    for (const s of focused.scopedStudents) {
      const atts = focused.scopedAttempts.filter((a) => a.studentId === s.id && a.score != null);
      if (atts.length === 0) continue;
      out.push({ studentId: s.id, avgScore: avgOf(atts.map((a) => a.score as number)) });
    }
    return out;
  }, [focused.scopedStudents, focused.scopedAttempts]);

  // Metrics
  const performance = avgOf(focused.scopedAttempts.filter((a) => a.score != null).map((a) => a.score as number));
  const prevPerformance = avgOf(focused.prevScopedAttempts.filter((a) => a.score != null).map((a) => a.score as number));
  const practice = avgOf(focused.scopedProgress.map((p) => p.completion));
  const prevPractice = avgOf(focused.prevScopedProgress.map((p) => p.completion));

  const sevenDaysAgo = Date.now() - 7 * 86400000;
  const activeLearners = new Set(
    focused.scopedProgress.filter((p) => new Date(p.lastActive).getTime() >= sevenDaysAgo).map((p) => p.studentId),
  ).size;
  const last14 = Date.now() - 14 * 86400000;
  const recentAttempts = focused.scopedAttempts.filter((a) => new Date(a.completedAt).getTime() >= last14).length;
  const pendingGrading = focused.scopedAttempts.filter((a) => a.score == null).length;

  const now = Date.now();
  const upcoming = curAssessmentsAll.filter((a) => {
    if (!focused.isAll && a.subjectId !== focusedSubjectId) return false;
    const due = new Date(a.dueDate).getTime();
    return due >= now && due <= now + 14 * 86400000;
  });

  // Section breakdown
  const sectionRows = useMemo(() => {
    const out: Array<{
      key: string; subjectId: string; subjectCode: string; subjectName: string; sectionId: string; sectionName: string;
      avg: number; completion: number; graded: number; atRisk: number;
      assessmentsDone: number; assessmentsPlanned: number;
      spark: Array<{ d: string; v: number }>;
    }> = [];
    for (const subId of focused.scopedSubIds) {
      const sub = data.subjects.find((x) => x.id === subId);
      if (!sub) continue;
      const subjectAssessments = curAssessmentsAll.filter((x) => x.subjectId === subId);
      const assessmentsPlanned = subjectAssessments.length;
      const subStudents = students.filter((s) => s.enrolledSubjectIds.includes(subId));
      const bySection = new Map<string, typeof subStudents>();
      for (const s of subStudents) {
        if (!bySection.has(s.sectionId)) bySection.set(s.sectionId, []);
        bySection.get(s.sectionId)!.push(s);
      }
      for (const [sectionId, secStudents] of bySection) {
        const studentIds = new Set(secStudents.map((s) => s.id));
        const sectionAttempts = focused.scopedAttempts.filter(
          (a) => studentIds.has(a.studentId)
            && curAssessmentsAll.some((x) => x.id === a.assessmentId && x.subjectId === subId),
        );
        const scoreAtts = sectionAttempts.filter((a) => a.score != null);
        const avg = avgOf(scoreAtts.map((a) => a.score as number));
        const prog = focused.scopedProgress.filter((p) => studentIds.has(p.studentId) && p.subjectId === subId);
        const completion = avgOf(prog.map((p) => p.completion));
        const atRisk = secStudents.filter((s) => {
          const sProg = prog.filter((p) => p.studentId === s.id);
          if (!sProg.length) return false;
          return avgOf(sProg.map((p) => p.completion)) < 50;
        }).length;
        const assessmentsDone = new Set(sectionAttempts.map((a) => a.assessmentId)).size;

        const spark = Array.from({ length: 14 }).map((_, i) => {
          const day = new Date();
          day.setHours(0, 0, 0, 0);
          day.setDate(day.getDate() - (13 - i));
          const next = day.getTime() + 86400000;
          const v = sectionAttempts.filter((a) => {
            const t = new Date(a.completedAt).getTime();
            return t >= day.getTime() && t < next;
          }).length;
          return { d: String(i), v };
        });

        out.push({
          key: `${subId}-${sectionId}`,
          subjectId: subId,
          subjectCode: sub.code,
          sectionId,
          subjectName: sub.name,
          sectionName: data.sections.find((sec) => sec.id === sectionId)?.name ?? "—",
          avg, completion, graded: scoreAtts.length, atRisk,
          assessmentsDone, assessmentsPlanned,
          spark,
        });
      }
    }
    return out.sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
  }, [focused.scopedSubIds, focused.scopedAttempts, focused.scopedProgress, students, data, curAssessmentsAll]);

  const weakTopics = useMemo(() => {
    // Count unique students per weak topic (a student weak in it across two subjects counts once).
    const visibleIds = new Set(focused.scopedStudents.map((s) => s.id));
    const tally = new Map<string, Set<string>>();
    for (const p of focused.scopedProgress) {
      if (!visibleIds.has(p.studentId)) continue;
      for (const t of p.weakTopics) {
        if (!tally.has(t)) tally.set(t, new Set());
        tally.get(t)!.add(p.studentId);
      }
    }
    return [...tally.entries()]
      .map(([t, ids]) => [t, ids.size] as [string, number])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [focused.scopedProgress, focused.scopedStudents]);



  // Rows for new Performance/Practice cards
  const perfRows: PerfRow[] = useMemo(() => {
    if (focused.isAll) {
      return subIds.map((subId) => {
        const sub = data.subjects.find((x) => x.id === subId);
        const assIds = new Set(curAssessmentsAll.filter((a) => a.subjectId === subId).map((a) => a.id));
        const atts = curAttemptsAll.filter((a) => assIds.has(a.assessmentId) && a.score != null);
        const prevAssIds = new Set(
          data.assessments.filter((a) => a.semesterId === prevSemId && a.subjectId === subId).map((a) => a.id),
        );
        const prevAtts = prevAttemptsAll.filter((a) => prevAssIds.has(a.assessmentId) && a.score != null);
        const cur = avgOf(atts.map((a) => a.score as number));
        const prev = avgOf(prevAtts.map((a) => a.score as number));
        return { key: subId, label: sub?.name ?? "—", sublabel: sub?.code, value: cur, delta: prev ? cur - prev : null };
      }).filter((r) => r.value > 0);
    }
    return sectionRows.map((r) => ({ key: r.key, label: r.sectionName, value: r.avg }));
  }, [focused.isAll, subIds, data, curAssessmentsAll, curAttemptsAll, prevAttemptsAll, prevSemId, sectionRows]);

  const sectionsBySubject = useMemo(() => {
    const map: Record<string, Array<{ key: string; sectionName: string; avg: number }>> = {};
    for (const r of sectionRows) {
      if (!map[r.subjectId]) map[r.subjectId] = [];
      map[r.subjectId].push({ key: r.key, sectionName: r.sectionName, avg: r.avg });
    }
    return map;
  }, [sectionRows]);

  // Practice subject/section cards
  const practiceSubjectCards: PracticeSubjectCard[] = useMemo(() => {
    if (focused.isAll) {
      return subIds.map((subId) => {
        const sub = data.subjects.find((x) => x.id === subId);
        const prog = curProgressAll.filter((p) => p.subjectId === subId);
        const completion = avgOf(prog.map((p) => p.completion));
        const sevenAgo = Date.now() - 7 * 86400000;
        const active = new Set(
          prog.filter((p) => new Date(p.lastActive).getTime() >= sevenAgo).map((p) => p.studentId),
        ).size;
        const setCount = data.practiceSets.filter((ps) => ps.subjectId === subId).length || 1;
        // Hours estimate: each practice set ~30 min, scale by avg completion.
        const hours = Math.round((completion / 100) * setCount * 0.5 * Math.max(1, prog.length));
        const spark = Array.from({ length: 14 }).map((_, i) => {
          const day = new Date();
          day.setHours(0, 0, 0, 0);
          day.setDate(day.getDate() - (13 - i));
          const next = day.getTime() + 86400000;
          const v = prog.filter((p) => {
            const t = new Date(p.lastActive).getTime();
            return t >= day.getTime() && t < next;
          }).length;
          return { v };
        });
        return {
          key: subId,
          label: sub?.name ?? "—",
          fullName: sub?.name,
          completion,
          active,
          hours,
          spark,
        };
      }).filter((r) => r.completion > 0 || r.active > 0);
    }
    // single subject — per section
    return sectionRows.map((r) => {
      const sevenAgo = Date.now() - 7 * 86400000;
      const subId = focusedSubjectId;
      const sectionId = r.key.split("-").slice(1).join("-");
      const secStudents = students.filter((s) => s.enrolledSubjectIds.includes(subId) && s.sectionId === sectionId);
      const idSet = new Set(secStudents.map((s) => s.id));
      const prog = focused.scopedProgress.filter((p) => idSet.has(p.studentId) && p.subjectId === subId);
      const active = new Set(
        prog.filter((p) => new Date(p.lastActive).getTime() >= sevenAgo).map((p) => p.studentId),
      ).size;
      const setCount = data.practiceSets.filter((ps) => ps.subjectId === subId).length || 1;
      const hours = Math.round((r.completion / 100) * setCount * 0.5 * Math.max(1, prog.length));
      return {
        key: r.key,
        label: r.sectionName,
        completion: r.completion,
        active,
        hours,
        spark: r.spark.map((s) => ({ v: s.v })),
      };
    });
  }, [focused.isAll, focused.scopedProgress, subIds, data, curProgressAll, sectionRows, focusedSubjectId, students]);

  // Bell curve comparison series
  const bellSeries: BellSeries[] = useMemo(() => {
    if (focused.isAll) {
      return subIds.map((subId) => {
        const sub = data.subjects.find((x) => x.id === subId);
        const assIds = new Set(curAssessmentsAll.filter((a) => a.subjectId === subId).map((a) => a.id));
        const scores: number[] = [];
        const byStudent = new Map<string, number[]>();
        for (const a of curAttemptsAll) {
          if (!assIds.has(a.assessmentId) || a.score == null) continue;
          if (!byStudent.has(a.studentId)) byStudent.set(a.studentId, []);
          byStudent.get(a.studentId)!.push(a.score);
        }
        for (const arr of byStudent.values()) scores.push(avgOf(arr));
        return { key: subId, label: sub?.name ?? "—", scores };
      }).filter((s) => s.scores.length > 0);
    }
    // per section of the focused subject
    return sectionRows.map((r) => {
      const sectionId = r.key.split("-").slice(1).join("-");
      const subId = focusedSubjectId;
      const secStudents = students.filter((s) => s.enrolledSubjectIds.includes(subId) && s.sectionId === sectionId);
      const idSet = new Set(secStudents.map((s) => s.id));
      const assIds = new Set(curAssessmentsAll.filter((a) => a.subjectId === subId).map((a) => a.id));
      const byStudent = new Map<string, number[]>();
      for (const a of focused.scopedAttempts) {
        if (!idSet.has(a.studentId) || !assIds.has(a.assessmentId) || a.score == null) continue;
        if (!byStudent.has(a.studentId)) byStudent.set(a.studentId, []);
        byStudent.get(a.studentId)!.push(a.score);
      }
      const scores: number[] = [];
      for (const arr of byStudent.values()) scores.push(avgOf(arr));
      return { key: r.key, label: r.sectionName, scores };
    }).filter((s) => s.scores.length > 0);
  }, [focused.isAll, focused.scopedAttempts, subIds, data, curAssessmentsAll, curAttemptsAll, sectionRows, focusedSubjectId, students]);

  // Practice KPI stats
  const practiceStats: PracticeStats = useMemo(() => {
    const totalHours = practiceSubjectCards.reduce((s, r) => s + r.hours, 0);
    // Avg streak: consecutive days back (cap 14) any progress.lastActive falls on, per student, averaged
    const byStudent = new Map<string, Set<string>>();
    for (const p of focused.scopedProgress) {
      const day = new Date(p.lastActive);
      day.setHours(0, 0, 0, 0);
      const key = day.toISOString().slice(0, 10);
      if (!byStudent.has(p.studentId)) byStudent.set(p.studentId, new Set());
      byStudent.get(p.studentId)!.add(key);
    }
    let streakSum = 0;
    let streakCount = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (const days of byStudent.values()) {
      let streak = 0;
      for (let i = 0; i < 14; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        if (days.has(d.toISOString().slice(0, 10))) streak++;
        else break;
      }
      if (days.size > 0) {
        streakSum += streak;
        streakCount++;
      }
    }
    const avgStreak = streakCount ? Math.round(streakSum / streakCount) : 0;
    return {
      active7d: activeLearners,
      attempts14d: recentAttempts,
      totalHours,
      avgStreak,
      totalStudents: focused.scopedStudents.length,
    };
  }, [practiceSubjectCards, focused.scopedProgress, focused.scopedStudents.length, activeLearners, recentAttempts]);






  const lastName = currentUser.name.split(" ").slice(-1)[0];
  const focusedSub = data.subjects.find((s) => s.id === focusedSubjectId);
  const scopeLabel = focused.isAll
    ? `${subIds.length} subjects · ${students.length} students`
    : `${focusedSub?.name} (${focusedSub?.code}) · ${focused.scopedStudents.length} students`;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title={`Welcome, ${lastName}`}
        subtitle={`${scopeLabel} · ${currentSem?.label ?? ""}`}
        action={<SemesterSelector />}
      />

      <div className="mb-6">
        <div className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">My subjects</div>
        <FacultySubjectStrip items={subjectPills} activeId={focusedSubjectId} onSelect={setFocusedSubjectId} />
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-purple/30 bg-accent-purple-soft/30 px-4 py-2 text-sm">
          <div className="text-muted-foreground">
            Showing data for:{" "}
            <span className="font-semibold text-foreground">
              {focused.isAll ? "All my subjects" : focusedSub?.name}
            </span>
            {!focused.isAll && focusedSub?.code && (
              <span className="ml-1 text-xs text-muted-foreground">· {focusedSub.code}</span>
            )}
          </div>
          {!focused.isAll && (
            <Button variant="ghost" size="sm" onClick={() => setFocusedSubjectId("all")}>
              Clear selection
            </Button>
          )}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AssessmentPerformanceCard
            value={performance}
            delta={prevPerformance ? performance - prevPerformance : null}
            mode={focused.isAll ? "all" : "single"}
            rows={perfRows}
            gradeBandInputs={gradeBandInputs}
            bellSeries={bellSeries}
            sectionsBySubject={sectionsBySubject}
            chips={[
              { label: "Graded", value: focused.scopedAttempts.filter((a) => a.score != null).length },
              { label: "To grade", value: pendingGrading },
              { label: "Upcoming (14d)", value: upcoming.length },
            ]}
          />
        </div>
        <PracticeCard
          value={practice}
          delta={prevPractice ? practice - prevPractice : null}
          mode={focused.isAll ? "all" : "single"}
          subjectCards={practiceSubjectCards}
          stats={practiceStats}
          subtitle={
            focused.isAll
              ? `avg completion · ${subIds.length} subjects`
              : `section avg · ${focusedSub?.name ?? ""}`
          }
        />
      </div>



      <div className="mb-6">
        <SectionCard title={focused.isAll ? "Sections across all subjects" : `Sections — ${focusedSub?.name}`}>
          <Tabs defaultValue="sections" className="w-full">
            <TabsList>
              <TabsTrigger value="sections">Sections</TabsTrigger>
              <TabsTrigger value="weak">Weakest topics</TabsTrigger>
            </TabsList>
            <TabsContent value="sections">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {focused.isAll && <TableHead>Subject</TableHead>}
                      <TableHead>Section</TableHead>
                      <TableHead className="text-right">Avg</TableHead>
                      <TableHead className="text-right">Completion</TableHead>
                      <TableHead className="text-right">Assessments</TableHead>
                      <TableHead className="text-right">Graded</TableHead>
                      <TableHead className="text-right">At-Risk</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sectionRows.map((r) => (
                      <TableRow
                        key={r.key}
                        className="cursor-pointer"
                        title="Show at-risk students in this section"
                        onClick={() =>
                          setDrilldown({
                            key: `section-${r.key}`,
                            title: `At-risk students — ${r.subjectCode} · ${r.sectionName}`,
                            description: `${r.subjectName} · Section ${r.sectionName} · ${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
                            filters: { subjectId: r.subjectId, sectionId: r.sectionId, risk: "at_risk" },
                          })
                        }
                      >
                        {focused.isAll && (
                          <TableCell>
                            <div className="font-medium">{r.subjectCode}</div>
                            <div className="text-xs text-muted-foreground">{r.subjectName}</div>
                          </TableCell>
                        )}
                        <TableCell>{r.sectionName}</TableCell>
                        <TableCell className="text-right">{r.avg}%</TableCell>
                        <TableCell className="text-right">{r.completion}%</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.assessmentsDone} / {r.assessmentsPlanned}
                        </TableCell>
                        <TableCell className="text-right">{r.graded}</TableCell>
                        <TableCell className="text-right">
                          {r.atRisk > 0 ? <Badge variant="destructive">{r.atRisk}</Badge> : <span className="text-muted-foreground">0</span>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
            <TabsContent value="weak">
              {weakTopics.length === 0 ? (
                <p className="text-sm text-muted-foreground">No weak topics flagged.</p>
              ) : (
                <ul className="space-y-1">
                  {weakTopics.map(([topic, count]) => {
                    const pct = Math.round((count / (weakTopics[0][1] || 1)) * 100);
                    return (
                      <li key={topic}>
                        <button
                          type="button"
                          className="w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/50"
                          title="Show students weak in this topic"
                          onClick={() =>
                            setDrilldown({
                              key: `weak-${focusedSubjectId}-${topic}`,
                              title: `Students weak in ${topic}`,
                              description: `${focused.isAll ? "All my subjects" : `${focusedSub?.name} (${focusedSub?.code})`} · ${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
                              filters: {
                                subjectId: focused.isAll ? undefined : focusedSubjectId,
                                weakTopic: topic,
                              },
                            })
                          }
                        >
                          <div className="mb-1 flex items-center justify-between text-sm">
                            <span className="font-medium">{topic}</span>
                            <span className="text-xs text-muted-foreground">{count} students</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-accent-coral" style={{ width: `${pct}%` }} />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </SectionCard>
      </div>

      <StudentDrilldownDialog drilldown={drilldown} onClose={() => setDrilldown(null)} />
    </div>
  );
}

// ----------------- HoD -----------------

function HodDashboard() {
  const { data, currentUser, currentSemesterId } = useStore();
  const routeApi = getRouteApi("/admin/");
  const search = routeApi.useSearch();
  const navigate = routeApi.useNavigate();

  const allDepIds = visibleDepartmentIds(currentUser, data);
  const prevSemId = previousSemesterId(data, currentSemesterId);
  const currentSem = data.semesters.find((s) => s.id === currentSemesterId);

  const [focusedDeptId, setFocusedDeptId] = useState<string>(
    allDepIds.length === 1 ? allDepIds[0] : "all",
  );
  const focusedFacultyId = search.faculty ?? null;
  const setFocusedFaculty = (id: string | null) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (navigate as any)({ search: { faculty: id ?? undefined }, replace: true });

  // Scope helpers
  const scopedDepIds = focusedDeptId === "all" ? allDepIds : [focusedDeptId];
  const depSet = new Set(scopedDepIds);
  const deptSubjectsAll = useMemo(
    () => data.subjects.filter((s) => depSet.has(s.departmentId)),
    [data.subjects, depSet],
  );
  // If a faculty is focused, narrow subjects to that faculty's subjects intersected with dept scope
  const facultyUser = focusedFacultyId
    ? data.users.find((u) => u.id === focusedFacultyId && u.role === "faculty")
    : null;
  const facultySubjectIdSet = facultyUser
    ? new Set(facultyUser.assignments.subjectIds ?? [])
    : null;
  const scopedSubjects = facultySubjectIdSet
    ? deptSubjectsAll.filter((s) => facultySubjectIdSet.has(s.id))
    : deptSubjectsAll;
  const scopedSubIds = scopedSubjects.map((s) => s.id);
  const scopedSubSet = new Set(scopedSubIds);

  const scopedStudents = useMemo(
    () => data.students.filter((s) => s.enrolledSubjectIds.some((id) => scopedSubSet.has(id))),
    [data.students, scopedSubSet],
  );

  const allFaculty = useMemo(
    () =>
      data.users.filter(
        (u) =>
          u.role === "faculty" &&
          (u.assignments.departmentIds ?? []).some((d) => depSet.has(d)),
      ),
    [data.users, depSet],
  );

  const curAssessments = useMemo(
    () =>
      data.assessments.filter(
        (a) => a.semesterId === currentSemesterId && scopedSubSet.has(a.subjectId),
      ),
    [data.assessments, currentSemesterId, scopedSubSet],
  );
  const curAssIdSet = new Set(curAssessments.map((a) => a.id));
  const curAttempts = useMemo(
    () => data.attempts.filter((a) => a.semesterId === currentSemesterId && curAssIdSet.has(a.assessmentId)),
    [data.attempts, currentSemesterId, curAssIdSet],
  );
  const curProgress = useMemo(
    () => data.learningProgress.filter((p) => p.semesterId === currentSemesterId && scopedSubSet.has(p.subjectId)),
    [data.learningProgress, currentSemesterId, scopedSubSet],
  );

  const prevAssIdSet = useMemo(() => {
    if (!prevSemId) return new Set<string>();
    return new Set(
      data.assessments
        .filter((a) => a.semesterId === prevSemId && scopedSubSet.has(a.subjectId))
        .map((a) => a.id),
    );
  }, [data.assessments, prevSemId, scopedSubSet]);
  const prevAttempts = useMemo(
    () =>
      prevSemId
        ? data.attempts.filter((a) => a.semesterId === prevSemId && prevAssIdSet.has(a.assessmentId))
        : [],
    [data.attempts, prevSemId, prevAssIdSet],
  );
  const prevProgress = useMemo(
    () =>
      prevSemId
        ? data.learningProgress.filter((p) => p.semesterId === prevSemId && scopedSubSet.has(p.subjectId))
        : [],
    [data.learningProgress, prevSemId, scopedSubSet],
  );

  // KPIs
  const performance = avgOf(curAttempts.filter((a) => a.score != null).map((a) => a.score as number));
  const prevPerformance = avgOf(prevAttempts.filter((a) => a.score != null).map((a) => a.score as number));
  const practice = avgOf(curProgress.map((p) => p.completion));
  const prevPractice = avgOf(prevProgress.map((p) => p.completion));
  const atRiskStudents = scopedStudents.filter((s) => {
    const prog = curProgress.filter((p) => p.studentId === s.id);
    if (prog.length === 0) return false;
    return avgOf(prog.map((p) => p.completion)) < 50;
  });
  const sevenAgo = Date.now() - 7 * 86400000;
  const activeLearners = new Set(
    curProgress.filter((p) => new Date(p.lastActive).getTime() >= sevenAgo).map((p) => p.studentId),
  ).size;
  const last14 = Date.now() - 14 * 86400000;
  const recentAttempts = curAttempts.filter((a) => new Date(a.completedAt).getTime() >= last14).length;
  const pendingGrading = curAttempts.filter((a) => a.score == null).length;
  const now = Date.now();
  const upcoming = curAssessments.filter((a) => {
    const due = new Date(a.dueDate).getTime();
    return due >= now && due <= now + 14 * 86400000;
  });

  // Department pills
  const departmentPills: DepartmentPill[] = useMemo(() => {
    const pills: DepartmentPill[] = [];
    const buildPill = (id: string, name: string, depIds: string[]): DepartmentPill => {
      const dSet = new Set(depIds);
      const subjects = data.subjects.filter((s) => dSet.has(s.departmentId));
      const sSet = new Set(subjects.map((s) => s.id));
      const students = data.students.filter((s) => s.enrolledSubjectIds.some((x) => sSet.has(x)));
      const faculty = data.users.filter(
        (u) => u.role === "faculty" && (u.assignments.departmentIds ?? []).some((d) => dSet.has(d)),
      );
      const assIds = new Set(
        data.assessments
          .filter((a) => a.semesterId === currentSemesterId && sSet.has(a.subjectId))
          .map((a) => a.id),
      );
      const atts = data.attempts.filter(
        (a) => a.semesterId === currentSemesterId && assIds.has(a.assessmentId) && a.score != null,
      );
      const prog = data.learningProgress.filter(
        (p) => p.semesterId === currentSemesterId && sSet.has(p.subjectId),
      );
      return {
        id,
        name,
        subjects: subjects.length,
        faculty: faculty.length,
        students: students.length,
        performance: avgOf(atts.map((a) => a.score as number)),
        practice: avgOf(prog.map((p) => p.completion)),
      };
    };
    if (allDepIds.length > 1) {
      pills.push(buildPill("all", "All departments", allDepIds));
    }
    for (const id of allDepIds) {
      const dep = data.departments.find((d) => d.id === id);
      if (!dep) continue;
      pills.push(buildPill(id, dep.name, [id]));
    }
    return pills;
  }, [allDepIds, data, currentSemesterId]);

  // Grade-band inputs (per-student avg across dept assessments)
  const gradeBandInputs: GradeBandInput[] = useMemo(() => {
    const out: GradeBandInput[] = [];
    for (const s of scopedStudents) {
      const atts = curAttempts.filter((a) => a.studentId === s.id && a.score != null);
      if (atts.length === 0) continue;
      out.push({ studentId: s.id, avgScore: avgOf(atts.map((a) => a.score as number)) });
    }
    return out;
  }, [scopedStudents, curAttempts]);

  // Per-subject perf rows (ranking) — always by subject
  const perfRows: PerfRow[] = useMemo(() => {
    return scopedSubjects
      .map((sub) => {
        const assIds = new Set(curAssessments.filter((a) => a.subjectId === sub.id).map((a) => a.id));
        const atts = curAttempts.filter((a) => assIds.has(a.assessmentId) && a.score != null);
        const prevSubAssIds = new Set(
          data.assessments
            .filter((a) => a.semesterId === prevSemId && a.subjectId === sub.id)
            .map((a) => a.id),
        );
        const prevAtts = prevAttempts.filter((a) => prevSubAssIds.has(a.assessmentId) && a.score != null);
        const cur = avgOf(atts.map((a) => a.score as number));
        const prev = avgOf(prevAtts.map((a) => a.score as number));
        return { key: sub.id, label: sub.name, sublabel: sub.code, value: cur, delta: prev ? cur - prev : null };
      })
      .filter((r) => r.value > 0);
  }, [scopedSubjects, curAssessments, curAttempts, data.assessments, prevSemId, prevAttempts]);

  // Per-subject sections — for expansion
  const subjectSectionRows = useMemo(() => {
    const rows: Array<{
      key: string; subjectId: string; subjectCode: string; subjectName: string;
      facultyName: string; sectionName: string; sectionId: string;
      avg: number; completion: number; graded: number; atRisk: number;
      assessmentsDone: number; assessmentsPlanned: number;
    }> = [];
    for (const sub of scopedSubjects) {
      const subjectAssessments = curAssessments.filter((x) => x.subjectId === sub.id);
      const assessmentsPlanned = subjectAssessments.length;
      const subStudents = data.students.filter((s) => s.enrolledSubjectIds.includes(sub.id));
      const facultyName = subjectTeacherNames(data, sub.id);
      const bySection = new Map<string, typeof subStudents>();
      for (const s of subStudents) {
        if (!bySection.has(s.sectionId)) bySection.set(s.sectionId, []);
        bySection.get(s.sectionId)!.push(s);
      }
      for (const [sectionId, secStudents] of bySection) {
        const studentIds = new Set(secStudents.map((s) => s.id));
        const sectionAttempts = curAttempts.filter(
          (a) => studentIds.has(a.studentId) && subjectAssessments.some((x) => x.id === a.assessmentId),
        );
        const scoreAtts = sectionAttempts.filter((a) => a.score != null);
        const avg = avgOf(scoreAtts.map((a) => a.score as number));
        const prog = curProgress.filter((p) => studentIds.has(p.studentId) && p.subjectId === sub.id);
        const completion = avgOf(prog.map((p) => p.completion));
        const atRisk = secStudents.filter((s) => {
          const sProg = prog.filter((p) => p.studentId === s.id);
          if (!sProg.length) return false;
          return avgOf(sProg.map((p) => p.completion)) < 50;
        }).length;
        rows.push({
          key: `${sub.id}-${sectionId}`,
          subjectId: sub.id,
          subjectCode: sub.code,
          subjectName: sub.name,
          facultyName,
          sectionName: data.sections.find((sec) => sec.id === sectionId)?.name ?? "—",
          sectionId,
          avg,
          completion,
          graded: scoreAtts.length,
          atRisk,
          assessmentsDone: new Set(sectionAttempts.map((a) => a.assessmentId)).size,
          assessmentsPlanned,
        });
      }
    }
    return rows.sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
  }, [scopedSubjects, curAssessments, curAttempts, curProgress, data]);

  const sectionsBySubject = useMemo(() => {
    const map: Record<string, Array<{ key: string; sectionName: string; avg: number }>> = {};
    for (const r of subjectSectionRows) {
      if (!map[r.subjectId]) map[r.subjectId] = [];
      map[r.subjectId].push({ key: r.key, sectionName: r.sectionName, avg: r.avg });
    }
    return map;
  }, [subjectSectionRows]);

  // Bell series — one per subject in scope
  const bellSeries: BellSeries[] = useMemo(() => {
    return scopedSubjects
      .map((sub) => {
        const assIds = new Set(curAssessments.filter((a) => a.subjectId === sub.id).map((a) => a.id));
        const byStudent = new Map<string, number[]>();
        for (const a of curAttempts) {
          if (!assIds.has(a.assessmentId) || a.score == null) continue;
          if (!byStudent.has(a.studentId)) byStudent.set(a.studentId, []);
          byStudent.get(a.studentId)!.push(a.score);
        }
        const scores: number[] = [];
        for (const arr of byStudent.values()) scores.push(avgOf(arr));
        return { key: sub.id, label: sub.name, scores };
      })
      .filter((s) => s.scores.length > 0);
  }, [scopedSubjects, curAssessments, curAttempts]);

  // Practice cards (per subject)
  const practiceSubjectCards: PracticeSubjectCard[] = useMemo(() => {
    return scopedSubjects
      .map((sub) => {
        const prog = curProgress.filter((p) => p.subjectId === sub.id);
        const completion = avgOf(prog.map((p) => p.completion));
        const active = new Set(
          prog.filter((p) => new Date(p.lastActive).getTime() >= sevenAgo).map((p) => p.studentId),
        ).size;
        const setCount = data.practiceSets.filter((ps) => ps.subjectId === sub.id).length || 1;
        const hours = Math.round((completion / 100) * setCount * 0.5 * Math.max(1, prog.length));
        const spark = Array.from({ length: 14 }).map((_, i) => {
          const day = new Date();
          day.setHours(0, 0, 0, 0);
          day.setDate(day.getDate() - (13 - i));
          const next = day.getTime() + 86400000;
          const v = prog.filter((p) => {
            const t = new Date(p.lastActive).getTime();
            return t >= day.getTime() && t < next;
          }).length;
          return { v };
        });
        return { key: sub.id, label: sub.name, completion, active, hours, spark };
      })
      .filter((r) => r.completion > 0 || r.active > 0);
  }, [scopedSubjects, curProgress, data.practiceSets, sevenAgo]);

  const practiceStats: PracticeStats = useMemo(() => {
    const totalHours = practiceSubjectCards.reduce((s, r) => s + r.hours, 0);
    const byStudent = new Map<string, Set<string>>();
    for (const p of curProgress) {
      const day = new Date(p.lastActive);
      day.setHours(0, 0, 0, 0);
      const key = day.toISOString().slice(0, 10);
      if (!byStudent.has(p.studentId)) byStudent.set(p.studentId, new Set());
      byStudent.get(p.studentId)!.add(key);
    }
    let streakSum = 0, streakCount = 0;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (const days of byStudent.values()) {
      let streak = 0;
      for (let i = 0; i < 14; i++) {
        const d = new Date(today); d.setDate(today.getDate() - i);
        if (days.has(d.toISOString().slice(0, 10))) streak++; else break;
      }
      if (days.size > 0) { streakSum += streak; streakCount++; }
    }
    return {
      active7d: activeLearners,
      attempts14d: recentAttempts,
      totalHours,
      avgStreak: streakCount ? Math.round(streakSum / streakCount) : 0,
      totalStudents: scopedStudents.length,
    };
  }, [practiceSubjectCards, curProgress, activeLearners, recentAttempts, scopedStudents.length]);

  // Weakest topics
  const weakTopics = useMemo(() => {
    const tally = new Map<string, number>();
    for (const p of curProgress) {
      for (const t of p.weakTopics) tally.set(t, (tally.get(t) ?? 0) + 1);
    }
    return [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [curProgress]);

  // Subject table with expandable sections
  const [openSubjects, setOpenSubjects] = useState<Set<string>>(new Set());
  const toggleSubject = (id: string) =>
    setOpenSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  // Pagination for the subjects table — departments can have 20+ subjects.
  const [subjectsPageSize, setSubjectsPageSize] = useState<number>(10);
  const [subjectsPage, setSubjectsPage] = useState(1);
  // Reset to first page whenever the scope or page size changes.
  useEffect(() => {
    setSubjectsPage(1);
  }, [focusedDeptId, focusedFacultyId, subjectsPageSize]);
  const sortedSubjects = useMemo(
    () => [...scopedSubjects].sort((a, b) => a.code.localeCompare(b.code)),
    [scopedSubjects],
  );
  const totalSubjects = sortedSubjects.length;
  const totalPages = subjectsPageSize === 0
    ? 1
    : Math.max(1, Math.ceil(totalSubjects / subjectsPageSize));
  const currentPage = Math.min(subjectsPage, totalPages);
  const pageStart = subjectsPageSize === 0 ? 0 : (currentPage - 1) * subjectsPageSize;
  const pageEnd = subjectsPageSize === 0 ? totalSubjects : Math.min(totalSubjects, pageStart + subjectsPageSize);
  const pagedSubjects = subjectsPageSize === 0
    ? sortedSubjects
    : sortedSubjects.slice(pageStart, pageEnd);


  const lastName = currentUser.name.split(" ").slice(-1)[0];
  const focusedDept = data.departments.find((d) => d.id === focusedDeptId);
  const scopeLabel = focusedDeptId === "all"
    ? `${allDepIds.length} departments · ${scopedSubjects.length} subjects · ${scopedStudents.length} students`
    : `${focusedDept?.name} · ${scopedSubjects.length} subjects · ${scopedStudents.length} students`;
  const scopeName = facultyUser
    ? `Subjects taught by ${facultyUser.name}`
    : focusedDeptId === "all" ? "All my departments" : focusedDept?.name ?? "";
  const [drilldown, setDrilldown] = useState<StudentDrilldown | null>(null);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title={`Welcome, ${lastName}`}
        subtitle={`${scopeLabel} · ${currentSem?.label ?? ""}`}
        action={<SemesterSelector />}
      />

      {departmentPills.length > 1 && (
        <div className="mb-6">
          <div className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">My departments</div>
          <HodDepartmentStrip items={departmentPills} activeId={focusedDeptId} onSelect={setFocusedDeptId} />
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-purple/30 bg-accent-purple-soft/30 px-4 py-2 text-sm">
        <div className="text-muted-foreground">
          Showing data for:{" "}
          <span className="font-semibold text-foreground">
            {focusedDeptId === "all" ? "All departments" : focusedDept?.name}
          </span>
          {focusedFacultyId && facultyUser && (
            <span className="ml-2 text-xs">
              · focused on <span className="font-semibold text-foreground">{facultyUser.name}</span>
            </span>
          )}
        </div>
        {(focusedFacultyId || (allDepIds.length > 1 && focusedDeptId !== "all")) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFocusedFaculty(null);
              if (allDepIds.length > 1) setFocusedDeptId("all");
            }}
          >
            Clear selection
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Subjects" value={scopedSubjects.length} accent="indigo" icon={<BookOpen className="h-5 w-5" />} />
        <Kpi label="Faculty" value={allFaculty.length} accent="purple" icon={<Users className="h-5 w-5" />} />
        <Kpi label="Students" value={scopedStudents.length} accent="green" icon={<GraduationCap className="h-5 w-5" />} />
        <button
          type="button"
          className="rounded-xl text-left transition-shadow hover:shadow-md"
          title="Show at-risk students"
          onClick={() =>
            setDrilldown({
              key: `hod-atrisk-${focusedDeptId}-${focusedFacultyId ?? ""}`,
              title: "At-risk students",
              description: `${scopeName} · ${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
              filters: { risk: "at_risk" },
            })
          }
        >
          <Kpi label="At-Risk" value={atRiskStudents.length} accent="coral" icon={<AlertTriangle className="h-5 w-5" />} />
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AssessmentPerformanceCard
            value={performance}
            delta={prevPerformance ? performance - prevPerformance : null}
            mode="all"
            rows={perfRows}
            gradeBandInputs={gradeBandInputs}
            bellSeries={bellSeries}
            sectionsBySubject={sectionsBySubject}
            chips={[
              { label: "Graded", value: curAttempts.filter((a) => a.score != null).length },
              { label: "To grade", value: pendingGrading },
              { label: "Upcoming (14d)", value: upcoming.length },
            ]}
          />
        </div>
        <PracticeCard
          value={practice}
          delta={prevPractice ? practice - prevPractice : null}
          mode="all"
          subjectCards={practiceSubjectCards}
          stats={practiceStats}
          subtitle={`avg completion · ${scopedSubjects.length} subjects`}
        />
      </div>

      <div className="mt-6 flex justify-end">
        <Link
          to="/admin/faculty"
          className="text-sm font-medium text-primary hover:underline"
        >
          View all faculty →
        </Link>
      </div>

      <div className="mt-6">
        <SectionCard
          title={
            focusedFacultyId && facultyUser
              ? `Subjects taught by ${facultyUser.name}`
              : focusedDeptId === "all"
                ? "Subjects across all departments"
                : `Subjects in ${focusedDept?.name}`
          }
        >
          <Tabs defaultValue="subjects" className="w-full">
            <TabsList>
              <TabsTrigger value="subjects">Subjects</TabsTrigger>
              <TabsTrigger value="weak">Weakest topics</TabsTrigger>
            </TabsList>
            <TabsContent value="subjects">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                <div>
                  {totalSubjects === 0
                    ? "No subjects in scope."
                    : subjectsPageSize === 0
                      ? `Showing all ${totalSubjects} subjects`
                      : `Showing ${pageStart + 1}–${pageEnd} of ${totalSubjects} subjects`}
                </div>
                <div className="flex items-center gap-2">
                  <span>Rows per page</span>
                  <Select
                    value={String(subjectsPageSize)}
                    onValueChange={(v) => setSubjectsPageSize(Number(v))}
                  >
                    <SelectTrigger className="h-8 w-[88px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="0">All</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8"></TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Faculty</TableHead>
                      <TableHead className="text-right">Sections</TableHead>
                      <TableHead className="text-right">Avg</TableHead>
                      <TableHead className="text-right">Completion</TableHead>
                      <TableHead className="text-right">Assessments</TableHead>
                      <TableHead className="text-right">At-Risk</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedSubjects.map((sub) => {
                      const sections = subjectSectionRows.filter((r) => r.subjectId === sub.id);
                      const totals = sections.reduce(
                        (acc, r) => ({
                          avg: acc.avg + r.avg,
                          comp: acc.comp + r.completion,
                          atRisk: acc.atRisk + r.atRisk,
                          done: Math.max(acc.done, r.assessmentsDone),
                          planned: Math.max(acc.planned, r.assessmentsPlanned),
                        }),
                        { avg: 0, comp: 0, atRisk: 0, done: 0, planned: 0 },
                      );
                      const n = Math.max(sections.length, 1);
                      const facultyName = subjectTeacherNames(data, sub.id);
                      const isOpen = openSubjects.has(sub.id);
                      return (
                        <Fragment key={sub.id}>
                          <TableRow
                            className="cursor-pointer"
                            title="Show at-risk students in this subject"
                            onClick={() =>
                              setDrilldown({
                                key: `hod-subject-${sub.id}`,
                                title: `At-risk students — ${sub.code} · ${sub.name}`,
                                description: `${sub.name} · all sections · ${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
                                filters: { subjectId: sub.id, risk: "at_risk" },
                              })
                            }
                          >
                            <TableCell>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); toggleSubject(sub.id); }}
                                className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                                aria-label={isOpen ? "Collapse" : "Expand"}
                              >
                                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              </button>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">{sub.name}</div>
                              <div className="text-xs text-muted-foreground">{sub.code}</div>
                            </TableCell>
                            <TableCell className="text-sm">{facultyName}</TableCell>
                            <TableCell className="text-right">{sections.length}</TableCell>
                            <TableCell className="text-right">{Math.round(totals.avg / n)}%</TableCell>
                            <TableCell className="text-right">{Math.round(totals.comp / n)}%</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {totals.done} / {totals.planned}
                            </TableCell>
                            <TableCell className="text-right">
                              {totals.atRisk > 0 ? (
                                <Badge variant="destructive">{totals.atRisk}</Badge>
                              ) : (
                                <span className="text-muted-foreground">0</span>
                              )}
                            </TableCell>
                          </TableRow>
                          {isOpen &&
                            sections.map((r) => (
                              <TableRow
                                key={r.key}
                                className="cursor-pointer bg-muted/20"
                                title="Show at-risk students in this section"
                                onClick={() =>
                                  setDrilldown({
                                    key: `hod-section-${r.key}`,
                                    title: `At-risk students — ${r.subjectCode} · ${r.sectionName}`,
                                    description: `${r.subjectName} · Section ${r.sectionName} · ${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
                                    filters: { subjectId: r.subjectId, sectionId: r.sectionId, risk: "at_risk" },
                                  })
                                }
                              >
                                <TableCell></TableCell>
                                <TableCell className="pl-8 text-xs text-muted-foreground">{r.sectionName}</TableCell>
                                <TableCell></TableCell>
                                <TableCell></TableCell>
                                <TableCell className="text-right text-sm">{r.avg}%</TableCell>
                                <TableCell className="text-right text-sm">{r.completion}%</TableCell>
                                <TableCell className="text-right text-sm tabular-nums">
                                  {r.assessmentsDone} / {r.assessmentsPlanned}
                                </TableCell>
                                <TableCell className="text-right">
                                  {r.atRisk > 0 ? (
                                    <Badge variant="destructive">{r.atRisk}</Badge>
                                  ) : (
                                    <span className="text-muted-foreground">0</span>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                        </Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setSubjectsPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <div className="text-xs text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setSubjectsPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="weak">
              {weakTopics.length === 0 ? (
                <p className="text-sm text-muted-foreground">No weak topics flagged.</p>
              ) : (
                <ul className="space-y-3">
                  {weakTopics.map(([topic, count]) => {
                    const pct = Math.round((count / (weakTopics[0][1] || 1)) * 100);
                    return (
                      <li key={topic}>
                        <button
                          type="button"
                          className="w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/50"
                          title="Show students weak in this topic"
                          onClick={() =>
                            setDrilldown({
                              key: `hod-weak-${focusedDeptId}-${focusedFacultyId ?? ""}-${topic}`,
                              title: `Students weak in ${topic}`,
                              description: `${scopeName} · ${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
                              filters: { weakTopic: topic },
                            })
                          }
                        >
                          <div className="mb-1 flex items-center justify-between text-sm">
                            <span className="font-medium">{topic}</span>
                            <span className="text-xs text-muted-foreground">{count} students</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-accent-coral" style={{ width: `${pct}%` }} />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard
          title="Recent at-risk students"
          action={
            <Link to="/admin/analytics/at-risk">
              <Button variant="ghost" size="sm">View all</Button>
            </Link>
          }
        >
          {atRiskStudents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No at-risk students in your scope right now.</p>
          ) : (
            <ul className="divide-y">
              {atRiskStudents.slice(0, 10).map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {data.sections.find((sec) => sec.id === s.sectionId)?.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <StudentDrilldownDialog drilldown={drilldown} onClose={() => setDrilldown(null)} />
    </div>
  );
}

// ----------------- LEADERSHIP (Dean) -----------------

function LeadershipDashboard() {
  const { data, currentUser, currentSemesterId } = useStore();
  const routeApi = getRouteApi("/admin/");
  const search = routeApi.useSearch();
  const navigate = routeApi.useNavigate();

  const allSchoolIds = visibleSchoolIds(currentUser, data);
  const allDepIdsAll = visibleDepartmentIds(currentUser, data);
  const prevSemId = previousSemesterId(data, currentSemesterId);
  const currentSem = data.semesters.find((s) => s.id === currentSemesterId);

  const [focusedSchoolId, setFocusedSchoolId] = useState<string>(
    allSchoolIds.length === 1 ? allSchoolIds[0] : "all",
  );
  const [focusedDeptId, setFocusedDeptId] = useState<string>("all");
  const focusedFacultyId = search.faculty ?? null;
  const setFocusedFaculty = (id: string | null) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (navigate as any)({ search: { faculty: id ?? undefined }, replace: true });

  // School → Department scoping
  const schoolScopedDepIds = useMemo(() => {
    if (focusedSchoolId === "all") return allDepIdsAll;
    const sSet = new Set([focusedSchoolId]);
    return allDepIdsAll.filter((id) => {
      const dep = data.departments.find((d) => d.id === id);
      return dep ? sSet.has(dep.schoolId) : false;
    });
  }, [focusedSchoolId, allDepIdsAll, data.departments]);

  // Reset dept focus when it falls out of school scope.
  useEffect(() => {
    if (focusedDeptId !== "all" && !schoolScopedDepIds.includes(focusedDeptId)) {
      setFocusedDeptId("all");
    }
  }, [schoolScopedDepIds, focusedDeptId]);

  const scopedDepIds = focusedDeptId === "all" ? schoolScopedDepIds : [focusedDeptId];
  const depSet = new Set(scopedDepIds);

  const deptSubjectsAll = useMemo(
    () => data.subjects.filter((s) => depSet.has(s.departmentId)),
    [data.subjects, depSet],
  );

  const facultyUser = focusedFacultyId
    ? data.users.find((u) => u.id === focusedFacultyId && u.role === "faculty")
    : null;
  const facultySubjectIdSet = facultyUser
    ? new Set(facultyUser.assignments.subjectIds ?? [])
    : null;
  const scopedSubjects = facultySubjectIdSet
    ? deptSubjectsAll.filter((s) => facultySubjectIdSet.has(s.id))
    : deptSubjectsAll;
  const scopedSubIds = scopedSubjects.map((s) => s.id);
  const scopedSubSet = new Set(scopedSubIds);

  const scopedStudents = useMemo(
    () => data.students.filter((s) => s.enrolledSubjectIds.some((id) => scopedSubSet.has(id))),
    [data.students, scopedSubSet],
  );

  const allFaculty = useMemo(
    () =>
      data.users.filter(
        (u) =>
          u.role === "faculty" &&
          (u.assignments.departmentIds ?? []).some((d) => depSet.has(d)),
      ),
    [data.users, depSet],
  );

  const curAssessments = useMemo(
    () =>
      data.assessments.filter(
        (a) => a.semesterId === currentSemesterId && scopedSubSet.has(a.subjectId),
      ),
    [data.assessments, currentSemesterId, scopedSubSet],
  );
  const curAssIdSet = new Set(curAssessments.map((a) => a.id));
  const curAttempts = useMemo(
    () => data.attempts.filter((a) => a.semesterId === currentSemesterId && curAssIdSet.has(a.assessmentId)),
    [data.attempts, currentSemesterId, curAssIdSet],
  );
  const curProgress = useMemo(
    () => data.learningProgress.filter((p) => p.semesterId === currentSemesterId && scopedSubSet.has(p.subjectId)),
    [data.learningProgress, currentSemesterId, scopedSubSet],
  );

  const prevAssIdSet = useMemo(() => {
    if (!prevSemId) return new Set<string>();
    return new Set(
      data.assessments
        .filter((a) => a.semesterId === prevSemId && scopedSubSet.has(a.subjectId))
        .map((a) => a.id),
    );
  }, [data.assessments, prevSemId, scopedSubSet]);
  const prevAttempts = useMemo(
    () =>
      prevSemId
        ? data.attempts.filter((a) => a.semesterId === prevSemId && prevAssIdSet.has(a.assessmentId))
        : [],
    [data.attempts, prevSemId, prevAssIdSet],
  );
  const prevProgress = useMemo(
    () =>
      prevSemId
        ? data.learningProgress.filter((p) => p.semesterId === prevSemId && scopedSubSet.has(p.subjectId))
        : [],
    [data.learningProgress, prevSemId, scopedSubSet],
  );

  // KPIs
  const performance = avgOf(curAttempts.filter((a) => a.score != null).map((a) => a.score as number));
  const prevPerformance = avgOf(prevAttempts.filter((a) => a.score != null).map((a) => a.score as number));
  const practice = avgOf(curProgress.map((p) => p.completion));
  const prevPractice = avgOf(prevProgress.map((p) => p.completion));
  const atRiskStudents = scopedStudents.filter((s) => {
    const prog = curProgress.filter((p) => p.studentId === s.id);
    if (prog.length === 0) return false;
    return avgOf(prog.map((p) => p.completion)) < 50;
  });
  const sevenAgo = Date.now() - 7 * 86400000;
  const activeLearners = new Set(
    curProgress.filter((p) => new Date(p.lastActive).getTime() >= sevenAgo).map((p) => p.studentId),
  ).size;
  const last14 = Date.now() - 14 * 86400000;
  const recentAttempts = curAttempts.filter((a) => new Date(a.completedAt).getTime() >= last14).length;
  const pendingGrading = curAttempts.filter((a) => a.score == null).length;
  const now = Date.now();
  const upcoming = curAssessments.filter((a) => {
    const due = new Date(a.dueDate).getTime();
    return due >= now && due <= now + 14 * 86400000;
  });

  // School pills
  const schoolPills: SchoolPill[] = useMemo(() => {
    const pills: SchoolPill[] = [];
    const buildPill = (id: string, name: string, schoolIds: string[]): SchoolPill => {
      const sSet = new Set(schoolIds);
      const depIds = allDepIdsAll.filter((dId) => {
        const dep = data.departments.find((d) => d.id === dId);
        return dep ? sSet.has(dep.schoolId) : false;
      });
      const dSet = new Set(depIds);
      const subjects = data.subjects.filter((s) => dSet.has(s.departmentId));
      const subSet = new Set(subjects.map((s) => s.id));
      const students = data.students.filter((s) => s.enrolledSubjectIds.some((x) => subSet.has(x)));
      const faculty = data.users.filter(
        (u) => u.role === "faculty" && (u.assignments.departmentIds ?? []).some((d) => dSet.has(d)),
      );
      const assIds = new Set(
        data.assessments
          .filter((a) => a.semesterId === currentSemesterId && subSet.has(a.subjectId))
          .map((a) => a.id),
      );
      const atts = data.attempts.filter(
        (a) => a.semesterId === currentSemesterId && assIds.has(a.assessmentId) && a.score != null,
      );
      const prog = data.learningProgress.filter(
        (p) => p.semesterId === currentSemesterId && subSet.has(p.subjectId),
      );
      return {
        id,
        name,
        departments: depIds.length,
        faculty: faculty.length,
        students: students.length,
        performance: avgOf(atts.map((a) => a.score as number)),
        practice: avgOf(prog.map((p) => p.completion)),
      };
    };
    if (allSchoolIds.length > 1) {
      pills.push(buildPill("all", "All schools", allSchoolIds));
    }
    for (const id of allSchoolIds) {
      const sch = data.schools.find((s) => s.id === id);
      if (!sch) continue;
      pills.push(buildPill(id, sch.name, [id]));
    }
    return pills;
  }, [allSchoolIds, allDepIdsAll, data, currentSemesterId]);

  // Department pills (scoped to the selected school)
  const departmentPills: DepartmentPill[] = useMemo(() => {
    const pills: DepartmentPill[] = [];
    const buildPill = (id: string, name: string, depIds: string[]): DepartmentPill => {
      const dSet = new Set(depIds);
      const subjects = data.subjects.filter((s) => dSet.has(s.departmentId));
      const sSet = new Set(subjects.map((s) => s.id));
      const students = data.students.filter((s) => s.enrolledSubjectIds.some((x) => sSet.has(x)));
      const faculty = data.users.filter(
        (u) => u.role === "faculty" && (u.assignments.departmentIds ?? []).some((d) => dSet.has(d)),
      );
      const assIds = new Set(
        data.assessments
          .filter((a) => a.semesterId === currentSemesterId && sSet.has(a.subjectId))
          .map((a) => a.id),
      );
      const atts = data.attempts.filter(
        (a) => a.semesterId === currentSemesterId && assIds.has(a.assessmentId) && a.score != null,
      );
      const prog = data.learningProgress.filter(
        (p) => p.semesterId === currentSemesterId && sSet.has(p.subjectId),
      );
      return {
        id,
        name,
        subjects: subjects.length,
        faculty: faculty.length,
        students: students.length,
        performance: avgOf(atts.map((a) => a.score as number)),
        practice: avgOf(prog.map((p) => p.completion)),
      };
    };
    if (schoolScopedDepIds.length > 1) {
      pills.push(buildPill("all", "All departments", schoolScopedDepIds));
    }
    for (const id of schoolScopedDepIds) {
      const dep = data.departments.find((d) => d.id === id);
      if (!dep) continue;
      pills.push(buildPill(id, dep.name, [id]));
    }
    return pills;
  }, [schoolScopedDepIds, data, currentSemesterId]);

  const gradeBandInputs: GradeBandInput[] = useMemo(() => {
    const out: GradeBandInput[] = [];
    for (const s of scopedStudents) {
      const atts = curAttempts.filter((a) => a.studentId === s.id && a.score != null);
      if (atts.length === 0) continue;
      out.push({ studentId: s.id, avgScore: avgOf(atts.map((a) => a.score as number)) });
    }
    return out;
  }, [scopedStudents, curAttempts]);

  const perfRows: PerfRow[] = useMemo(() => {
    return scopedSubjects
      .map((sub) => {
        const assIds = new Set(curAssessments.filter((a) => a.subjectId === sub.id).map((a) => a.id));
        const atts = curAttempts.filter((a) => assIds.has(a.assessmentId) && a.score != null);
        const prevSubAssIds = new Set(
          data.assessments
            .filter((a) => a.semesterId === prevSemId && a.subjectId === sub.id)
            .map((a) => a.id),
        );
        const prevAtts = prevAttempts.filter((a) => prevSubAssIds.has(a.assessmentId) && a.score != null);
        const cur = avgOf(atts.map((a) => a.score as number));
        const prev = avgOf(prevAtts.map((a) => a.score as number));
        return { key: sub.id, label: sub.name, sublabel: sub.code, value: cur, delta: prev ? cur - prev : null };
      })
      .filter((r) => r.value > 0);
  }, [scopedSubjects, curAssessments, curAttempts, data.assessments, prevSemId, prevAttempts]);

  const subjectSectionRows = useMemo(() => {
    const rows: Array<{
      key: string; subjectId: string; subjectCode: string; subjectName: string;
      departmentId: string; departmentName: string;
      facultyName: string; sectionName: string; sectionId: string;
      avg: number; completion: number; graded: number; atRisk: number;
      assessmentsDone: number; assessmentsPlanned: number;
    }> = [];
    for (const sub of scopedSubjects) {
      const subjectAssessments = curAssessments.filter((x) => x.subjectId === sub.id);
      const assessmentsPlanned = subjectAssessments.length;
      const subStudents = data.students.filter((s) => s.enrolledSubjectIds.includes(sub.id));
      const facultyName = subjectTeacherNames(data, sub.id);
      const departmentName = data.departments.find((d) => d.id === sub.departmentId)?.name ?? "—";
      const bySection = new Map<string, typeof subStudents>();
      for (const s of subStudents) {
        if (!bySection.has(s.sectionId)) bySection.set(s.sectionId, []);
        bySection.get(s.sectionId)!.push(s);
      }
      for (const [sectionId, secStudents] of bySection) {
        const studentIds = new Set(secStudents.map((s) => s.id));
        const sectionAttempts = curAttempts.filter(
          (a) => studentIds.has(a.studentId) && subjectAssessments.some((x) => x.id === a.assessmentId),
        );
        const scoreAtts = sectionAttempts.filter((a) => a.score != null);
        const avg = avgOf(scoreAtts.map((a) => a.score as number));
        const prog = curProgress.filter((p) => studentIds.has(p.studentId) && p.subjectId === sub.id);
        const completion = avgOf(prog.map((p) => p.completion));
        const atRisk = secStudents.filter((s) => {
          const sProg = prog.filter((p) => p.studentId === s.id);
          if (!sProg.length) return false;
          return avgOf(sProg.map((p) => p.completion)) < 50;
        }).length;
        rows.push({
          key: `${sub.id}-${sectionId}`,
          subjectId: sub.id,
          subjectCode: sub.code,
          subjectName: sub.name,
          departmentId: sub.departmentId,
          departmentName,
          facultyName,
          sectionName: data.sections.find((sec) => sec.id === sectionId)?.name ?? "—",
          sectionId,
          avg,
          completion,
          graded: scoreAtts.length,
          atRisk,
          assessmentsDone: new Set(sectionAttempts.map((a) => a.assessmentId)).size,
          assessmentsPlanned,
        });
      }
    }
    return rows.sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
  }, [scopedSubjects, curAssessments, curAttempts, curProgress, data]);

  const sectionsBySubject = useMemo(() => {
    const map: Record<string, Array<{ key: string; sectionName: string; avg: number }>> = {};
    for (const r of subjectSectionRows) {
      if (!map[r.subjectId]) map[r.subjectId] = [];
      map[r.subjectId].push({ key: r.key, sectionName: r.sectionName, avg: r.avg });
    }
    return map;
  }, [subjectSectionRows]);

  const bellSeries: BellSeries[] = useMemo(() => {
    return scopedSubjects
      .map((sub) => {
        const assIds = new Set(curAssessments.filter((a) => a.subjectId === sub.id).map((a) => a.id));
        const byStudent = new Map<string, number[]>();
        for (const a of curAttempts) {
          if (!assIds.has(a.assessmentId) || a.score == null) continue;
          if (!byStudent.has(a.studentId)) byStudent.set(a.studentId, []);
          byStudent.get(a.studentId)!.push(a.score);
        }
        const scores: number[] = [];
        for (const arr of byStudent.values()) scores.push(avgOf(arr));
        return { key: sub.id, label: sub.name, scores };
      })
      .filter((s) => s.scores.length > 0);
  }, [scopedSubjects, curAssessments, curAttempts]);

  const practiceSubjectCards: PracticeSubjectCard[] = useMemo(() => {
    return scopedSubjects
      .map((sub) => {
        const prog = curProgress.filter((p) => p.subjectId === sub.id);
        const completion = avgOf(prog.map((p) => p.completion));
        const active = new Set(
          prog.filter((p) => new Date(p.lastActive).getTime() >= sevenAgo).map((p) => p.studentId),
        ).size;
        const setCount = data.practiceSets.filter((ps) => ps.subjectId === sub.id).length || 1;
        const hours = Math.round((completion / 100) * setCount * 0.5 * Math.max(1, prog.length));
        const spark = Array.from({ length: 14 }).map((_, i) => {
          const day = new Date();
          day.setHours(0, 0, 0, 0);
          day.setDate(day.getDate() - (13 - i));
          const next = day.getTime() + 86400000;
          const v = prog.filter((p) => {
            const t = new Date(p.lastActive).getTime();
            return t >= day.getTime() && t < next;
          }).length;
          return { v };
        });
        return { key: sub.id, label: sub.name, completion, active, hours, spark };
      })
      .filter((r) => r.completion > 0 || r.active > 0);
  }, [scopedSubjects, curProgress, data.practiceSets, sevenAgo]);

  const practiceStats: PracticeStats = useMemo(() => {
    const totalHours = practiceSubjectCards.reduce((s, r) => s + r.hours, 0);
    const byStudent = new Map<string, Set<string>>();
    for (const p of curProgress) {
      const day = new Date(p.lastActive);
      day.setHours(0, 0, 0, 0);
      const key = day.toISOString().slice(0, 10);
      if (!byStudent.has(p.studentId)) byStudent.set(p.studentId, new Set());
      byStudent.get(p.studentId)!.add(key);
    }
    let streakSum = 0, streakCount = 0;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (const days of byStudent.values()) {
      let streak = 0;
      for (let i = 0; i < 14; i++) {
        const d = new Date(today); d.setDate(today.getDate() - i);
        if (days.has(d.toISOString().slice(0, 10))) streak++; else break;
      }
      if (days.size > 0) { streakSum += streak; streakCount++; }
    }
    return {
      active7d: activeLearners,
      attempts14d: recentAttempts,
      totalHours,
      avgStreak: streakCount ? Math.round(streakSum / streakCount) : 0,
      totalStudents: scopedStudents.length,
    };
  }, [practiceSubjectCards, curProgress, activeLearners, recentAttempts, scopedStudents.length]);

  const weakTopics = useMemo(() => {
    const tally = new Map<string, number>();
    for (const p of curProgress) {
      for (const t of p.weakTopics) tally.set(t, (tally.get(t) ?? 0) + 1);
    }
    return [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [curProgress]);

  const [drilldown, setDrilldown] = useState<StudentDrilldown | null>(null);
  const [openSubjects, setOpenSubjects] = useState<Set<string>>(new Set());
  const toggleSubject = (id: string) =>
    setOpenSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const [subjectsPageSize, setSubjectsPageSize] = useState<number>(10);
  const [subjectsPage, setSubjectsPage] = useState(1);
  useEffect(() => {
    setSubjectsPage(1);
  }, [focusedSchoolId, focusedDeptId, focusedFacultyId, subjectsPageSize]);
  const sortedSubjects = useMemo(
    () => [...scopedSubjects].sort((a, b) => a.code.localeCompare(b.code)),
    [scopedSubjects],
  );
  const totalSubjects = sortedSubjects.length;
  const totalPages = subjectsPageSize === 0
    ? 1
    : Math.max(1, Math.ceil(totalSubjects / subjectsPageSize));
  const currentPage = Math.min(subjectsPage, totalPages);
  const pageStart = subjectsPageSize === 0 ? 0 : (currentPage - 1) * subjectsPageSize;
  const pageEnd = subjectsPageSize === 0 ? totalSubjects : Math.min(totalSubjects, pageStart + subjectsPageSize);
  const pagedSubjects = subjectsPageSize === 0
    ? sortedSubjects
    : sortedSubjects.slice(pageStart, pageEnd);

  const lastName = currentUser.name.split(" ").slice(-1)[0];
  const focusedSchool = data.schools.find((s) => s.id === focusedSchoolId);
  const focusedDept = data.departments.find((d) => d.id === focusedDeptId);
  const schoolLabel = focusedSchoolId === "all"
    ? `${allSchoolIds.length} school${allSchoolIds.length === 1 ? "" : "s"}`
    : focusedSchool?.name ?? "School";
  const scopeSubtitle = `${schoolLabel} · ${scopedDepIds.length} department${scopedDepIds.length === 1 ? "" : "s"} · ${scopedSubjects.length} subjects · ${scopedStudents.length} students`;

  const showDeptColumn = focusedDeptId === "all" && scopedDepIds.length > 1;
  const showSchoolStrip = allSchoolIds.length > 1;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title={`Welcome, ${lastName}`}
        subtitle={`${scopeSubtitle} · ${currentSem?.label ?? ""}`}
        action={<SemesterSelector />}
      />

      {showSchoolStrip && (
        <div className="mb-6">
          <div className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">My schools</div>
          <SchoolStrip items={schoolPills} activeId={focusedSchoolId} onSelect={(id) => { setFocusedSchoolId(id); setFocusedDeptId("all"); setFocusedFaculty(null); }} />
        </div>
      )}

      {departmentPills.length > 1 && (
        <div className="mb-6">
          <div className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
            Departments {focusedSchoolId !== "all" && focusedSchool ? `in ${focusedSchool.name}` : ""}
          </div>
          <HodDepartmentStrip items={departmentPills} activeId={focusedDeptId} onSelect={(id) => { setFocusedDeptId(id); setFocusedFaculty(null); }} />
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-indigo/30 bg-accent-indigo-soft/30 px-4 py-2 text-sm">
        <div className="text-muted-foreground">
          Showing data for:{" "}
          <span className="font-semibold text-foreground">
            {focusedSchoolId === "all" ? "All schools" : focusedSchool?.name}
          </span>
          {focusedDeptId !== "all" && focusedDept && (
            <span className="ml-2 text-xs">
              · <span className="font-semibold text-foreground">{focusedDept.name}</span>
            </span>
          )}
          {focusedFacultyId && facultyUser && (
            <span className="ml-2 text-xs">
              · focused on <span className="font-semibold text-foreground">{facultyUser.name}</span>
            </span>
          )}
        </div>
        {(focusedFacultyId || focusedDeptId !== "all" || (showSchoolStrip && focusedSchoolId !== "all")) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFocusedFaculty(null);
              setFocusedDeptId("all");
              if (showSchoolStrip) setFocusedSchoolId("all");
            }}
          >
            Clear selection
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
        {showSchoolStrip && (
          <Kpi label="Schools" value={allSchoolIds.length} accent="indigo" icon={<Building className="h-5 w-5" />} />
        )}
        <Kpi label="Departments" value={scopedDepIds.length} accent="purple" icon={<BookOpen className="h-5 w-5" />} />
        <Kpi label="Faculty" value={allFaculty.length} accent="yellow" icon={<Users className="h-5 w-5" />} />
        <Kpi label="Students" value={scopedStudents.length} accent="green" icon={<GraduationCap className="h-5 w-5" />} />
        <button
          type="button"
          className="rounded-xl text-left transition-shadow hover:shadow-md"
          title="Show at-risk students"
          onClick={() =>
            setDrilldown({
              key: `dean-atrisk-${focusedSchoolId}-${focusedDeptId}`,
              title: "At-risk students",
              description: `${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
              filters: { risk: "at_risk" },
            })
          }
        >
          <Kpi label="At-Risk" value={atRiskStudents.length} accent="coral" icon={<AlertTriangle className="h-5 w-5" />} />
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AssessmentPerformanceCard
            value={performance}
            delta={prevPerformance ? performance - prevPerformance : null}
            mode="all"
            rows={perfRows}
            gradeBandInputs={gradeBandInputs}
            bellSeries={bellSeries}
            sectionsBySubject={sectionsBySubject}
            chips={[
              { label: "Graded", value: curAttempts.filter((a) => a.score != null).length },
              { label: "To grade", value: pendingGrading },
              { label: "Upcoming (14d)", value: upcoming.length },
            ]}
          />
        </div>
        <PracticeCard
          value={practice}
          delta={prevPractice ? practice - prevPractice : null}
          mode="all"
          subjectCards={practiceSubjectCards}
          stats={practiceStats}
          subtitle={`avg completion · ${scopedSubjects.length} subjects`}
        />
      </div>

      <div className="mt-6 flex justify-end gap-4">
        <Link to="/admin/students" className="text-sm font-medium text-primary hover:underline">
          Student deep-dive →
        </Link>
        <Link to="/admin/analytics/performance" className="text-sm font-medium text-primary hover:underline">
          Full analytics →
        </Link>
      </div>

      <div className="mt-6">
        <SectionCard
          title={
            focusedFacultyId && facultyUser
              ? `Subjects taught by ${facultyUser.name}`
              : focusedDeptId === "all"
                ? focusedSchoolId === "all"
                  ? "Subjects across all schools"
                  : `Subjects in ${focusedSchool?.name}`
                : `Subjects in ${focusedDept?.name}`
          }
        >
          <Tabs defaultValue="subjects" className="w-full">
            <TabsList>
              <TabsTrigger value="subjects">Subjects</TabsTrigger>
              <TabsTrigger value="weak">Weakest topics</TabsTrigger>
            </TabsList>
            <TabsContent value="subjects">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                <div>
                  {totalSubjects === 0
                    ? "No subjects in scope."
                    : subjectsPageSize === 0
                      ? `Showing all ${totalSubjects} subjects`
                      : `Showing ${pageStart + 1}–${pageEnd} of ${totalSubjects} subjects`}
                </div>
                <div className="flex items-center gap-2">
                  <span>Rows per page</span>
                  <Select
                    value={String(subjectsPageSize)}
                    onValueChange={(v) => setSubjectsPageSize(Number(v))}
                  >
                    <SelectTrigger className="h-8 w-[88px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="0">All</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8"></TableHead>
                      <TableHead>Subject</TableHead>
                      {showDeptColumn && <TableHead>Department</TableHead>}
                      <TableHead>Faculty</TableHead>
                      <TableHead className="text-right">Sections</TableHead>
                      <TableHead className="text-right">Avg</TableHead>
                      <TableHead className="text-right">Completion</TableHead>
                      <TableHead className="text-right">Assessments</TableHead>
                      <TableHead className="text-right">At-Risk</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedSubjects.map((sub) => {
                      const sections = subjectSectionRows.filter((r) => r.subjectId === sub.id);
                      const totals = sections.reduce(
                        (acc, r) => ({
                          avg: acc.avg + r.avg,
                          comp: acc.comp + r.completion,
                          atRisk: acc.atRisk + r.atRisk,
                          done: Math.max(acc.done, r.assessmentsDone),
                          planned: Math.max(acc.planned, r.assessmentsPlanned),
                        }),
                        { avg: 0, comp: 0, atRisk: 0, done: 0, planned: 0 },
                      );
                      const n = Math.max(sections.length, 1);
                      const facultyName = subjectTeacherNames(data, sub.id);
                      const departmentName = data.departments.find((d) => d.id === sub.departmentId)?.name ?? "—";
                      const isOpen = openSubjects.has(sub.id);
                      return (
                        <Fragment key={sub.id}>
                          <TableRow
                            className="cursor-pointer"
                            title="Show at-risk students in this subject"
                            onClick={() =>
                              setDrilldown({
                                key: `dean-subject-${sub.id}`,
                                title: `At-risk students — ${sub.code} · ${sub.name}`,
                                description: `${sub.name} · all sections · ${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
                                filters: { subjectId: sub.id, risk: "at_risk" },
                              })
                            }
                          >
                            <TableCell>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); toggleSubject(sub.id); }}
                                className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                                aria-label={isOpen ? "Collapse" : "Expand"}
                              >
                                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              </button>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">{sub.name}</div>
                              <div className="text-xs text-muted-foreground">{sub.code}</div>
                            </TableCell>
                            {showDeptColumn && (
                              <TableCell className="text-sm">{departmentName}</TableCell>
                            )}
                            <TableCell className="text-sm">{facultyName}</TableCell>
                            <TableCell className="text-right">{sections.length}</TableCell>
                            <TableCell className="text-right">{Math.round(totals.avg / n)}%</TableCell>
                            <TableCell className="text-right">{Math.round(totals.comp / n)}%</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {totals.done} / {totals.planned}
                            </TableCell>
                            <TableCell className="text-right">
                              {totals.atRisk > 0 ? (
                                <Badge variant="destructive">{totals.atRisk}</Badge>
                              ) : (
                                <span className="text-muted-foreground">0</span>
                              )}
                            </TableCell>
                          </TableRow>
                          {isOpen &&
                            sections.map((r) => (
                              <TableRow
                                key={r.key}
                                className="cursor-pointer bg-muted/20"
                                title="Show at-risk students in this section"
                                onClick={() =>
                                  setDrilldown({
                                    key: `dean-section-${r.key}`,
                                    title: `At-risk students — ${r.subjectCode} · ${r.sectionName}`,
                                    description: `${r.subjectName} · Section ${r.sectionName} · ${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
                                    filters: { subjectId: r.subjectId, sectionId: r.sectionId, risk: "at_risk" },
                                  })
                                }
                              >
                                <TableCell></TableCell>
                                <TableCell className="pl-8 text-xs text-muted-foreground">{r.sectionName}</TableCell>
                                {showDeptColumn && <TableCell></TableCell>}
                                <TableCell></TableCell>
                                <TableCell></TableCell>
                                <TableCell className="text-right text-sm">{r.avg}%</TableCell>
                                <TableCell className="text-right text-sm">{r.completion}%</TableCell>
                                <TableCell className="text-right text-sm tabular-nums">
                                  {r.assessmentsDone} / {r.assessmentsPlanned}
                                </TableCell>
                                <TableCell className="text-right">
                                  {r.atRisk > 0 ? (
                                    <Badge variant="destructive">{r.atRisk}</Badge>
                                  ) : (
                                    <span className="text-muted-foreground">0</span>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                        </Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setSubjectsPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <div className="text-xs text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setSubjectsPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="weak">
              {weakTopics.length === 0 ? (
                <p className="text-sm text-muted-foreground">No weak topics flagged.</p>
              ) : (
                <ul className="space-y-3">
                  {weakTopics.map(([topic, count]) => {
                    const pct = Math.round((count / (weakTopics[0][1] || 1)) * 100);
                    return (
                      <li key={topic}>
                        <button
                          type="button"
                          className="w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/50"
                          title="Show students weak in this topic"
                          onClick={() =>
                            setDrilldown({
                              key: `dean-weak-${focusedSchoolId}-${focusedDeptId}-${topic}`,
                              title: `Students weak in ${topic}`,
                              description: `${currentSem?.label ?? ""}. Filters are pre-applied — change them to see more.`,
                              filters: { weakTopic: topic },
                            })
                          }
                        >
                          <div className="mb-1 flex items-center justify-between text-sm">
                            <span className="font-medium">{topic}</span>
                            <span className="text-xs text-muted-foreground">{count} students</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-accent-coral" style={{ width: `${pct}%` }} />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard
          title="Recent at-risk students"
          action={
            <Link to="/admin/analytics/at-risk">
              <Button variant="ghost" size="sm">View all</Button>
            </Link>
          }
        >
          {atRiskStudents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No at-risk students in your scope right now.</p>
          ) : (
            <ul className="divide-y">
              {atRiskStudents.slice(0, 10).map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {data.departments.find((d) => d.id === s.departmentId)?.name}
                    {" · "}
                    {data.sections.find((sec) => sec.id === s.sectionId)?.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <StudentDrilldownDialog drilldown={drilldown} onClose={() => setDrilldown(null)} />
    </div>
  );
}

