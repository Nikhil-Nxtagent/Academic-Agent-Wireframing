import { useState } from "react";
import { ArrowLeft, ArrowRight, User, GraduationCap, FolderGit2, Link2, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProfile } from "../profile-store";
import {
  basicsCompletion,
  educationCompletion,
  projectsCompletion,
  linksCompletion,
  goalsCompletion,
} from "../schemas";
import { ResumePreview, type PreviewSection } from "./resume-preview";
import { BentoOverview } from "./bento-overview";

import { BasicsStep } from "./steps/basics-step";
import { EducationStep } from "./steps/education-step";
import { ProjectsStep } from "./steps/projects-step";
import { LinksStep } from "./steps/links-step";
import { GoalsStep } from "./steps/goals-step";

export type SectionKey = "basics" | "education" | "projects" | "links" | "goals";

const ORDER: SectionKey[] = ["basics", "education", "projects", "links", "goals"];

const META: Record<SectionKey, { label: string; subtitle: string; icon: typeof User; preview: PreviewSection }> = {
  basics: { label: "Basics", subtitle: "Who you are", icon: User, preview: "basics" },
  education: { label: "Education", subtitle: "Academic journey", icon: GraduationCap, preview: "education" },
  projects: { label: "Projects & Certifications", subtitle: "Show your work", icon: FolderGit2, preview: "projects" },
  links: { label: "Profile Links", subtitle: "Where to find you online", icon: Link2, preview: "links" },
  goals: { label: "Goals & Aspirations", subtitle: "Where you're headed", icon: Target, preview: "goals" },
};

export function ProfileV2({
  active: activeProp,
  onActiveChange,
}: {
  active?: SectionKey | null;
  onActiveChange?: (k: SectionKey | null) => void;
} = {}) {
  const [activeState, setActiveState] = useState<SectionKey | null>(null);
  const isControlled = activeProp !== undefined;
  const active = isControlled ? activeProp : activeState;
  const setActive = (k: SectionKey | null) => {
    if (!isControlled) setActiveState(k);
    onActiveChange?.(k);
  };

  if (!active) {
    return <BentoOverview onOpen={setActive} />;
  }

  return <Editor active={active} onChange={setActive} onClose={() => setActive(null)} />;
}

function Editor({
  active,
  onChange,
  onClose,
}: {
  active: SectionKey;
  onChange: (k: SectionKey) => void;
  onClose: () => void;
}) {
  const { basics, education, goals } = useProfile();
  const meta = META[active];
  const Icon = meta.icon;

  const pct =
    active === "basics" ? basicsCompletion(basics).pct
      : active === "education" ? educationCompletion(education).pct
      : active === "projects" ? projectsCompletion(education).pct
      : active === "links" ? linksCompletion(education).pct
      : goalsCompletion(goals).pct;

  const idx = ORDER.indexOf(active);
  const next = idx < ORDER.length - 1 ? ORDER[idx + 1] : null;

  return (
    <div className="animate-fade-in space-y-5">
      {/* top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/80 px-4 py-3 backdrop-blur-xl">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to overview
        </button>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">Section</span>
          <span className="font-medium text-foreground">{meta.label}</span>
          <span className="rounded-full bg-[var(--accent-purple-soft)] px-2 py-0.5 font-semibold tabular-nums text-[var(--accent-purple)]">
            {pct}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <ResumePreview activeStep={meta.preview} onSectionClick={(s) => {
            const k = (Object.keys(META) as SectionKey[]).find((x) => META[x].preview === s);
            if (k) onChange(k);
          }} />
        </div>

        <div className="rounded-3xl border border-border/60 bg-card/80 p-6 shadow-[var(--shadow-card)] backdrop-blur-xl sm:p-8">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent-purple-soft)] text-[var(--accent-purple)] ring-1 ring-border/50">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
                  {meta.label}
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {meta.subtitle} · watch your resume update on the left
                </p>
              </div>
            </div>
            
          </div>

          <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--accent-purple)] to-primary transition-all duration-700 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div key={active} className="animate-fade-in space-y-4">
            {active === "basics" && <BasicsStep />}
            {active === "education" && <EducationStep />}
            {active === "projects" && <ProjectsStep />}
            {active === "links" && <LinksStep />}
            {active === "goals" && <GoalsStep />}
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-border/60 pt-5">
            <Button type="button" variant="ghost" onClick={onClose}>
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Save & return
            </Button>
            {next ? (
              <Button
                type="button"
                onClick={() => onChange(next)}
                className="bg-[var(--accent-purple)] text-primary-foreground hover:bg-[var(--accent-purple)]/90"
              >
                Continue to {META[next].label}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={onClose}
                className="bg-[var(--accent-green)] text-primary-foreground hover:bg-[var(--accent-green)]/90"
              >
                Done
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
