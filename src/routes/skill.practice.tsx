import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, ArrowLeft, PlayCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SUBJECTS, type Subject, type Chapter } from "@/components/skill/mock-data";
import { SubjectCard } from "@/components/skill/subject-card";
import { ChapterCard } from "@/components/skill/chapter-card";

export const Route = createFileRoute("/skill/practice")({
  component: SkillPracticePage,
});

type View =
  | { kind: "subjects" }
  | { kind: "chapters"; subject: Subject }
  | { kind: "topics"; subject: Subject; chapter: Chapter };

function SkillPracticePage() {
  const [view, setView] = useState<View>({ kind: "subjects" });

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-8">
      <Link
        to="/skill/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Dashboard
      </Link>
      {view.kind !== "subjects" && (
        <nav className="flex items-center gap-2 text-sm">
          <button
            onClick={() => setView({ kind: "subjects" })}
            className="text-muted-foreground hover:text-foreground"
          >
            My Practice
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
          {view.kind === "chapters" && (
            <span className="text-foreground">Subject: {view.subject.name}</span>
          )}
          {view.kind === "topics" && (
            <>
              <button
                onClick={() => setView({ kind: "chapters", subject: view.subject })}
                className="text-muted-foreground hover:text-foreground"
              >
                Subject: {view.subject.name}
              </button>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-foreground">Chapter: {view.chapter.name}</span>
            </>
          )}
        </nav>
      )}

      {view.kind === "subjects" && (
        <>
          <header>
            <h1 className="text-3xl font-bold text-foreground">Subjects</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a subject from the list that you'd like to explore further
            </p>
          </header>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {SUBJECTS.map((s) => (
              <SubjectCard
                key={s.id}
                subject={s}
                onView={() => setView({ kind: "chapters", subject: s })}
              />
            ))}
          </div>
        </>
      )}

      {view.kind === "chapters" && (
        <>
          <header className="flex items-center justify-between gap-4">
            <h2 className="text-3xl font-bold text-foreground">Chapters</h2>
            <Button variant="outline" size="sm" onClick={() => setView({ kind: "subjects" })}>
              <ArrowLeft className="h-4 w-4" />
              Back to Subjects
            </Button>
          </header>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {view.subject.chapters.map((c) => (
              <ChapterCard
                key={c.id}
                chapter={c}
                onView={() => setView({ kind: "topics", subject: view.subject, chapter: c })}
              />
            ))}
          </div>
        </>
      )}

      {view.kind === "topics" && (
        <>
          <header className="flex items-center justify-between gap-4">
            <h2 className="text-3xl font-bold text-foreground">Topics</h2>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setView({ kind: "chapters", subject: view.subject })}
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Chapters
            </Button>
          </header>
          <div className="space-y-3">
            {view.chapter.topics.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-4"
              >
                <div className="flex flex-col">
                  <span className="font-medium text-foreground">{t.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {t.score > 0 ? `Last score: ${t.score}%` : "Not attempted yet"}
                  </span>
                </div>
                <Button size="sm" onClick={() => toast.info(`Starting practice for ${t.name}`)}>
                  <PlayCircle className="h-4 w-4" />
                  Start
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
