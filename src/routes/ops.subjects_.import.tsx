import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { SetupImportWizard } from "@/components/ops/import/SetupImportWizard";

export const Route = createFileRoute("/ops/subjects_/import")({
  head: () => ({
    meta: [
      { title: "Bulk import subjects — Operations Admin" },
      {
        name: "description",
        content:
          "Download a subjects template pre-filled with your current data and dropdowns for every linked field, then upload it back to create or update records in bulk.",
      },
      { property: "og:title", content: "Bulk import subjects — Operations Admin" },
      {
        property: "og:description",
        content: "Create or update subjects in bulk from one spreadsheet.",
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
        title="Bulk import subjects"
        subtitle="Download the template with your current data, edit it, upload it back — dropdowns keep every link spelled correctly"
        action={
          <Button asChild variant="outline">
            <Link to="/ops/subjects"><ArrowLeft className="mr-2 h-4 w-4" /> Back to subjects</Link>
          </Button>
        }
      />
      <SetupImportWizard only="subjects" />
    </div>
  );
}
