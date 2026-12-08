import { Clock, ChevronRight, Bell, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { AcademicAssessment } from "./mock-data";

function parseDateTile(s: string): { month: string; day: string } {
  const m = s.match(/^([A-Za-z]{3,})\s+(\d{1,2})/);
  if (!m) return { month: "", day: "" };
  return { month: m[1].slice(0, 3).toUpperCase(), day: String(parseInt(m[2], 10)) };
}

export function AcademicAssessmentCard({ a }: { a: AcademicAssessment }) {
  const title = `${a.subject}: Round ${a.round}`;
  const isUpcoming = a.status === "upcoming";
  const refDate = (isUpcoming && a.opensOn) || a.deadline;
  const { month, day } = parseDateTile(refDate);

  return (
    <div className="group flex flex-col rounded-2xl border border-border bg-card p-5 shadow-[0_10px_30px_-18px_color-mix(in_oklch,var(--primary)_30%,transparent)] transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_18px_40px_-18px_color-mix(in_oklch,var(--primary)_40%,transparent)]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-primary">
            {isUpcoming ? "Upcoming" : "Active"}
          </div>
          <h3 className="text-base font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
            {title}
          </h3>
        </div>
        <div className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_10px_20px_-8px_color-mix(in_oklch,var(--primary)_50%,transparent)] transition-transform duration-300 group-hover:scale-105">
          <span className="text-[9px] font-bold uppercase tracking-wider opacity-90">
            {month}
          </span>
          <span className="text-xl font-extrabold leading-none">{day}</span>
        </div>
      </div>

      <p className="mb-5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {a.description}
      </p>

      <div className="mb-5 flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
            <Clock className="h-3.5 w-3.5" />
          </div>
          <span className="text-[11px] font-semibold text-foreground/80">
            {a.durationLabel}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
            {isUpcoming ? (
              <Bell className="h-3.5 w-3.5" />
            ) : (
              <CalendarClock className="h-3.5 w-3.5" />
            )}
          </div>
          <span className="text-[11px] font-semibold text-foreground/80">
            {isUpcoming ? `Opens ${a.opensOn}` : `Due ${a.deadline}`}
          </span>
        </div>
      </div>

      {isUpcoming ? (
        <Button disabled variant="outline" size="sm" className="mt-auto w-full rounded-xl">
          Take Assessment
        </Button>
      ) : (
        <Button
          onClick={() => toast.info(`Starting ${title}`)}
          variant="outline"
          size="sm"
          className="mt-auto w-full rounded-xl border-2 border-primary font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
        >
          Take Assessment
          <ChevronRight className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
