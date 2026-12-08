import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import {
  useAcademicSubjectOverride,
  useAcademicOverridesSettled,
} from "@/data/academic-bridge";
import { ContentLoadingCard } from "@/components/academic/loading-card";
import { buildAssessmentSession } from "@/components/academic/assessment/assessment-engine";
import { AssessmentPlayer } from "@/components/academic/assessment/assessment-player";

export const Route = createFileRoute(
  "/academic/dashboard/$subjectId/assessments/$assessmentId/take",
)({
  head: () => ({
    meta: [
      { title: "Take assessment — Academic Agent" },
      {
        name: "description",
        content:
          "Sit a proctored assessment with an AI examiner: multimedia questions answered by choice, short text, essay, code or voice.",
      },
      { property: "og:title", content: "Take assessment — Academic Agent" },
      {
        property: "og:description",
        content:
          "Proctored, AI-examiner-led assessment with MCQ, essay, code and spoken answers.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TakeAssessment,
});

function TakeAssessment() {
  const { subjectId, assessmentId } = Route.useParams();
  const detail = getAcademicSubjectDetail(subjectId);
  const override = useAcademicSubjectOverride(subjectId);
  const settled = useAcademicOverridesSettled();
  const session = useMemo(
    () => (detail ? buildAssessmentSession(detail, assessmentId, override) : null),
    [detail, assessmentId, override],
  );

  if (!session && !settled) {
    return <ContentLoadingCard label="Preparing your assessment…" />;
  }

  if (!session) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-10 text-center">
        <div className="text-sm font-medium text-foreground">
          This assessment is not available
        </div>
        <Link
          to="/academic/dashboard/$subjectId/assessments"
          params={{ subjectId }}
          className="mt-3 inline-block text-sm font-medium text-primary"
        >
          Back to assessments
        </Link>
      </div>
    );
  }

  return <AssessmentPlayer key={session.assessmentId} session={session} />;
}
