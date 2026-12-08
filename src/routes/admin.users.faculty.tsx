import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, SectionCard } from "@/components/admin/common";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useStore, visibleDepartmentIds } from "@/data/mockStore";
import { Mail, GraduationCap, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/users/faculty")({
  head: () => ({ meta: [{ title: "Faculty" }] }),
  component: FacultyPage,
});

function avgOf(nums: number[]) {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((s, n) => s + n, 0) / nums.length);
}

function scoreAccent(v: number) {
  if (v >= 75) return "text-accent-green";
  if (v >= 60) return "text-accent-indigo";
  if (v >= 40) return "text-accent-yellow";
  return "text-accent-coral";
}

function FacultyPage() {
  const { data, currentUser, currentSemesterId } = useStore();
  if (currentUser.role === "faculty") {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8">
        <PageHeader title="Faculty" />
        <SectionCard title="Restricted">
          <p className="text-sm text-muted-foreground">Only HoDs and the Dean can view faculty rosters.</p>
        </SectionCard>
      </div>
    );
  }

  const depIds = new Set(visibleDepartmentIds(currentUser, data));
  const faculty = data.users.filter(
    (u) => u.role === "faculty" && (u.assignments.departmentIds ?? []).some((d) => depIds.has(d)),
  );

  // HoD: rich card grid; Dean: keep existing table view
  if (currentUser.role !== "hod") {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8">
        <PageHeader title="Faculty" subtitle={`${faculty.length} faculty in your scope`} />
        <SectionCard title="Roster">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Departments</TableHead>
                <TableHead className="text-right">Subjects</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {faculty.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="font-medium">{f.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{f.email}</TableCell>
                  <TableCell className="space-x-1">
                    {(f.assignments.departmentIds ?? []).map((id) => (
                      <Badge key={id} variant="secondary">
                        {data.departments.find((d) => d.id === id)?.name}
                      </Badge>
                    ))}
                  </TableCell>
                  <TableCell className="text-right">{(f.assignments.subjectIds ?? []).length}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>
      </div>
    );
  }

  // HoD card grid with performance metrics per faculty
  const cards = faculty.map((f) => {
    const subjectIds = f.assignments.subjectIds ?? [];
    const subjects = data.subjects.filter((s) => subjectIds.includes(s.id));
    const subSet = new Set(subjectIds);
    const students = data.students.filter((s) => s.enrolledSubjectIds.some((id) => subSet.has(id)));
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
    const avgScore = avgOf(atts.map((a) => a.score as number));
    const practice = avgOf(prog.map((p) => p.completion));
    const atRisk = students.filter((s) => {
      const sp = prog.filter((p) => p.studentId === s.id);
      if (!sp.length) return false;
      return avgOf(sp.map((p) => p.completion)) < 50;
    }).length;
    return { f, subjects, students: students.length, avgScore, practice, atRisk };
  }).sort((a, b) => b.avgScore - a.avgScore);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Faculty"
        subtitle={`${faculty.length} faculty in your department${depIds.size === 1 ? "" : "s"}`}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ f, subjects, students, avgScore, practice, atRisk }) => (
          <Card key={f.id} className="group transition-all hover:-translate-y-0.5 hover:border-accent-purple/50 hover:shadow-md">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-purple-soft text-accent-purple font-semibold">
                  {f.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-semibold leading-snug">{f.name}</div>
                  <div className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                    <Mail className="h-3 w-3" />
                    <span className="truncate">{f.email}</span>
                  </div>
                </div>
                {atRisk > 0 && (
                  <Badge variant="secondary" className="bg-accent-coral-soft text-accent-coral hover:bg-accent-coral-soft">
                    {atRisk} at-risk
                  </Badge>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-1">
                {subjects.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium"
                    title={s.name}
                  >
                    {s.code}
                  </span>
                ))}
                {subjects.length === 0 && (
                  <span className="text-xs text-muted-foreground">No subjects assigned</span>
                )}
              </div>

              <div className="mt-4 flex items-stretch rounded-lg border bg-background/40">
                <div className="flex-1 px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Avg score</div>
                  <div className={cn("mt-0.5 text-lg font-semibold tabular-nums", scoreAccent(avgScore))}>
                    {avgScore}%
                  </div>
                </div>
                <div className="w-px bg-border" />
                <div className="flex-1 px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Practice</div>
                  <div className={cn("mt-0.5 text-lg font-semibold tabular-nums", scoreAccent(practice))}>
                    {practice}%
                  </div>
                </div>
                <div className="w-px bg-border" />
                <div className="flex-1 px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Students</div>
                  <div className="mt-0.5 flex items-center gap-1 text-lg font-semibold tabular-nums">
                    <GraduationCap className="h-4 w-4 text-muted-foreground" />
                    {students}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <Link to="/admin" search={{ faculty: f.id }}>
                  <Button variant="ghost" size="sm" className="w-full justify-between">
                    Open in dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
