import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/ops/departments")({
  component: () => <Outlet />,
});
