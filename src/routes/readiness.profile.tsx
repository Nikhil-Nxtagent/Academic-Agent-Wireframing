import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { ProfileProvider, useProfile } from "@/components/profile/profile-store";
import {
  basicsCompletion,
  educationCompletion,
  projectsCompletion,
  linksCompletion,
  goalsCompletion,
} from "@/components/profile/schemas";
import { ProfileV2, type SectionKey } from "@/components/profile/v2/profile-v2";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/readiness/profile")({
  component: () => (
    <ProfileProvider>
      <ProfilePage />
    </ProfileProvider>
  ),
});

const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: "basics", label: "Basics" },
  { key: "education", label: "Education" },
  { key: "projects", label: "Projects & Certs" },
  { key: "links", label: "Profile Links" },
  { key: "goals", label: "Goals & Aspirations" },
];

function ProfilePage() {
  const { basics, education, goals } = useProfile();
  const [active, setActive] = useState<SectionKey | null>(null);

  const pcts: Record<SectionKey, number> = {
    basics: basicsCompletion(basics).pct,
    education: educationCompletion(education).pct,
    projects: projectsCompletion(education).pct,
    links: linksCompletion(education).pct,
    goals: goalsCompletion(goals).pct,
  };

  const completedCount = SECTIONS.filter((s) => pcts[s.key] >= 100).length;
  const nextSection = SECTIONS.find((s) => pcts[s.key] < 100) ?? null;
  const allDone = nextSection === null;

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-8">
      {!active && (
        <header className="px-1 sm:px-2">
          <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[color:var(--primary)]/70">
            Your profile · {SECTIONS.length} sections
          </div>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Your profile, at a glance.
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Five sections shape how recruiters see you. Tap any tile below to edit — your resume preview updates instantly.
          </p>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                {SECTIONS.map((s) => {
                  const p = pcts[s.key];
                  const state = p >= 100 ? "done" : p > 0 ? "partial" : "empty";
                  return (
                    <button
                      key={s.key}
                      type="button"
                      title={`${s.label} · ${p}%`}
                      onClick={() => setActive(s.key)}
                      className={cn(
                        "h-2.5 w-2.5 rounded-full transition-all hover:scale-125",
                        state === "done" && "bg-[color:var(--primary)]",
                        state === "partial" && "bg-[color:var(--primary)]/45 ring-1 ring-inset ring-[color:var(--primary)]/55",
                        state === "empty" && "bg-foreground/10 ring-1 ring-inset ring-foreground/15",
                      )}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {completedCount} of {SECTIONS.length} complete
              </span>
            </div>

            {allDone ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--accent-green)]/25 bg-white px-3 py-1.5 text-xs font-medium text-[color:var(--accent-green)]">
                <Check className="h-3.5 w-3.5" /> All set — review anytime
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setActive(nextSection.key)}
                className="group inline-flex items-center gap-2 self-start rounded-full border border-[color:var(--primary)]/25 bg-white px-4 py-2 text-xs font-semibold text-[color:var(--primary)] transition-all hover:-translate-y-0.5 hover:shadow-sm sm:self-auto"
              >
                Continue with {nextSection.label}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
        </header>
      )}

      <ProfileV2 active={active} onActiveChange={setActive} />
    </div>
  );
}
