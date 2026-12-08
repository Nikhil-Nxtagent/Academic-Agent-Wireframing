import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { ImportWizard } from "@/components/ops/import/ImportWizard";

export const Route = createFileRoute("/ops/students_/import")({
  head: () => ({
    meta: [
      { title: "Bulk import students — Operations Admin" },
      {
        name: "description",
        content: "Upload a CSV or Excel roster, map columns, resolve duplicates and onboard thousands of students at once.",
      },
      { property: "og:title", content: "Bulk import students — Operations Admin" },
      { property: "og:description", content: "Onboard 5,000–10,000 students in one guided import." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImportPage,
});

function ImportPage() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Bulk import students"
        subtitle="Upload a roster, map the columns, clean up duplicates, then commit — built for 5,000–10,000 students in one go"
        action={
          <Button asChild variant="outline">
            <Link to="/ops/students"><ArrowLeft className="mr-2 h-4 w-4" /> Back to students</Link>
          </Button>
        }
      />
      <ImportWizard />
    </div>
  );
}
