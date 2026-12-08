import { createFileRoute } from "@tanstack/react-router";
import { AcademicDashboard } from "@/components/academic/dashboard";

export const Route = createFileRoute("/academic/dashboard/")({
  component: AcademicDashboardPage,
});

function AcademicDashboardPage() {
  return (
    <div className="mx-auto max-w-7xl px-8 py-8">
      <AcademicDashboard />
    </div>
  );
}
