import { Card, CardContent } from "@/components/ui/card";
import { Delta } from "@/components/admin/common";
import { Activity, Clock, Users, Repeat } from "lucide-react";
import { cn } from "@/lib/utils";

function completionAccent(v: number) {
  if (v >= 75) return { fg: "text-accent-green", bg: "var(--color-accent-green)", soft: "var(--color-accent-green-soft)" };
  if (v >= 50) return { fg: "text-accent-indigo", bg: "var(--color-accent-indigo)", soft: "var(--color-accent-indigo-soft)" };
  if (v >= 30) return { fg: "text-accent-yellow", bg: "var(--color-accent-yellow)", soft: "var(--color-accent-yellow-soft)" };
  return { fg: "text-accent-coral", bg: "var(--color-accent-coral)", soft: "var(--color-accent-coral-soft)" };
}

export interface PracticeSubjectCard {
  key: string;
  label: string;
  fullName?: string;
  completion: number;
  active: number;
  hours: number;
  spark: Array<{ v: number }>;
}

export interface PracticeStats {
  active7d: number;
  attempts14d: number;
  totalHours: number;
  avgStreak: number;
  totalStudents?: number;
}

export function PracticeCard({
  value,
  delta,
  mode,
  subjectCards,
  stats,
  subtitle,
}: {
  value: number;
  delta: number | null;
  mode: "all" | "single";
  subjectCards: PracticeSubjectCard[];
  stats: PracticeStats;
  subtitle?: string;
}) {
  const sorted = [...subjectCards].sort((a, b) => b.completion - a.completion).slice(0, 6);

  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Practice</div>
            <div className="mt-2 flex items-baseline gap-2">
              <div className="text-3xl font-semibold tabular-nums">{value}%</div>
              <Delta value={delta} />
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              {subtitle ?? "avg completion"}
            </div>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-indigo-soft text-accent-indigo">
            <Activity className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <BentoTile
            label="Active learners"
            value={stats.active7d}
            sub={stats.totalStudents ? `practiced this week (of ${stats.totalStudents})` : "practiced this week"}
            icon={<Users className="h-4 w-4" />}
            iconClass="bg-accent-indigo-soft text-accent-indigo"
          />
          <BentoTile
            label="Hours practiced"
            value={`${stats.totalHours}h`}
            sub="across all subjects"
            icon={<Clock className="h-4 w-4" />}
            iconClass="bg-accent-green-soft text-accent-green"
          />
          <BentoTile
            label="Attempts"
            value={stats.attempts14d}
            sub="last 14 days"
            icon={<Repeat className="h-4 w-4" />}
            iconClass="bg-accent-purple-soft text-accent-purple"
          />
        </div>

        <div className="mt-4">
          <div className="mb-2 text-[10px] uppercase tracking-wide text-muted-foreground">
            {mode === "all" ? "Top subjects" : "Top sections"}
          </div>
          {sorted.length === 0 ? (
            <p className="text-xs text-muted-foreground">No activity yet.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {sorted.map((r) => {
                const acc = completionAccent(r.completion);
                return (
                  <div key={r.key} className="rounded-lg border bg-card p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{r.label}</div>
                        {r.fullName && (
                          <div className="truncate text-[10px] text-muted-foreground">{r.fullName}</div>
                        )}
                      </div>
                      <div className={cn("text-base font-semibold tabular-nums leading-none", acc.fg)}>
                        {r.completion}%
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(2, r.completion)}%`, background: acc.bg }}
                      />
                    </div>
                    <div className="mt-1.5 text-[10px] text-muted-foreground tabular-nums">
                      {r.active} learners this week · {r.hours}h practiced
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function BentoTile({
  className,
  label,
  value,
  sub,
  icon,
  iconClass,
}: {
  className?: string;
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className={cn("flex items-center gap-3 rounded-lg border bg-card p-3.5", className)}>
      <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", iconClass)}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
        {sub && <div className="truncate text-xs text-muted-foreground">{sub}</div>}
      </div>
      <div className="text-2xl font-semibold tabular-nums leading-none">{value}</div>
    </div>
  );
}
