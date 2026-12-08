import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useMemo, useState } from "react";
import { ChevronRight, AlertTriangle, Search } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  useStore, visibleSubjectIds, topicScoresFor, type TopicScore,
} from "@/data/mockStore";
import { GradePill, scoreToGrade } from "@/components/admin/GradePill";
import { cn } from "@/lib/utils";
import { StudentDrilldownDialog, type StudentDrilldown } from "@/components/admin/StudentDrilldownDialog";
import { WEAK_SCORE_BELOW } from "@/components/admin/StudentExplorer";

export const Route = createFileRoute("/admin/assessments")({
  head: () => ({ meta: [{ title: "Assessments — Faculty" }] }),
  component: FacultyAssessmentsPage,
});

function scoreColor(score: number) {
  if (score >= 75) return "text-accent-green";
  if (score >= 60) return "text-accent-indigo";
  if (score >= 40) return "text-accent-yellow";
  if (score >= 20) return "text-accent-rose";
  return "text-accent-coral";
}

function FacultyAssessmentsPage() {
  const { data, currentUser, currentSemesterId } = useStore();
  const mySubjectIds = visibleSubjectIds(currentUser, data);
  const subSet = new Set(mySubjectIds);
  const mySubjects = data.subjects.filter((s) => subSet.has(s.id));
  const myChapters = data.chapters.filter((c) => subSet.has(c.subjectId));
  const chapterIds = new Set(myChapters.map((c) => c.id));
  const myTopics = data.topics.filter((t) => chapterIds.has(t.chapterId));

  const topicScores = useMemo(
    () => topicScoresFor(currentUser, data, currentSemesterId),
    [currentUser, data, currentSemesterId],
  );

  // Aggregate per topic
  type TopicAgg = {
    topicId: string;
    topicName: string;
    chapterId: string;
    chapterName: string;
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    attempts: number;
    avg: number;
    weak: number; // <60
  };
  const topicAgg: TopicAgg[] = useMemo(() => {
    const byTopic = new Map<string, TopicScore[]>();
    for (const s of topicScores) {
      const arr = byTopic.get(s.topicId) ?? [];
      arr.push(s);
      byTopic.set(s.topicId, arr);
    }
    const topicById = new Map(myTopics.map((t) => [t.id, t]));
    const chapterById = new Map(myChapters.map((c) => [c.id, c]));
    const subjectById = new Map(mySubjects.map((s) => [s.id, s]));
    const out: TopicAgg[] = [];
    for (const [tid, scores] of byTopic) {
      const t = topicById.get(tid);
      if (!t) continue;
      const ch = chapterById.get(t.chapterId)!;
      const sub = subjectById.get(ch.subjectId)!;
      const avg = scores.reduce((a, b) => a + b.score, 0) / scores.length;
      out.push({
        topicId: tid,
        topicName: t.name,
        chapterId: ch.id,
        chapterName: ch.name,
        subjectId: sub.id,
        subjectCode: sub.code,
        subjectName: sub.name,
        attempts: scores.length,
        avg: Math.round(avg),
        weak: scores.filter((s) => s.score < 60).length,
      });
    }
    return out;
  }, [topicScores, myTopics, myChapters, mySubjects]);

  const weakest = useMemo(
    () => [...topicAgg].sort((a, b) => a.avg - b.avg).slice(0, 5),
    [topicAgg],
  );

  // Filters for the breakdown
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [chapterFilter, setChapterFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"avg_asc" | "avg_desc" | "name" | "weak_desc">("avg_asc");

  const visibleChapters = useMemo(
    () => (subjectFilter === "all" ? myChapters : myChapters.filter((c) => c.subjectId === subjectFilter)),
    [myChapters, subjectFilter],
  );

  // Build hierarchical rows: Subject → Chapter → Topic
  type TopicRow = TopicAgg;
  type ChapterRow = {
    chapterId: string;
    chapterName: string;
    subjectId: string;
    attempts: number;
    avg: number;
    weak: number;
    topics: TopicRow[];
  };
  type SubjectRow = {
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    attempts: number;
    avg: number;
    weak: number;
    chapters: ChapterRow[];
  };

  const filteredTopicAgg = useMemo(() => {
    const q = search.trim().toLowerCase();
    return topicAgg.filter((t) => {
      if (subjectFilter !== "all" && t.subjectId !== subjectFilter) return false;
      if (chapterFilter !== "all" && t.chapterId !== chapterFilter) return false;
      if (q && !t.topicName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [topicAgg, subjectFilter, chapterFilter, search]);

  const subjectRows: SubjectRow[] = useMemo(() => {
    const bySub = new Map<string, ChapterRow[]>();
    const byChapter = new Map<string, TopicRow[]>();
    for (const t of filteredTopicAgg) {
      const arr = byChapter.get(t.chapterId) ?? [];
      arr.push(t);
      byChapter.set(t.chapterId, arr);
    }
    for (const [cid, ts] of byChapter) {
      const first = ts[0];
      const attempts = ts.reduce((s, t) => s + t.attempts, 0);
      const avg = Math.round(
        ts.reduce((s, t) => s + t.avg * t.attempts, 0) / Math.max(1, attempts),
      );
      const weak = ts.reduce((s, t) => s + t.weak, 0);
      const sorted = [...ts].sort((a, b) => {
        if (sortBy === "name") return a.topicName.localeCompare(b.topicName);
        if (sortBy === "avg_desc") return b.avg - a.avg;
        if (sortBy === "weak_desc") return b.weak - a.weak;
        return a.avg - b.avg;
      });
      const chRow: ChapterRow = {
        chapterId: cid,
        chapterName: first.chapterName,
        subjectId: first.subjectId,
        attempts,
        avg,
        weak,
        topics: sorted,
      };
      const arr = bySub.get(first.subjectId) ?? [];
      arr.push(chRow);
      bySub.set(first.subjectId, arr);
    }
    const out: SubjectRow[] = [];
    for (const [sid, chs] of bySub) {
      const sub = mySubjects.find((s) => s.id === sid)!;
      const attempts = chs.reduce((s, c) => s + c.attempts, 0);
      const avg = Math.round(
        chs.reduce((s, c) => s + c.avg * c.attempts, 0) / Math.max(1, attempts),
      );
      const weak = chs.reduce((s, c) => s + c.weak, 0);
      const sortedChs = [...chs].sort((a, b) => {
        if (sortBy === "name") return a.chapterName.localeCompare(b.chapterName);
        if (sortBy === "avg_desc") return b.avg - a.avg;
        if (sortBy === "weak_desc") return b.weak - a.weak;
        return a.avg - b.avg;
      });
      out.push({
        subjectId: sid,
        subjectCode: sub.code,
        subjectName: sub.name,
        attempts,
        avg,
        weak,
        chapters: sortedChs,
      });
    }
    out.sort((a, b) => {
      if (sortBy === "name") return a.subjectCode.localeCompare(b.subjectCode);
      if (sortBy === "avg_desc") return b.avg - a.avg;
      if (sortBy === "weak_desc") return b.weak - a.weak;
      return a.avg - b.avg;
    });
    return out;
  }, [filteredTopicAgg, mySubjects, sortBy]);

  const [openSubjects, setOpenSubjects] = useState<Set<string>>(new Set());
  const [openChapters, setOpenChapters] = useState<Set<string>>(new Set());
  const toggle = (set: Set<string>, k: string, setFn: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setFn(next);
  };

  // Topic drill-down: weak students (<60% topic score) for the clicked topic.
  const [drilldown, setDrilldown] = useState<StudentDrilldown | null>(null);
  const currentSemLabel = data.semesters.find((s) => s.id === currentSemesterId)?.label ?? "";
  const openTopic = (t: TopicAgg) =>
    setDrilldown({
      key: `topic-${t.topicId}`,
      title: `Students struggling in ${t.topicName}`,
      description: `${t.subjectCode} · ${t.subjectName} · ${t.chapterName} · ${currentSemLabel}. Showing topic scores below ${WEAK_SCORE_BELOW}% — change the filters to see more.`,
      filters: {
        subjectId: t.subjectId,
        chapterId: t.chapterId,
        topicId: t.topicId,
        performance: "weak",
      },
    });

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Assessments"
        subtitle="Subject, chapter and topic-level performance across your students"
      />


      {/* Breakdown */}
      <SectionCard title="Subject · Chapter · Topic breakdown">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search topic…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56 pl-8"
            />
          </div>
          <Select
            value={subjectFilter}
            onValueChange={(v) => {
              setSubjectFilter(v);
              setChapterFilter("all");
            }}
          >
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All my subjects</SelectItem>
              {mySubjects.map((s) => (
                <SelectItem key={s.id} value={s.id}>{s.code} · {s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={chapterFilter} onValueChange={setChapterFilter}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Chapter" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All chapters</SelectItem>
              {visibleChapters.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex-1" />
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
            <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="avg_asc">Avg score · low → high</SelectItem>
              <SelectItem value="avg_desc">Avg score · high → low</SelectItem>
              <SelectItem value="weak_desc">Most weak students</SelectItem>
              <SelectItem value="name">Name (A–Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-2 pr-2 font-medium">Name</th>
                <th className="py-2 px-2 text-right font-medium">Assessed</th>
                <th className="py-2 px-2 text-right font-medium">Weak (&lt;60%)</th>
                <th className="py-2 px-2 text-right font-medium">Avg score</th>
                <th className="py-2 pl-2 text-right font-medium">Grade</th>
              </tr>
            </thead>
            <tbody>
              {subjectRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                    No matching topics.
                  </td>
                </tr>
              )}
              {subjectRows.map((sr) => {
                const sOpen = openSubjects.has(sr.subjectId);
                return (
                  <Fragment key={sr.subjectId}>
                    <tr
                      className="cursor-pointer border-b bg-muted/30 hover:bg-muted/50"
                      onClick={() => toggle(openSubjects, sr.subjectId, setOpenSubjects)}
                    >
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <ChevronRight
                            className={cn(
                              "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                              sOpen && "rotate-90",
                            )}
                          />
                          <div>
                            <div className="font-semibold">{sr.subjectName}</div>
                            <div className="text-xs text-muted-foreground">{sr.subjectCode}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{sr.attempts}</td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-accent-coral">{sr.weak}</td>
                      <td className={cn("py-2.5 px-2 text-right text-xl font-semibold tabular-nums", scoreColor(sr.avg))}>
                        {sr.avg}%
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="inline-flex"><GradePill grade={scoreToGrade(sr.avg)} size="sm" /></div>
                      </td>
                    </tr>
                    {sOpen && sr.chapters.map((ch) => {
                      const cOpen = openChapters.has(ch.chapterId);
                      return (
                        <Fragment key={ch.chapterId}>
                          <tr
                            className="cursor-pointer border-b hover:bg-muted/30"
                            onClick={() => toggle(openChapters, ch.chapterId, setOpenChapters)}
                          >
                            <td className="py-2 pr-2 pl-8">
                              <div className="flex items-center gap-2">
                                <ChevronRight
                                  className={cn(
                                    "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
                                    cOpen && "rotate-90",
                                  )}
                                />
                                <span className="font-medium">{ch.chapterName}</span>
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums">{ch.attempts}</td>
                            <td className="py-2 px-2 text-right tabular-nums text-accent-coral">{ch.weak}</td>
                            <td className={cn("py-2 px-2 text-right text-lg font-semibold tabular-nums", scoreColor(ch.avg))}>
                              {ch.avg}%
                            </td>
                            <td className="py-2 pl-2 text-right">
                              <div className="inline-flex"><GradePill grade={scoreToGrade(ch.avg)} size="sm" /></div>
                            </td>
                          </tr>
                          {cOpen && ch.topics.map((t) => (
                            <tr
                              key={t.topicId}
                              className="cursor-pointer border-b text-muted-foreground hover:bg-muted/20"
                              title="Show students weak in this topic"
                              onClick={() => openTopic(t)}
                            >
                              <td className="py-1.5 pr-2 pl-16 text-foreground">{t.topicName}</td>
                              <td className="py-1.5 px-2 text-right tabular-nums">{t.attempts}</td>
                              <td className="py-1.5 px-2 text-right tabular-nums text-accent-coral">{t.weak}</td>
                              <td className={cn("py-1.5 px-2 text-right text-base font-semibold tabular-nums", scoreColor(t.avg))}>
                                {t.avg}%
                              </td>
                              <td className="py-1.5 pl-2 text-right">
                                <div className="inline-flex"><GradePill grade={scoreToGrade(t.avg)} size="sm" /></div>
                              </td>
                            </tr>
                          ))}
                        </Fragment>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Weakest topics */}
      <Card className="mt-6 border-accent-coral/40">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-coral-soft text-accent-coral">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Where students are struggling
              </div>
              <div className="mt-1 text-lg font-semibold">
                Weakest topics this semester
              </div>
              <p className="text-xs text-muted-foreground">
                Topics with the lowest average across your subjects — start interventions here.
              </p>
            </div>
          </div>

          {weakest.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No graded data yet for this semester.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {weakest.map((t) => (
                <li key={t.topicId}>
                  <button
                    type="button"
                    title="Show students weak in this topic"
                    onClick={() => openTopic(t)}
                    className="flex w-full items-center gap-6 rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{t.topicName}</div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {t.subjectName} · {t.chapterName}
                      </div>
                    </div>
                    <div className="hidden flex-col items-end sm:flex">
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Weak students
                      </div>
                      <div className="text-sm font-semibold tabular-nums text-accent-coral">
                        {t.weak} / {t.attempts}
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Class avg
                      </div>
                      <div className={cn("text-2xl font-semibold tabular-nums leading-none", scoreColor(t.avg))}>
                        {t.avg}%
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <StudentDrilldownDialog drilldown={drilldown} onClose={() => setDrilldown(null)} />
    </div>

  );
}
