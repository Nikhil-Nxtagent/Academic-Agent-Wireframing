import { useState } from "react";
import { CheckCircle2, Hand, RotateCcw, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { useTutor } from "@/components/academic/tutor/tutor-provider";
import { useLessonTutorContext } from "../lesson-selection";

export function WidgetShell({
  title,
  prompt,
  acked,
  onAck,
  onReset,
  askPrompt,
  snapshot,
  children,
}: {
  title: string;
  prompt?: string;
  acked: boolean;
  onAck: () => void;
  onReset?: () => void;
  askPrompt?: string;
  /** Live plain-text dump of what this activity is currently showing. */
  snapshot?: () => string;
  children: React.ReactNode;
}) {
  const { open } = useTutor();
  const lessonContext = useLessonTutorContext();
  const [touched, setTouched] = useState(false);
  const idle = !touched && !acked;

  return (
    <div
      className={cn(
        "relative rounded-2xl p-[1.5px] transition-all",
        acked
          ? "bg-gradient-to-br from-emerald-500/50 via-emerald-500/25 to-transparent"
          : "bg-gradient-to-br from-primary/60 via-primary/25 to-primary/10",
        idle && "tryit-idle",
      )}
    >
      <div className="overflow-hidden rounded-[calc(1rem-1px)] bg-card">
        {/* Header */}
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3",
            acked
              ? "border-emerald-500/25 bg-emerald-500/[0.06]"
              : "border-primary/20 bg-gradient-to-r from-primary/[0.12] to-primary/[0.03]",
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] shadow-sm",
                acked
                  ? "bg-emerald-500 text-white"
                  : "bg-primary text-primary-foreground",
              )}
            >
              {acked ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  Done
                </>
              ) : (
                <>
                  <Hand className="h-3 w-3" />
                  Try it
                </>
              )}
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              {title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                title="Reset this activity"
                className="rounded-md border border-border bg-background p-1.5 text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            {askPrompt && (
              <button
                type="button"
                title="Ask the AI Tutor about this"
                onClick={() => {
                  const state = snapshot?.();
                  open({
                    mode: "doubt",
                    context: {
                      ...lessonContext(),
                      activityTitle: title,
                      ...(state ? { activityState: state } : {}),
                    },
                    initialPrompt: askPrompt,
                    autoSend: true,
                  });
                }}
                className="rounded-md p-0.5 transition-transform hover:scale-105"
              >
                <TutorIcon className="h-6 w-6" />
              </button>
            )}
            <button
              type="button"
              onClick={onAck}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                acked
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
                  : "border-primary/30 bg-background text-primary hover:bg-primary/10",
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {acked ? "Got it" : "Mark as understood"}
            </button>
          </div>
        </div>

        {/* Prompt / call to action */}
        <div
          className={cn(
            "flex items-start gap-2 border-b border-border/60 px-4 py-2.5",
            acked ? "bg-emerald-500/[0.03]" : "bg-primary/[0.04]",
          )}
        >
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <p className="text-[11px] font-medium leading-relaxed text-foreground/75">
            {prompt ?? "Interactive — click around and watch what changes."}
          </p>
        </div>

        {/* Playground surface */}
        <div
          className="tryit-surface p-4"
          onPointerDownCapture={() => setTouched(true)}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** Small pill-style segmented control used inside widgets. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {label && (
        <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      )}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-primary/25 bg-card p-0.5 shadow-sm">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-medium transition-all",
              value === o.value
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-primary/10 hover:text-primary",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function useAck(initial = false) {
  return useState(initial);
}
