import { useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import type { QuestionItem } from "@/data/mockStore";

/** Picks questions from the subject bank for a practice set or assessment. */
export function QuestionPicker({
  open,
  onOpenChange,
  questions,
  value,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  questions: QuestionItem[];
  value: string[];
  onSave: (ids: string[]) => void | boolean;
}) {
  const [picked, setPicked] = useState<string[]>(value);
  const [q, setQ] = useState("");

  const list = questions.filter((x) => !q || x.stem.toLowerCase().includes(q.toLowerCase()));

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setPicked(value);
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-hidden">
        <DialogHeader>
          <DialogTitle>Select questions</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search the bank…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="max-h-[45vh] space-y-2 overflow-y-auto pr-1">
          {list.map((x) => (
            <label key={x.id} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
              <Checkbox
                className="mt-0.5"
                checked={picked.includes(x.id)}
                onCheckedChange={(v) =>
                  setPicked((p) => (v ? [...p, x.id] : p.filter((i) => i !== x.id)))
                }
              />
              <span className="flex-1">
                <span className="font-medium">{x.stem}</span>
                <span className="mt-1 flex flex-wrap gap-1.5">
                  <Badge variant="secondary" className="capitalize">{x.bloomLevel}</Badge>
                  <Badge variant="secondary" className="capitalize">{x.difficulty}</Badge>
                  <Badge variant="secondary">{x.marks} mark{x.marks === 1 ? "" : "s"}</Badge>
                </span>
              </span>
            </label>
          ))}
          {list.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No questions in the bank yet — add them in the Question bank tab.
            </p>
          )}
        </div>
        <DialogFooter className="items-center justify-between sm:justify-between">
          <span className="text-sm text-muted-foreground">{picked.length} selected</span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={() => { if (onSave(picked) !== false) onOpenChange(false); }}>Use selection</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
