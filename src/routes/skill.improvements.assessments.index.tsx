import { createFileRoute } from "@tanstack/react-router";
import { SubjectGrid } from "@/components/skill/improvements/subject-grid";

export const Route = createFileRoute("/skill/improvements/assessments/")({
  component: () => <SubjectGrid mode="assessments" />,
});
