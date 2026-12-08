import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { buildHeatmap } from "../mock-data";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

function shadeFor(count: number) {
  if (count <= 0) return "bg-muted";
  if (count === 1) return "bg-emerald-200";
  if (count === 2) return "bg-emerald-400";
  if (count === 3) return "bg-emerald-600";
  return "bg-emerald-800";
}

export function PracticeHeatmap() {
  const cells = useMemo(() => buildHeatmap(2025), []);

  // Build weeks: Sunday-start columns, 7 rows.
  const weeks: { count: number; date: Date }[][] = [];
  let current: { count: number; date: Date }[] = [];
  // Pad first week with empties so day 0 lands on the right row.
  const firstDay = cells[0]?.date.getDay() ?? 0;
  for (let i = 0; i < firstDay; i++) current.push({ count: -1, date: new Date(0) });
  for (const c of cells) {
    current.push(c);
    if (current.length === 7) {
      weeks.push(current);
      current = [];
    }
  }
  if (current.length) weeks.push(current);

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex gap-3">
        <div className="mt-5 flex flex-col gap-[3px] text-[10px] text-muted-foreground">
          {DAY_LABELS.map((d, i) => (
            <div key={i} className="h-[12px] leading-none">
              {d}
            </div>
          ))}
        </div>
        <div>
          <div
            className="grid grid-cols-12 text-[11px] text-muted-foreground"
            style={{ width: weeks.length * 15 }}
          >
            {MONTHS.map((m) => (
              <div key={m} className="text-left">
                {m}
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-[3px]">
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-[3px]">
                {week.map((c, di) => (
                  <div
                    key={di}
                    title={c.count >= 0 ? `${c.date.toDateString()} — ${c.count} sessions` : ""}
                    className={cn(
                      "h-[12px] w-[12px] rounded-[2px]",
                      c.count < 0 ? "opacity-0" : shadeFor(c.count),
                    )}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>Less assessment submissions</span>
            <span className="h-3 w-3 rounded-[2px] bg-muted" />
            <span className="h-3 w-3 rounded-[2px] bg-emerald-200" />
            <span className="h-3 w-3 rounded-[2px] bg-emerald-400" />
            <span className="h-3 w-3 rounded-[2px] bg-emerald-600" />
            <span className="h-3 w-3 rounded-[2px] bg-emerald-800" />
            <span>More assessment submissions</span>
          </div>
        </div>
      </div>
    </div>
  );
}
