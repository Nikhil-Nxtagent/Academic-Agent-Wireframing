import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useStore } from "@/data/mockStore";
import {
  DeanScopeFilters, useDeanScopeState,
  scopedDepartmentIds, scopedSubjectIds, scopedStudents,
} from "@/components/admin/DeanScopeFilters";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/analytics/engagement")({
  head: () => ({ meta: [{ title: "Engagement — Analytics" }] }),
  component: EngagementPage,
});

type StuSubKey = string; // `${studentId}::${subjectId}`

function clamp01(n: number) { return Math.max(0, Math.min(1, n)); }

function EngagementPage() {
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

  // Build effort + practice for each (student, subject) in scope
  const studentIdSet = useMemo(() => new Set(students.map((s) => s.id)), [students]);
  const lpRows = useMemo(
    () => data.learningProgress.filter((p) =>
      p.semesterId === currentSemesterId && subIds.has(p.subjectId) && studentIdSet.has(p.studentId),
    ),
    [data.learningProgress, currentSemesterId, subIds, studentIdSet],
  );

  // Score delta per (student, subject) for "improving" calc
  const semAssessmentSubject = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of data.assessments) {
      if (a.semesterId === currentSemesterId && subIds.has(a.subjectId)) m.set(a.id, a.subjectId);
    }
    return m;
  }, [data.assessments, currentSemesterId, subIds]);

  const deltaMap = useMemo(() => {
    const timeline = new Map<StuSubKey, { t: string; score: number }[]>();
    for (const a of data.attempts) {
      if (a.semesterId !== currentSemesterId || a.score == null) continue;
      const sid = semAssessmentSubject.get(a.assessmentId);
      if (!sid || !studentIdSet.has(a.studentId)) continue;
      const k = `${a.studentId}::${sid}`;
      const arr = timeline.get(k) ?? [];
      arr.push({ t: a.completedAt, score: a.score as number });
      timeline.set(k, arr);
    }
    const out = new Map<StuSubKey, number>();
    for (const [k, arr] of timeline) {
      if (arr.length < 2) continue;
      arr.sort((x, y) => x.t.localeCompare(y.t));
      out.set(k, arr[arr.length - 1].score - arr[0].score);
    }
    return out;
  }, [data.attempts, currentSemesterId, semAssessmentSubject, studentIdSet]);

  type Row = { studentId: string; subjectId: string; effort: number | null; practiceMin: number; improved: boolean };
  const allRows = useMemo<Row[]>(() => {
    return lpRows.map((p) => {
      const k = `${p.studentId}::${p.subjectId}`;
      const delta = deltaMap.get(k);
      const practiceIntensity = clamp01(p.practiceMinutes / 600);
      let effort: number | null = null;
      if (delta != null) {
        const deltaNorm = clamp01((delta + 30) / 60);
        effort = Math.round((0.65 * practiceIntensity + 0.35 * deltaNorm) * 100);
      } else if (p.practiceMinutes > 0) {
        effort = Math.round(practiceIntensity * 100);
      }
      return {
        studentId: p.studentId, subjectId: p.subjectId,
        effort, practiceMin: p.practiceMinutes,
        improved: (delta ?? 0) > 0,
      };
    });
  }, [lpRows, deltaMap]);

  // KPIs
  const kpis = useMemo(() => {
    const totalHours = Math.round(allRows.reduce((s, r) => s + r.practiceMin, 0) / 60);
    const effs = allRows.map((r) => r.effort).filter((v): v is number => v != null);
    const avgEffort = effs.length ? Math.round(effs.reduce((s, n) => s + n, 0) / effs.length) : 0;
    // % improving at student level
    const stuImproved = new Set<string>();
    const stuMeasured = new Set<string>();
    for (const r of allRows) {
      const k = `${r.studentId}::${r.subjectId}`;
      if (deltaMap.has(k)) {
        stuMeasured.add(r.studentId);
        if (r.improved) stuImproved.add(r.studentId);
      }
    }
    const improvingPct = stuMeasured.size
      ? Math.round((stuImproved.size / stuMeasured.size) * 100) : 0;

    // Active / inactive in last 14 days
    const cutoff = Date.now() - 14 * 86400000;
    const lastByStu = new Map<string, number>();
    for (const p of lpRows) {
      const t = new Date(p.lastActive).getTime();
      const cur = lastByStu.get(p.studentId) ?? 0;
      if (t > cur) lastByStu.set(p.studentId, t);
    }
    let active = 0, inactive = 0;
    for (const stu of students) {
      const last = lastByStu.get(stu.id);
      if (last && last >= cutoff) active++; else inactive++;
    }
    return { totalHours, avgEffort, improvingPct, active, inactive };
  }, [allRows, deltaMap, lpRows, students]);

  // Department table
  const deptRows = useMemo(() => {
    return [...depIds].map((depId) => {
      const dept = data.departments.find((d) => d.id === depId)!;
      const deptStuIds = new Set(students.filter((s) => s.departmentId === depId).map((s) => s.id));
      const rows = allRows.filter((r) => deptStuIds.has(r.studentId));
      const effs = rows.map((r) => r.effort).filter((v): v is number => v != null);
      const avgEffort = effs.length ? Math.round(effs.reduce((s, n) => s + n, 0) / effs.length) : 0;
      const hours = Math.round(rows.reduce((s, r) => s + r.practiceMin, 0) / 60);
      const stuMeasured = new Set<string>();
      const stuImproved = new Set<string>();
      for (const r of rows) {
        const k = `${r.studentId}::${r.subjectId}`;
        if (deltaMap.has(k)) {
          stuMeasured.add(r.studentId);
          if (r.improved) stuImproved.add(r.studentId);
        }
      }
      const improvingPct = stuMeasured.size
        ? Math.round((stuImproved.size / stuMeasured.size) * 100) : 0;
      const low = effs.filter((v) => v < 40).length;
      const med = effs.filter((v) => v >= 40 && v < 70).length;
      const high = effs.filter((v) => v >= 70).length;
      return {
        depId, name: dept.name, students: deptStuIds.size,
        avgEffort, hours, improvingPct, low, med, high,
      };
    }).sort((a, b) => b.avgEffort - a.avgEffort);
  }, [depIds, data, students, allRows, deltaMap]);

  // Faculty table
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
      const rows = allRows.filter((r) => subSet.has(r.subjectId));
      const effs = rows.map((r) => r.effort).filter((v): v is number => v != null);
      const avgEffort = effs.length ? Math.round(effs.reduce((s, n) => s + n, 0) / effs.length) : 0;
      const hours = Math.round(rows.reduce((s, r) => s + r.practiceMin, 0) / 60);
      const stuMeasured = new Set<string>();
      const stuImproved = new Set<string>();
      const reached = new Set<string>();
      for (const r of rows) {
        reached.add(r.studentId);
        const k = `${r.studentId}::${r.subjectId}`;
        if (deltaMap.has(k)) {
          stuMeasured.add(r.studentId);
          if (r.improved) stuImproved.add(r.studentId);
        }
      }
      const improvingPct = stuMeasured.size
        ? Math.round((stuImproved.size / stuMeasured.size) * 100) : 0;
      return {
        facId, name: fac?.name ?? facId, deptName: dept?.name ?? "—",
        students: reached.size, avgEffort, hours, improvingPct,
      };
    }).sort((a, b) => b.avgEffort - a.avgEffort);
  }, [data, subIds, allRows, deltaMap]);

  // Subject practice cards
  const subjAggs = useMemo(() => {
    const map = new Map<string, { hours: number; effs: number[] }>();
    for (const r of allRows) {
      const cur = map.get(r.subjectId) ?? { hours: 0, effs: [] };
      cur.hours += r.practiceMin / 60;
      if (r.effort != null) cur.effs.push(r.effort);
      map.set(r.subjectId, cur);
    }
    const rows = [...map.entries()].map(([sid, v]) => {
      const sub = data.subjects.find((s) => s.id === sid)!;
      const fac = data.users.find((u) => u.id === (sub.facultyIds?.[0] ?? sub.facultyId));
      const avgEffort = v.effs.length ? Math.round(v.effs.reduce((s, n) => s + n, 0) / v.effs.length) : 0;
      return { sid, code: sub.code, name: sub.name, facName: fac?.name ?? "—",
        hours: Math.round(v.hours), avgEffort };
    });
    const top = [...rows].sort((a, b) => b.hours - a.hours).slice(0, 10);
    const bottom = [...rows].sort((a, b) => a.hours - b.hours).slice(0, 10);
    return { top, bottom };
  }, [allRows, data]);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Engagement" subtitle={`Effort, practice hours, and active learners across the institute · ${data.semesters.find((s) => s.id === currentSemesterId)?.label ?? ""}`} />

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
        <KpiTile label="Avg effort" value={kpis.avgEffort}
          tone={kpis.avgEffort >= 70 ? "green" : kpis.avgEffort >= 40 ? "yellow" : "coral"} />
        <KpiTile label="Practice hours" value={`${kpis.totalHours.toLocaleString()}h`} />
        <KpiTile label="% improving" value={`${kpis.improvingPct}%`} tone="green" />
        <KpiTile label="Active (14d)" value={kpis.active.toLocaleString()} />
        <KpiTile label="Inactive ≥14d" value={kpis.inactive.toLocaleString()}
          tone={kpis.inactive > 0 ? "coral" : undefined} />
      </div>

      <SectionCard title="Departments — effort & practice">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Avg effort</TableHead>
                <TableHead className="text-right">Hours</TableHead>
                <TableHead className="text-right">% improving</TableHead>
                <TableHead>Effort split (Low / Med / High)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deptRows.map((r) => {
                const total = Math.max(1, r.low + r.med + r.high);
                return (
                  <TableRow key={r.depId} className="cursor-pointer" onClick={() => setScope({ deptId: r.depId })}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right">{r.students}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{r.avgEffort}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.hours}h</TableCell>
                    <TableCell className="text-right tabular-nums">{r.improvingPct}%</TableCell>
                    <TableCell>
                      <div className="flex h-2 w-44 overflow-hidden rounded-full bg-muted">
                        <div className="bg-accent-coral" style={{ width: `${(r.low / total) * 100}%` }} />
                        <div className="bg-accent-yellow" style={{ width: `${(r.med / total) * 100}%` }} />
                        <div className="bg-accent-green" style={{ width: `${(r.high / total) * 100}%` }} />
                      </div>
                      <div className="mt-1 text-[10px] text-muted-foreground tabular-nums">
                        {r.low} · {r.med} · {r.high}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      <div className="mt-6">
        <SectionCard title="Faculty — effort in their subjects">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Faculty</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead className="text-right">Students reached</TableHead>
                  <TableHead className="text-right">Avg effort</TableHead>
                  <TableHead className="text-right">Practice hours</TableHead>
                  <TableHead className="text-right">% improving</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {facRows.map((r) => (
                  <TableRow key={r.facId} className="cursor-pointer" onClick={() => setScope({ facultyId: r.facId })}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-muted-foreground">{r.deptName}</TableCell>
                    <TableCell className="text-right">{r.students}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{r.avgEffort}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.hours}h</TableCell>
                    <TableCell className="text-right tabular-nums">{r.improvingPct}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Top 10 subjects by practice hours">
          <SubjectMiniTable rows={subjAggs.top} />
        </SectionCard>
        <SectionCard title="Lowest-engaged subjects">
          <SubjectMiniTable rows={subjAggs.bottom} />
        </SectionCard>
      </div>
    </div>
  );
}

function SubjectMiniTable({ rows }: { rows: { sid: string; code: string; name: string; facName: string; hours: number; avgEffort: number }[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Subject</TableHead>
          <TableHead>Faculty</TableHead>
          <TableHead className="text-right">Hours</TableHead>
          <TableHead className="text-right">Effort</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.sid}>
            <TableCell>
              <div className="font-medium">{r.name}</div>
              <div className="font-mono text-xs text-muted-foreground">{r.code}</div>
            </TableCell>
            <TableCell className="text-muted-foreground">{r.facName}</TableCell>
            <TableCell className="text-right tabular-nums">{r.hours}h</TableCell>
            <TableCell className="text-right font-semibold tabular-nums">{r.avgEffort}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function KpiTile({ label, value, tone }: { label: string; value: string | number; tone?: "green" | "yellow" | "coral" }) {
  return (
    <div className={cn(
      "rounded-lg border bg-card px-3 py-3",
      tone === "green" && "border-accent-green/30 bg-accent-green-soft",
      tone === "yellow" && "border-accent-yellow/30 bg-accent-yellow-soft",
      tone === "coral" && "border-accent-coral/30 bg-accent-coral-soft",
    )}>
      <div className={cn(
        "text-xl font-bold tabular-nums",
        tone === "green" && "text-accent-green",
        tone === "yellow" && "text-accent-yellow",
        tone === "coral" && "text-accent-coral",
      )}>{value}</div>
      <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}
