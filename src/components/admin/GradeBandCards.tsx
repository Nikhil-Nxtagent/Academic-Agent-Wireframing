import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface GradeBandInput {
  studentId: string;
  avgScore: number;
}

const BANDS = [
  { letter: "A", min: 80, max: 100, accent: "green", token: "var(--color-accent-green)", soft: "var(--color-accent-green-soft)" },
  { letter: "B", min: 60, max: 79, accent: "indigo", token: "var(--color-accent-indigo)", soft: "var(--color-accent-indigo-soft)" },
  { letter: "C", min: 40, max: 59, accent: "yellow", token: "var(--color-accent-yellow)", soft: "var(--color-accent-yellow-soft)" },
  { letter: "D", min: 20, max: 39, accent: "rose", token: "var(--color-accent-rose)", soft: "var(--color-accent-rose-soft)" },
  { letter: "E", min: 0, max: 19, accent: "coral", token: "var(--color-accent-coral)", soft: "var(--color-accent-coral-soft)" },
] as const;

function bandOf(score: number) {
  if (score >= 80) return 0;
  if (score >= 60) return 1;
  if (score >= 40) return 2;
  if (score >= 20) return 3;
  return 4;
}

export function GradeBandCards({ students }: { students: GradeBandInput[] }) {
  const counts = [0, 0, 0, 0, 0];
  for (const s of students) counts[bandOf(s.avgScore)]++;
  const total = students.length;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {BANDS.map((b, i) => {
        const count = counts[i];
        const pct = total ? Math.round((count / total) * 100) : 0;
        return (
          <Card key={b.letter} className="overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div
                  className={cn("flex h-12 w-12 items-center justify-center rounded-xl text-2xl font-bold")}
                  style={{ background: b.soft, color: b.token }}
                >
                  {b.letter}
                </div>
                <div className="text-right">
                  <div className="text-2xl font-semibold leading-none">{count}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{pct}%</div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>{b.min}–{b.max}</span>
                <span>students</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, background: b.token }}
                />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
