import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Dumbbell,
  Gauge,
  GraduationCap,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { useTutor } from "@/components/academic/tutor/tutor-provider";
import {
  getSignalTrend,
  TOTAL_COMM_ATTEMPTS,
  type CommSignal,
} from "./communication-data";
import { SIGNAL_ICONS, signalBand } from "./comm-deck";

export function CommSignalDetail({ signal }: { signal: CommSignal }) {
  const band = signalBand(signal.score);
  const Icon = SIGNAL_ICONS[signal.key] ?? Gauge;
  const tutor = useTutor();

  const trend = getSignalTrend(signal);
  const recent = trend.slice(-3).map((p) => p.value);
  const earlier = trend.slice(0, -3).map((p) => p.value);
  const avgOf = (xs: number[]) =>
    xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0;
  const delta = avgOf(recent) - avgOf(earlier);
  const gap = signal.score - signal.target;

  return (
    <div
      key={signal.key}
      className="animate-in fade-in slide-in-from-bottom-1 overflow-hidden rounded-2xl border border-border/70 bg-card duration-300"
    >
      {/* Header band */}
      <div
        className="flex flex-wrap items-start gap-4 border-b border-border/60 p-4 sm:p-5"
        style={{ background: `color-mix(in oklab, ${band.color} 6%, transparent)` }}
      >
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{
            background: `color-mix(in oklab, ${band.color} 14%, var(--card))`,
            color: band.color,
          }}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="text-[10px] font-bold uppercase tracking-[0.18em]"
            style={{ color: band.color }}
          >
            Selected signal
          </div>
          <div className="mt-0.5 text-lg font-semibold tracking-tight text-foreground">
            {signal.label}
          </div>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
            {signal.definition}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1.5">
          <ScoreRing score={signal.score} color={band.color} />
          <span
            className="text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{ color: band.color }}
          >
            {band.label}
          </span>
          {signal.display && (
            <span className="text-[10px] tabular-nums text-muted-foreground">
              {signal.display}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {/* Where this shows up */}
        <section>
          <SectionLabel icon={GraduationCap} color={band.color}>
            Where this shows up
          </SectionLabel>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {signal.contexts.map((c) => (
              <span
                key={c}
                className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-foreground"
              >
                {c}
              </span>
            ))}
          </div>
        </section>

        {/* Your read */}
        <section className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-muted/25 p-3.5">
            <div
              className="text-[9.5px] font-bold uppercase tracking-[0.16em]"
              style={{ color: band.color }}
            >
              What's working
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground">
              {signal.working}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-muted/25 p-3.5">
            <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              What's holding you back
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground">
              {signal.holdingBack}
            </p>
          </div>
        </section>

        {/* Trend + make-up */}
        <section className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-xl border border-border/60 bg-muted/15 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionLabel icon={TrendingUp} color={band.color}>
                Your last {trend.length} attempts
              </SectionLabel>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  background: `color-mix(in oklab, ${band.color} 12%, transparent)`,
                  color: band.color,
                }}
              >
                {delta >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {delta >= 0 ? `+${delta}` : delta} vs earlier attempts
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Each bar is this signal's score out of 100, measured from the audio and
              transcript of that attempt. Hover a bar for the attempt, click to open its
              report.
            </p>
            <div className="mt-3 flex h-28 items-end gap-2">
              {trend.map((p, i) => {
                const isLast = i === trend.length - 1;
                return (
                  <HoverCard key={p.id} openDelay={80} closeDelay={60}>
                    <HoverCardTrigger asChild>
                      <Link
                        to={p.href.to}
                        params={p.href.params}
                        className="group flex flex-1 cursor-pointer flex-col items-center gap-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">
                          {p.value}
                        </span>
                        <div
                          className="w-full rounded-md transition-all group-hover:opacity-90 group-hover:ring-2 group-hover:ring-offset-1 group-hover:ring-offset-card"
                          style={{
                            height: `${Math.max(6, (p.value / 100) * 64)}px`,
                            background: isLast
                              ? band.color
                              : `color-mix(in oklab, ${band.color} 32%, transparent)`,
                          }}
                        />
                        <span className="text-[9.5px] font-medium tabular-nums text-foreground">
                          {p.dateLabel}
                        </span>
                        <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                          {p.subjectCode}
                        </span>
                      </Link>
                    </HoverCardTrigger>
                    <HoverCardContent className="w-72 p-3.5" side="top">
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider"
                          style={{
                            background: `color-mix(in oklab, ${band.color} 14%, transparent)`,
                            color: band.color,
                          }}
                        >
                          {p.kind}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{p.dateFull}</span>
                      </div>
                      <div className="mt-1.5 text-sm font-semibold leading-snug text-foreground">
                        {p.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.subjectCode} · {p.subjectName} · {p.chapter}
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="rounded-lg border border-border/60 bg-muted/25 p-2">
                          <div className="text-[9px] uppercase tracking-wider text-muted-foreground">
                            {signal.label}
                          </div>
                          <div
                            className="text-base font-bold tabular-nums"
                            style={{ color: band.color }}
                          >
                            {p.value}
                            <span className="ml-1 text-[10px] font-medium text-muted-foreground">
                              / target {signal.target}
                            </span>
                          </div>
                        </div>
                        <div className="rounded-lg border border-border/60 bg-muted/25 p-2">
                          <div className="text-[9px] uppercase tracking-wider text-muted-foreground">
                            Attempt score
                          </div>
                          <div className="text-base font-bold tabular-nums text-foreground">
                            {p.overallScore}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                        Open full report <ArrowRight className="h-3 w-3" />
                      </div>
                    </HoverCardContent>
                  </HoverCard>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Your headline {signal.label.toLowerCase()} score of{" "}
              <span className="font-semibold text-foreground">{signal.score}</span> is the
              average across your last {TOTAL_COMM_ATTEMPTS} attempts; each bar above is one
              attempt. Classroom-safe target is {signal.target} — you are{" "}
              <span className="font-semibold text-foreground">
                {gap >= 0 ? `${gap} above` : `${Math.abs(gap)} below`}
              </span>{" "}
              it right now.
            </p>
          </div>


          <div className="rounded-xl border border-border/60 bg-muted/15 p-3.5">
            <SectionLabel icon={Sparkles} color={band.color}>
              What makes up this score
            </SectionLabel>
            <div className="mt-3 space-y-2.5">
              {signal.subMetrics.map((m) => (
                <div key={m.label}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-foreground">{m.label}</span>
                    <span
                      className="text-xs font-bold tabular-nums"
                      style={{ color: band.color }}
                    >
                      {m.score}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${m.score}%`,
                        background: `color-mix(in oklab, ${band.color} 80%, white)`,
                      }}
                    />
                  </div>
                  <span className="mt-0.5 inline-block text-[9.5px] uppercase tracking-wider text-muted-foreground">
                    {m.source === "audio" ? "From your voice" : "From your words"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Build this skill */}
        <section className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-muted/25 p-3.5">
            <SectionLabel icon={Dumbbell} color={band.color}>
              Build this skill — this week
            </SectionLabel>
            <ul className="mt-2 space-y-2">
              {signal.drills.map((d, i) => (
                <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-foreground">
                  <span
                    className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold"
                    style={{
                      background: `color-mix(in oklab, ${band.color} 16%, transparent)`,
                      color: band.color,
                    }}
                  >
                    {i + 1}
                  </span>
                  {d}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-border/60 bg-muted/25 p-3.5">
            <SectionLabel icon={Zap} color={band.color}>
              In your next viva or class
            </SectionLabel>
            <ul className="mt-2 space-y-2">
              {signal.liveTips.map((t, i) => (
                <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-foreground">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: band.color }}
                  />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
          <Button
            size="sm"
            onClick={() =>
              tutor.open({ mode: "doubt", initialPrompt: signal.tutorPrompt, autoSend: true })
            }
          >
            <Sparkles className="h-4 w-4" />
            Ask AI Tutor about this
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to="/academic/improvements/practice">
              Start a practice attempt
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function SectionLabel({
  icon: Icon,
  color,
  children,
}: {
  icon: typeof Gauge;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
      style={{ color }}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </div>
  );
}

function ScoreRing({ score, color }: { score: number; color: string }) {
  const size = 70;
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold leading-none tabular-nums text-foreground">
          {score}
        </span>
        <span className="text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
          /100
        </span>
      </div>
    </div>
  );
}
