import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/skill/improvements/assessments")({
  component: () => <Outlet />,
});
