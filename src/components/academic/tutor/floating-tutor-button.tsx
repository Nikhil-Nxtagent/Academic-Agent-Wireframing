import { X } from "lucide-react";
import { TutorIcon } from "./tutor-icon";

import { useTutor } from "./tutor-provider";
import { cn } from "@/lib/utils";

export function FloatingTutorButton({ className }: { className?: string }) {
  const { open, pendingNudge, consumeNudge, dismissNudge } = useTutor();
  const hasNudge = Boolean(pendingNudge);



  return (
    <div className={cn("fixed bottom-6 right-6 z-40 flex items-end gap-2", className)}>
      {hasNudge && (
        <div className="hidden max-w-[240px] animate-in fade-in slide-in-from-right-2 items-start gap-2 rounded-xl border border-primary/40 bg-background p-3 shadow-lg sm:flex">
          <TutorIcon className="mt-0.5 h-7 w-7 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-foreground">
              Ready for a quick AI-built check?
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              I've drafted a custom practice test based on what you just studied.
            </div>
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={consumeNudge}
                className="rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:bg-primary/90"
              >
                Show me
              </button>
              <button
                type="button"
                onClick={dismissNudge}
                className="rounded-md border border-border px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Later
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissNudge}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <button
        onClick={() => (hasNudge ? consumeNudge() : open())}
        className={cn(
          "group relative inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-[0_12px_30px_-8px_hsl(var(--primary)/0.55)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-8px_hsl(var(--primary)/0.7)]",
        )}
      >
        <TutorIcon tone="invert" className="h-10 w-10 drop-shadow-md" />

        <span>{hasNudge ? "Practice ready" : "Ask AI Tutor"}</span>


        {hasNudge && (
          <span className="absolute -right-1 -top-1 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-primary ring-2 ring-background" />
          </span>
        )}
      </button>
    </div>
  );
}
