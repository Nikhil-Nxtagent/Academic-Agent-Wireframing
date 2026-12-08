import {
  User,
  GraduationCap,
  FolderGit2,
  Linkedin,
  Github,
  Globe,
  Mail,
  Phone,
  MapPin,
  Link2,
  Target,
  Sparkles,
  Check,
  ArrowRight,
} from "lucide-react";
import { useProfile } from "../profile-store";
import {
  basicsCompletion,
  educationCompletion,
  projectsCompletion,
  linksCompletion,
  goalsCompletion,
} from "../schemas";
import { BentoCard } from "./bento-card";
import type { SectionKey } from "./profile-v2";
import heroImg from "@/assets/profile-hero.png";

type Props = {
  onOpen: (k: SectionKey) => void;
};

export function BentoOverview({ onOpen }: Props) {
  const { basics, education, goals } = useProfile();
  const bp = basicsCompletion(basics).pct;
  const ep = educationCompletion(education).pct;
  const pp = projectsCompletion(education).pct;
  const lp = linksCompletion(education).pct;
  const gp = goalsCompletion(goals).pct;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-6 md:auto-rows-[minmax(180px,auto)]">
      {/* BASICS — top-left, large */}
      <BentoCard
        icon={User}
        subtitle="Section 01"
        title="Basics"
        pct={bp}
        accent="purple"
        isEmpty={bp === 0}
        onClick={() => onOpen("basics")}
        className="md:col-span-2 md:row-span-2"
      >
        <div className="flex h-full flex-col">
          <div
            className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-white bg-[var(--accent-purple-soft)] text-xl font-semibold text-[var(--accent-purple)] ring-1 ring-inset ring-white/80 shadow-sm"
            style={
              basics.photoUrl
                ? { backgroundImage: `url(${basics.photoUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
                : undefined
            }
          >
            {!basics.photoUrl && (basics.fullName?.[0]?.toUpperCase() ?? "?")}
          </div>
          <h3 className="mt-3 font-serif text-xl font-semibold leading-tight text-foreground">
            {basics.fullName || (
              <span className="text-muted-foreground/60">Your name</span>
            )}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[basics.program, basics.year && `Year ${basics.year}`].filter(Boolean).join(" · ") || "Program · Year"}
          </p>
          <div className="mt-3 space-y-1.5 text-[11px] text-foreground/75">
            {basics.email && <Chip icon={Mail}>{basics.email}</Chip>}
            {basics.phone && <Chip icon={Phone}>{basics.phone}</Chip>}
            {(basics.city || basics.country) && (
              <Chip icon={MapPin}>{[basics.city, basics.country].filter(Boolean).join(", ")}</Chip>
            )}
            {basics.university && <Chip icon={GraduationCap}>{basics.university}</Chip>}
          </div>
        </div>
      </BentoCard>

      {/* EDUCATION — top middle, big stat */}
      <BentoCard
        icon={GraduationCap}
        subtitle="Section 02"
        title="Education"
        pct={ep}
        accent="coral"
        isEmpty={ep === 0}
        onClick={() => onOpen("education")}
        className="md:col-span-2"
      >
        <div className="flex items-end justify-between">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">CGPA</div>
            <div className="font-serif text-4xl font-semibold tabular-nums leading-none text-foreground">
              {education.cgpa || "—"}
              {education.cgpa && (
                <span className="ml-1 text-base font-medium text-muted-foreground">/{education.cgpaScale}</span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-right">
            <Stat label="10th" value={education.tenth || "—"} />
            <Stat label="12th" value={education.twelfth || "—"} />
          </div>
        </div>
        {education.courses.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {education.courses.slice(0, 3).map((c) => (
              <span key={c} className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium text-foreground ring-1 ring-border/50">
                {c}
              </span>
            ))}
            {education.courses.length > 3 && (
              <span className="text-[10px] text-muted-foreground">+{education.courses.length - 3}</span>
            )}
          </div>
        )}
      </BentoCard>

      {/* HERO IMAGE TILE — top-right, spans 2 rows, image fills tile */}
      <div
        className="relative col-span-1 overflow-hidden rounded-3xl border border-white/10 md:col-span-2 md:row-span-2"
        style={{
          boxShadow:
            "inset 0 1px 0 rgba(255,255,255,0.85), 0 1px 2px rgba(0,0,0,0.04), 0 30px 60px -24px color-mix(in oklch, var(--accent-purple) 40%, transparent)",
        }}
      >
        <img
          src={heroImg}
          alt="Students preparing for their careers together"
          className="absolute inset-0 h-full w-full object-cover"
          width={896}
          height={1024}
          loading="lazy"
        />

        {/* bottom legibility gradient behind caption */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/30 to-transparent"
        />

        {/* floating caption card — unchanged */}
        <div className="absolute inset-x-3 bottom-3 z-20 rounded-2xl border border-white/40 bg-white/55 p-4 backdrop-blur-xl">
          <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--accent-purple)]">
            Build your story
          </div>
          <div className="mt-0.5 font-serif text-base font-semibold leading-tight text-foreground">
            Crafting a profile that opens many opportunities.
          </div>
        </div>
      </div>

      {/* PROJECTS & CERTS — middle row */}
      <BentoCard
        icon={FolderGit2}
        subtitle="Section 03"
        title="Projects & Certs"
        pct={pp}
        accent="yellow"
        isEmpty={pp === 0}
        onClick={() => onOpen("projects")}
        className="md:col-span-2"
      >
        <div className="grid grid-cols-2 gap-3">
          <CountTile
            label="Projects"
            count={education.projects.length}
            preview={education.projects[0]?.title}
          />
          <CountTile
            label="Certs"
            count={education.certifications.length}
            preview={education.certifications[0]?.name}
          />
        </div>
      </BentoCard>

      {/* GOALS & ASPIRATIONS — bottom-left, large */}
      <BentoCard
        icon={Target}
        subtitle="Section 05"
        title="Goals & Aspirations"
        pct={gp}
        accent="green"
        isEmpty={gp === 0}
        onClick={() => onOpen("goals")}
        className="md:col-span-3"
      >
        <div className="space-y-3">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Target role</div>
            <div className="mt-0.5 font-serif text-xl font-semibold leading-tight text-foreground">
              {goals.targetRole || <span className="text-muted-foreground/60">Add your dream role</span>}
            </div>
          </div>
          {goals.dreamCompanies.length > 0 && (
            <div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Dream companies</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {goals.dreamCompanies.slice(0, 5).map((c) => (
                  <span key={c} className="rounded-md bg-white/70 px-2 py-0.5 text-[11px] font-medium text-foreground ring-1 ring-border/50">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}
          {goals.oneYearGoal && (
            <p className="line-clamp-2 text-xs italic text-foreground/70">
              "{goals.oneYearGoal}"
            </p>
          )}
        </div>
      </BentoCard>

      {/* LINKS — small */}
      <BentoCard
        icon={Link2}
        subtitle="Section 04"
        title="Profile Links"
        pct={lp}
        accent="indigo"
        isEmpty={lp === 0}
        onClick={() => onOpen("links")}
        className="md:col-span-2"
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <SocialDot icon={Linkedin} on={!!education.linkedin} />
            <SocialDot icon={Github} on={!!education.github} />
            <SocialDot icon={Globe} on={!!education.portfolio} />
          </div>
          <div className="space-y-1 text-[11px] text-foreground/70">
            <LinkLine label="LinkedIn" on={!!education.linkedin} />
            <LinkLine label="GitHub" on={!!education.github} />
            <LinkLine label="Portfolio" on={!!education.portfolio} />
          </div>
        </div>
      </BentoCard>

      {/* STRENGTHS & GAPS — actionable mini-summary */}
      <StrengthsGapsTile
        rows={[
          { key: "basics", label: "Basics", pct: bp, color: "var(--accent-purple)" },
          { key: "education", label: "Education", pct: ep, color: "var(--accent-coral)" },
          { key: "projects", label: "Projects", pct: pp, color: "var(--accent-yellow)" },
          { key: "links", label: "Links", pct: lp, color: "var(--accent-indigo)" },
          { key: "goals", label: "Goals", pct: gp, color: "var(--accent-green)" },
        ]}
        onOpen={onOpen}
      />
    </div>
  );
}

function Chip({ icon: Icon, children, dark }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode; dark?: boolean }) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <Icon className={dark ? "h-3 w-3 text-background/55" : "h-3 w-3 text-muted-foreground"} />
      <span className="truncate">{children}</span>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold tabular-nums text-foreground">{value}</div>
    </div>
  );
}

function CountTile({
  label,
  count,
  preview,
  tone = "light",
}: {
  label: string;
  count: number;
  preview?: string;
  tone?: "light" | "dark";
}) {
  const isDark = tone === "dark";
  return (
    <div
      className={
        isDark
          ? "rounded-xl bg-background/10 p-3 ring-1 ring-background/15"
          : "rounded-xl bg-white/60 p-3 ring-1 ring-border/50"
      }
    >
      <div className="flex items-baseline gap-1.5">
        <span
          className={
            isDark
              ? "font-serif text-2xl font-semibold tabular-nums text-background"
              : "font-serif text-2xl font-semibold tabular-nums text-foreground"
          }
        >
          {count}
        </span>
        <span
          className={
            isDark
              ? "text-[10px] font-medium uppercase tracking-wider text-background/60"
              : "text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
          }
        >
          {label}
        </span>
      </div>
      {preview && (
        <div
          className={
            isDark
              ? "mt-1 truncate text-xs text-background/70"
              : "mt-1 truncate text-xs text-muted-foreground"
          }
        >
          {preview}
        </div>
      )}
    </div>
  );
}

function SocialDot({ icon: Icon, on, dark }: { icon: React.ComponentType<{ className?: string }>; on: boolean; dark?: boolean }) {
  return (
    <span
      className={
        on
          ? "grid h-7 w-7 place-items-center rounded-full bg-[var(--accent-green)] text-primary-foreground shadow-sm"
          : dark
            ? "grid h-7 w-7 place-items-center rounded-full bg-white/10 text-background/50 ring-1 ring-inset ring-white/15"
            : "grid h-7 w-7 place-items-center rounded-full bg-white/70 text-muted-foreground/60 ring-1 ring-border/50"
      }
    >
      <Icon className="h-3.5 w-3.5" />
    </span>
  );
}

function LinkLine({ label, on, dark }: { label: string; on: boolean; dark?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      <span
        className={
          on
            ? "text-[var(--accent-green)] font-medium"
            : dark
              ? "text-background/40"
              : "text-muted-foreground/50"
        }
      >
        {on ? "Connected" : "—"}
      </span>
    </div>
  );
}

type GapRow = { key: SectionKey; label: string; pct: number; color: string };

function StrengthsGapsTile({ rows, onOpen }: { rows: GapRow[]; onOpen: (k: SectionKey) => void }) {
  const allDone = rows.every((r) => r.pct >= 100);
  const weakest = [...rows].sort((a, b) => a.pct - b.pct)[0];

  return (
    <div
      className="relative col-span-1 flex flex-col overflow-hidden rounded-3xl border border-white/60 bg-white/55 p-5 backdrop-blur-xl backdrop-saturate-150 md:col-span-1"
      style={{
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.85), 0 1px 2px rgba(0,0,0,0.04), 0 22px 50px -22px color-mix(in oklch, var(--accent-purple) 32%, transparent)",
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in oklch, var(--accent-purple) 22%, transparent), transparent 70%)",
        }}
      />

      <div className="relative z-10 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--accent-purple)]">
        <Sparkles className="h-3 w-3" /> Strengths & gaps
      </div>

      <div className="relative z-10 mt-3 flex-1 space-y-2">
        {rows.map((r) => {
          const done = r.pct >= 100;
          return (
            <button
              key={r.key}
              type="button"
              onClick={() => onOpen(r.key)}
              className="group flex w-full items-center gap-2 text-left"
              title={`${r.label} · ${r.pct}%`}
            >
              <span className="w-16 truncate text-[11px] font-medium text-foreground/80 group-hover:text-foreground">
                {r.label}
              </span>
              <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
                <span
                  className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                  style={{ width: `${r.pct}%`, background: r.color }}
                />
              </span>
              {done ? (
                <Check className="h-3 w-3 text-[var(--accent-green)]" />
              ) : (
                <span className="w-7 text-right text-[10px] font-medium tabular-nums text-muted-foreground">
                  {r.pct}%
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="relative z-10 mt-4">
        {allDone ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-green-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-green)] ring-1 ring-inset ring-[var(--accent-green)]/20">
            <Check className="h-3 w-3" /> Ready to share
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onOpen(weakest.key)}
            className="group inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-purple)] hover:text-[color:var(--primary)]"
          >
            Fix next → {weakest.label}
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </button>
        )}
      </div>
    </div>
  );
}
