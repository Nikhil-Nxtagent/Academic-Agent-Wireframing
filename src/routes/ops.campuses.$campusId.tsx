import { INACTIVE_TAG as __OFF } from "@/data/mockStore";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { Building2, MapPin, Mail, Pencil } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ops/ops-ui";
import { NewCampusDialog } from "@/components/ops/NewCampusDialog";
import { useStore } from "@/data/mockStore";

export const Route = createFileRoute("/ops/campuses/$campusId")({
  head: () => ({
    meta: [
      { title: "Campus — Operations Admin" },
      { name: "description", content: "Institutes, departments and students on this campus." },
      { property: "og:title", content: "Campus — Operations Admin" },
      { property: "og:description", content: "Institutes and departments on this campus." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CampusDetailPage,
});

function CampusDetailPage() {
  const { campusId } = useParams({ from: "/ops/campuses/$campusId" });
  const { data, institution } = useStore();
  const [editing, setEditing] = useState(false);
  const campus = data.campuses.find((c) => c.id === campusId);

  if (!campus) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8">
        <EmptyState
          title="Campus not found"
          hint="It may have been deleted, or it belongs to another partner university."
          action={<Link to="/ops/campuses"><Button variant="outline">Back to campuses</Button></Link>}
        />
      </div>
    );
  }

  const schools = data.schools.filter((s) => s.campusId === campus.id);
  const schoolIds = new Set(schools.map((s) => s.id));
  const departments = data.departments.filter((d) => schoolIds.has(d.schoolId));
  const deptIds = new Set(departments.map((d) => d.id));
  const students = data.students.filter((s) => deptIds.has(s.departmentId));
  const subjects = data.subjects.filter((s) => deptIds.has(s.departmentId));

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title={campus.name}
        subtitle={`${institution.name} · ${campus.code}`}
        action={
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="mr-2 h-4 w-4" /> Edit campus
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Campus details" icon={<MapPin className="h-4 w-4" />}>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Code</dt>
              <dd className="mt-1 font-medium">{campus.code}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">City</dt>
              <dd className="mt-1 font-medium">{campus.city || "—"}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Contact</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-medium">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                {campus.contactEmail || "—"}
              </dd>
            </div>
          </dl>
          <div className="mt-4 grid grid-cols-4 gap-3 text-center">
            {[
              ["Institutes", schools.length],
              ["Departments", departments.length],
              ["Subjects", subjects.length],
              ["Students", students.length],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-lg border p-3">
                <div className="text-lg font-semibold">{value as number}</div>
                <div className="text-xs text-muted-foreground">{label as string}</div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Institutes on this campus" icon={<Building2 className="h-4 w-4" />}>
          <div className="flex flex-col gap-2">
            {schools.map((s) => (
              <Link
                key={s.id}
                to="/ops/institutes/$instituteId"
                params={{ instituteId: s.id }}
                className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-muted/50"
              >
                <span className="font-medium">{s.name}</span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  {s.code && <Badge variant="secondary" className={s.active === false ? __OFF : ""}>{s.code}</Badge>}
                  {data.departments.filter((d) => d.schoolId === s.id).length} departments
                </span>
              </Link>
            ))}
            {schools.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No institutes yet.{" "}
                <Link to="/ops/institutes" className="text-accent-purple">Add one</Link>.
              </p>
            )}
          </div>
        </SectionCard>
      </div>

      <NewCampusDialog open={editing} onOpenChange={setEditing} campus={campus} />
    </div>
  );
}
