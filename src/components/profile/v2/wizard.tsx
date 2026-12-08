import { type ReactNode } from "react";
import { ArrowLeft, ArrowRight, User, GraduationCap, FolderGit2, Link2, Target, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type StepKey = "basics" | "education" | "projects" | "links" | "goals";

export const STEPS: { key: StepKey; label: string; icon: typeof User }[] = [
  { key: "basics", label: "Basics", icon: User },
  { key: "education", label: "Education", icon: GraduationCap },
  { key: "projects", label: "Projects & Certs", icon: FolderGit2 },
  { key: "links", label: "Links", icon: Link2 },
  { key: "goals", label: "Goals", icon: Target },
];

type Props = {
  active: StepKey;
  onChange: (k: StepKey) => void;
  children: ReactNode;
};

export function Wizard({ active, onChange, children }: Props) {
  const idx = STEPS.findIndex((s) => s.key === active);
  const pct = Math.round(((idx + 1) / STEPS.length) * 100);
  const prev = idx > 0 ? STEPS[idx - 1].key : null;
  const next = idx < STEPS.length - 1 ? STEPS[idx + 1].key : null;
  const current = STEPS[idx];

  return (
    <div className="rounded-3xl border border-border/60 bg-card/80 p-6 shadow-[var(--shadow-card)] backdrop-blur-xl sm:p-8">
      {/* progress */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-xs font-medium">
          <span className="text-muted-foreground">
            Step {idx + 1} of {STEPS.length}
          </span>
          <span className="text-[var(--accent-purple)]">{pct}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[var(--accent-purple)] to-primary transition-all duration-700 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* step rail */}
      <div className="mb-6 flex flex-wrap items-center gap-1.5">
        {STEPS.map((s, i) => {
          const isActive = s.key === active;
          const isDone = i < idx;
          const Icon = s.icon;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => onChange(s.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-200",
                isActive
                  ? "border-[var(--accent-purple)] bg-[var(--accent-purple)] text-primary-foreground shadow-sm"
                  : isDone
                  ? "border-[var(--accent-purple)]/30 bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]"
                  : "border-border bg-card text-muted-foreground hover:border-[var(--accent-purple)]/40 hover:text-foreground",
              )}
            >
              {isDone ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
              {s.label}
            </button>
          );
        })}
      </div>

      {/* heading */}
      <div className="mb-5">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          {current.label}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Watch your resume update on the left as you type.
        </p>
      </div>

      {/* step body — keyed for cross-fade */}
      <div key={active} className="animate-fade-in space-y-4">
        {children}
      </div>

      {/* nav */}
      <div className="mt-8 flex items-center justify-between border-t border-border/60 pt-5">
        <Button
          type="button"
          variant="ghost"
          disabled={!prev}
          onClick={() => prev && onChange(prev)}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
        </Button>
        <Button
          type="button"
          disabled={!next}
          onClick={() => next && onChange(next)}
          className="bg-[var(--accent-purple)] text-primary-foreground hover:bg-[var(--accent-purple)]/90"
        >
          {next ? "Next" : "Done"}
          <ArrowRight className="ml-1.5 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
