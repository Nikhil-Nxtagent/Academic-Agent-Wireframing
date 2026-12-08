import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { SetupImportWizard } from "@/components/ops/import/SetupImportWizard";

export const Route = createFileRoute("/ops/campuses_/import")({
  head: () => ({
    meta: [
      { title: "Bulk import campuses — Operations Admin" },
      {
        name: "description",
        content:
          "Download a campuses template pre-filled with your current campuses and codes, then upload it back to create or update them in bulk.",
      },
      { property: "og:title", content: "Bulk import campuses — Operations Admin" },
      {
        property: "og:description",
        content: "Create or update campuses in bulk from one spreadsheet.",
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
        title="Bulk import campuses"
        subtitle="Campus codes always extend the partner code, so they stay consistent however the sheet is filled in"
        action={
          <Button asChild variant="outline">
            <Link to="/ops/campuses"><ArrowLeft className="mr-2 h-4 w-4" /> Back to campuses</Link>
          </Button>
        }
      />
      <SetupImportWizard only="campuses" />
    </div>
  );
}
