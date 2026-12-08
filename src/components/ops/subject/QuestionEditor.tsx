import { assessmentForQuestion, usedByMessage } from "@/lib/ops/edit-locks";
import { useRef, useState } from "react";
import { Check, Paperclip, Play, Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type {
  Chapter, TtsStatus, QuestionItem, QuestionMedia as QuestionMediaType, QuestionType, Topic,
} from "@/data/mockStore";
import { DEMO_MEDIA } from "@/components/academic/practice/media-catalog";
import { QuestionMedia } from "@/components/academic/practice/question-media";
import { useStore } from "@/data/mockStore";
import { generateTts } from "./tts-jobs";
import { useOpsPerm } from "./TtsPanel";
import { QUESTION_BLOOM_KEYS, DIFFICULTIES, btlLabel, difficultyLabel, isSpoken } from "./question-io";
import {
  MAX_OPTIONS, MAX_TIPS, MIN_OPTIONS, QUESTION_TYPES, TYPE_LABEL, WRITTEN_TYPES, hasTypeData, isModelAnswerType,
  levelsOf, validateQuestion, withType, type QuestionDraft,
} from "@/lib/ops/question-rules";

export { WRITTEN_TYPES, type QuestionDraft };

export const emptyQuestionDraft = (
  subjectId: string,
  bank: QuestionItem["bank"] = "practice",
): QuestionDraft => ({
  subjectId,
  bank,
  type: "mcq",
  stem: "",
  options: ["", "", "", ""],
  correctIndexes: [0],
  explanation: "",
  bloomLevel: "understand",
  bloomLevels: ["understand"],
  difficulty: "medium",
  marks: 1,
  tags: [],
  published: true,
});

const MAX_MEDIA_BYTES = 8 * 1024 * 1024;

/** Reads an uploaded file into a link the question can keep (max 8 MB). */
function readUpload(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_MEDIA_BYTES) return reject(new Error("That file is over 8 MB — upload a smaller one."));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

/** Media type from the file itself (or the link), never chosen by hand. */
function detectMediaKind(mime: string, url: string): QuestionMediaType["kind"] | null {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime) return null;
  if (/youtu\.?be/i.test(url)) return "youtube";
  if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url)) return "video";
  if (/\.(mp3|wav|ogg|m4a|aac)(\?|#|$)/i.test(url)) return "audio";
  if (/\.(png|jpe?g|gif|webp|svg|avif)(\?|#|$)/i.test(url)) return "image";
  return null;
}
const MEDIA_KIND_LABEL: Record<QuestionMediaType["kind"], string> = {
  image: "Picture", video: "Video", youtube: "YouTube video", audio: "Audio",
};

/** Full question authoring dialog, shared by the banks and the custom-test builder. */
export function QuestionEditorDialog({
  open,
  onOpenChange,
  initial,
  chapters,
  topics,
  onSave,
  title,
  enforceBankRules = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: QuestionDraft;
  chapters: Chapter[];
  topics: Topic[];
  onSave: (q: QuestionDraft) => void | boolean;
  title?: string;
  /** Question bank tabs: practice needs a topic, assessment needs a chapter. */
  enforceBankRules?: boolean;
}) {
  const [draft, setDraft] = useState<QuestionDraft>(() => ({ ...initial, bloomLevels: levelsOf(initial) }));
  const [errors, setErrors] = useState<string[]>([]);
  const [attempted, setAttempted] = useState(false);
  const [pendingType, setPendingType] = useState<QuestionType | null>(null);
  const { data } = useStore();
  const usedBy = draft.id ? assessmentForQuestion(draft.id, data) : undefined;
  const locked = !!usedBy;
  const spoken = isSpoken(draft);
  const isPractice = (draft.bank ?? "practice") === "practice";
  /** Changing what is spoken invalidates any generated audio. */
  const resetAudio = { ttsUrl: "", ttsStatus: "not_generated" as TtsStatus, ttsError: undefined };
  const check = (d: QuestionDraft) => validateQuestion(d, { bankRules: enforceBankRules });

  const submit = () => {
    const { clean, errors: found } = check(draft);
    setAttempted(true);
    setErrors(found);
    if (!clean) {
      toast.error(found[0] ?? "Check the question");
      return;
    }
    // Validation must not trim/default the protected authored text while saving other details.
    const authored = locked ? { ...clean, stem: initial.stem, ttsText: initial.ttsText, type: initial.type, viva: initial.viva } : clean;
    if (onSave(authored) === false) return;
    onOpenChange(false);
  };

  /** Drops the old type's fields, then re-checks the question. */
  const applyType = (type: QuestionType) => {
    const next = withType(draft, type);
    setDraft(next);
    if (draft.id || attempted) setErrors(check(next).errors);
  };
  const changeType = (type: QuestionType) => {
    if (type === draft.type) return;
    const sameFamily = (draft.type === "mcq" && type === "multi") || (draft.type === "multi" && type === "mcq");
    if (!sameFamily && hasTypeData(draft)) setPendingType(type);
    else applyType(type);
  };

  const levels = levelsOf(draft);
  const toggleLevel = (b: (typeof QUESTION_BLOOM_KEYS)[number]) => {
    const next = QUESTION_BLOOM_KEYS.filter((k) => (k === b ? !levels.includes(k) : levels.includes(k)));
    setDraft({ ...draft, bloomLevels: next, bloomLevel: next[0] ?? draft.bloomLevel });
  };

  const setOption = (i: number, text: string) => {
    const next = [...draft.options];
    next[i] = text;
    setDraft({ ...draft, options: next });
  };
  const removeOption = (i: number) =>
    setDraft({
      ...draft,
      options: draft.options.filter((_, x) => x !== i),
      optionMedia: draft.optionMedia?.filter((_, x) => x !== i),
      correctIndexes: draft.correctIndexes.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)),
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title ?? (initial.id ? "Edit question" : "New question")}</DialogTitle>
        </DialogHeader>
        {usedBy && <p className="text-sm text-muted-foreground">{usedByMessage(usedBy)}</p>}
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label className="text-xs uppercase text-muted-foreground">Question</Label>
            <Textarea
              rows={2}
              value={draft.stem}
              disabled={locked}
              aria-label="Question text"
              onChange={(e) => setDraft({ ...draft, stem: e.target.value, ...(draft.ttsText?.trim() ? {} : resetAudio) })}
            />
          </div>

          <StemMediaEditor media={draft.media} onChange={(media) => setDraft({ ...draft, media })} />

          <div className="grid gap-2 rounded-lg border border-violet-500/40 bg-violet-500/5 p-3">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="text-sm font-medium">
                Viva voce question{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  (spoken by the AI examiner, voice-only — excluded from regular assessments)
                </span>
              </span>
              <input
                type="checkbox"
                disabled={locked}
                checked={!!draft.viva}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    viva: e.target.checked,
                    type: e.target.checked ? "voice" : draft.type === "voice" ? "mcq" : draft.type,
                    options: e.target.checked ? [] : draft.options.length ? draft.options : ["", "", "", ""],
                    correctIndexes: e.target.checked ? [0] : draft.correctIndexes,
                  })
                }
                className="h-4 w-4 accent-violet-600"
              />
            </label>
            {draft.viva && (
              <p className="text-xs text-muted-foreground">
                The candidate hears this question spoken by the avatar and answers by voice.
                Provide a model answer and rubric points below — they drive the spoken-answer grading.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Type">
              <Select value={draft.type} onValueChange={(v) => changeType(v as QuestionType)} disabled={locked || !!draft.viva}>
                <SelectTrigger aria-label="Type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {QUESTION_TYPES.map((t) => <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Difficulty">
              <Select value={draft.difficulty} onValueChange={(v) => setDraft({ ...draft, difficulty: v as QuestionItem["difficulty"] })}>
                <SelectTrigger aria-label="Difficulty"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DIFFICULTIES.map((d) => <SelectItem key={d} value={d}>{difficultyLabel(d)}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Marks">
              <Input type="number" min={1} value={draft.marks} onChange={(e) => setDraft({ ...draft, marks: Number(e.target.value) })} />
            </Field>
            <Field label="Status">
              <Select disabled={locked} value={draft.published ? "published" : "draft"} onValueChange={(v) => setDraft({ ...draft, published: v === "published" })}>
                <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field label="BTL levels (pick one or more)">
            <div className="flex flex-wrap gap-1.5">
              {QUESTION_BLOOM_KEYS.map((b) => {
                const on = levels.includes(b);
                return (
                  <Button
                    key={b}
                    type="button"
                    size="sm"
                    variant={on ? "default" : "outline"}
                    aria-pressed={on}
                    className="h-8 gap-1"
                    onClick={() => toggleLevel(b)}
                  >
                    {btlLabel(b)} <span className="text-[11px] capitalize opacity-70">{b}</span>
                  </Button>
                );
              })}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={enforceBankRules && draft.bank === "assessment" ? "Chapter (required)" : "Chapter"}>
              <Select
                value={draft.chapterId ?? "none"}
                onValueChange={(v) => setDraft({ ...draft, chapterId: v === "none" ? undefined : v, topicId: undefined })}
              >
                <SelectTrigger><SelectValue placeholder="Subject level" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Subject level</SelectItem>
                  {chapters.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label={enforceBankRules && isPractice ? "Topic (required)" : "Topic"}>
              <Select
                value={draft.topicId ?? "none"}
                onValueChange={(v) => setDraft({ ...draft, topicId: v === "none" ? undefined : v })}
              >
                <SelectTrigger><SelectValue placeholder="Chapter level" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Chapter level</SelectItem>
                  {topics
                    .filter((t) => !draft.chapterId || t.chapterId === draft.chapterId)
                    .map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          </div>

          {WRITTEN_TYPES.includes(draft.type) ? (
            <div className="grid gap-3 rounded-lg border border-dashed p-3">
              <Field label={isModelAnswerType(draft.type) ? "Model answer (required)" : "Model answer (shown after submission)"}>
                <Textarea rows={3} value={draft.answerText ?? ""} onChange={(e) => setDraft({ ...draft, answerText: e.target.value })} />
              </Field>

              {isModelAnswerType(draft.type) && (
                <Field label={`Tips — one per line (max ${MAX_TIPS})`}>
                  <Textarea
                    rows={3}
                    placeholder={"Start with the definition\nGive one example"}
                    value={(draft.tips ?? []).join("\n")}
                    onChange={(e) => setDraft({ ...draft, tips: e.target.value.split("\n") })}
                  />
                </Field>
              )}

              <Field label="Rubric points — what a good answer must cover (one per line)">
                <Textarea
                  rows={4}
                  placeholder={"Defines the term precisely\nGives a worked example\nExplains the trade-off"}
                  value={(draft.rubricPoints ?? []).join("\n")}
                  onChange={(e) =>
                    setDraft({ ...draft, rubricPoints: e.target.value.split("\n") })
                  }
                />
              </Field>

              {draft.type === "essay" && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Minimum words">
                    <Input type="number" min={0} value={draft.wordMin ?? 400} onChange={(e) => setDraft({ ...draft, wordMin: Number(e.target.value) || 0 })} />
                  </Field>
                  <Field label="Maximum words">
                    <Input type="number" min={1} value={draft.wordMax ?? 500} onChange={(e) => setDraft({ ...draft, wordMax: Number(e.target.value) || 1 })} />
                  </Field>
                </div>
              )}

              {draft.type === "code" && (
                <div className="grid gap-3">
                  <Field label="Language">
                    <Select value={draft.language ?? "sql"} onValueChange={(v) => setDraft({ ...draft, language: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sql">SQL</SelectItem>
                        <SelectItem value="python">Python</SelectItem>
                        <SelectItem value="java">Java</SelectItem>
                        <SelectItem value="javascript">JavaScript</SelectItem>
                        <SelectItem value="cpp">C++</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Starter code (optional)">
                    <Textarea rows={4} className="font-mono text-xs" value={draft.starterCode ?? ""} onChange={(e) => setDraft({ ...draft, starterCode: e.target.value })} />
                  </Field>
                </div>
              )}

              {draft.type === "voice" && (
                <Field label="Maximum recording length (seconds)">
                  <Input type="number" min={15} value={draft.maxRecordSeconds ?? 120} onChange={(e) => setDraft({ ...draft, maxRecordSeconds: Number(e.target.value) || 15 })} />
                </Field>
              )}
            </div>
          ) : (
            <div className="grid gap-2">
              <Label className="text-xs uppercase text-muted-foreground">
                Options — text, picture or both (
                {draft.type === "multi" ? "tick every correct one, but not all" : "tick the 1 correct one"})
              </Label>
              {draft.options.map((o, i) => (
                <div key={i} className="grid gap-2 rounded-lg border border-dashed p-2">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="icon"
                      variant={draft.correctIndexes.includes(i) ? "default" : "outline"}
                      aria-label={`Mark option ${i + 1} correct`}
                      aria-pressed={draft.correctIndexes.includes(i)}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          correctIndexes:
                            draft.type === "multi"
                              ? draft.correctIndexes.includes(i)
                                ? draft.correctIndexes.filter((x) => x !== i)
                                : [...draft.correctIndexes, i]
                              : [i],
                        })
                      }
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Input
                      value={o}
                      placeholder={`Option ${String.fromCharCode(65 + i)}`}
                      disabled={draft.type === "truefalse"}
                      onChange={(e) => setOption(i, e.target.value)}
                    />
                    {draft.type !== "truefalse" && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove option ${i + 1}`}
                        disabled={draft.options.length <= MIN_OPTIONS}
                        onClick={() => removeOption(i)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  {draft.type !== "truefalse" && (
                    <OptionMediaEditor
                      value={draft.optionMedia?.[i] ?? null}
                      onChange={(url) => {
                        const next = [...(draft.optionMedia ?? [])];
                        while (next.length < draft.options.length) next.push(null);
                        next[i] = url;
                        setDraft({ ...draft, optionMedia: next });
                      }}
                    />
                  )}
                </div>
              ))}

              {draft.type !== "truefalse" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="justify-self-start gap-1.5"
                  disabled={draft.options.length >= MAX_OPTIONS}
                  onClick={() => setDraft({ ...draft, options: [...draft.options, ""] })}
                >
                  <Plus className="h-3.5 w-3.5" /> Add option ({draft.options.length} of {MAX_OPTIONS})
                </Button>
              )}

              {draft.type === "multi" && isPractice && (
                <Field label="Marking">
                  <Select value={draft.marking ?? "set"} onValueChange={(v) => setDraft({ ...draft, marking: v as NonNullable<QuestionItem["marking"]> })}>
                    <SelectTrigger aria-label="Marking" className="sm:w-64"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="set">Follow set</SelectItem>
                      <SelectItem value="full">Full</SelectItem>
                      <SelectItem value="partial">Partial</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              )}
            </div>
          )}

          <Field label="Explanation">
            <Textarea rows={2} value={draft.explanation} onChange={(e) => setDraft({ ...draft, explanation: e.target.value })} />
          </Field>

          <ReadAloudFields
            locked={locked}
            draft={draft}
            spoken={spoken}
            onChange={(patch) => setDraft({ ...draft, ...patch })}
            resetAudio={resetAudio}
          />

          <Field label="Tags (comma separated)">
            <Input
              value={draft.tags.join(", ")}
              onChange={(e) => setDraft({ ...draft, tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })}
            />
          </Field>

          {errors.length > 0 && (
            <ul role="alert" className="grid gap-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              {errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}>Save question</Button>
        </DialogFooter>
      </DialogContent>

      <AlertDialog open={!!pendingType} onOpenChange={(o) => !o && setPendingType(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change the question type?</AlertDialogTitle>
            <AlertDialogDescription>
              Switching from {TYPE_LABEL[draft.type]} to {pendingType ? TYPE_LABEL[pendingType] : ""} removes
              what you entered for the current type (options, answers, tips and rubric).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep {TYPE_LABEL[draft.type]}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingType) applyType(pendingType);
                setPendingType(null);
              }}
            >
              Change type
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}

const TTS_LABEL: Record<TtsStatus, string> = {
  not_generated: "Not generated",
  queued: "Queued",
  generating: "Processing",
  ready: "Completed",
  failed: "Failed",
};
const TTS_TONE: Record<TtsStatus, string> = {
  not_generated: "bg-muted text-muted-foreground",
  queued: "bg-muted text-muted-foreground",
  generating: "bg-amber-500/15 text-amber-700",
  ready: "bg-emerald-500/15 text-emerald-700",
  failed: "bg-destructive/15 text-destructive",
};

/** Every type: read-aloud text, subtopic, terms. Spoken questions also get the answer; audio row once there is text to read. */
function ReadAloudFields({
  draft,
  onChange,
  resetAudio,
  spoken,
  locked = false,
}: {
  spoken: boolean;
  locked?: boolean;
  draft: QuestionDraft;
  onChange: (patch: Partial<QuestionDraft>) => void;
  resetAudio: Partial<QuestionDraft>;
}) {
  const { data, updateQuestionTts } = useStore();
  const { guardEdit } = useOpsPerm();
  // Saved question with unchanged text: show its live audio state (jobs update it in the background).
  const saved = draft.id ? data.questions.find((q) => q.id === draft.id) : undefined;
  const unchanged = !!saved && saved.stem === draft.stem && (saved.ttsText ?? "") === (draft.ttsText ?? "");
  const live = unchanged ? saved : undefined;
  const ttsUrl = live ? live.ttsUrl : draft.ttsUrl;
  const status: TtsStatus = (live ? live.ttsStatus : draft.ttsStatus) ?? (ttsUrl ? "ready" : "not_generated");
  const ttsError = live ? live.ttsError : draft.ttsError;
  const hasAudio = !!ttsUrl;
  const showAudio = true;
  return (
    <div className="grid gap-3 rounded-lg border border-violet-500/40 bg-violet-500/5 p-3">
      <Label className="text-xs uppercase text-muted-foreground">Read aloud &amp; details</Label>
      <Field label={spoken ? "Read-aloud text (what the examiner says — defaults to the question)" : "Read-aloud text (optional)"}>
        <Textarea
          rows={2}
          placeholder={spoken ? draft.stem : ""}
          value={draft.ttsText ?? ""}
          disabled={locked}
          aria-label="Read-aloud text"
          onChange={(e) => onChange({ ttsText: e.target.value, ...resetAudio })}
        />
      </Field>
      {showAudio && <div className="flex flex-wrap items-center gap-2 rounded-md border bg-background p-2">
        <span className="text-xs font-medium uppercase text-muted-foreground">Audio</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          disabled={!hasAudio}
          onClick={() => {
            if (ttsUrl) void new Audio(ttsUrl).play().catch(() => toast.error("Could not play the audio"));
          }}
        >
          <Play className="h-3.5 w-3.5" /> Play
        </Button>
        <Badge className={TTS_TONE[status]}>{TTS_LABEL[status]}</Badge>
        {status === "failed" && ttsError && (
          <span className="text-xs text-destructive">{ttsError}</span>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="ml-auto gap-1.5"
          disabled={!live || status === "generating" || status === "queued"}
          title={live ? undefined : "Save the question first"}
          onClick={() => {
            if (!live || !guardEdit()) return;
            generateTts(live, updateQuestionTts, "manual");
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" /> {hasAudio ? "Regenerate" : "Make audio"}
        </Button>
      </div>}
      {spoken && (
        <Field label="Answer">
          <Textarea rows={2} value={draft.answer ?? ""} onChange={(e) => onChange({ answer: e.target.value })} />
        </Field>
      )}
      <Field label="Subtopic">
        <Input value={draft.subtopic ?? ""} onChange={(e) => onChange({ subtopic: e.target.value })} />
      </Field>
      <ChipInput
        label="Technical terms"
        values={draft.technicalTerms ?? []}
        onChange={(technicalTerms) => onChange({ technicalTerms })}
      />
      <ChipInput
        label="Prerequisites"
        values={draft.prerequisites ?? []}
        onChange={(prerequisites) => onChange({ prerequisites })}
      />
    </div>
  );
}

function ChipInput({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
}) {
  const [text, setText] = useState("");
  const add = () => {
    const parts = text.split(",").map((t) => t.trim()).filter(Boolean);
    if (parts.length) onChange([...values, ...parts.filter((p) => !values.includes(p))]);
    setText("");
  };
  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border bg-background p-1.5">
        {values.map((v) => (
          <Badge key={v} variant="secondary" className="gap-1">
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}>
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
        <input
          className="min-w-[120px] flex-1 bg-transparent px-1 text-sm outline-none"
          placeholder="Type and press Enter"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
            else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={add}
        />
      </div>
    </Field>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs uppercase text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

/** Question media: upload (or paste a link), then attach. The type is detected, never picked. */
function StemMediaEditor({
  media,
  onChange,
}: {
  media?: QuestionMediaType;
  onChange: (m: QuestionMediaType | undefined) => void;
}) {
  const [upload, setUpload] = useState<{ name: string; url: string; mime: string } | null>(null);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const attach = () => {
    const url = upload?.url ?? link.trim();
    if (!url) return setError("No file to attach — upload a file or paste a link first.");
    const kind = detectMediaKind(upload?.mime ?? "", url);
    if (!kind) return setError("Only pictures, video or audio can be attached.");
    onChange({ kind, url, caption: media?.caption });
    setUpload(null);
    setLink("");
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="grid gap-2 rounded-lg border border-dashed p-3">
      <Label className="text-xs uppercase text-muted-foreground">Question media</Label>
      {media ? (
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{MEDIA_KIND_LABEL[media.kind]} attached</Badge>
            <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => onChange(undefined)}>
              <X className="h-3 w-3" /> Remove
            </Button>
          </div>
          <Input
            placeholder="Caption (optional)"
            value={media.caption ?? ""}
            onChange={(e) => onChange({ ...media, caption: e.target.value })}
          />
          {media.url && <QuestionMedia media={media} className="max-w-md" />}
        </div>
      ) : (
        <div className="grid gap-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              ref={fileRef}
              type="file"
              aria-label="Upload media file"
              accept="image/*,video/*,audio/*"
              className="h-9 cursor-pointer text-xs file:mr-2 file:text-xs"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                setError("");
                setUpload(null);
                if (!file) return;
                setBusy(true);
                try {
                  setUpload({ name: file.name, url: await readUpload(file), mime: file.type || "application/octet-stream" });
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Could not read that file.");
                  e.target.value = "";
                } finally {
                  setBusy(false);
                }
              }}
            />
            <Input
              placeholder="…or paste a link (YouTube, picture, video, audio)"
              value={link}
              disabled={!!upload}
              onChange={(e) => { setLink(e.target.value); setError(""); }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={busy} onClick={attach}>
              <Paperclip className="h-3.5 w-3.5" /> Attach
            </Button>
            {busy && <span className="text-[11px] text-muted-foreground">Uploading…</span>}
            {upload && <span className="text-[11px] text-muted-foreground">Uploaded {upload.name} — press Attach.</span>}
            {error && <span className="text-[11px] text-destructive">{error}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function OptionMediaEditor({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="grid gap-2 pl-12">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (!file.type.startsWith("image/")) return void toast.error("Option pictures must be image files");
            try {
              onChange(await readUpload(file));
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Could not read that file.");
            }
          }}
        />
        <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => fileRef.current?.click()}>
          <Upload className="h-3 w-3" /> Upload picture
        </Button>
        {DEMO_MEDIA.filter((m) => m.kind === "image").map((m) => (
          <Button
            key={m.id}
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 text-[11px]"
            onClick={() => onChange(m.url)}
          >
            {m.label}
          </Button>
        ))}
        {value && (
          <Button type="button" size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => onChange(null)}>
            Clear
          </Button>
        )}
      </div>
      {value && <img src={value} alt="" className="h-20 w-32 rounded border object-contain" />}
    </div>
  );
}
