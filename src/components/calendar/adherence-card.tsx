import { Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ADHERENCE } from "./mock-data";

function formatMinutes(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function AdherenceCard() {
  const onTrack = ADHERENCE.filter((d) => d.ratio >= 0.7).length;
  const avg = Math.round(
    (ADHERENCE.reduce((sum, d) => sum + d.ratio, 0) / ADHERENCE.length) * 100,
  );
  const totalMinutes = ADHERENCE.reduce((sum, d) => sum + d.minutes, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly adherence</CardTitle>
        <p className="text-xs text-muted-foreground">
          {onTrack} of {ADHERENCE.length} days on plan
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="flex items-end gap-2">
              <span className="text-3xl font-bold tracking-tight text-foreground">{avg}%</span>
              <span className="pb-1 text-xs text-muted-foreground">on track</span>
            </div>
          </div>
          <div className="rounded-lg border border-border p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              Total practice
            </div>
            <div className="mt-1 text-xl font-bold tracking-tight text-foreground">
              {formatMinutes(totalMinutes)}
            </div>
            <div className="text-[11px] text-muted-foreground">this week</div>
          </div>
        </div>
        <div className="mt-4 flex h-20 items-end justify-between gap-1.5">
          {ADHERENCE.map((d) => (
            <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-16 w-full items-end">
                <div
                  className={cn(
                    "w-full rounded-sm",
                    d.ratio >= 0.7 ? "bg-primary" : "bg-primary/30",
                  )}
                  style={{ height: `${Math.max(d.ratio * 100, 8)}%` }}
                />
              </div>
              <span className="text-[10px] text-muted-foreground">{d.day}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
