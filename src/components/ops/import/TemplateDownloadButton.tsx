import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStore } from "@/data/mockStore";
import { SPECS, SPEC_LIST } from "@/lib/bulkImport/specs";
import { downloadTemplateWorkbook } from "@/lib/bulkImport/exportTemplate";
import type { EntityKind } from "@/lib/bulkImport/engine";

export function TemplateDownloadButton({
  kind,
  label = "Download template",
  variant = "outline",
  size,
  fileName,
  className,
}: {
  /** Omit for the full multi-sheet workbook. */
  kind?: EntityKind;
  label?: string;
  variant?: "outline" | "ghost" | "secondary" | "default";
  size?: "sm" | "default";
  fileName?: string;
  className?: string;
}) {
  const { data } = useStore();
  const [busy, setBusy] = useState(false);
  const specs = kind ? [SPECS[kind]] : SPEC_LIST;
  const base = kind ? SPECS[kind].sheet : "Structure";

  async function run(withCurrentData: boolean) {
    setBusy(true);
    try {
      await downloadTemplateWorkbook(
        specs,
        data,
        { withCurrentData },
        fileName ?? `${base}-template${withCurrentData ? "" : "-blank"}.xlsx`,
      );
      toast.success(
        withCurrentData ? "Template downloaded with your current data." : "Blank template downloaded.",
      );
    } catch (e) {
      toast.error(`Could not build the template: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size={size} disabled={busy} className={className}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Excel file with dropdowns for every linked field
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => void run(true)}>With current data</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void run(false)}>Blank with example row</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
