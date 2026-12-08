import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useStore, visibleStudents, visibleSubjectIds, subjectTeacherNames } from "@/data/mockStore";
import {
  DeanScopeFilters, useDeanScopeState,
  scopedSubjectIds, scopedStudents,
} from "@/components/admin/DeanScopeFilters";

export const Route = createFileRoute("/admin/analytics/at-risk")({
  head: () => ({ meta: [{ title: "At-Risk Students" }] }),
  component: AtRisk,
});

function AtRisk() {
  const { data, currentUser } = useStore();
  const { scope, setScope } = useDeanScopeState();
  const isDean = currentUser.role === "dean";

  const subIds = useMemo(() => {
    if (isDean) return new Set(scopedSubjectIds(currentUser, data, scope));
    return new Set(visibleSubjectIds(currentUser, data));
  }, [isDean, currentUser, data, scope]);

  const students = useMemo(() => {
    if (isDean) return scopedStudents(currentUser, data, scope);
    return visibleStudents(currentUser, data);
  }, [isDean, currentUser, data, scope]);

  const rows = useMemo(() => students.map((s) => {
    const prog = data.learningProgress.filter((p) => p.studentId === s.id && subIds.has(p.subjectId));
    const completion = prog.length ? Math.round(prog.reduce((a, p) => a + p.completion, 0) / prog.length) : 0;
    const ats = data.attempts.filter((a) => {
      const ass = data.assessments.find((x) => x.id === a.assessmentId);
      return ass && subIds.has(ass.subjectId) && a.studentId === s.id && a.score != null;
    });
    const avg = ats.length ? Math.round(ats.reduce((sum, a) => sum + (a.score ?? 0), 0) / ats.length) : 0;
    const weak = [...new Set(prog.flatMap((p) => p.weakTopics))];
    const risk = avg < 50 || completion < 50;
    const dept = data.departments.find((d) => d.id === s.departmentId);
    // pick faculty contributing to lowest subject (heuristic: any enrolled scoped subject's faculty)
    const subjOfStu = data.subjects.find((sub) => s.enrolledSubjectIds.includes(sub.id) && subIds.has(sub.id));
    const facName = subjectTeacherNames(data, subjOfStu?.id);
    return { s, completion, avg, weak, risk, deptName: dept?.name ?? "—", facName };
  }).filter((r) => r.risk).sort((a, b) => a.avg - b.avg), [students, data, subIds]);

  const agg = useMemo(() => {
    const deptCount = new Map<string, number>();
    const facCount = new Map<string, number>();
    for (const r of rows) {
      deptCount.set(r.deptName, (deptCount.get(r.deptName) ?? 0) + 1);
      facCount.set(r.facName, (facCount.get(r.facName) ?? 0) + 1);
    }
    const top = [...deptCount.entries()].sort((a, b) => b[1] - a[1])[0];
    return { depts: deptCount.size, faculty: facCount.size, top };
  }, [rows]);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="At-Risk Students" subtitle={`${rows.length} students need attention`} />

      {isDean && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/30 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Institute scope
            </span>
            <DeanScopeFilters scope={scope} setScope={setScope} />
          </div>
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{rows.length}</span> at-risk across
            {" "}<span className="font-medium text-foreground">{agg.depts}</span> departments ·
            {" "}<span className="font-medium text-foreground">{agg.faculty}</span> faculty
            {agg.top && (
              <> · top: <span className="font-medium text-foreground">{agg.top[0]}</span> ({agg.top[1]})</>
            )}
          </div>
        </div>
      )}

      <SectionCard title="Watchlist">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                {isDean && <TableHead>Department</TableHead>}
                {isDean && <TableHead>Faculty</TableHead>}
                <TableHead>Section</TableHead>
                <TableHead className="text-right">Avg Score</TableHead>
                <TableHead className="text-right">Completion</TableHead>
                <TableHead>Weak topics</TableHead>
                <TableHead>Severity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ s, completion, avg, weak, deptName, facName }) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  {isDean && <TableCell className="text-muted-foreground">{deptName}</TableCell>}
                  {isDean && <TableCell className="text-muted-foreground">{facName}</TableCell>}
                  <TableCell>{data.sections.find((sec) => sec.id === s.sectionId)?.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{avg}%</TableCell>
                  <TableCell className="text-right tabular-nums">{completion}%</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{weak.join(", ") || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={avg < 40 ? "destructive" : "secondary"}>
                      {avg < 40 ? "High" : "Medium"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
