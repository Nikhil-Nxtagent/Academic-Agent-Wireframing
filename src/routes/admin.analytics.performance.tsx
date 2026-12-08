import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { PageHeader, SectionCard } from "@/components/admin/common";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStore } from "@/data/mockStore";
import {
  DeanScopeFilters, useDeanScopeState,
  scopedDepartmentIds, scopedSubjectIds, scopedStudents,
} from "@/components/admin/DeanScopeFilters";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/analytics/performance")({
  head: () => ({ meta: [{ title: "Performance — Analytics" }] }),
  component: PerformancePage,
});

function PerformancePage() {
  const { data, currentSemesterId, currentUser } = useStore();
  const { scope, setScope } = useDeanScopeState();

  const depIds = useMemo(
    () => new Set(scopedDepartmentIds(currentUser, data, scope)),
    [currentUser, data, scope],
  );
  const subIds = useMemo(
    () => new Set(scopedSubjectIds(currentUser, data, scope)),
    [currentUser, data, scope],
  );
  const students = useMemo(
    () => scopedStudents(currentUser, data, scope),
    [currentUser, data, scope],
  );

  // Index attempts by (subjectId, studentId)
  const semAssessments = useMemo(
    () => data.assessments.filter((a) => a.semesterId === currentSemesterId && subIds.has(a.subjectId)),
    [data.assessments, currentSemesterId, subIds],
  );
  const semAssessmentSubject = useMemo(
    () => new Map(semAssessments.map((a) => [a.id, a.subjectId] as const)),
    [semAssessments],
  );
  const semAttempts = useMemo(
    () => data.attempts.filter(
      (a) => a.semesterId === currentSemesterId && a.score != null
        && semAssessmentSubject.has(a.assessmentId),
    ),
    [data.attempts, currentSemesterId, semAssessmentSubject],
  );

  // KPIs over scope
  const kpis = useMemo(() => {
    const scores = semAttempts.map((a) => a.score as number);
    const avg = scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : 0;
    // Per-student averages for pass/strong/at-risk rates
    const stuMap = new Map<string, number[]>();
    for (const att of semAttempts) {
      const arr = stuMap.get(att.studentId) ?? [];
      arr.push(att.score as number);
      stuMap.set(att.studentId, arr);
    }
    const stuAvgs = [...stuMap.values()].map((arr) => arr.reduce((s, n) => s + n, 0) / arr.length);
    const N = stuAvgs.length;
    const pass = N ? Math.round((stuAvgs.filter((v) => v >= 40).length / N) * 100) : 0;
    const strong = N ? Math.round((stuAvgs.filter((v) => v >= 75).length / N) * 100) : 0;
    const atRisk = N ? Math.round((stuAvgs.filter((v) => v < 50).length / N) * 100) : 0;
    return { avg, pass, strong, atRisk, attempts: semAttempts.length };
  }, [semAttempts]);

  // Department leaderboard
  const deptRows = useMemo(() => {
    return [...depIds].map((depId) => {
      const dept = data.departments.find((d) => d.id === depId)!;
      const deptSubIds = new Set(
        data.subjects.filter((s) => s.departmentId === depId && subIds.has(s.id)).map((s) => s.id),
      );
      const deptFacIds = new Set(
        data.subjects
          .filter((s) => deptSubIds.has(s.id))
          .flatMap((s) => s.facultyIds ?? (s.facultyId ? [s.facultyId] : [])),
      );
      const deptStudents = students.filter((s) => s.departmentId === depId);
      const atts = semAttempts.filter((a) => {
        const sid = semAssessmentSubject.get(a.assessmentId);
        return sid && deptSubIds.has(sid);
      });
      const scores = atts.map((a) => a.score as number);
      const avg = scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : 0;
      // pass rate via per-student avg in this dept
      const stuMap = new Map<string, number[]>();
      for (const a of atts) {
        const arr = stuMap.get(a.studentId) ?? [];
        arr.push(a.score as number);
        stuMap.set(a.studentId, arr);
      }
      const stuAvgs = [...stuMap.values()].map((arr) => arr.reduce((s, n) => s + n, 0) / arr.length);
      const passPct = stuAvgs.length ? Math.round((stuAvgs.filter((v) => v >= 40).length / stuAvgs.length) * 100) : 0;
      const delta = avg - kpis.avg;
      return {
        depId, name: dept.name, faculty: deptFacIds.size, students: deptStudents.length,
        attempts: atts.length, avg, passPct, delta,
      };
    }).sort((a, b) => b.avg - a.avg);
  }, [depIds, data, subIds, students, semAttempts, semAssessmentSubject, kpis.avg]);

  // Faculty leaderboard
  const facRows = useMemo(() => {
    const subsByFac = new Map<string, string[]>();
    for (const s of data.subjects) {
      if (!subIds.has(s.id)) continue;
      const team = s.facultyIds?.length ? s.facultyIds : s.facultyId ? [s.facultyId] : [];
      for (const fid of team) {
        const arr = subsByFac.get(fid) ?? [];
        arr.push(s.id);
        subsByFac.set(fid, arr);
      }
    }
    return [...subsByFac.entries()].map(([facId, subList]) => {
      const fac = data.users.find((u) => u.id === facId);
      const dept = data.departments.find((d) => d.id === data.subjects.find((s) => s.id === subList[0])?.departmentId);
      const subSet = new Set(subList);
      const reachedStudentIds = new Set<string>();
      for (const stu of students) {
        if (stu.enrolledSubjectIds.some((id) => subSet.has(id))) reachedStudentIds.add(stu.id);
      }
      const atts = semAttempts.filter((a) => {
        const sid = semAssessmentSubject.get(a.assessmentId);
        return sid && subSet.has(sid);
      });
      const scores = atts.map((a) => a.score as number);
      const avg = scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : 0;
      // % improving: first vs last per-student
      const stuTimeline = new Map<string, { t: string; score: number }[]>();
      for (const a of atts) {
        const arr = stuTimeline.get(a.studentId) ?? [];
        arr.push({ t: a.completedAt, score: a.score as number });
        stuTimeline.set(a.studentId, arr);
      }
      let improving = 0; let measured = 0;
      for (const arr of stuTimeline.values()) {
        if (arr.length < 2) continue;
        arr.sort((x, y) => x.t.localeCompare(y.t));
        measured++;
        if (arr[arr.length - 1].score > arr[0].score) improving++;
      }
      const improvingPct = measured ? Math.round((improving / measured) * 100) : 0;
      return {
        facId, name: fac?.name ?? facId, deptName: dept?.name ?? "—",
        subjects: subList.length, students: reachedStudentIds.size, attempts: atts.length,
        avg, improvingPct,
      };
    }).sort((a, b) => b.avg - a.avg);
  }, [data, subIds, students, semAttempts, semAssessmentSubject]);

  // Subject leaderboard
  const subjRows = useMemo(() => {
    return [...subIds].map((sid) => {
      const sub = data.subjects.find((s) => s.id === sid)!;
      const dept = data.departments.find((d) => d.id === sub.departmentId);
      const fac = data.users.find((u) => u.id === (sub.facultyIds?.[0] ?? sub.facultyId));
      const atts = semAttempts.filter((a) => semAssessmentSubject.get(a.assessmentId) === sid);
      const scores = atts.map((a) => a.score as number);
      const avg = scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : 0;
      const stuMap = new Map<string, number[]>();
      for (const a of atts) {
        const arr = stuMap.get(a.studentId) ?? [];
        arr.push(a.score as number);
        stuMap.set(a.studentId, arr);
      }
      const stuAvgs = [...stuMap.values()].map((arr) => arr.reduce((s, n) => s + n, 0) / arr.length);
      const passPct = stuAvgs.length ? Math.round((stuAvgs.filter((v) => v >= 40).length / stuAvgs.length) * 100) : 0;
      const weakTopics = new Map<string, number>();
      for (const lp of data.learningProgress.filter((p) => p.subjectId === sid && p.semesterId === currentSemesterId)) {
        for (const t of lp.weakTopics) weakTopics.set(t, (weakTopics.get(t) ?? 0) + 1);
      }
      const weakest = [...weakTopics.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
      return {
        sid, code: sub.code, name: sub.name, deptName: dept?.name ?? "—",
        facName: fac?.name ?? "—", attempts: atts.length, avg, passPct, weakest,
      };
    }).filter((r) => r.attempts > 0).sort((a, b) => b.avg - a.avg);
  }, [subIds, data, semAttempts, semAssessmentSubject, currentSemesterId]);

  // Score distribution
  const dist = useMemo(() => {
    const buckets = [
      { bucket: "0-39", count: 0 }, { bucket: "40-59", count: 0 },
      { bucket: "60-74", count: 0 }, { bucket: "75-89", count: 0 },
      { bucket: "90-100", count: 0 },
    ];
    const stuMap = new Map<string, number[]>();
    for (const a of semAttempts) {
      const arr = stuMap.get(a.studentId) ?? [];
      arr.push(a.score as number);
      stuMap.set(a.studentId, arr);
    }
    for (const arr of stuMap.values()) {
      const avg = arr.reduce((s, n) => s + n, 0) / arr.length;
      if (avg < 40) buckets[0].count++;
      else if (avg < 60) buckets[1].count++;
      else if (avg < 75) buckets[2].count++;
      else if (avg < 90) buckets[3].count++;
      else buckets[4].count++;
    }
    return buckets;
  }, [semAttempts]);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Performance"
        subtitle={`Department → Faculty → Subject leaderboards across the institute · ${data.semesters.find((s) => s.id === currentSemesterId)?.label ?? ""}`}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/30 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Institute scope
          </span>
          <DeanScopeFilters scope={scope} setScope={setScope} />
        </div>
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{depIds.size}</span> dept ·
          {" "}<span className="font-medium text-foreground">{subIds.size}</span> subjects ·
          {" "}<span className="font-medium text-foreground">{students.length}</span> students
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <KpiTile label="Avg score" value={`${kpis.avg}%`} />
        <KpiTile label="Pass rate" value={`${kpis.pass}%`} tone="green" />
        <KpiTile label="Strong (≥75)" value={`${kpis.strong}%`} tone="green" />
        <KpiTile label="At risk (<50)" value={`${kpis.atRisk}%`} tone="coral" />
        <KpiTile label="Attempts" value={kpis.attempts.toLocaleString()} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Score distribution (student averages)">
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={dist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="bucket" stroke="var(--color-muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                  <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                  <Bar dataKey="count" fill="var(--color-chart-2)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
        </div>
        <SectionCard title="Summary">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Departments</dt><dd className="font-medium">{deptRows.length}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Faculty</dt><dd className="font-medium">{facRows.length}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Subjects with attempts</dt><dd className="font-medium">{subjRows.length}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Top dept</dt><dd className="font-medium">{deptRows[0]?.name ?? "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Lowest dept</dt><dd className="font-medium">{deptRows[deptRows.length - 1]?.name ?? "—"}</dd></div>
          </dl>
        </SectionCard>
      </div>

      <SectionCard
        title="Departments"
        action={scope.deptId !== "all" && (
          <Button variant="ghost" size="sm" onClick={() => setScope({ deptId: "all" })}>Show all</Button>
        )}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Faculty</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Attempts</TableHead>
                <TableHead className="text-right">Avg score</TableHead>
                <TableHead className="text-right">Pass %</TableHead>
                <TableHead className="text-right">vs scope</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deptRows.map((r) => (
                <TableRow key={r.depId} className="cursor-pointer" onClick={() => setScope({ deptId: r.depId })}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell className="text-right">{r.faculty}</TableCell>
                  <TableCell className="text-right">{r.students}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.attempts}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{r.avg}%</TableCell>
                  <TableCell className="text-right tabular-nums">{r.passPct}%</TableCell>
                  <TableCell className={cn("text-right tabular-nums", r.delta >= 0 ? "text-accent-green" : "text-accent-coral")}>
                    {r.delta > 0 ? "+" : ""}{r.delta}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      <div className="mt-6">
        <SectionCard title="Faculty leaderboard">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Faculty</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead className="text-right">Subjects</TableHead>
                  <TableHead className="text-right">Students</TableHead>
                  <TableHead className="text-right">Attempts</TableHead>
                  <TableHead className="text-right">Avg score</TableHead>
                  <TableHead className="text-right">% improving</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {facRows.map((r) => (
                  <TableRow key={r.facId} className="cursor-pointer" onClick={() => setScope({ facultyId: r.facId })}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-muted-foreground">{r.deptName}</TableCell>
                    <TableCell className="text-right">{r.subjects}</TableCell>
                    <TableCell className="text-right">{r.students}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.attempts}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{r.avg}%</TableCell>
                    <TableCell className="text-right tabular-nums">{r.improvingPct}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard
          title="Subjects"
          action={<Link to="/admin/subjects" className="text-sm text-primary hover:underline">Open subjects →</Link>}
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Faculty</TableHead>
                  <TableHead className="text-right">Attempts</TableHead>
                  <TableHead className="text-right">Avg</TableHead>
                  <TableHead className="text-right">Pass %</TableHead>
                  <TableHead>Weakest topic</TableHead>
                  <TableHead>Band</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjRows.slice(0, 60).map((r) => (
                  <TableRow key={r.sid}>
                    <TableCell>
                      <div className="font-medium">{r.name}</div>
                      <div className="font-mono text-xs text-muted-foreground">{r.code}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{r.deptName}</TableCell>
                    <TableCell className="text-muted-foreground">{r.facName}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.attempts}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{r.avg}%</TableCell>
                    <TableCell className="text-right tabular-nums">{r.passPct}%</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.weakest}</TableCell>
                    <TableCell>
                      <Badge variant={r.avg >= 75 ? "default" : r.avg >= 50 ? "secondary" : "destructive"}>
                        {r.avg >= 75 ? "Strong" : r.avg >= 50 ? "On track" : "At risk"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

function KpiTile({ label, value, tone }: { label: string; value: string | number; tone?: "green" | "coral" }) {
  return (
    <div className={cn(
      "rounded-lg border bg-card px-3 py-3",
      tone === "green" && "border-accent-green/30 bg-accent-green-soft",
      tone === "coral" && "border-accent-coral/30 bg-accent-coral-soft",
    )}>
      <div className={cn(
        "text-xl font-bold tabular-nums",
        tone === "green" && "text-accent-green",
        tone === "coral" && "text-accent-coral",
      )}>{value}</div>
      <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}
