import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { SetupImportWizard } from "@/components/ops/import/SetupImportWizard";

export const Route = createFileRoute("/ops/setup_/import")({
  head: () => ({
    meta: [
      { title: "Bulk structure import — Operations Admin" },
      {
        name: "description",
        content:
          "Upload one workbook to create departments, programs, batches, subjects, faculty and their assignments in dependency order.",
      },
      { property: "og:title", content: "Bulk structure import — Operations Admin" },
      {
        property: "og:description",
        content: "Stand up an entire university structure — departments, batches, subjects and staff — from a single file.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SetupImportPage,
});

function SetupImportPage() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Bulk structure import"
        subtitle="One workbook creates departments, programs, batches, subjects, faculty and their assignments — deduplicated by name"
        action={
          <Button asChild variant="outline">
            <Link to="/ops/setup"><ArrowLeft className="mr-2 h-4 w-4" /> Back to setup</Link>
          </Button>
        }
      />
      <SetupImportWizard />
    </div>
  );
}
