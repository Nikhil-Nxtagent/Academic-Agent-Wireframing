import { createFileRoute } from "@tanstack/react-router";
import { AcademicImprovements } from "@/components/academic/improvements/academic-improvements";
import { validateReportSearch } from "@/components/academic/improvements/filters";

export const Route = createFileRoute("/academic/improvements/assessments")({
  validateSearch: validateReportSearch,
  head: () => ({
    meta: [
      { title: "Assessment reports — Area of Improvements" },
      {
        name: "description",
        content:
          "Browse every assessment attempt you have taken, newest first, with search, filters and score insights.",
      },
      { property: "og:title", content: "Assessment reports — Area of Improvements" },
      {
        property: "og:description",
        content:
          "Browse every assessment attempt you have taken, newest first, with search, filters and score insights.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssessmentsImprovements,
});

function AssessmentsImprovements() {
  const search = Route.useSearch();
  return (
    <AcademicImprovements
      mode="assessments"
      search={search}
      route="/academic/improvements/assessments"
    />
  );
}
