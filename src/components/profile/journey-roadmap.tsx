import { Card } from "@/components/ui/card";
import { useProfile } from "./profile-store";
import {
  basicsCompletion,
  educationCompletion,
  goalsCompletion,
} from "./schemas";
import { cn } from "@/lib/utils";
import {
  Github,
  Linkedin,
  Globe,
  GraduationCap,
  Sparkles,
  Flag,
  Tent,
  Mountain,
  Check,
} from "lucide-react";
import mountainsBg from "@/assets/journey-mountains.jpg";

type MilestoneState = "empty" | "partial" | "complete";

type Milestone = {
  key: string;
  label: string;
  state: MilestoneState;
  caption: string;
  preview: string;
  icon: React.ReactNode;
  /** Normalized 0-100 coords inside the SVG viewBox (1000x420). */
  x: number;
  y: number;
  /** Where to anchor the floating glass label relative to the marker. */
  labelAnchor: "top" | "bottom" | "left" | "right";
};

export function JourneyRoadmap() {
  const { basics, education, goals } = useProfile();
  const bp = basicsCompletion(basics);
  const ep = educationCompletion(education);
  const gp = goalsCompletion(goals);

  const stateOf = (pct: number, filled: number): MilestoneState =>
    filled === 0 ? "empty" : pct >= 70 ? "complete" : "partial";

  const skillsState: MilestoneState =
    education.linkedin ||
    education.github ||
    education.projects.length ||
    education.certifications.length
      ? ep.pct >= 70
        ? "complete"
        : "partial"
      : "empty";

  // Trail markers along the climb — bottom-left base camp up to top-right summit.
  const milestones: Milestone[] = [
    {
      key: "today",
      label: "Today",
      state: "complete",
      caption: "Base camp",
      preview: basics.fullName ? basics.fullName : "You",
      icon: <Tent className="h-3 w-3" />,
      x: 8,
      y: 84,
      labelAnchor: "top",
    },
    {
      key: "foundations",
      label: "Foundations",
      state: stateOf(bp.pct, bp.filled),
      caption: "Basic details",
      preview: basics.university
        ? `${basics.program || "Program"} · ${basics.university}`
        : "Add who you are",
      icon: <GraduationCap className="h-3 w-3" />,
      x: 29,
      y: 68,
      labelAnchor: "bottom",
    },
    {
      key: "academics",
      label: "Academics",
      state: stateOf(ep.pct, ep.filled),
      caption: "Past performance",
      preview: education.cgpa
        ? `CGPA ${education.cgpa}/${education.cgpaScale} · ${education.courses.length} courses`
        : "Add CGPA & courses",
      icon: <Sparkles className="h-3 w-3" />,
      x: 50,
      y: 52,
      labelAnchor: "top",
    },
    {
      key: "skills",
      label: "Skills & proof",
      state: skillsState,
      caption: "Links & artefacts",
      preview: skillsPreview(education),
      icon: <Linkedin className="h-3 w-3" />,
      x: 71,
      y: 36,
      labelAnchor: "bottom",
    },
    {
      key: "target",
      label: "Summit",
      state: stateOf(gp.pct, gp.filled),
      caption: "Target role",
      preview: goals.targetRole
        ? `${goals.targetRole}${
            goals.dreamCompanies.length
              ? ` · ${goals.dreamCompanies.slice(0, 2).join(", ")}`
              : ""
          }`
        : "Add a target role",
      icon: <Flag className="h-3 w-3" />,
      x: 92,
      y: 20,
      labelAnchor: "top",
    },
  ];

  const overallPct = Math.round((bp.pct + ep.pct + gp.pct) / 3);

  const microLabel: Record<MilestoneState, string> = {
    complete: "Reached",
    partial: "Climbing",
    empty: "Ahead",
  };

  // Build a smooth path through markers in viewBox coordinates (1000x420).
  const pts = milestones.map((m) => ({ x: m.x * 10, y: m.y * 4.2 }));
  const pathD = buildSmoothPath(pts);

  // Find the index of the last completed milestone — solid trail up to that point.
  const lastCompleteIdx = milestones.reduce(
    (acc, m, i) => (m.state === "complete" ? i : acc),
    -1,
  );
  // Approximate split fraction based on milestone index.
  const litFraction =
    lastCompleteIdx <= 0
      ? 0
      : Math.min(1, lastCompleteIdx / (milestones.length - 1));

  return (
    <Card className="relative overflow-hidden rounded-3xl border border-border/60 p-0 text-primary-foreground shadow-[var(--shadow-glow)]">
      {/* Mountain illustration backdrop */}
      <img
        src={mountainsBg}
        alt=""
        loading="lazy"
        width={1920}
        height={1080}
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      {/* Soft overlay for label readability */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, oklch(0.25 0.06 320 / 0.35) 0%, oklch(0.18 0.05 320 / 0.62) 100%)",
        }}
      />
      {/* Drifting clouds */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute h-16 w-48 rounded-full bg-white/15 blur-2xl"
          style={{ top: "22%", left: "-10%", animation: "journey-cloud-a 28s linear infinite" }}
        />
        <div
          className="absolute h-12 w-40 rounded-full bg-white/10 blur-2xl"
          style={{ top: "55%", left: "-15%", animation: "journey-cloud-b 38s linear infinite" }}
        />
      </div>

      <div className="relative p-6 sm:p-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-white">
              <Mountain className="h-4 w-4" />
              Your climb
            </h2>
            <p className="mt-1 text-xs text-white/75">
              Every milestone is a marker on the trail — keep moving up toward your summit.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-white" />
            <span className="text-white/80">Climb progress</span>
            <span className="font-bold tabular-nums text-white">{overallPct}%</span>
          </div>
        </div>

        {/* Trail — desktop / tablet */}
        <div className="relative hidden h-[360px] w-full sm:block">
          <svg
            viewBox="0 0 1000 420"
            className="absolute inset-0 h-full w-full"
            preserveAspectRatio="none"
            aria-hidden
          >
            <defs>
              <radialGradient id="markerGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="white" stopOpacity="0.85" />
                <stop offset="60%" stopColor="oklch(0.85 0.12 60)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Upcoming trail (dashed, full path) */}
            <path
              d={pathD}
              fill="none"
              stroke="white"
              strokeOpacity={0.35}
              strokeWidth={2}
              strokeDasharray="5 7"
              strokeLinecap="round"
            />

            {/* Lit trail up to last completed marker */}
            {litFraction > 0 && (
              <path
                d={pathD}
                fill="none"
                stroke="oklch(0.92 0.12 65)"
                strokeWidth={2.6}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={`${litFraction} 1`}
                style={{ filter: "drop-shadow(0 0 8px oklch(0.92 0.12 65 / 0.7))" }}
              />
            )}

            {/* Markers */}
            {milestones.map((m) => {
              const cx = m.x * 10;
              const cy = m.y * 4.2;
              const isComplete = m.state === "complete";
              const isPartial = m.state === "partial";
              return (
                <g key={`m-${m.key}`}>
                  {(isComplete || isPartial) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isComplete ? 22 : 16}
                      fill="url(#markerGlow)"
                      style={{ animation: "journey-twinkle 3.4s ease-in-out infinite" }}
                    />
                  )}
                  {isComplete ? (
                    <g>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={6}
                        fill="white"
                        style={{ filter: "drop-shadow(0 0 6px oklch(0.92 0.12 65 / 0.9))" }}
                      />
                      <circle cx={cx} cy={cy} r={2.5} fill="oklch(0.55 0.18 30)" />
                    </g>
                  ) : isPartial ? (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={5.5}
                      fill="oklch(0.95 0.05 60 / 0.18)"
                      stroke="white"
                      strokeWidth={1.6}
                    />
                  ) : (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4.5}
                      fill="oklch(0.3 0.04 320 / 0.45)"
                      stroke="white"
                      strokeOpacity={0.45}
                      strokeWidth={1}
                      strokeDasharray="2 2"
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Floating glass trail-sign labels */}
          {milestones.map((m) => (
            <MilestoneLabel
              key={`lbl-${m.key}`}
              milestone={m}
              education={education}
              microLabel={microLabel[m.state]}
            />
          ))}
        </div>

        {/* Mobile vertical variant */}
        <ol className="relative space-y-4 sm:hidden" aria-label="Your climb milestones">
          {milestones.map((m, i) => (
            <li key={m.key} className="flex gap-3">
              <div className="relative flex flex-col items-center">
                <span
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full border",
                    m.state === "complete" &&
                      "border-white bg-white text-primary shadow-[0_0_18px_oklch(0.92_0.12_65_/_0.7)]",
                    m.state === "partial" && "border-white/70 bg-white/15 text-white",
                    m.state === "empty" && "border-dashed border-white/30 bg-white/5 text-white/50",
                  )}
                >
                  {m.state === "complete" ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  ) : (
                    m.icon
                  )}
                </span>
                {i < milestones.length - 1 && (
                  <span
                    className={cn(
                      "mt-1 w-px flex-1",
                      m.state === "complete" ? "bg-white/70" : "bg-white/25",
                    )}
                  />
                )}
              </div>
              <div className="pb-2">
                <div className="text-sm font-semibold text-white">{m.label}</div>
                <div className="text-[10px] uppercase tracking-wider text-white/65">
                  {microLabel[m.state]} · {m.caption}
                </div>
                <div className="mt-0.5 text-xs text-white/85">{m.preview}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Local keyframes */}
      <style>{`
        @keyframes journey-twinkle {
          0%, 100% { opacity: 0.55; transform: scale(1); transform-box: fill-box; transform-origin: center; }
          50% { opacity: 1; transform: scale(1.12); }
        }
        @keyframes journey-cloud-a {
          0% { transform: translateX(0); }
          100% { transform: translateX(140vw); }
        }
        @keyframes journey-cloud-b {
          0% { transform: translateX(0); }
          100% { transform: translateX(150vw); }
        }
      `}</style>
    </Card>
  );
}

function MilestoneLabel({
  milestone,
  education,
  microLabel,
}: {
  milestone: Milestone;
  education: ReturnType<typeof useProfile>["education"];
  microLabel: string;
}) {
  const { x, y, labelAnchor, state } = milestone;

  const transforms: Record<Milestone["labelAnchor"], string> = {
    top: "translate(-50%, calc(-100% - 18px))",
    bottom: "translate(-50%, 18px)",
    left: "translate(calc(-100% - 18px), -50%)",
    right: "translate(18px, -50%)",
  };

  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        transform: transforms[labelAnchor],
      }}
    >
      <div
        className={cn(
          "pointer-events-auto w-40 rounded-xl border px-3 py-2 backdrop-blur-xl backdrop-saturate-150 transition-colors shadow-[0_8px_24px_-12px_oklch(0.2_0.04_320_/_0.5)]",
          state === "complete" &&
            "border-white/60 bg-white/45 shadow-[0_8px_32px_-12px_oklch(0.92_0.12_65_/_0.55)]",
          state === "partial" && "border-white/50 bg-white/35",
          state === "empty" && "border-white/35 bg-white/20",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <span className="text-white/85">{milestone.icon}</span>
            {milestone.label}
          </span>
          <span
            className={cn(
              "text-[9px] font-medium uppercase tracking-wider",
              state === "complete" && "text-white",
              state === "partial" && "text-white/80",
              state === "empty" && "text-white/55",
            )}
          >
            {microLabel}
          </span>
        </div>
        <div className="mt-0.5 text-[10px] uppercase tracking-wide text-white/60">
          {milestone.caption}
        </div>
        <div
          className={cn(
            "mt-1 line-clamp-2 text-[11px] leading-snug",
            state === "empty" ? "italic text-white/75" : "text-white",
          )}
        >
          {milestone.preview}
        </div>
        {milestone.key === "skills" && (
          <div className="mt-1.5 flex gap-1.5">
            <LinkDot active={!!education.linkedin}>
              <Linkedin className="h-2.5 w-2.5" />
            </LinkDot>
            <LinkDot active={!!education.github}>
              <Github className="h-2.5 w-2.5" />
            </LinkDot>
            <LinkDot active={!!education.portfolio}>
              <Globe className="h-2.5 w-2.5" />
            </LinkDot>
          </div>
        )}
      </div>
    </div>
  );
}

function buildSmoothPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function skillsPreview(e: ReturnType<typeof useProfile>["education"]) {
  const parts: string[] = [];
  if (e.projects.length)
    parts.push(`${e.projects.length} project${e.projects.length > 1 ? "s" : ""}`);
  if (e.certifications.length)
    parts.push(`${e.certifications.length} cert${e.certifications.length > 1 ? "s" : ""}`);
  if (!parts.length && (e.linkedin || e.github)) parts.push("Links added");
  return parts.length ? parts.join(" · ") : "Add LinkedIn, GitHub, projects";
}

function LinkDot({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "grid h-4 w-4 place-items-center rounded-full border transition-colors",
        active
          ? "border-white bg-white text-primary"
          : "border-white/30 text-white/50",
      )}
    >
      {children}
    </span>
  );
}
