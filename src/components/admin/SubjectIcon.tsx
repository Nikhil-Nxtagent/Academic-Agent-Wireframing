import { cn } from "@/lib/utils";
import subjectIconSrc from "@/assets/subject-icon.png";

export function SubjectIcon({ className }: { className?: string }) {
  return (
    <img
      src={subjectIconSrc}
      alt=""
      aria-hidden
      className={cn("object-contain select-none", className)}
      draggable={false}
    />
  );
}
