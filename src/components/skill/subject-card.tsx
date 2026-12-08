import { useState } from "react";
import { BookOpen, Library, Clock, Eye, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Subject } from "./mock-data";

type Props = {
  subject: Subject;
  onView: () => void;
};

export function SubjectCard({ subject, onView }: Props) {
  return (
    <CardShell
      icon={<Library className="h-5 w-5 text-primary" />}
      title={subject.name}
      description={subject.description}
      meta={[
        {
          icon: <BookOpen className="h-3.5 w-3.5" />,
          label: `${subject.chapters.length} Chapters`,
        },
        {
          icon: <Library className="h-3.5 w-3.5" />,
          label: `${subject.chapters.reduce((n, c) => n + c.topics.length, 0)} Topics`,
        },
        { icon: <Clock className="h-3.5 w-3.5" />, label: subject.durationLabel },
        { icon: <Eye className="h-3.5 w-3.5" />, label: `${subject.views.toLocaleString()} Views` },
      ]}
      action={
        <Button onClick={onView} className="w-full">
          View Chapters
          <ChevronRight className="h-4 w-4" />
        </Button>
      }
    />
  );
}

export type CardMeta = { icon: React.ReactNode; label: string };

export function CardShell({
  icon,
  title,
  description,
  meta,
  action,
  banner,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  meta?: CardMeta[];
  action?: React.ReactNode;
  banner?: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const showToggle = (description?.length ?? 0) > 140;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
        {icon}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <h3 className="text-lg font-semibold leading-snug text-foreground">{title}</h3>
        {description && (
          <p className={cn("text-sm text-muted-foreground", !expanded && "line-clamp-3")}>
            {description}
            {showToggle && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((v) => !v);
                }}
                className="ml-1 font-medium text-primary hover:underline"
              >
                {expanded ? "Show less" : "Show more"}
              </button>
            )}
          </p>
        )}
      </div>

      {meta && meta.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {meta.map((m, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              {m.icon}
              <span>{m.label}</span>
            </span>
          ))}
        </div>
      )}

      {banner}
      {action}
    </div>
  );
}
