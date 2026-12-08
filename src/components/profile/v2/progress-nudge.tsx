import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useProfile } from "../profile-store";
import {
  basicsCompletion,
  educationCompletion,
  projectsCompletion,
  linksCompletion,
  goalsCompletion,
} from "../schemas";
import type { SectionKey } from "./profile-v2";

type Props = { active: SectionKey };

const milestones = [25, 50, 75, 100] as const;

export function ProgressNudge({ active }: Props) {
  const { basics, education, goals } = useProfile();

  const pct =
    active === "basics" ? basicsCompletion(basics).pct
      : active === "education" ? educationCompletion(education).pct
      : active === "projects" ? projectsCompletion(education).pct
      : active === "links" ? linksCompletion(education).pct
      : goalsCompletion(goals).pct;

  const message = pickMessage(active, pct, basics.fullName, basics.email);

  const fired = useRef<Record<string, boolean>>({});
  useEffect(() => {
    for (const m of milestones) {
      const key = `${active}:${m}`;
      if (pct >= m && !fired.current[key]) {
        fired.current[key] = true;
        if (m === 100) toast.success("Section complete!", { description: "Looking sharp 🎯" });
        else if (m === 75) toast("Almost there", { description: "Just a few more details." });
        else if (m === 50) toast("Halfway through", { description: "You're crushing it." });
        else if (m === 25) toast("Great start", { description: "Keep the momentum going." });
      }
    }
  }, [pct, active]);

  return (
    <div
      key={message}
      className="flex animate-fade-in items-center gap-2 rounded-full border border-[var(--accent-purple)]/20 bg-[var(--accent-purple-soft)]/40 px-3 py-1.5 text-xs text-foreground"
    >
      <Sparkles
        className={
          pct >= 100
            ? "h-3.5 w-3.5 animate-pulse text-[var(--accent-green)]"
            : "h-3.5 w-3.5 text-[var(--accent-purple)]"
        }
      />
      <span className="font-medium">{message}</span>
    </div>
  );
}

function pickMessage(active: SectionKey, pct: number, name: string, email: string) {
  const first = name.trim().split(" ")[0];
  if (pct >= 100) return "Section complete — looking sharp 🎯";
  if (active === "basics") {
    if (pct === 0) return "Let's start with the basics ✨";
    if (first && pct < 40) return `Nice to meet you, ${first} 👋`;
    if (email && pct < 60) return "Great — we can reach you now";
    if (pct < 75) return "Coming together beautifully";
    return "Almost done with basics";
  }
  if (active === "education") {
    if (pct === 0) return "Tell us about your academic journey";
    if (pct < 50) return "Numbers tell a story — keep going";
    return "Strong academic profile shaping up";
  }
  if (active === "projects") {
    if (pct === 0) return "What have you built? Show it off 🚀";
    if (pct < 60) return "Recruiters love projects — add another";
    return "Impressive portfolio in the making";
  }
  if (active === "links") {
    if (pct === 0) return "Help recruiters find you online 🔗";
    if (pct < 80) return "Add another profile to stand out";
    return "Your online presence is solid";
  }
  // goals
  if (pct === 0) return "Where are you headed? Let's map it out";
  if (pct < 50) return "Bold goals attract bold opportunities";
  return "Vision is taking shape ✨";
}
