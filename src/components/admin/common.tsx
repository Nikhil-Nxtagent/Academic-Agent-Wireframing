import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { campusesMissingActiveTerm, campusTerm, currentTermIdFor, termsSetUpFor, useStore } from "@/data/mockStore";
import { cn } from "@/lib/utils";

/**
 * With one campus in view this switches that campus's term. With "All
 * campuses" selected there is no single active term, so it becomes a
 * read-only summary of each campus's active term instead.
 */
export function SemesterSelector({ className }: { className?: string }) {
  const { data, activeCampusId, currentSemesterId, setCurrentSemesterId } = useStore();
  if (!activeCampusId) {
    const campuses = data.campuses;
    if (campuses.length === 0) return null;
    const missing = campusesMissingActiveTerm(data);
    const activeTermIds = new Set(
      campuses.map((c) => currentTermIdFor(data, c.id)).filter(Boolean),
    );
    return (
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex h-9 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm shadow-sm hover:bg-muted/50",
              className,
            )}
          >
            <span>
              {campuses.length} {campuses.length === 1 ? "campus" : "campuses"} ·{" "}
              {activeTermIds.size} active {activeTermIds.size === 1 ? "term" : "terms"}
            </span>
            {missing.length > 0 && (
              <span className="rounded-full bg-accent-yellow-soft px-2 py-0.5 text-xs font-medium text-accent-yellow">
                {missing.length} needs a term
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80">
          <div className="space-y-2">
            {campuses.map((c) => {
              const termId = currentTermIdFor(data, c.id);
              const term = data.semesters.find((s) => s.id === termId);
              const schedule = termId ? campusTerm(data, c.id, termId) : undefined;
              return (
                <div key={c.id} className="flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="text-xs text-muted-foreground">{c.code}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    {term ? (
                      <>
                        <div className="font-medium">{term.label}</div>
                        {schedule?.startDate && schedule?.endDate && (
                          <div className="text-xs text-muted-foreground">
                            {schedule.startDate} → {schedule.endDate}
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-xs font-medium text-accent-yellow">
                        No active term yet
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            <p className="border-t pt-2 text-xs text-muted-foreground">
              Pick a campus above to switch its term.
            </p>
          </div>
        </PopoverContent>
      </Popover>
    );
  }
  // With one campus in view only its own terms exist.
  const ordered = termsSetUpFor(data, activeCampusId);
  const currentId = currentTermIdFor(data, activeCampusId);
  if (ordered.length === 0) {
    return (
      <span className={cn("text-sm text-muted-foreground", className)}>
        No term set up for this campus yet
      </span>
    );
  }
  return (
    <Select value={currentSemesterId} onValueChange={setCurrentSemesterId}>
      <SelectTrigger className={cn("w-[200px]", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ordered.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.label}{s.id === currentId ? " · Current" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Delta({ value, suffix = "%", invert = false }: { value: number | null; suffix?: string; invert?: boolean }) {
  if (value == null || !isFinite(value)) return <span className="text-xs text-muted-foreground">—</span>;
  const rounded = Math.round(value);
  if (rounded === 0) return <span className="text-xs text-muted-foreground">no change</span>;
  const positive = invert ? rounded < 0 : rounded > 0;
  return (
    <span className={cn("text-xs font-medium", positive ? "text-accent-green" : "text-accent-coral")}>
      {rounded > 0 ? "▲" : "▼"} {Math.abs(rounded)}{suffix} vs prev
    </span>
  );
}

interface KpiProps {
  label: string;
  value: string | number;
  hint?: string;
  accent?: "purple" | "coral" | "yellow" | "green" | "indigo";
  icon?: React.ReactNode;
}

const accents: Record<NonNullable<KpiProps["accent"]>, string> = {
  purple: "bg-accent-purple-soft text-accent-purple",
  coral: "bg-accent-coral-soft text-accent-coral",
  yellow: "bg-accent-yellow-soft text-accent-yellow",
  green: "bg-accent-green-soft text-accent-green",
  indigo: "bg-accent-indigo-soft text-accent-indigo",
};

export function Kpi({ label, value, hint, accent = "purple", icon }: KpiProps) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
            <div className="mt-1 text-3xl font-semibold">{value}</div>
            {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
          </div>
          {icon && (
            <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl", accents[accent])}>
              {icon}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function SectionCard({ title, children, action, icon, iconTone = "indigo", className }: { title: string; children: React.ReactNode; action?: React.ReactNode; icon?: React.ReactNode; iconTone?: NonNullable<KpiProps["accent"]>; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2.5">
          {icon && (
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", accents[iconTone])}>
              {icon}
            </div>
          )}
          <CardTitle className="text-base">{title}</CardTitle>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-6 text-center">
      <div className="rounded-2xl border bg-card p-10 shadow-sm">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
