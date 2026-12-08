import { Link } from "@tanstack/react-router";
import { CheckCircle2, Circle, Rocket, Upload, Link2, BarChart3 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useStore, schoolDeanIds } from "@/data/mockStore";

type Step = {
  label: string;
  done: boolean;
  detail: string;
  why: string;
  to: string;
  importTo?: string;
};

export function SetupChecklist() {
  const { data, institution } = useStore();
  const linkedSubjects = data.subjectMeta.filter((m) => m.academicSubjectId);
  const deans = data.schools.filter((s) => schoolDeanIds(s).length > 0).length;
  const hods = data.departments.filter((d) => d.hodId).length;
  const batchesWithStudents = data.batches.filter((b) => b.studentIds.length > 0).length;
  const subjectsWithTeam = data.subjects.filter(
    (s) => (s.facultyIds?.length ?? 0) > 0 || !!s.facultyId,
  ).length;

  const steps: Step[] = [
    {
      label: "Academic calendar",
      done: data.semesters.some((s) => s.isCurrent),
      detail: `${data.semesters.length} terms · ${data.semesters.some((s) => s.isCurrent) ? "active term set" : "no active term"}`,
      why: "The active term drives filters, scheduling and reporting windows.",
      to: "/ops/calendar",
    },
    {
      label: "Campuses",
      done: data.campuses.length > 0,
      detail: `${data.campuses.length} ${data.campuses.length === 1 ? "campus" : "campuses"}`,
      why: "Every institute belongs to a campus, and campus codes extend the partner code.",
      to: "/ops/campuses",
      importTo: "/ops/campuses/import",
    },
    {
      label: "Institutes",
      done: data.schools.length > 0,
      detail: `${data.schools.length} institutes · ${deans} with a dean`,
      why: "Institutes scope the Dean portal and own the departments below them.",
      to: "/ops/institutes",
      importTo: "/ops/institutes/import",
    },
    {
      label: "Programs",
      done: data.programs.length > 0,
      detail: `${data.programs.length} degree programs`,
      why: "Programs describe the degree a batch is working towards.",
      to: "/ops/programs",
      importTo: "/ops/programs/import",
    },
    {
      label: "Departments",
      done: data.departments.length > 0,
      detail: `${data.departments.length} departments · ${hods} with an HoD`,
      why: "Subjects, batches and staff all hang off a department.",
      to: "/ops/departments",
      importTo: "/ops/departments/import",
    },
    {
      label: "Subjects",
      done: data.subjects.length > 0,
      detail: `${data.subjects.length} subjects · credits, type, outcomes and Bloom targets`,
      why: "The subject is the unit students actually study.",
      to: "/ops/subjects",
      importTo: "/ops/subjects/import",
    },
    {
      label: "Chapters, topics & materials",
      done: data.chapters.length > 0 && data.topics.length > 0,
      detail: `${data.chapters.length} chapters · ${data.topics.length} topics · ${data.contentMaterials.length} materials`,
      why: "This is the content students read, watch and work through.",
      to: "/ops/subjects",
    },
    {
      label: "Flashcards, practice & assessments",
      done:
        data.flashcards.length > 0 || data.opsPracticeSets.length > 0 || data.opsAssessments.length > 0,
      detail: `${data.flashcards.length} flashcards · ${data.opsPracticeSets.length} practice sets · ${data.opsAssessments.length} assessments (incl. Viva Voce)`,
      why: "Adaptive practice and assessments produce the results and next-step plans.",
      to: "/ops/subjects",
    },
    {
      label: "Batches",
      done: data.batches.length > 0,
      detail: `${data.batches.length} batches · type and content release per batch`,
      why: "Batches decide which students get which subjects, and when content opens.",
      to: "/ops/batches",
      importTo: "/ops/batches/import",
    },
    {
      label: "Faculty & staff",
      done: data.users.length > 0,
      detail: `${data.users.length} staff across faculty, HoD and dean portals`,
      why: "Staff can belong to several institutes and departments; their scope follows those.",
      to: "/ops/faculty",
      importTo: "/ops/faculty/import",
    },
    {
      label: "Assignments",
      done: subjectsWithTeam > 0,
      detail: `${subjectsWithTeam} of ${data.subjects.length} subjects have a teaching team`,
      why: "Teaching teams and per-batch teachers drive the Faculty portal and every teacher column.",
      to: "/ops/assignments",
      importTo: "/ops/assignments/import",
    },
    {
      label: "Students",
      done: data.students.length > 0,
      detail: `${data.students.length} students · ${batchesWithStudents} batches have students`,
      why: "A student can belong to several batches and gets the combined subjects.",
      to: "/ops/students",
      importTo: "/ops/students/import",
    },
    {
      label: "AI Tutor",
      done: data.tutorConfigs.length > 0,
      detail: `${data.tutorConfigs.length} tutor configurations saved`,
      why: "Controls how the student-facing AI Tutor behaves and what it may answer.",
      to: "/ops/tutor",
    },
    {
      label: "Academic Agent linkage",
      done: linkedSubjects.length > 0,
      detail: `${linkedSubjects.length} subjects published to the student experience`,
      why: "Until a subject is linked, students will not see it however complete it is.",
      to: "/ops/subjects",
    },
  ];

  const done = steps.filter((s) => s.done).length;
  const pct = Math.round((done / steps.length) * 100);

  return (
    <div>
      <Card className="mb-6 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Rocket className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="font-medium">Onboarding progress</span>
              <span className="text-sm text-muted-foreground">
                {done} of {steps.length} complete
              </span>
            </div>
            <Progress value={pct} className="mt-2 h-2" />
          </div>
          <Badge variant={pct === 100 ? "default" : "secondary"}>{pct}%</Badge>
        </div>
      </Card>

      <div className="mb-6 flex flex-wrap gap-2">
        <Button asChild variant="outline" className="gap-2">
          <Link to="/ops/setup/import"><Upload className="h-4 w-4" /> Bulk import structure</Link>
        </Button>
        <Button asChild variant="outline" className="gap-2">
          <Link to="/ops/students/import"><Upload className="h-4 w-4" /> Bulk import students</Link>
        </Button>
        <Button asChild variant="outline" className="gap-2">
          <Link to="/ops/assignments"><Link2 className="h-4 w-4" /> Assign faculty & leadership</Link>
        </Button>
        <Button asChild variant="outline" className="gap-2">
          <Link to="/ops/reports"><BarChart3 className="h-4 w-4" /> Check readiness</Link>
        </Button>
      </div>

      <div className="grid gap-3">
        {steps.map((s, i) => (
          <Card key={s.label} className="flex flex-wrap items-center gap-3 p-4">
            {s.done ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
            ) : (
              <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />
            )}
            <div className="min-w-[14rem] flex-1">
              <div className="font-medium">
                <span className="mr-2 text-xs text-muted-foreground">Step {i + 1}</span>
                {s.label}
              </div>
              <div className="text-sm text-muted-foreground">{s.detail}</div>
              <div className="mt-0.5 text-xs text-muted-foreground/80">{s.why}</div>
            </div>
            <div className="flex items-center gap-2">
              {s.importTo && (
                <Button asChild variant="ghost" size="sm" className="gap-1.5">
                  <Link to={s.importTo}><Upload className="h-3.5 w-3.5" /> Bulk import</Link>
                </Button>
              )}
              <Button asChild variant={s.done ? "ghost" : "outline"} size="sm">
                <Link to={s.to}>{s.done ? "Review" : "Set up"}</Link>
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
