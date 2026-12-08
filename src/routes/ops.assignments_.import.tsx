import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { SetupImportWizard } from "@/components/ops/import/SetupImportWizard";

export const Route = createFileRoute("/ops/assignments_/import")({
  head: () => ({
    meta: [
      { title: "Bulk import assignments — Operations Admin" },
      {
        name: "description",
        content:
          "Download a assignments template pre-filled with your current data and dropdowns for every linked field, then upload it back to create or update records in bulk.",
      },
      { property: "og:title", content: "Bulk import assignments — Operations Admin" },
      {
        property: "og:description",
        content: "Create or update assignments in bulk from one spreadsheet.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Bulk import assignments"
        subtitle="Download the template with your current data, edit it, upload it back — dropdowns keep every link spelled correctly"
        action={
          <Button asChild variant="outline">
            <Link to="/ops/assignments"><ArrowLeft className="mr-2 h-4 w-4" /> Back to assignments</Link>
          </Button>
        }
      />
      <SetupImportWizard only="assignments" />
    </div>
  );
}
