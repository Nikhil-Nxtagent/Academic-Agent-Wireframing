import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  attemptKey,
  loadAttempts,
  type PracticeAttempt,
} from "@/components/academic/practice/attempt-store";
import { ensureDemoAttempts } from "@/components/academic/practice/demo-attempts";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import {
  useAcademicSubjectOverride,
  useAcademicOverridesSettled,
} from "@/data/academic-bridge";
import { ContentLoadingCard } from "@/components/academic/loading-card";
import { PracticeResult } from "@/components/academic/practice/practice-result";

type Search = { attempt?: string };

export const Route = createFileRoute(
  "/academic/dashboard/$subjectId/practice/$practiceId/result",
)({
  validateSearch: (s: Record<string, unknown>): Search => ({
    attempt: typeof s.attempt === "string" ? s.attempt : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Practice result — Academic Agent" },
      {
        name: "description",
        content:
          "Your practice test score with topic and Bloom-level breakdowns plus a full per-question review.",
      },
      { property: "og:title", content: "Practice result — Academic Agent" },
      {
        property: "og:description",
        content:
          "Score, breakdowns and per-question explanations for the practice test you just completed.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResultPage,
});

function ResultPage() {
  const { subjectId, practiceId } = Route.useParams();
  const { attempt: attemptId } = Route.useSearch();
  const navigate = useNavigate();
  const override = useAcademicSubjectOverride(subjectId);
  const settled = useAcademicOverridesSettled();
  const overrideRef = useRef(override);
  overrideRef.current = override;
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([]);
  const [attempt, setAttempt] = useState<PracticeAttempt | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const detail = getAcademicSubjectDetail(subjectId);
    if (detail) ensureDemoAttempts(detail, overrideRef.current);
    const list = loadAttempts(attemptKey(subjectId, practiceId));
    const found = attemptId
      ? list.find((a) => a.attemptId === attemptId)
      : list[list.length - 1];
    setAttempts(list);
    setAttempt(found ?? list[list.length - 1] ?? null);
    setReady(true);
  }, [attemptId, practiceId, subjectId]);

  if (!ready) return null;

  if (!attempt && !settled) {
    return <ContentLoadingCard label="Loading your report…" />;
  }

  if (!attempt) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-10 text-center">
        <div className="text-sm font-medium text-foreground">
          No completed attempt yet
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Take this practice test to see your score and per-question review.
        </p>
        <Link
          to="/academic/dashboard/$subjectId/practice/$practiceId/take"
          params={{ subjectId, practiceId }}
          className="mt-3 inline-block text-sm font-medium text-primary"
        >
          Start the practice test
        </Link>
      </div>
    );
  }

  return (
    <PracticeResult
      attempt={attempt}
      attempts={attempts}
      onSelectAttempt={(id) =>
        navigate({
          to: "/academic/dashboard/$subjectId/practice/$practiceId/result",
          params: { subjectId, practiceId },
          search: { attempt: id },
        })
      }
    />
  );
}
