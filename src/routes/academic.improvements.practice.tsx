import { createFileRoute } from "@tanstack/react-router";
import { AcademicImprovements } from "@/components/academic/improvements/academic-improvements";
import { validateReportSearch } from "@/components/academic/improvements/filters";

export const Route = createFileRoute("/academic/improvements/practice")({
  validateSearch: validateReportSearch,
  head: () => ({
    meta: [
      { title: "Practice reports — Area of Improvements" },
      {
        name: "description",
        content:
          "Review every practice set you have attempted, newest first, with search, filters and topic-level insights.",
      },
      { property: "og:title", content: "Practice reports — Area of Improvements" },
      {
        property: "og:description",
        content:
          "Review every practice set you have attempted, newest first, with search, filters and topic-level insights.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PracticeImprovements,
});

function PracticeImprovements() {
  const search = Route.useSearch();
  return (
    <AcademicImprovements
      mode="practice"
      search={search}
      route="/academic/improvements/practice"
    />
  );
}
