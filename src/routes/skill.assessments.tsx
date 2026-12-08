import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { ASSESSMENTS } from "@/components/skill/mock-data";
import { AssessmentCard } from "@/components/skill/assessment-card";

export const Route = createFileRoute("/skill/assessments")({
  component: SkillAssessmentsPage,
});

function SkillAssessmentsPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-8">
      <Link
        to="/skill/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Dashboard
      </Link>
      <header>
        <h1 className="text-3xl font-bold text-foreground">Assessments</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View your assigned assessments, track your progress, and complete pending assessments
          before the deadline.
        </p>
      </header>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {ASSESSMENTS.map((a) => (
          <AssessmentCard key={a.id} a={a} />
        ))}
      </div>
    </div>
  );
}
