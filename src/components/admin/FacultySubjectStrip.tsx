import { cn } from "@/lib/utils";
import { Check, ChevronDown, BookOpen } from "lucide-react";

export interface SubjectPill {
  id: string;
  code: string;
  name: string;
  sections: number;
  students: number;
  performance: number;
  practice: number;
}

export function FacultySubjectStrip({
  items,
  activeId,
  onSelect,
}: {
  items: SubjectPill[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="relative">
      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-5 pt-1 pr-6">
        {items.map((s) => {
          const active = s.id === activeId;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(s.id)}
              className={cn(
                "group relative min-w-[260px] shrink-0 snap-start rounded-2xl border bg-card p-5 text-left transition-all",
                active
                  ? "border-accent-purple bg-gradient-to-br from-accent-purple-soft/60 to-card shadow-md ring-2 ring-accent-purple/40"
                  : "hover:-translate-y-0.5 hover:border-accent-purple/50 hover:shadow-sm",
              )}
            >
              {active && (
                <span className="absolute right-3 top-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent-purple text-white shadow-sm">
                  <Check className="h-3 w-3" />
                </span>
              )}

              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-purple-soft text-accent-purple">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 pr-6">
                  <div className="text-base font-semibold leading-snug line-clamp-2">{s.name}</div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">{s.code}</div>
                </div>
              </div>

              <div className="mt-3 text-xs text-muted-foreground">
                {s.sections} sections · {s.students} students
              </div>

              <div className="mt-4 flex items-stretch rounded-lg border bg-background/40">
                <div className="flex-1 px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Performance</div>
                  <div className="mt-0.5 text-lg font-semibold text-accent-green">{s.performance}%</div>
                </div>
                <div className="w-px bg-border" />
                <div className="flex-1 px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Practice</div>
                  <div className="mt-0.5 text-lg font-semibold text-accent-indigo">{s.practice}%</div>
                </div>
              </div>

              {active && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-1/2 -bottom-3 z-10 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-accent-purple text-white shadow"
                >
                  <ChevronDown className="h-4 w-4" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent" />
    </div>
  );
}
