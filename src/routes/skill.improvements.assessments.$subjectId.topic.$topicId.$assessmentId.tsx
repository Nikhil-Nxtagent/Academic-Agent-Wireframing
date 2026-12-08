import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/skill/improvements/assessments/$subjectId/topic/$topicId/$assessmentId",
)({
  component: () => <Outlet />,
});
