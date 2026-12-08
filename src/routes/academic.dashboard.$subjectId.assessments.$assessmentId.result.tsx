import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  assessmentKey,
  loadAssessmentAttempts,
  type AssessmentAttempt,
} from "@/components/academic/assessment/assessment-attempt-store";
import { AssessmentResult } from "@/components/academic/assessment/assessment-result";
import {
  ensureAssessmentDemoAttempts,
  buildFallbackDemoAttempt,
} from "@/components/academic/assessment/demo-attempts";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import {
  useAcademicSubjectOverride,
  useAcademicOverridesSettled,
} from "@/data/academic-bridge";
import { ContentLoadingCard } from "@/components/academic/loading-card";

type Search = { attempt?: string };

export const Route = createFileRoute(
  "/academic/dashboard/$subjectId/assessments/$assessmentId/result",
)({
  validateSearch: (s: Record<string, unknown>): Search => ({
    attempt: typeof s.attempt === "string" ? s.attempt : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Assessment result — Academic Agent" },
      {
        name: "description",
        content:
          "Your assessment score with objective and written breakdowns, rubric feedback and a proctoring integrity report.",
      },
      { property: "og:title", content: "Assessment result — Academic Agent" },
      {
        property: "og:description",
        content:
          "Score, rubric feedback, mastery estimate and integrity timeline for the assessment you just completed.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssessmentResultPage,
});

function AssessmentResultPage() {
  const { subjectId, assessmentId } = Route.useParams();
  const { attempt: attemptId } = Route.useSearch();
  const navigate = useNavigate();
  const override = useAcademicSubjectOverride(subjectId);
  const settled = useAcademicOverridesSettled();
  const overrideRef = useRef(override);
  overrideRef.current = override;
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [attempt, setAttempt] = useState<AssessmentAttempt | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const detail = getAcademicSubjectDetail(subjectId);
    // `override` is in the deps: the configured assessments arrive a tick
    // after mount, and the demo attempts can only be seeded once they exist.
    if (detail) ensureAssessmentDemoAttempts(detail, overrideRef.current);
    const list = loadAssessmentAttempts(assessmentKey(subjectId, assessmentId));
    const found = attemptId
      ? list.find((a) => a.attemptId === attemptId)
      : list[list.length - 1];
    // Nothing stored (a live demo run whose answers were never graded): fall
    // back to a fixed low-scoring report so the results page still fills in.
    const fallback =
      list.length === 0 && detail
        ? buildFallbackDemoAttempt(detail, assessmentId, overrideRef.current)
        : null;
    setAttempts(list.length ? list : fallback ? [fallback] : []);
    setAttempt(found ?? list[list.length - 1] ?? fallback ?? null);
    setReady(true);
  }, [subjectId, assessmentId, attemptId, override]);

  if (!ready) return null;

  if (!attempt && !settled) {
    return <ContentLoadingCard label="Loading your report…" />;
  }

  if (!attempt) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-10 text-center">
        <div className="text-sm font-medium text-foreground">
          You haven't taken this assessment yet
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Sit the assessment to unlock your score, rubric feedback and integrity report.
        </p>
        <Link
          to="/academic/dashboard/$subjectId/assessments/$assessmentId/take"
          params={{ subjectId, assessmentId }}
          className="mt-3 inline-block text-sm font-medium text-primary"
        >
          Start the assessment
        </Link>
      </div>
    );
  }

  return (
    <AssessmentResult
      attempt={attempt}
      attempts={attempts}
      onSelectAttempt={(id) =>
        navigate({
          to: "/academic/dashboard/$subjectId/assessments/$assessmentId/result",
          params: { subjectId, assessmentId },
          search: { attempt: id },
        })
      }
    />
  );
}
