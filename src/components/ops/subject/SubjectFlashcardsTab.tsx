import { useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStore, type FlashcardItem } from "@/data/mockStore";

type Draft = {
  id?: string;
  topicId: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  published: boolean;
};

const emptyDraft: Draft = {
  topicId: "",
  question: "",
  options: ["", "", "", ""],
  correctIndex: 0,
  explanation: "",
  published: true,
};

export function SubjectFlashcardsTab({ subjectId }: { subjectId: string }) {
  const { data, saveFlashcard, deleteFlashcard } = useStore();
  const [draft, setDraft] = useState<Draft | null>(null);

  const chapterIds = new Set(data.chapters.filter((c) => c.subjectId === subjectId).map((c) => c.id));
  const topics = data.topics.filter((t) => chapterIds.has(t.chapterId));
  const cards = data.flashcards.filter((f) => f.subjectId === subjectId);

  const open = (f?: FlashcardItem) =>
    setDraft(
      f
        ? {
            id: f.id,
            topicId: f.topicId ?? "",
            question: f.question,
            options: [...f.options, "", "", "", ""].slice(0, Math.max(4, f.options.length)),
            correctIndex: f.correctIndex,
            explanation: f.explanation,
            published: f.published,
          }
        : { ...emptyDraft, options: ["", "", "", ""] },
    );

  const submit = () => {
    if (!draft) return;
    const options = draft.options.map((o) => o.trim()).filter(Boolean);
    if (!draft.question.trim() || options.length < 2) return;
    saveFlashcard({
      id: draft.id,
      subjectId,
      topicId: draft.topicId || undefined,
      question: draft.question.trim(),
      options,
      correctIndex: Math.min(draft.correctIndex, options.length - 1),
      explanation: draft.explanation,
      published: draft.published,
    });
    setDraft(null);
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Published flashcards appear in the student subject dashboard flashcard deck.
        </p>
        <Button className="gap-2" onClick={() => open()}>
          <Plus className="h-4 w-4" /> New flashcard
        </Button>
      </div>

      <div className="grid gap-3">
        {cards.map((f) => (
          <Card key={f.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium">{f.question}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {f.options.map((o, i) => (
                    <Badge key={i} variant={i === f.correctIndex ? "default" : "secondary"} className="gap-1">
                      {i === f.correctIndex && <Check className="h-3 w-3" />}
                      {o}
                    </Badge>
                  ))}
                </div>
                {f.topicId && (
                  <div className="mt-2 text-xs text-muted-foreground">
                    Topic: {topics.find((t) => t.id === f.topicId)?.name ?? f.topicId}
                  </div>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Switch
                  checked={f.published}
                  aria-label="Published"
                  onCheckedChange={(v) => saveFlashcard({ ...f, published: v })}
                />
                <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => open(f)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => deleteFlashcard(f.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
        {cards.length === 0 && (
          <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
            No flashcards yet for this subject.
          </Card>
        )}
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit flashcard" : "New flashcard"}</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label className="text-xs uppercase text-muted-foreground">Question</Label>
                <Textarea
                  rows={2}
                  value={draft.question}
                  onChange={(e) => setDraft({ ...draft, question: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label className="text-xs uppercase text-muted-foreground">Options (tick the correct one)</Label>
                {draft.options.map((o, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant={draft.correctIndex === i ? "default" : "outline"}
                      size="icon"
                      aria-label={`Mark option ${i + 1} correct`}
                      onClick={() => setDraft({ ...draft, correctIndex: i })}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Input
                      value={o}
                      placeholder={`Option ${i + 1}`}
                      onChange={(e) => {
                        const next = [...draft.options];
                        next[i] = e.target.value;
                        setDraft({ ...draft, options: next });
                      }}
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="justify-self-start gap-1.5"
                  onClick={() => setDraft({ ...draft, options: [...draft.options, ""] })}
                >
                  <Plus className="h-3.5 w-3.5" /> Add option
                </Button>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs uppercase text-muted-foreground">Why this answer</Label>
                <Textarea
                  rows={2}
                  value={draft.explanation}
                  onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs uppercase text-muted-foreground">Topic (optional)</Label>
                <Select
                  value={draft.topicId || "none"}
                  onValueChange={(v) => setDraft({ ...draft, topicId: v === "none" ? "" : v })}
                >
                  <SelectTrigger><SelectValue placeholder="Subject level" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Subject level</SelectItem>
                    {topics.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
            <Button onClick={submit}>Save flashcard</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
