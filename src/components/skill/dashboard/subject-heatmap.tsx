import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, BookOpen, Clock, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECTS } from "../mock-data";

const DAYS = 14;
const TOP_N = 8;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function fmt(d: Date) {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

// Tiny deterministic hash → integer 0..99 for a given seed
function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 100;
}

function hashCount(subjectId: string, iso: string) {
  const n = hash(subjectId + "|" + iso);
  if (n < 35) return 0;
  if (n < 60) return 1;
  if (n < 80) return 2;
  if (n < 93) return 3;
  return 4;
}

function hashTopics(subjectId: string, iso: string, count: number) {
  if (count === 0) return 0;
  const n = hash("t|" + subjectId + "|" + iso);
  return 1 + (n % Math.max(1, count * 2));
}

function hashMinutes(subjectId: string, iso: string, count: number) {
  if (count === 0) return 0;
  const n = hash("m|" + subjectId + "|" + iso);
  // ~12..70 min, scaled gently with count
  return 12 + (n % 35) + count * 5;
}

function formatDuration(min: number) {
  if (min <= 0) return "0 min";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

function intensityLabel(count: number) {
  return ["None", "Light", "Steady", "Strong", "Deep"][Math.min(count, 4)];
}

const SHADES = [
  "bg-muted",
  "bg-primary/15",
  "bg-primary/35",
  "bg-primary/60",
  "bg-primary/90",
];

function shade(count: number) {
  return SHADES[Math.min(count, 4)];
}

export function SubjectHeatmap() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const today = useMemo(
    () => (mounted ? startOfDay(new Date()) : startOfDay(new Date(0))),
    [mounted],
  );
  const [pageOffset, setPageOffset] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [hover, setHover] = useState<{ rowId: string; idx: number } | null>(null);

  const windowEnd = addDays(today, -pageOffset * DAYS);
  const windowStart = addDays(windowEnd, -(DAYS - 1));

  const days = useMemo(
    () => Array.from({ length: DAYS }, (_, i) => addDays(windowStart, i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [windowStart.getTime()],
  );

  const allRows = useMemo(
    () =>
      SUBJECTS.map((s, idx) => {
        const cells = days.map((d) => {
          const iso = d.toISOString().slice(0, 10);
          const count = hashCount(s.id, iso);
          return {
            date: d,
            count,
            topics: hashTopics(s.id, iso, count),
            minutes: hashMinutes(s.id, iso, count),
          };
        });
        const total = cells.reduce((a, c) => a + c.count, 0);
        return { id: s.id, name: s.name, cells, total, idx };
      }),
    [days],
  );

  const ranked = useMemo(
    () => [...allRows].sort((a, b) => b.total - a.total || a.idx - b.idx),
    [allRows],
  );

  const hasMore = SUBJECTS.length > TOP_N;
  const rows = hasMore && !showAll ? ranked.slice(0, TOP_N) : ranked;

  const canGoNext = pageOffset > 0;

  if (!mounted) {
    return (
      <div className="mt-4 rounded-lg border border-border bg-muted/20 p-3">
        <div className="text-xs font-medium text-foreground">Practice activity</div>
        <div className="mt-3 h-[140px]" />
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium text-foreground">Practice activity</div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPageOffset((p) => p + 1)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Previous 14 days"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[110px] text-center text-[11px] tabular-nums text-muted-foreground">
            {fmt(windowStart)} – {fmt(windowEnd)}
          </span>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => setPageOffset((p) => Math.max(0, p - 1))}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
            aria-label="Next 14 days"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        className={cn(
          "relative mt-3 pr-1",
          showAll && "max-h-[180px] overflow-y-auto overflow-x-visible",
        )}
      >
        <div className="space-y-[3px]">
          {rows.map((row) => (
            <div
              key={row.id}
              className="grid items-center gap-[3px]"
              style={{ gridTemplateColumns: `96px repeat(${DAYS}, 1fr)` }}
            >
              <div
                className="truncate pr-2 text-[11px] text-muted-foreground"
                title={row.name}
              >
                {row.name}
              </div>
              {row.cells.map((c, i) => {
                const isHover = hover?.rowId === row.id && hover.idx === i;
                return (
                  <div key={i} className="relative">
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`${row.name} on ${fmt(c.date)}: ${c.count} session${c.count === 1 ? "" : "s"}, ${c.topics} topics, ${formatDuration(c.minutes)}`}
                      onMouseEnter={() => setHover({ rowId: row.id, idx: i })}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover({ rowId: row.id, idx: i })}
                      onBlur={() => setHover(null)}
                      className={cn(
                        "h-3.5 w-full rounded-[3px] outline-none transition-colors",
                        shade(c.count),
                        isHover && "ring-2 ring-primary ring-offset-1 ring-offset-background",
                      )}
                    />
                    {isHover && (
                      <div
                        role="tooltip"
                        className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-20 w-[200px] -translate-x-1/2 rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-semibold text-foreground">
                            {row.name}
                          </span>
                          <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                            {fmt(c.date)}
                          </span>
                        </div>
                        {c.count === 0 ? (
                          <div className="mt-1.5 text-muted-foreground">
                            No practice activity
                          </div>
                        ) : (
                          <>
                            <div className="mt-1.5 space-y-1">
                              <Stat
                                icon={<Target className="h-3 w-3" />}
                                label="Sessions"
                                value={`${c.count}`}
                              />
                              <Stat
                                icon={<BookOpen className="h-3 w-3" />}
                                label="Topics"
                                value={`${c.topics}`}
                              />
                              <Stat
                                icon={<Clock className="h-3 w-3" />}
                                label="Time"
                                value={formatDuration(c.minutes)}
                              />
                            </div>
                            <div className="mt-1.5 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                              {intensityLabel(c.count)}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        {hasMore ? (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-[11px] text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
          >
            {showAll ? `Show top ${TOP_N}` : `Show all (${SUBJECTS.length})`}
          </button>
        ) : (
          <span />
        )}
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
