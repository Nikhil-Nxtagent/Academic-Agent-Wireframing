import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { cn } from "@/lib/utils";
import { useTutor } from "@/components/academic/tutor/tutor-provider";
import { TUTOR_MODES, type TutorMode } from "@/components/academic/tutor/mock-tutor";

type Props = {
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicId: string;
  topicName: string;
};

export function TutorPanel(props: Props) {
  const { open } = useTutor();
  const ctx = {
    subjectId: props.subjectId,
    subjectName: props.subjectName,
    chapterId: props.chapterId,
    chapterName: props.chapterName,
    topicId: props.topicId,
    topicName: props.topicName,
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5">
        <div className="flex items-start gap-3">
          <TutorIcon className="h-12 w-12 shrink-0" />

          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-foreground">
              AI Tutor — scoped to {props.topicName}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick a mode below. The tutor will already know you're studying
              this topic in {props.chapterName}.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {TUTOR_MODES.map((m) => (
          <ModeCard
            key={m.key}
            mode={m.key}
            label={m.label}
            hint={m.hint}
            onClick={() => open({ mode: m.key, context: ctx })}
          />
        ))}
      </div>

      <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-[11px] text-muted-foreground">
        Tip: the floating tutor button at the bottom-right stays available on
        every tab.
      </div>
    </div>
  );
}

function ModeCard({
  mode,
  label,
  hint,
  onClick,
}: {
  mode: TutorMode;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex items-start gap-3 rounded-xl border border-border bg-background p-4 text-left transition-all",
        "hover:border-primary/40 hover:bg-primary/5 hover:shadow-sm",
      )}
    >
      <TutorIcon className="h-10 w-10 shrink-0" />

      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-foreground">{label}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>
      </div>
      <span className="sr-only">Open tutor in {mode} mode</span>
    </button>
  );
}
