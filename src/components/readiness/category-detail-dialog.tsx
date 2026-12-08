import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CATEGORIES,
  mockReadiness,
  isLocked,
  getStatus,
  STATUS_LABEL,
  statusClasses,
  scoreColorClass,
  type Category,
} from "./readiness-data";
import { CategoryDetailBody } from "./category-report";

type Props = {
  categoryId: Category["id"] | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CategoryDetailDialog({ categoryId, open, onOpenChange }: Props) {
  const category = categoryId ? CATEGORIES.find((c) => c.id === categoryId) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        {category && <DialogBody category={category} />}
      </DialogContent>
    </Dialog>
  );
}

function DialogBody({ category }: { category: Category }) {
  const locked = isLocked(category);
  const s = mockReadiness[category.id];
  const score = locked ? 0 : s.current;
  const status = getStatus(score);

  return (
    <>
      <DialogHeader>
        <div className="flex items-start gap-3">
          <span
            className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: category.colorVar }}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <DialogTitle className="flex items-center gap-2">
              {locked && <Lock className="h-4 w-4 text-muted-foreground" />}
              <span>{category.label}</span>
            </DialogTitle>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                {category.weight}% weight
              </span>
              <span
                className={cn(
                  "rounded border px-1.5 py-0.5 text-[10px] font-medium",
                  locked ? "border-border bg-muted text-muted-foreground" : statusClasses(status),
                )}
              >
                {locked ? "Not enabled" : STATUS_LABEL[status]}
              </span>
            </div>
          </div>
          <div className={cn("text-3xl font-bold tabular-nums", locked ? "text-muted-foreground" : scoreColorClass(score))}>
            {locked ? "—" : `${score}%`}
          </div>
        </div>
      </DialogHeader>

      <div className="mt-2">
        <CategoryDetailBody categoryId={category.id} />
      </div>
    </>
  );
}
