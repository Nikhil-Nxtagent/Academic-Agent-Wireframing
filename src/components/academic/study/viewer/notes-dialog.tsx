import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { LearningItem } from "@/components/academic/subject-detail";
import { SelectionBar, type SelectionAnchor } from "./selection-bar";

export function readerNotes(item: LearningItem): string[] {
  if (item.summary && item.summary.trim()) {
    return item.summary
      .split(/\n{2,}|\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const topic = item.topicName ?? item.chapterName ?? "this topic";
  return [
    `${topic} — overview and prerequisites.`,
    `Motivation: why ${topic} matters and where it shows up in later chapters.`,
    `Core definitions. Each term here is reused later, so read slowly.`,
    `Worked example. Follow the steps in order and keep the sanity check.`,
    `Common pitfalls and how to avoid them.`,
    `Summary: the key rules and the two edge cases worth memorising.`,
  ];
}

export function NotesDialog({
  item,
  open,
  page,
  onOpenChange,
  onSelection,
  onSaveNote,
}: {
  item: LearningItem;
  open: boolean;
  page: number;
  onOpenChange: (v: boolean) => void;
  onSelection: (text: string, explain?: boolean) => void;
  onSaveNote: (text: string) => void;
}) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<SelectionAnchor | null>(null);

  function handleMouseUp() {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? "";
    if (!text || !bodyRef.current || !sel || sel.rangeCount === 0) return setPos(null);
    if (!bodyRef.current.contains(sel.anchorNode)) return setPos(null);
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const bodyRect = bodyRef.current.getBoundingClientRect();
    setPos({
      x: rect.left - bodyRect.left + rect.width / 2,
      y: rect.top - bodyRect.top - 6,
      text,
    });
  }

  function clearSel() {
    setPos(null);
    window.getSelection()?.removeAllRanges();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-base">Reading notes</DialogTitle>
        </DialogHeader>
        <p className="-mt-2 text-[11px] text-muted-foreground">
          Select any text here to ask the Tutor or save it as a note.
        </p>
        <div
          ref={bodyRef}
          onMouseUp={handleMouseUp}
          className="relative max-h-[60vh] space-y-2.5 overflow-y-auto pr-1 text-sm leading-relaxed text-foreground"
        >
          {readerNotes(item).map((line, i) => (
            <p key={i} className="select-text">
              {line}
            </p>
          ))}
          {pos && (
            <SelectionBar
              pos={pos}
              onAsk={() => {
                onSelection(pos.text);
                clearSel();
                onOpenChange(false);
              }}
              onExplain={() => {
                onSelection(pos.text, true);
                clearSel();
                onOpenChange(false);
              }}
              onSave={() => {
                onSaveNote(pos.text);
                clearSel();
              }}
            />
          )}
        </div>
        <div className="text-[10px] text-muted-foreground">
          Notes shown alongside page {page}.
        </div>
      </DialogContent>
    </Dialog>
  );
}
