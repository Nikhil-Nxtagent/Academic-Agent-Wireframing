import { useMemo, useState } from "react";
import { BookOpen, Clock, Target, GraduationCap, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { useAcademicTerm } from "../term-context";
import {
  PERIOD_DAYS,
  SHADES,
  dayActivity,
  fmtDate,
  formatDuration,
  intensityLabel,
  periodDays,
} from "./activity-data";

type Filter = "all" | "learn" | "practice";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All activity" },
  { key: "learn", label: "Learning" },
  { key: "practice", label: "Practice" },
];

export function SubjectHeatmap({
  windowStart,
  mounted,
}: {
  windowStart: Date;
  mounted: boolean;
}) {
  const { term } = useAcademicTerm();
  const academicSubjects = term.subjects;
  const [filter, setFilter] = useState<Filter>("all");

  const days = useMemo(
    () => periodDays(windowStart),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [windowStart.getTime()],
  );

  const rows = useMemo(
    () =>
      academicSubjects.map((s) => {
        const cells = days.map((d) => {
          const a = dayActivity(s.id, d);
          const minutes =
            filter === "learn"
              ? a.learnMinutes
              : filter === "practice"
                ? a.practiceMinutes
                : a.totalMinutes;
          const effort =
            filter === "learn"
              ? a.learnSections
              : filter === "practice"
                ? a.sessions
                : a.learnSections + a.sessions;
          const level =
            minutes === 0 ? 0 : Math.min(4, Math.max(1, Math.round(effort * 0.8)));
          return { ...a, shownMinutes: minutes, shownLevel: level };
        });
        const totalMinutes = cells.reduce((acc, c) => acc + c.shownMinutes, 0);
        const activeDays = cells.filter((c) => c.shownMinutes > 0).length;
        return { id: s.id, name: s.name, code: s.code, cells, totalMinutes, activeDays };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days, academicSubjects, filter],
  );

  if (!mounted) {
    return (
      <div className="mt-4 rounded-lg border border-border bg-muted/20 p-3">
        <div className="text-xs font-medium text-foreground">
          Learning &amp; practice activity
        </div>
        <div className="mt-3 h-[220px]" />
      </div>
    );
  }

  const gridCols = `minmax(132px,148px) repeat(${PERIOD_DAYS}, minmax(0,1fr)) 92px`;

  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-foreground">
            Learning &amp; practice activity
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Lessons completed and practice done, day by day
          </p>
        </div>
        <div className="inline-flex rounded-md border border-border bg-background p-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={cn(
                "rounded px-2 py-1 text-[11px] font-medium transition-colors",
                filter === f.key
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-3 max-h-[300px] overflow-y-auto pr-1">
        {/* Date header */}
        <div
          className="sticky top-0 z-10 grid items-end gap-[3px] bg-muted/20 pb-1 backdrop-blur-sm"
          style={{ gridTemplateColumns: gridCols }}
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Subject
          </div>
          {days.map((d) => (
            <div
              key={d.toISOString()}
              className="text-center text-[9px] tabular-nums text-muted-foreground"
            >
              {d.getDate()}
            </div>
          ))}
          <div className="text-right text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total
          </div>
        </div>

        <div className="space-y-1">
          {rows.map((row) => (
            <div
              key={row.id}
              className="grid items-center gap-[3px]"
              style={{ gridTemplateColumns: gridCols }}
            >
              <div className="min-w-0 pr-2" title={row.name}>
                <div className="truncate text-[11px] font-medium text-foreground">
                  {row.name}
                </div>
                <div className="truncate text-[10px] text-muted-foreground">
                  {row.code}
                </div>
              </div>
              {row.cells.map((c, i) => {
                return (
                  <HoverCard key={i} openDelay={100} closeDelay={80}>
                    <HoverCardTrigger asChild>
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={`${row.name} on ${fmtDate(c.date)}: ${c.learnSections} lesson sections, ${c.sessions} practice sessions, ${formatDuration(c.shownMinutes)}`}
                        className={cn(
                          "h-5 w-full rounded-[4px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:ring-offset-background data-[state=open]:ring-2 data-[state=open]:ring-primary data-[state=open]:ring-offset-1 data-[state=open]:ring-offset-background",
                          SHADES[Math.min(c.shownLevel, 4)],
                        )}
                      />
                    </HoverCardTrigger>
                    <HoverCardContent
                      role="tooltip"
                      side="top"
                      align="center"
                      sideOffset={8}
                      collisionPadding={12}
                      className="pointer-events-none w-[224px] rounded-lg px-3 py-2 text-xs"
                    >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-semibold text-foreground">
                            {row.name}
                          </span>
                          <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                            {fmtDate(c.date)}
                          </span>
                        </div>
                        {c.shownMinutes === 0 ? (
                          <div className="mt-1.5 text-muted-foreground">
                            No learning or practice logged
                          </div>
                        ) : (
                          <>
                            {filter !== "practice" && (
                              <Group title="Learning">
                                <Stat
                                  icon={<GraduationCap className="h-3 w-3" />}
                                  label="Sections done"
                                  value={`${c.learnSections}`}
                                />
                                <Stat
                                  icon={<Clock className="h-3 w-3" />}
                                  label="Time"
                                  value={formatDuration(c.learnMinutes)}
                                />
                              </Group>
                            )}
                            {filter !== "learn" && (
                              <Group title="Practice">
                                <Stat
                                  icon={<Target className="h-3 w-3" />}
                                  label="Sessions"
                                  value={`${c.sessions}`}
                                />
                                <Stat
                                  icon={<BookOpen className="h-3 w-3" />}
                                  label="Topics"
                                  value={`${c.topics}`}
                                />
                                <Stat
                                  icon={<Clock className="h-3 w-3" />}
                                  label="Time"
                                  value={formatDuration(c.practiceMinutes)}
                                />
                              </Group>
                            )}
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                                {intensityLabel(c.shownLevel)}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                                <Layers className="h-3 w-3" />
                                {formatDuration(c.shownMinutes)} total
                              </span>
                            </div>
                          </>
                        )}
                    </HoverCardContent>
                  </HoverCard>
                );
              })}
              <div className="text-right text-[10px] tabular-nums text-muted-foreground">
                <span className="font-medium text-foreground">
                  {formatDuration(row.totalMinutes)}
                </span>
                <span className="ml-1">· {row.activeDays}d</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">
          {academicSubjects.length} subjects · last {PERIOD_DAYS} days
        </span>
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span>Less</span>
          {SHADES.map((s, i) => (
            <span key={i} className={cn("h-2.5 w-2.5 rounded-[2px]", s)} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-1.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      <div className="mt-0.5 space-y-0.5">{children}</div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      <span className="font-medium tabular-nums text-foreground">{value}</span>
    </div>
  );
}
