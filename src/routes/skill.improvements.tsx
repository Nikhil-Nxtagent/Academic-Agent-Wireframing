import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { ImprovementsTabs } from "@/components/skill/improvements/improvements-tabs";

export const Route = createFileRoute("/skill/improvements")({
  beforeLoad: ({ location }) => {
    if (location.pathname === "/skill/improvements") {
      throw redirect({ to: "/skill/improvements/assessments" });
    }
  },
  component: ImprovementsLayout,
});

function ImprovementsLayout() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Area of Improvements</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Review your assessments and practice — drill into each subject, then each attempt, then each question.
          </p>
        </div>
        <ImprovementsTabs />
      </header>
      <Outlet />
    </div>
  );
}
