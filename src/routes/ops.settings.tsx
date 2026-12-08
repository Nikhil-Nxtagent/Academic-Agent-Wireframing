import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ops/ops-ui";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { SemesterSelector } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { campusTerm, currentTermIdFor, termLabel, useStore } from "@/data/mockStore";

export const Route = createFileRoute("/ops/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Operations Admin" },
      { name: "description", content: "Operations account details, active academic term and portal preferences." },
      { property: "og:title", content: "Settings — Operations Admin" },
      { property: "og:description", content: "Manage the operations account and academic term." },
    ],
  }),
  component: OpsSettingsPage,
});

function OpsSettingsPage() {
  const { data, campuses, activeCampusId, currentSemesterId, resetDemoData } = useStore();
  const [resetting, setResetting] = useState(false);
  const row = activeCampusId ? campusTerm(data, activeCampusId, currentSemesterId) : undefined;

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <PageHeader title="Settings" subtitle="Manage your account and preferences" />

      <div className="space-y-4">
        <SectionCard title="Account">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <dt className="text-muted-foreground">Name</dt>
            <dd>Operations Admin</dd>
            <dt className="text-muted-foreground">Role</dt>
            <dd><Badge variant="secondary">Operations Administrator</Badge></dd>
            <dt className="text-muted-foreground">Scope</dt>
            <dd>All institutes and departments</dd>
          </dl>
        </SectionCard>

        <SectionCard title="Active academic term">
          {activeCampusId ? (
            <div className="flex flex-wrap items-center gap-3">
              <SemesterSelector />
              <span className="text-sm text-muted-foreground">
                {row ? `${row.startDate} → ${row.endDate}` : "Dates not set for this campus"}
              </span>
            </div>
          ) : (
            <div className="grid gap-2">
              {campuses.map((c) => {
                const activeId = currentTermIdFor(data, c.id);
                const dates = activeId ? campusTerm(data, c.id, activeId) : undefined;
                return (
                  <div key={c.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="min-w-[180px] font-medium">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{c.code}</span>
                    {activeId ? (
                      <>
                        <Badge variant="secondary">{termLabel(data, activeId)}</Badge>
                        <span className="text-muted-foreground">
                          {dates?.startDate} → {dates?.endDate}
                        </span>
                      </>
                    ) : (
                      <span className="text-accent-coral">No active term yet</span>
                    )}
                  </div>
                );
              })}
              {campuses.length === 0 && (
                <p className="text-sm text-muted-foreground">Add a campus to set its academic term.</p>
              )}
            </div>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            Terms are shared across the university; each campus keeps its own dates and active term on the{" "}
            <Link to="/ops/calendar" className="underline">
              Academic calendar
            </Link>
            .
          </p>
        </SectionCard>

        <SectionCard title="Data">
          <p className="text-sm text-muted-foreground">
            Changes made in this portal update the Faculty, HoD and Dean portals and the student Academic Agent,
            and are saved in this browser so they survive a reload.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted-foreground">Institutes</dt><dd>{data.schools.length}</dd>
            <dt className="text-muted-foreground">Departments</dt><dd>{data.departments.length}</dd>
            <dt className="text-muted-foreground">Subjects</dt><dd>{data.subjects.length}</dd>
            <dt className="text-muted-foreground">Students</dt><dd>{data.students.length}</dd>
          </dl>
          <div className="mt-4">
            <Button variant="outline" className="gap-2" onClick={() => setResetting(true)}>
              <RotateCcw className="h-4 w-4" /> Reset to demo data
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              Discards everything saved in this browser and reloads the bundled demo university.
              New features normally arrive on their own — use this only if the data saved in this
              browser still looks wrong after an update.
            </p>
          </div>
        </SectionCard>

        <ConfirmDelete
          open={resetting}
          onOpenChange={setResetting}
          entity="local data"
          name="this browser's saved setup"
          dependents={["every institute, department, subject, batch and student you created here"]}
          onConfirm={() => {
            resetDemoData();
            setResetting(false);
          }}
        />
      </div>
    </div>
  );
}
