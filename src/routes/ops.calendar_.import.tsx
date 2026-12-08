import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { SetupImportWizard } from "@/components/ops/import/SetupImportWizard";

export const Route = createFileRoute("/ops/calendar_/import")({
  head: () => ({
    meta: [
      { title: "Bulk import academic terms — Operations Admin" },
      {
        name: "description",
        content:
          "Download a terms template with one row per term per campus, set start and end dates and the active term, then upload it back.",
      },
      { property: "og:title", content: "Bulk import academic terms — Operations Admin" },
      {
        property: "og:description",
        content: "Set term dates and the active term for every campus in one spreadsheet.",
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
        title="Bulk import academic terms"
        subtitle="One row per term per campus — each campus keeps its own dates and its own active term"
        action={
          <Button asChild variant="outline">
            <Link to="/ops/calendar"><ArrowLeft className="mr-2 h-4 w-4" /> Back to the calendar</Link>
          </Button>
        }
      />
      <SetupImportWizard only="terms" />
    </div>
  );
}
