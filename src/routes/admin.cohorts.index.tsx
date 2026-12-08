import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Users, Layers, BookOpen } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/data/mockStore";
import { CreateCohortDialog } from "@/components/admin/CreateCohortDialog";

export const Route = createFileRoute("/admin/cohorts/")({
  head: () => ({ meta: [{ title: "Cohorts — Faculty" }] }),
  component: CohortsPage,
});

function CohortsPage() {
  const { data, currentUser } = useStore();
  const [open, setOpen] = useState(false);

  const myCohorts = useMemo(
    () => data.cohorts.filter((c) => c.facultyId === currentUser.id),
    [data.cohorts, currentUser.id],
  );
  const defaults = myCohorts.filter((c) => c.kind !== "custom");
  const customs = myCohorts.filter((c) => c.kind === "custom");

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Cohorts"
        subtitle="Group students to plan targeted actions and share curated materials."
        action={
          <Button onClick={() => setOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            New cohort
          </Button>
        }
      />

      <Section title="Default cohorts" hint="Auto-generated for the sections and subjects you teach.">
        <Grid>
          {defaults.map((c) => (
            <CohortCard key={c.id} cohort={c} />
          ))}
          {defaults.length === 0 && <EmptyHint text="No default cohorts yet." />}
        </Grid>
      </Section>

      <Section title="Your cohorts" hint="Custom cohorts you've created.">
        <Grid>
          {customs.map((c) => (
            <CohortCard key={c.id} cohort={c} />
          ))}
          {customs.length === 0 && (
            <EmptyHint text="No custom cohorts yet. Click 'New cohort' or create one from selected students on the Student Details page." />
          )}
        </Grid>
      </Section>

      <CreateCohortDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <div className="mb-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

function EmptyHint({ text }: { text: string }) {
  return (
    <Card className="col-span-full border-dashed">
      <CardContent className="py-8 text-center text-sm text-muted-foreground">{text}</CardContent>
    </Card>
  );
}

function CohortCard({ cohort }: { cohort: ReturnType<typeof useStore>["data"]["cohorts"][number] }) {
  const { data } = useStore();
  const assignmentCount = data.cohortAssignments.filter((a) => a.cohortId === cohort.id).length;
  const actionCount = data.cohortActions.filter((a) => a.cohortId === cohort.id).length;
  const Icon =
    cohort.kind === "section" ? Layers : cohort.kind === "subject" ? BookOpen : Users;
  const kindLabel = cohort.kind === "custom" ? "Custom" : cohort.kind === "section" ? "Section" : "Subject";

  return (
    <Link
      to="/admin/cohorts/$cohortId"
      params={{ cohortId: cohort.id }}
      className="block"
    >
      <Card className="h-full transition-shadow hover:shadow-md">
        <CardContent className="p-5">
          <div className="mb-3 flex items-start justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-purple-soft text-accent-purple">
              <Icon className="h-5 w-5" />
            </div>
            <Badge variant="secondary" className="text-[10px] uppercase tracking-wider">
              {kindLabel}
            </Badge>
          </div>
          <h3 className="font-semibold leading-tight">{cohort.name}</h3>
          {cohort.description && (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{cohort.description}</p>
          )}
          <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
            <span><strong className="text-foreground">{cohort.studentIds.length}</strong> students</span>
            <span><strong className="text-foreground">{actionCount}</strong> actions</span>
            <span><strong className="text-foreground">{assignmentCount}</strong> materials</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
