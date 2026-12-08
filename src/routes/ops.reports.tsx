import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { PageHeader, SectionCard, Kpi } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/data/mockStore";

export const Route = createFileRoute("/ops/reports")({
  head: () => ({
    meta: [
      { title: "Operational Reports — Operations Admin" },
      { name: "description", content: "Entity counts, assignment coverage and gaps that would break the student experience." },
      { property: "og:title", content: "Operational Reports — Operations Admin" },
      { property: "og:description", content: "Coverage checks across the institution setup." },
    ],
  }),
  component: OpsReportsPage,
});

function OpsReportsPage() {
  const { data } = useStore();

  const subjectsNoFaculty = data.subjects.filter((s) => (s.facultyIds?.length ?? 0) === 0);
  const batchSubjectPairsNoTeacher = data.batches.flatMap((b) =>
    b.subjectIds
      .filter((sid) => {
        const t = data.subjectBatchTeaching.find((x) => x.subjectId === sid && x.batchId === b.id);
        return !t || t.facultyIds.length === 0;
      })
      .map((sid) => {
        const subject = data.subjects.find((s) => s.id === sid);
        return `${subject?.code ?? sid} — ${b.name}`;
      }),
  );
  const batchesNoStudents = data.batches.filter((b) => b.studentIds.length === 0);
  const chaptersNoTopics = data.chapters.filter((c) => !data.topics.some((t) => t.chapterId === c.id));
  const topicsNoMaterial = data.topics.filter(
    (t) => !data.contentMaterials.some((m) => m.topicId === t.id),
  );
  const studentsNoBatch = data.students.filter(
    (s) => !data.batches.some((b) => b.studentIds.includes(s.id)),
  );
  const subjectsNoContent = data.subjects.filter((s) => !data.chapters.some((c) => c.subjectId === s.id));

  const gaps = [
    { label: "Subjects with no teachers", items: subjectsNoFaculty.map((s) => `${s.code} ${s.name}`) },
    { label: "Batches with no teacher for a subject", items: batchSubjectPairsNoTeacher },
    { label: "Subjects with no chapters", items: subjectsNoContent.map((s) => `${s.code} ${s.name}`) },
    { label: "Chapters with no topics", items: chaptersNoTopics.map((c) => c.name) },
    { label: "Topics with no material", items: topicsNoMaterial.map((t) => t.name) },
    { label: "Batches with no students", items: batchesNoStudents.map((b) => b.name) },
    { label: "Students not in a batch", items: studentsNoBatch.map((s) => s.name) },
  ];

  const totalGaps = gaps.reduce((n, g) => n + g.items.length, 0);

  // The chain a student needs end to end: structure → content → cohort → publish.
  const linkedSubjects = data.subjectMeta.filter((m) => m.academicSubjectId);
  const chain: { label: string; ok: boolean; detail: string; to: string }[] = [
    { label: "Institutes & departments", ok: data.schools.length > 0 && data.departments.length > 0,
      detail: `${data.schools.length} institutes · ${data.departments.length} departments`, to: "/ops/institutes" },
    { label: "Programs mapped", ok: data.programs.length > 0,
      detail: `${data.programs.length} programs`, to: "/ops/programs" },
    { label: "Subjects with a teacher", ok: data.subjects.length > 0 && subjectsNoFaculty.length === 0,
      detail: `${data.subjects.length - subjectsNoFaculty.length}/${data.subjects.length} staffed`, to: "/ops/assignments" },
    { label: "Content authored", ok: data.chapters.length > 0 && data.topics.length > 0,
      detail: `${data.chapters.length} chapters · ${data.topics.length} topics`, to: "/ops/subjects" },
    { label: "Batches enrolled into subjects", ok: data.batches.some((b) => b.subjectIds.length > 0),
      detail: `${data.batches.filter((b) => b.subjectIds.length > 0).length}/${data.batches.length} batches`, to: "/ops/batches" },
    { label: "Published to the Academic Agent", ok: linkedSubjects.length > 0,
      detail: `${linkedSubjects.length} subjects live for students`, to: "/ops/subjects" },
  ];
  const chainReady = chain.filter((c) => c.ok).length;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Operational Reports" subtitle="Entity counts, assignment coverage and operational health" />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Open gaps" value={totalGaps} accent={totalGaps > 0 ? "coral" : "green"} />
        <Kpi label="Subjects" value={data.subjects.length} accent="purple" />
        <Kpi label="Materials published" value={data.contentMaterials.filter((m) => m.published).length} accent="green" />
        <Kpi label="Students enrolled" value={data.students.length} accent="indigo" />
      </div>

      <div className="mt-6">
        <SectionCard
          title="Academic Agent readiness"
          icon={chainReady === chain.length ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          iconTone={chainReady === chain.length ? "green" : "coral"}
          action={<Badge variant="secondary">{chainReady}/{chain.length} ready</Badge>}
        >
          <ul className="divide-y">
            {chain.map((c) => (
              <li key={c.label} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  {c.ok
                    ? <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    : <AlertTriangle className="h-4 w-4 text-destructive" />}
                  <span className="font-medium">{c.label}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{c.detail}</span>
                  <Link to={c.to} className="text-xs font-medium text-accent-purple">Open</Link>
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>


      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {gaps.map((g) => (
          <SectionCard
            key={g.label}
            title={g.label}
            icon={g.items.length ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            iconTone={g.items.length ? "coral" : "green"}
            action={<Badge variant={g.items.length ? "destructive" : "secondary"}>{g.items.length}</Badge>}
          >
            {g.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">All good — nothing to fix here.</p>
            ) : (
              <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
                {g.items.slice(0, 40).map((i, idx) => <li key={`${i}-${idx}`} className="truncate">{i}</li>)}
                {g.items.length > 40 && (
                  <li className="text-xs text-muted-foreground">+{g.items.length - 40} more</li>
                )}
              </ul>
            )}
          </SectionCard>
        ))}
      </div>

      <p className="mt-6 text-sm text-muted-foreground">
        Fix content gaps from the{" "}
        <Link to="/ops/subjects" className="font-medium text-accent-purple">Subjects</Link>{" "}
        screen and roster gaps from{" "}
        <Link to="/ops/batches" className="font-medium text-accent-purple">Batches</Link>.
      </p>
    </div>
  );
}
