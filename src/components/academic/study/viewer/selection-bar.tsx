import { Highlighter, Sparkles } from "lucide-react";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";

export type SelectionAnchor = {
  x: number;
  y: number;
  text: string;
  below?: boolean;
};

export function SelectionBar({
  pos,
  onAsk,
  onExplain,
  onSave,
  below,
}: {
  pos: SelectionAnchor;
  onAsk: () => void;
  onExplain: () => void;
  onSave: () => void;
  /** Render under the selection (used when the selection sits near the top). */
  below?: boolean;
}) {
  /**
   * Fire on pointer-down: waiting for `click` is unreliable here because the
   * browser collapses the text selection on mouse-down, which can unmount the
   * bar before the click ever lands.
   */
  const press = (fn: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      fn();
    },
    onClick: (e: React.MouseEvent) => {
      // Fallback for environments without pointer events.
      e.preventDefault();
      e.stopPropagation();
    },
  });

  return (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        transform: below ? "translate(-50%, 8px)" : "translate(-50%, -100%)",
      }}
      className="pointer-events-auto absolute z-50 flex items-center gap-0.5 rounded-full border border-border/70 bg-background/95 p-1 shadow-xl backdrop-blur"
    >
      <button
        type="button"
        {...press(onAsk)}
        className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground"
      >
        <TutorIcon className="h-4 w-4" />
        Ask Tutor
      </button>
      <button
        type="button"
        {...press(onExplain)}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
      >
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        Explain simply
      </button>
      <button
        type="button"
        {...press(onSave)}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
      >
        <Highlighter className="h-3.5 w-3.5 text-amber-600" />
        Save as note
      </button>
    </div>
  );
}
