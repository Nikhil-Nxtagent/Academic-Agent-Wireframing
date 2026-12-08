import { INACTIVE_TAG as __OFF } from "@/data/mockStore";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Building, Building2, CalendarDays, CheckCircle2, ChevronRight, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EntityDialog, NewButton, EmptyRow } from "@/components/ops/ops-ui";
import { DeleteRecordButton } from "@/components/ops/DeleteRecordButton";
import { BulkImportActions } from "@/components/ops/import/BulkImportButton";
import { campusTerm, useStore, type Campus, type School, type Semester } from "@/data/mockStore";

export const Route = createFileRoute("/ops/calendar")({
  head: () => ({
    meta: [
      { title: "Academic calendar — Operations Admin" },
      { name: "description", content: "Define terms once for the university and give every campus its own start and end dates and active term." },
      { property: "og:title", content: "Academic calendar — Operations Admin" },
      { property: "og:description", content: "Shared terms with per-campus dates and active term." },
    ],
  }),
  component: CalendarPage,
});

const fields = [
  { key: "label", label: "Term label", type: "text" as const, placeholder: "Semester 5" },
  { key: "code", label: "Term code", type: "text" as const, placeholder: "SEM5" },
];

const dateFields = [
  { key: "startDate", label: "Start date (YYYY-MM-DD)", type: "text" as const, placeholder: "2026-07-01" },
  { key: "endDate", label: "End date (YYYY-MM-DD)", type: "text" as const, placeholder: "2026-12-15" },
];

function TreeBranch({
  icon: Icon,
  tone,
  label,
  sub,
  muted,
  hasChildren,
  actions,
  children,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  sub?: string;
  muted?: boolean;
  hasChildren: boolean;
  actions: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <div className="flex items-start gap-1 py-1">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          disabled={!hasChildren}
          aria-label={open ? "Collapse" : "Expand"}
          className={cn(
            "mt-2 flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-transform",
            !hasChildren && "opacity-0",
            open && "rotate-90",
          )}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 rounded-lg px-2 py-1.5">
          <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md", tone)}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className={cn("truncate text-sm font-medium text-foreground", muted && __OFF)}>{label}</div>
            {sub && <div className={cn("truncate text-[11px] text-muted-foreground", muted && __OFF)}>{sub}</div>}
          </div>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>
      </div>
      {hasChildren && open && <div className="ml-4 border-l pl-3 md:pl-4">{children}</div>}
    </div>
  );
}

function CalendarPage() {
  const { data, institution, campuses, activeCampusId, saveSemester, saveCampusTerm, removeCampusTerm, setCampusCurrentTerm,
    saveInstituteTerm, removeInstituteTerm, setInstituteCurrentTerm } =
    useStore();
  const [editing, setEditing] = useState<Semester | null>(null);
  const [scheduling, setScheduling] = useState<{ term: Semester; campus: Campus } | null>(null);
  const [instituteScheduling, setInstituteScheduling] = useState<{ term: Semester; school: School } | null>(null);

  const terms = [...data.semesters].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const shown = activeCampusId ? campuses.filter((c) => c.id === activeCampusId) : campuses;
  const scheduled = scheduling ? campusTerm(data, scheduling.campus.id, scheduling.term.id) : undefined;
  const instituteScheduled = instituteScheduling
    ? data.instituteTerms.find((row) => row.schoolId === instituteScheduling.school.id && row.semesterId === instituteScheduling.term.id)
    : undefined;

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <PageHeader
        title="Academic calendar"
        subtitle="Terms are shared university-wide; campuses set their schedules and institutes may override them"
        action={
          <div className="flex flex-wrap gap-2">
            <BulkImportActions kind="terms" to="/ops/calendar/import" />
            <EntityDialog
              title="New term"
              fields={fields}
              trigger={<NewButton label="New term" />}
              onSubmit={(v) =>
                v.label &&
                v.code &&
                saveSemester({ label: v.label, code: v.code, startDate: "", endDate: "" })
              }
            />
          </div>
        }
      />

      <div className="grid gap-3">
        {terms.map((t) => (
          <Card key={t.id} className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{t.label}</span>
                  <Badge variant="secondary">{t.code}</Badge>
                </div>
                <div className="text-sm text-muted-foreground">
                  Active on{" "}
                  {campuses.filter((c) => campusTerm(data, c.id, t.id)?.isCurrent).length} of{" "}
                  {campuses.length} campuses
                </div>
              </div>
              <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(t)}>
                <Pencil className="h-4 w-4" />
              </Button>
              {campuses.some((c) => campusTerm(data, c.id, t.id)?.isCurrent) ? (
                <Button variant="ghost" size="icon" aria-label="Delete" disabled>
                  <Trash2 className="h-4 w-4" />
                </Button>
              ) : (
                <DeleteRecordButton kind="semester" id={t.id} />
              )}
            </div>

            <div className="mt-3 border-t pt-3">
              {shown.map((c) => {
                const row = campusTerm(data, c.id, t.id);
                const institutes = data.schools.filter((school) => school.campusId === c.id);
                return (
                  <TreeBranch
                    key={c.id}
                    icon={Building}
                    tone="bg-accent-indigo/15 text-accent-indigo"
                    label={c.name}
                    muted={c.active === false}
                    sub={`Partner · ${institution.code || institution.shortName || institution.name}`}
                    hasChildren={institutes.length > 0}
                    actions={
                      row ? (
                        <>
                          <span className="text-xs text-muted-foreground">
                            {row.startDate || "—"} → {row.endDate || "—"}
                          </span>
                          {row.isCurrent ? (
                            <Badge className="gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Active here
                            </Badge>
                          ) : (
                            <Button variant="outline" size="sm" onClick={() => setCampusCurrentTerm(c.id, t.id)}>
                              Set active here
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => setScheduling({ term: t, campus: c })}>
                            Edit dates
                          </Button>
                          {!row.isCurrent && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground"
                              onClick={() => removeCampusTerm(c.id, t.id)}
                            >
                              Remove
                            </Button>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-muted-foreground">Not set up for this campus</span>
                          <Button variant="outline" size="sm" onClick={() => setScheduling({ term: t, campus: c })}>
                            Set dates
                          </Button>
                        </>
                      )
                    }
                  >
                    {institutes.map((school) => {
                      const override = data.instituteTerms.find(
                        (item) => item.schoolId === school.id && item.semesterId === t.id,
                      );
                      return (
                        <TreeBranch
                          key={school.id}
                          icon={Building2}
                          tone="bg-accent-purple-soft/60 text-accent-purple"
                          label={school.name}
                          muted={school.active === false || c.active === false}
                          sub={`Campus · ${c.code}`}
                          hasChildren={false}
                          actions={
                            <>
                              <span className="text-xs text-muted-foreground">
                                {override
                                  ? `${override.startDate || "—"} → ${override.endDate || "—"}`
                                  : `Uses campus dates · ${row?.startDate || "—"} → ${row?.endDate || "—"}`}
                              </span>
                              {override?.isCurrent ? (
                                <Badge variant="secondary">Active override</Badge>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={!override}
                                  onClick={() => setInstituteCurrentTerm(school.id, t.id)}
                                >
                                  Set active override
                                </Button>
                              )}
                              <Button variant="ghost" size="sm" onClick={() => setInstituteScheduling({ term: t, school })}>
                                {override ? "Edit override" : "Override dates"}
                              </Button>
                              {override && !override.isCurrent && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-muted-foreground"
                                  onClick={() => removeInstituteTerm(school.id, t.id)}
                                >
                                  Use campus dates
                                </Button>
                              )}
                            </>
                          }
                        />
                      );
                    })}
                  </TreeBranch>
                );
              })}
              {shown.length === 0 && (
                <p className="text-sm text-muted-foreground">Add a campus first, then set its term dates.</p>
              )}
            </div>
          </Card>
        ))}
        {terms.length === 0 && <EmptyRow text="No terms configured yet." />}
      </div>

      <EntityDialog
        key={editing?.id ?? "none"}
        title="Edit term"
        fields={fields}
        initial={{ label: editing?.label ?? "", code: editing?.code ?? "" }}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(v) =>
          editing &&
          saveSemester({
            id: editing.id,
            label: v.label,
            code: v.code,
            startDate: editing.startDate,
            endDate: editing.endDate,
          })
        }
      />

      <EntityDialog
        key={instituteScheduling ? `${instituteScheduling.school.id}-${instituteScheduling.term.id}` : "no-institute-schedule"}
        title={instituteScheduling ? `${instituteScheduling.term.label} — ${instituteScheduling.school.name}` : "Institute term dates"}
        fields={dateFields}
        initial={{ startDate: instituteScheduled?.startDate ?? "", endDate: instituteScheduled?.endDate ?? "" }}
        open={!!instituteScheduling}
        onOpenChange={(open) => !open && setInstituteScheduling(null)}
        onSubmit={(values) => instituteScheduling && saveInstituteTerm({
          schoolId: instituteScheduling.school.id,
          semesterId: instituteScheduling.term.id,
          startDate: values.startDate,
          endDate: values.endDate,
        })}
      />

      <EntityDialog
        key={scheduling ? `${scheduling.campus.id}-${scheduling.term.id}` : "no-schedule"}
        title={scheduling ? `${scheduling.term.label} — ${scheduling.campus.name}` : "Term dates"}
        fields={dateFields}
        initial={{ startDate: scheduled?.startDate ?? "", endDate: scheduled?.endDate ?? "" }}
        open={!!scheduling}
        onOpenChange={(o) => !o && setScheduling(null)}
        onSubmit={(v) =>
          scheduling &&
          saveCampusTerm({
            campusId: scheduling.campus.id,
            semesterId: scheduling.term.id,
            startDate: v.startDate,
            endDate: v.endDate,
          })
        }
      />
    </div>
  );
}
