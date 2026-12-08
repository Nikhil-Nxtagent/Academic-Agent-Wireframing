import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Lock, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AcademicChapter } from "@/components/academic/subject-detail";
import { scoreBand } from "@/components/academic/subject-shared";
import { useContentAccess } from "@/components/academic/access/content-access";

type Props = {
  subjectId: string;
  chapters: AcademicChapter[];
  activeTopicId?: string;
};

function dotClass(score: number) {
  if (score <= 0) return "bg-muted-foreground/40";
  if (score >= 70) return "bg-emerald-500";
  if (score >= 45) return "bg-amber-500";
  return "bg-destructive";
}

export function TopicTree({ subjectId, chapters, activeTopicId }: Props) {
  const [query, setQuery] = useState("");
  const access = useContentAccess(subjectId);
  const activeRef = useRef<HTMLAnchorElement | null>(null);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return chapters;
    return chapters
      .map((c) => ({
        ...c,
        topics: c.topics.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            c.name.toLowerCase().includes(q),
        ),
      }))
      .filter((c) => c.topics.length > 0);
  }, [chapters, q]);

  // Chapter that contains the active topic
  const activeChapterId = useMemo(() => {
    if (!activeTopicId) return undefined;
    return chapters.find((c) => c.topics.some((t) => t.id === activeTopicId))
      ?.id;
  }, [chapters, activeTopicId]);

  // Only one chapter expanded at a time; defaults to the active chapter
  const [expandedChapterId, setExpandedChapterId] = useState<
    string | undefined
  >(activeChapterId ?? chapters[0]?.id);

  // Follow the active chapter when the route changes
  useEffect(() => {
    if (activeChapterId) setExpandedChapterId(activeChapterId);
  }, [activeChapterId]);

  // Scroll active topic into view
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeTopicId]);

  return (
    <aside className="flex h-full min-h-0 flex-col rounded-xl border border-border bg-card">
      <div className="border-b border-border/60 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topics"
            className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-2 text-xs outline-none transition-colors focus-visible:border-primary"
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <div className="p-3 text-xs text-muted-foreground">No matches.</div>
        ) : (
          <ul className="space-y-2">
            {filtered.map((c) => {
              const isExpanded = q ? true : c.id === expandedChapterId;
              const b = scoreBand(c.avgScore);
              const chapterHasActive = c.id === activeChapterId;
              const completion =
                c.total > 0 ? Math.round((c.attempted / c.total) * 100) : 0;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedChapterId((cur) =>
                        cur === c.id ? undefined : c.id,
                      )
                    }
                    title={`Avg score ${c.avgScore}% · ${c.attempted}/${c.total} topics attempted`}
                    className={cn(
                      "flex w-full flex-col gap-1 rounded-md px-2 py-1.5 text-left text-xs font-semibold transition-colors hover:bg-muted",
                      chapterHasActive
                        ? "bg-primary/5 text-primary"
                        : "text-foreground",
                    )}
                  >
                    <div className="flex w-full items-center gap-2">
                      <ChevronRight
                        className={cn(
                          "h-3.5 w-3.5 transition-transform",
                          chapterHasActive
                            ? "text-primary"
                            : "text-muted-foreground",
                          isExpanded && "rotate-90",
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      {c.avgScore > 0 && (
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-medium tabular-nums",
                            b.cls,
                          )}
                        >
                          Avg {c.avgScore}%
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pl-[22px] pr-0.5">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary/70 transition-[width]"
                          style={{ width: `${completion}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-[9px] font-medium tabular-nums text-muted-foreground">
                        {c.attempted}/{c.total}
                      </span>
                    </div>
                  </button>
                  {isExpanded && (
                    <ul className="mt-1 space-y-0.5 pl-4">
                      {c.topics.map((t) => {
                        const active = t.id === activeTopicId;
                        const gate = access.topic(t.id);
                        if (!gate.open) {
                          return (
                            <li key={t.id}>
                              <div
                                title={gate.reason}
                                className="flex cursor-not-allowed items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground/70"
                              >
                                <Lock className="h-3 w-3 shrink-0" aria-hidden />
                                <span className="min-w-0 flex-1 truncate">{t.name}</span>
                              </div>
                            </li>
                          );
                        }
                        return (
                          <li key={t.id}>
                            <Link
                              ref={active ? activeRef : undefined}
                              to="/academic/dashboard/$subjectId/study/$topicId"
                              params={{ subjectId, topicId: t.id }}
                              search={{ view: "learn" as const }}
                              className={cn(
                                "relative flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors",
                                active
                                  ? "bg-primary text-primary-foreground font-semibold shadow-sm ring-1 ring-primary/30"
                                  : "text-foreground/80 hover:bg-muted",
                              )}
                            >
                              {active && (
                                <span
                                  className="absolute inset-y-1 left-0 w-0.5 rounded-r bg-primary-foreground/70"
                                  aria-hidden
                                />
                              )}
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 shrink-0 rounded-full",
                                  dotClass(t.score),
                                  active && "ring-2 ring-primary-foreground/60",
                                )}
                                aria-hidden
                              />
                              <span className="min-w-0 flex-1 truncate">
                                {t.name}
                              </span>
                              {t.score > 0 && (
                                <span
                                  className={cn(
                                    "shrink-0 text-[10px] tabular-nums",
                                    active
                                      ? "text-primary-foreground/80"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {t.score}%
                                </span>
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </aside>
  );
}
