import { useState } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { StudentExplorer, type StudentExplorerFilters } from "@/components/admin/StudentExplorer";

export interface StudentDrilldown {
  /** Changes whenever a different row is opened so the list re-applies its filters. */
  key: string;
  title: string;
  description?: string;
  filters: StudentExplorerFilters;
}

/**
 * Pop-up showing the Student Details table (same columns) with filters
 * pre-applied from the row the user clicked. Filters stay editable.
 */
export function StudentDrilldownDialog({
  drilldown,
  onClose,
}: {
  drilldown: StudentDrilldown | null;
  onClose: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  return (
    <Dialog
      open={drilldown != null}
      onOpenChange={(o) => {
        if (!o) {
          setSelectedIds(new Set());
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-[min(1200px,95vw)] overflow-y-auto">
        {drilldown && (
          <>
            <DialogHeader>
              <DialogTitle>{drilldown.title}</DialogTitle>
              {drilldown.description && <DialogDescription>{drilldown.description}</DialogDescription>}
            </DialogHeader>
            <StudentExplorer
              key={drilldown.key}
              mode="page"
              hideEffortCard
              initialFilters={drilldown.filters}
              selectedIds={selectedIds}
              onSelectedIdsChange={setSelectedIds}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
