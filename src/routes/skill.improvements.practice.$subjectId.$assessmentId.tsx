import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/skill/improvements/practice/$subjectId/$assessmentId",
)({
  component: () => <Outlet />,
});
