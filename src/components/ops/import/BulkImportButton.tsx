import { Link } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TemplateDownloadButton } from "./TemplateDownloadButton";
import type { EntityKind } from "@/lib/bulkImport/engine";

/** Template download + "Bulk import" pair shown in a module page header. */
export function BulkImportActions({ kind, to }: { kind: EntityKind; to: string }) {
  return (
    <>
      <TemplateDownloadButton kind={kind} />
      <Button asChild variant="outline">
        <Link to={to as "/ops/departments/import"}><Upload className="mr-2 h-4 w-4" /> Bulk import</Link>
      </Button>
    </>
  );
}
