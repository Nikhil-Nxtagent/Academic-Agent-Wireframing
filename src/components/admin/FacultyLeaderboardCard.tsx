import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveContainer, LineChart, Line } from "recharts";
import { Users, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

function bandAccent(score: number) {
  if (score >= 75) return { fg: "text-accent-green", bg: "var(--color-accent-green)" };
  if (score >= 60) return { fg: "text-accent-indigo", bg: "var(--color-accent-indigo)" };
  if (score >= 40) return { fg: "text-accent-yellow", bg: "var(--color-accent-yellow)" };
  return { fg: "text-accent-coral", bg: "var(--color-accent-coral)" };
}

export interface FacultyLeaderRow {
  key: string;
  name: string;
  email: string;
  subjectCount: number;
  subjectCodes: string[];
  students: number;
  avgScore: number;
  practice: number;
  atRisk: number;
  spark: Array<{ v: number }>;
}

type SortKey = "avgScore" | "practice" | "students" | "atRisk";

export function FacultyLeaderboardCard({
  title,
  rows,
  activeFacultyId,
  onSelectFaculty,
}: {
  title: string;
  rows: FacultyLeaderRow[];
  activeFacultyId?: string | null;
  onSelectFaculty?: (id: string | null) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("avgScore");
  const [dir, setDir] = useState<"asc" | "desc">("desc");

  const sorted = [...rows].sort((a, b) => {
    const mult = dir === "asc" ? 1 : -1;
    return (a[sortKey] - b[sortKey]) * mult;
  });

  const bottom = sorted.length > 1 ? [...sorted].sort((a, b) => a.avgScore - b.avgScore)[0] : null;

  const setSort = (k: SortKey) => {
    if (sortKey === k) setDir(dir === "asc" ? "desc" : "asc");
    else {
      setSortKey(k);
      setDir(k === "atRisk" ? "desc" : "desc");
    }
  };

  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-indigo-soft text-accent-indigo">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Faculty leaderboard</div>
              <div className="text-base font-semibold">{title}</div>
              <div className="text-xs text-muted-foreground">{rows.length} faculty · click a row to focus</div>
            </div>
          </div>
          {bottom && bottom.avgScore < 60 && (
            <Badge variant="secondary" className="bg-accent-coral-soft text-accent-coral hover:bg-accent-coral-soft">
              Needs attention · {bottom.name.split(" ").slice(-1)[0]}
            </Badge>
          )}
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No faculty in this scope.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-2 text-left font-medium">Faculty</th>
                  <th className="px-2 text-left font-medium">Subjects</th>
                  <th className="px-2 text-right font-medium">
                    <button onClick={() => setSort("students")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Students <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-2 text-right font-medium">
                    <button onClick={() => setSort("avgScore")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Avg <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-2 text-right font-medium">
                    <button onClick={() => setSort("practice")} className="inline-flex items-center gap-1 hover:text-foreground">
                      Practice <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-2 text-right font-medium">
                    <button onClick={() => setSort("atRisk")} className="inline-flex items-center gap-1 hover:text-foreground">
                      At-risk <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="pl-2 pr-0 text-right font-medium">14d</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => {
                  const acc = bandAccent(r.avgScore);
                  const pacc = bandAccent(r.practice);
                  const isActive = activeFacultyId === r.key;
                  return (
                    <tr
                      key={r.key}
                      onClick={() => onSelectFaculty?.(isActive ? null : r.key)}
                      className={cn(
                        "cursor-pointer border-b last:border-0 transition-colors",
                        isActive ? "bg-accent-purple-soft/40" : "hover:bg-muted/40",
                      )}
                    >
                      <td className="py-2.5 pr-2">
                        <div className="font-medium">{r.name}</div>
                        <div className="text-[11px] text-muted-foreground">{r.email}</div>
                      </td>
                      <td className="px-2">
                        <div className="flex flex-wrap gap-1">
                          {r.subjectCodes.slice(0, 3).map((c) => (
                            <span key={c} className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
                              {c}
                            </span>
                          ))}
                          {r.subjectCodes.length > 3 && (
                            <span className="text-[10px] text-muted-foreground">+{r.subjectCodes.length - 3}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-2 text-right tabular-nums">{r.students}</td>
                      <td className={cn("px-2 text-right font-semibold tabular-nums", acc.fg)}>{r.avgScore}%</td>
                      <td className={cn("px-2 text-right tabular-nums", pacc.fg)}>{r.practice}%</td>
                      <td className="px-2 text-right">
                        {r.atRisk > 0 ? (
                          <Badge variant="secondary" className="bg-accent-coral-soft text-accent-coral hover:bg-accent-coral-soft">
                            {r.atRisk}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className="pl-2 pr-0">
                        <div className="ml-auto h-7 w-20">
                          <ResponsiveContainer>
                            <LineChart data={r.spark}>
                              <Line type="monotone" dataKey="v" stroke={acc.bg} strokeWidth={1.5} dot={false} />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
