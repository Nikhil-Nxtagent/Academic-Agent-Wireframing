import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useStore, subjectTeacherNames } from "@/data/mockStore";
import {
  DeanScopeFilters, useDeanScopeState, scopedSubjectIds,
} from "@/components/admin/DeanScopeFilters";

export const Route = createFileRoute("/admin/analytics/assessments")({
  head: () => ({ meta: [{ title: "Assessment Analytics" }] }),
  component: AssessmentAnalytics,
});

function AssessmentAnalytics() {
  const { data, currentUser } = useStore();
  const { scope, setScope } = useDeanScopeState();
  const isDean = currentUser.role === "dean";

  const subIds = useMemo(
    () => isDean
      ? new Set(scopedSubjectIds(currentUser, data, scope))
      : new Set(data.subjects.map((s) => s.id)),
    [isDean, currentUser, data, scope],
  );

  const items = useMemo(() => data.assessments
    .filter((a) => subIds.has(a.subjectId))
    .map((a) => {
      const atts = data.attempts.filter((x) => x.assessmentId === a.id && x.score != null);
      const enrolled = data.students.filter((s) => s.enrolledSubjectIds.includes(a.subjectId)).length;
      const avg = atts.length ? Math.round(atts.reduce((s, x) => s + (x.score ?? 0), 0) / atts.length) : 0;
      const participation = enrolled ? Math.round((atts.length / enrolled) * 100) : 0;
      const sub = data.subjects.find((s) => s.id === a.subjectId);
      const dept = data.departments.find((d) => d.id === sub?.departmentId);
      const facName = subjectTeacherNames(data, sub?.id);
      return { a, sub, dept, facName, count: atts.length, avg, enrolled, participation };
    })
    .sort((x, y) => (x.a.dueDate < y.a.dueDate ? 1 : -1)), [data, subIds]);

  const summary = useMemo(() => {
    const published = items.filter((i) => i.a.status === "published").length;
    const draft = items.filter((i) => i.a.status === "draft").length;
    const partLog = items.filter((i) => i.enrolled > 0);
    const avgPart = partLog.length
      ? Math.round(partLog.reduce((s, i) => s + i.participation, 0) / partLog.length) : 0;
    const scored = items.filter((i) => i.count > 0);
    const avgScore = scored.length
      ? Math.round(scored.reduce((s, i) => s + i.avg, 0) / scored.length) : 0;
    const lowest = [...scored].sort((a, b) => a.avg - b.avg)[0];
    return { published, draft, avgPart, avgScore, lowest };
  }, [items]);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Assessments" subtitle="Performance and participation per assessment" />

      {isDean && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/30 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Institute scope
            </span>
            <DeanScopeFilters scope={scope} setScope={setScope} />
          </div>
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{items.length}</span> assessments in scope
          </div>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Tile label="Published" value={summary.published} />
        <Tile label="Draft" value={summary.draft} />
        <Tile label="Avg participation" value={`${summary.avgPart}%`} />
        <Tile label="Avg score" value={`${summary.avgScore}%`} />
        <Tile label="Lowest" value={summary.lowest ? `${summary.lowest.avg}%` : "—"}
          sub={summary.lowest?.a.title} />
      </div>

      <SectionCard title={`${items.length} assessments`}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assessment</TableHead>
                <TableHead>Subject</TableHead>
                {isDean && <TableHead>Department</TableHead>}
                {isDean && <TableHead>Faculty</TableHead>}
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Attempts</TableHead>
                <TableHead className="text-right">Participation</TableHead>
                <TableHead className="text-right">Avg</TableHead>
                <TableHead>Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map(({ a, sub, dept, facName, count, avg, participation }) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.title}</TableCell>
                  <TableCell>
                    <div className="font-medium">{sub?.name}</div>
                    <div className="text-xs text-muted-foreground">{sub?.code}</div>
                  </TableCell>
                  {isDean && <TableCell className="text-muted-foreground">{dept?.name ?? "—"}</TableCell>}
                  {isDean && <TableCell className="text-muted-foreground">{facName}</TableCell>}
                  <TableCell className="capitalize">{a.type}</TableCell>
                  <TableCell>
                    <Badge variant={a.status === "published" ? "default" : "secondary"}>{a.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{count}</TableCell>
                  <TableCell className="text-right tabular-nums">{participation}%</TableCell>
                  <TableCell className="text-right tabular-nums">{count ? `${avg}%` : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(a.dueDate).toLocaleDateString()}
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

function Tile({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-3">
      <div className="text-xl font-bold tabular-nums">{value}</div>
      <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      {sub && <div className="mt-0.5 truncate text-[10px] text-muted-foreground" title={sub}>{sub}</div>}
    </div>
  );
}
