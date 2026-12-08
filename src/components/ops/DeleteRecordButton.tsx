/**
 * The single destructive entry point for the ops portal.
 *
 * Drop-in replacement for a bare bin button: it looks up what depends on the
 * record, shows the two-step confirmation, and only then calls the store.
 */
import { useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ops/ops-ui";
import { describeDeletion, type DeletableKind } from "@/lib/ops/deletion";
import { useStore } from "@/data/mockStore";

export function useDeletionReport(kind: DeletableKind, id: string) {
  const { data } = useStore();
  return describeDeletion(data, kind, id);
}

/** Resolves the store action for a record kind. */
function useDeleteAction(kind: DeletableKind): (id: string) => void {
  const s = useStore();
  switch (kind) {
    case "campus": return s.deleteCampus;
    case "school": return s.deleteSchool;
    case "department": return s.deleteDepartment;
    case "program": return s.deleteProgram;
    case "subject": return s.deleteSubject;
    case "batch": return s.deleteBatch;
    case "student": return s.deleteStudent;
    case "faculty": return s.deleteFaculty;
    case "chapter": return s.deleteChapter;
    case "topic": return s.deleteTopic;
    case "material": return s.deleteMaterial;
    case "semester": return s.deleteSemester;
  }
}

export function DeleteRecordButton({
  kind,
  id,
  onDeleted,
  label = "Delete",
  variant = "ghost",
  size = "icon",
  children,
  className,
  stopRowNavigation,
}: {
  kind: DeletableKind;
  id: string;
  onDeleted?: () => void;
  label?: string;
  variant?: "ghost" | "outline" | "destructive" | "secondary";
  size?: "icon" | "sm" | "default";
  /** Custom trigger content; defaults to a bin icon. */
  children?: ReactNode;
  className?: string;
  /** Inside a clickable row: swallow the click so the row link doesn't fire. */
  stopRowNavigation?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const report = useDeletionReport(kind, id);
  const del = useDeleteAction(kind);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        aria-label={label}
        className={className}
        onClick={(e) => {
          if (stopRowNavigation) { e.stopPropagation(); e.preventDefault(); }
          setOpen(true);
        }}
      >
        {children ?? <Trash2 className="h-4 w-4" />}
      </Button>
      <ConfirmDelete
        open={open}
        onOpenChange={setOpen}
        entity={report.entity}
        name={report.name}
        dependents={report.blocking}
        cascading={report.cascading}
        detaching={report.detaching}
        blocked={report.blocked}
        onConfirm={() => {
          del(id);
          setOpen(false);
          onDeleted?.();
        }}
      />
    </>
  );
}
