import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AcademicSubjectDetail } from "../subject-detail";
import customPracticeIcon from "@/assets/custom-practice-icon.png.asset.json";

export function CustomPracticeSection({
  detail,
}: {
  detail: AcademicSubjectDetail;
}) {
  const subjectId = detail.subject.id;
  const pastAttempts = detail.practiceItems.filter((p) => p.attemptedAt).length;

  return (
    <Link
      to="/academic/dashboard/$subjectId/custom-practice"
      params={{ subjectId }}
      className={cn(
        "group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl border border-border bg-gradient-to-r from-primary/5 via-card to-card p-4 text-left transition-all",
        "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
      )}
    >
      <img
        src={customPracticeIcon.url}
        alt=""
        className="h-28 w-28 shrink-0 object-contain"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            Custom Practice
          </h2>
          <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
            Build your own
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Build a practice test tailored to your weak chapters, difficulty, and
          time.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            Chapters · Topics · Difficulty · Timer
          </span>
          {pastAttempts > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-medium tabular-nums text-primary">
              {pastAttempts} past test{pastAttempts === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </div>
      <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-all group-hover:opacity-90">
        Start practice
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}
