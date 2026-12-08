import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import {
  useAcademicSubjectOverride,
  useAcademicOverridesSettled,
} from "@/data/academic-bridge";
import { ContentLoadingCard } from "@/components/academic/loading-card";
import { buildPracticeSession } from "@/components/academic/practice/practice-engine";
import { PracticePlayer } from "@/components/academic/practice/practice-player";

export const Route = createFileRoute(
  "/academic/dashboard/$subjectId/practice/$practiceId/take",
)({
  head: () => ({
    meta: [
      { title: "Practice test — Academic Agent" },
      {
        name: "description",
        content:
          "Take a multimedia practice test with image, video and scenario questions drawn from your subject question bank.",
      },
      { property: "og:title", content: "Practice test — Academic Agent" },
      {
        property: "og:description",
        content:
          "Multimedia MCQ practice with instant scoring and per-question explanations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TakePractice,
});

function TakePractice() {
  const { subjectId, practiceId } = Route.useParams();
  const detail = getAcademicSubjectDetail(subjectId);
  const override = useAcademicSubjectOverride(subjectId);
  const settled = useAcademicOverridesSettled();
  const session = useMemo(
    () => (detail ? buildPracticeSession(detail, practiceId, override) : null),
    [detail, practiceId, override],
  );

  if (!session && !settled) {
    return <ContentLoadingCard label="Preparing your practice test…" />;
  }

  if (!session) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-10 text-center">
        <div className="text-sm font-medium text-foreground">
          This practice set is not available
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Pick another set from the practice list.
        </p>
        <Link
          to="/academic/dashboard/$subjectId/practice"
          params={{ subjectId }}
          className="mt-3 inline-block text-sm font-medium text-primary"
        >
          Back to practice
        </Link>
      </div>
    );
  }

  return <PracticePlayer key={session.practiceId} session={session} />;
}
