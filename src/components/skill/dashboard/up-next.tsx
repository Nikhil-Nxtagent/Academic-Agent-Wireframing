import { Link } from "@tanstack/react-router";
import { CalendarDays, ChevronRight } from "lucide-react";
import { ASSESSMENTS } from "../mock-data";

export function UpNext() {
  const upcoming = ASSESSMENTS.filter(
    (a) => a.status === "upcoming" || a.status === "ongoing",
  ).slice(0, 3);

  // Fallback: if mock has no upcoming, show next missed/ongoing as preview
  const items = upcoming.length
    ? upcoming
    : ASSESSMENTS.filter((a) => a.status !== "completed").slice(0, 3);

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-primary" />
          <h3 className="text-base font-semibold text-foreground">Up Next</h3>
        </div>
        <Link to="/readiness/calendar" className="text-xs text-primary hover:underline">
          View all
        </Link>
      </div>

      <ul className="mt-3 space-y-2">
        {items.map((a) => {
          const dateBit = a.deadline.split(",")[0];
          return (
            <li
              key={a.id}
              className="flex items-center gap-3 rounded-lg border border-border p-3"
            >
              <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-md bg-primary/10 text-primary">
                <span className="text-[9px] font-medium uppercase">
                  {dateBit.split(" ")[0]}
                </span>
                <span className="text-sm font-bold leading-none">
                  {dateBit.split(" ")[1]?.replace(",", "")}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">
                  {a.subject} · R{a.round}
                </div>
                <div className="text-xs text-muted-foreground capitalize">{a.status}</div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </li>
          );
        })}
        {items.length === 0 && (
          <li className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Nothing scheduled — enjoy the calm.
          </li>
        )}
      </ul>
    </div>
  );
}
