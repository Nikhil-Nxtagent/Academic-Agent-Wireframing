import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStore, type Chapter, type QuestionBucket, type QuestionItem, type Topic } from "@/data/mockStore";
import {
  MAX_IMPORT_ROWS, bucketLockedBy, readExcelRows, rowsToQuestions, type RowError,
} from "@/lib/ops/question-excel";
import { hasReadAloud } from "@/lib/ops/question-rules";
import { generateTts } from "./tts-jobs";

export const newQuestionId = () => `qb_${crypto.randomUUID().slice(0, 8)}`;

/** Excel import: choose destination, chapter, topic and status once, then upload. All rows save or none do. */
export function QuestionExcelImport({
  subjectId, bank, chapters, topics, buckets, onClose, initialDest = "bank",
}: {
  /** Preselected destination (a bucket id) when opened from a bucket. */
  initialDest?: string;
  subjectId: string;
  bank: NonNullable<QuestionItem["bank"]>;
  chapters: Chapter[];
  topics: Topic[];
  buckets: QuestionBucket[];
  onClose: () => void;
}) {
  const { data, addQuestions, updateQuestionTts } = useStore();
  const [dest, setDest] = useState(initialDest);
  const [chapterId, setChapterId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<RowError[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const bankLabel = bank === "assessment" ? "Assessment question bank" : "Practice question bank";
  const bucket = buckets.find((b) => b.id === dest);
  const lockedBy = bucket
    ? bucketLockedBy(bucket.id, data.opsAssessments.filter((a) => a.subjectId === subjectId))
    : null;
  const topicOk = !!topicId && topics.find((t) => t.id === topicId)?.chapterId === chapterId;
  const ready = !!chapterId && topicOk && !!status && !lockedBy;

  const onFile = async (file: File) => {
    setErrors([]);
    if (!ready) return;
    setBusy(true);
    try {
      const rows = await readExcelRows(file);
      const { drafts, errors: bad } = rowsToQuestions(rows, {
        subjectId, bank, chapterId, topicId, published: status === "published",
      });
      if (bad.length) {
        setErrors(bad);
        return;
      }
      const items = drafts.map((d) => ({ ...d, id: newQuestionId() }) as QuestionItem);
      if (!addQuestions(items, `Imported ${items.length} questions from Excel`, bucket?.id)) {
        setErrors([{ row: 0, reason: "The edit locks or published practice checks refused this import; nothing was saved." }]);
        return;
      }
      // Queue read-aloud audio for every imported question that has text to read.
      items.filter(hasReadAloud).forEach((q) => generateTts(q, updateQuestionTts));
      toast.success(`Imported ${items.length} question${items.length === 1 ? "" : "s"}${bucket ? ` into ${bucket.name}` : ""}`);
      onClose();
    } catch {
      setErrors([{ row: 0, reason: "Could not read that file. Use the Excel template (.xlsx)." }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import questions from Excel</DialogTitle>
          <DialogDescription>
            Choose where the questions go, then upload the file. Up to {MAX_IMPORT_ROWS} rows; if any row has a
            problem nothing is saved.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Pick label="Destination" value={dest} onChange={(v) => { setDest(v); setErrors([]); }} placeholder="Choose destination"
            options={[{ value: "bank", label: bankLabel }, ...buckets.map((b) => ({ value: b.id, label: `Bucket: ${b.name}` }))]} />
          {lockedBy && bucket && (
            <p role="alert" className="text-sm text-destructive">
              Used by published assessment {lockedBy} — Unpublish to change
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Pick label="Chapter" value={chapterId} onChange={(v) => { setChapterId(v); setTopicId(""); }} placeholder="Choose chapter"
              options={chapters.map((c) => ({ value: c.id, label: c.name }))} />
            <Pick label="Topic" value={topicId} onChange={setTopicId} placeholder={chapterId ? "Choose topic" : "Choose a chapter first"}
              disabled={!chapterId}
              options={topics.filter((t) => t.chapterId === chapterId).map((t) => ({ value: t.id, label: t.name }))} />
          </div>
          <Pick label="Status" value={status} onChange={setStatus} placeholder="Choose status"
            options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }]} />

          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls"
            aria-label="Excel file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void onFile(f);
            }}
          />

          {errors.length > 0 && (
            <div role="alert" className="grid gap-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <p className="font-medium text-destructive">Nothing was imported. Fix these rows and upload again:</p>
              <ul className="grid max-h-56 gap-1 overflow-y-auto text-destructive">
                {errors.map((e, i) => (
                  <li key={i}>{e.row > 0 ? <span className="font-medium">Row {e.row}: </span> : null}{e.reason}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button className="gap-1.5" disabled={!ready || busy} onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" /> {busy ? "Checking…" : "Choose Excel file"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Pick({
  label, value, onChange, options, placeholder, disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs uppercase text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger aria-label={label}><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent>
          {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
