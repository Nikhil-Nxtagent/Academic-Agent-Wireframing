import { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
  Tooltip,
  Cell,
} from "recharts";
import { currentUser } from "@/lib/user";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SUBJECTS } from "../mock-data";
import { PracticeHeatmap } from "./heatmap";

function colorFor(score: number) {
  if (score === 0) return "#1f2937"; // dark = not attempted
  if (score < 35) return "#ef4444";
  if (score < 60) return "#f59e0b";
  return "#10b981";
}

export function PracticeAnalytics() {
  const [subjectId, setSubjectId] = useState<string>("all");
  const [chapterId, setChapterId] = useState<string>("all");

  const subject = subjectId === "all" ? null : (SUBJECTS.find((s) => s.id === subjectId) ?? null);
  const chapter =
    subject && chapterId !== "all"
      ? (subject.chapters.find((c) => c.id === chapterId) ?? null)
      : null;

  const topics = useMemo(() => {
    if (chapter) return chapter.topics;
    if (subject) return subject.chapters.flatMap((c) => c.topics);
    return SUBJECTS.flatMap((s) => s.chapters.flatMap((c) => c.topics));
  }, [subject, chapter]);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-foreground">
        Hello <span className="text-primary">{currentUser.name}</span>
      </h2>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-base font-semibold text-foreground">Topic Scores Overview</div>
            <p className="text-xs text-muted-foreground">
              View your test scores across all topics. Use the subject and chapter filters above to
              drill down into specific areas.
            </p>
          </div>
          <div className="flex gap-2">
            <div className="w-40">
              <Select
                value={subjectId}
                onValueChange={(v) => {
                  setSubjectId(v);
                  setChapterId("all");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Subjects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Subjects</SelectItem>
                  {SUBJECTS.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-40">
              <Select value={chapterId} onValueChange={setChapterId} disabled={!subject}>
                <SelectTrigger>
                  <SelectValue placeholder="Chapters" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Chapters</SelectItem>
                  {subject?.chapters.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="mt-4 h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topics.map((t, i) => ({ ...t, idx: i }))}
              margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="idx" hide />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  fontSize: 12,
                }}
                labelFormatter={(_, payload) => payload?.[0]?.payload?.name ?? ""}
                formatter={(v: number) => [`${v}%`, "Score"]}
              />
              <ReferenceLine
                y={70}
                stroke="var(--primary)"
                strokeDasharray="4 4"
                label={{ value: "70", position: "left", fill: "var(--primary)", fontSize: 11 }}
              />
              <Bar dataKey="score" radius={[2, 2, 0, 0]}>
                {topics.map((t, i) => (
                  <Cell key={i} fill={colorFor(t.score)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 flex items-center justify-end gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-foreground" /> Topic score is 0
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t border-dashed border-primary" /> Ideal Score
          </span>
          <span>All {topics.length} topics</span>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="text-base font-semibold text-foreground">My Practice Tracker</div>
        <p className="text-xs text-muted-foreground">
          Track your completion activity by day and month. Darker shades mean more assessments
        </p>
        <div className="mt-4">
          <PracticeHeatmap />
        </div>
      </div>
    </div>
  );
}
