/**
 * Legacy report URL. The full results page is now the only report screen, so
 * this route just forwards to it and keeps old links working.
 */
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/academic/dashboard/$subjectId/assessments/$assessmentId/report/q/$qIndex")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/academic/dashboard/$subjectId/assessments/$assessmentId/result",
      params: { subjectId: params.subjectId, assessmentId: params.assessmentId },
      replace: true,
    });
  },
});
