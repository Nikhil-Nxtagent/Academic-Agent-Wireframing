import { Card, CardContent } from "@/components/ui/card";
import { ResponsiveContainer, LineChart, Line } from "recharts";
import { Delta } from "@/components/admin/common";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  delta,
  invertDelta,
  accent = "green",
  icon,
  trend,
  chips,
}: {
  label: string;
  value: string;
  delta: number | null;
  invertDelta?: boolean;
  accent?: "green" | "indigo" | "purple" | "coral" | "yellow";
  icon: React.ReactNode;
  trend?: Array<{ v: number }>;
  chips?: Array<{ label: string; value: string | number }>;
}) {
  const accentMap = {
    green: { bg: "bg-accent-green-soft", fg: "text-accent-green", stroke: "var(--color-accent-green)" },
    indigo: { bg: "bg-accent-indigo-soft", fg: "text-accent-indigo", stroke: "var(--color-accent-indigo)" },
    purple: { bg: "bg-accent-purple-soft", fg: "text-accent-purple", stroke: "var(--color-accent-purple)" },
    coral: { bg: "bg-accent-coral-soft", fg: "text-accent-coral", stroke: "var(--color-accent-coral)" },
    yellow: { bg: "bg-accent-yellow-soft", fg: "text-accent-yellow", stroke: "var(--color-accent-yellow)" },
  }[accent];

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
            <div className="mt-2 flex items-baseline gap-2">
              <div className="text-4xl font-semibold">{value}</div>
            </div>
            <div className="mt-1">
              <Delta value={delta} invert={invertDelta} />
            </div>
          </div>
          <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", accentMap.bg, accentMap.fg)}>
            {icon}
          </div>
        </div>

        {trend && trend.length > 0 && (
          <div className="mt-3 h-12">
            <ResponsiveContainer>
              <LineChart data={trend}>
                <Line type="monotone" dataKey="v" stroke={accentMap.stroke} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {chips && chips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((c) => (
              <div
                key={c.label}
                className="rounded-md border bg-muted/40 px-2.5 py-1 text-xs"
              >
                <span className="text-muted-foreground">{c.label}: </span>
                <span className="font-semibold">{c.value}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
