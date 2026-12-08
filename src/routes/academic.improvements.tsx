import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { ImprovementsTabs } from "@/components/academic/improvements/improvements-tabs";
import { TutorProvider } from "@/components/academic/tutor/tutor-provider";
import { FloatingTutorButton } from "@/components/academic/tutor/floating-tutor-button";

export const Route = createFileRoute("/academic/improvements")({
  beforeLoad: ({ location }) => {
    if (location.pathname === "/academic/improvements") {
      throw redirect({ to: "/academic/improvements/assessments" });
    }
  },
  component: ImprovementsLayout,
});

function ImprovementsLayout() {
  return (
    <TutorProvider>
    <div className="mx-auto max-w-6xl space-y-6 p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Area of Improvements</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Review every assessment and practice attempt you've taken — open any
            report to drill into the details.
          </p>
        </div>
        <ImprovementsTabs />
      </header>
      <Outlet />
    </div>
      <FloatingTutorButton />
    </TutorProvider>
  );
}
