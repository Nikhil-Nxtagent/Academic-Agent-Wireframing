import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, Users, BookOpen, Layers, GraduationCap, FileStack } from "lucide-react";
import { PageHeader, Kpi, SectionCard } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/data/mockStore";

export const Route = createFileRoute("/ops/")({
  head: () => ({
    meta: [
      { title: "Operations Dashboard — Operations Admin" },
      { name: "description", content: "Institution-wide management overview of institutes, departments, faculty, subjects, batches and students." },
      { property: "og:title", content: "Operations Dashboard" },
      { property: "og:description", content: "Institution-wide management overview." },
    ],
  }),
  component: OpsDashboard,
});

function OpsDashboard() {
  const { data } = useStore();
  const faculty = data.users.filter((u) => u.role === "faculty");
  const materialsCount = data.contentMaterials.length;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader title="Operations Dashboard" subtitle="Institution-wide management overview" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Kpi label="Institutes" value={data.schools.length} accent="indigo" icon={<Building2 className="h-5 w-5" />} />
        <Kpi label="Departments" value={data.departments.length} accent="purple" icon={<Layers className="h-5 w-5" />} />
        <Kpi label="Faculty" value={faculty.length} accent="green" icon={<GraduationCap className="h-5 w-5" />} />
        <Kpi label="Subjects" value={data.subjects.length} accent="yellow" icon={<BookOpen className="h-5 w-5" />} />
        <Kpi label="Batches" value={data.batches.length} accent="coral" icon={<Users className="h-5 w-5" />} />
        <Kpi label="Students" value={data.students.length} accent="indigo" icon={<Users className="h-5 w-5" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Academic content" icon={<FileStack className="h-4 w-4" />}>
          <div className="grid grid-cols-3 gap-3 text-center">
            <Stat label="Chapters" value={data.chapters.length} />
            <Stat label="Topics" value={data.topics.length} />
            <Stat label="Materials" value={materialsCount} />
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Chapters, topics and materials authored here power the student Academic Agent.
          </p>
          <Link to="/ops/subjects" className="mt-3 inline-block text-sm font-medium text-accent-purple">
            Manage subject content →
          </Link>
        </SectionCard>

        <SectionCard title="Recent activity" icon={<Layers className="h-4 w-4" />} iconTone="purple">
          <ul className="divide-y">
            {data.auditLog.slice(0, 6).map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="truncate">{a.detail}</span>
                <Badge variant="secondary" className="shrink-0 capitalize">{a.action}</Badge>
              </li>
            ))}
          </ul>
          <Link to="/ops/audit" className="mt-3 inline-block text-sm font-medium text-accent-purple">
            View full audit log →
          </Link>
        </SectionCard>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-muted/30 p-4">
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
