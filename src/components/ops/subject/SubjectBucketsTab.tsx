import { assessmentForBucket, usedByMessage } from "@/lib/ops/edit-locks";
import { useState } from "react";
import { Boxes, FolderOpen, ListPlus, Pencil, Plus, Trash2, Upload, Volume2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { SectionCard } from "@/components/admin/common";
import { useStore, type QuestionBucket, type QuestionItem } from "@/data/mockStore";
import { TYPE_LABEL, hasReadAloud, isUsable, levelsOf } from "@/lib/ops/question-rules";
import { setsUsing } from "@/lib/ops/set-buckets";
import { audioLight, audioRequiredFor, hasAudio, ttsStatusOf } from "@/lib/ops/tts";
import { btlLabel, difficultyLabel } from "./question-io";
import { QuestionPicker } from "./QuestionPicker";
import { QuestionExcelImport } from "./QuestionExcelImport";
import { AudioLightBadge, TTS_LABEL, TTS_TONE, playAudio, useOpsPerm } from "./TtsPanel";
import { generateTts, isTtsInFlight } from "./tts-jobs";

type UsingSet = { title: string; published?: boolean; mode?: string; audioRequired?: boolean };

/** Bucket library for one bank: named groups of questions that sets and assessments can draw from. */
export function SubjectBucketsTab({ subjectId, bank }: { subjectId: string; bank: "practice" | "assessment" }) {
  const {
    data, addQuestionBucket, renameQuestionBucket, deleteQuestionBucket, addToQuestionBucket, removeFromQuestionBucket, updateQuestionTts,
  } = useStore();
  const { guardEdit } = useOpsPerm();
  const [naming, setNaming] = useState<{ id?: string; name: string } | null>(null);
  const [nameError, setNameError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);

  const setWord = bank === "assessment" ? "assessment" : "practice set";
  const buckets = (data.questionBuckets ?? []).filter((b) => b.subjectId === subjectId && b.bank === bank && b.active !== false);
  const bankQs = data.questions.filter((q) => q.subjectId === subjectId && (q.bank ?? "practice") === bank && q.active !== false);
  const sets: UsingSet[] = (bank === "assessment" ? data.opsAssessments : data.opsPracticeSets).filter((s) => s.subjectId === subjectId);
  const chapters = data.chapters.filter((c) => c.subjectId === subjectId).sort((a, b) => a.order - b.order);
  const topics = data.topics.filter((t) => chapters.some((c) => c.id === t.chapterId));

  const membersOf = (b: QuestionBucket) => bankQs.filter((q) => b.questionIds.includes(q.id));
  const audioOf = (qs: QuestionItem[]) => {
    return { ready: qs.filter(hasAudio).length, total: qs.length, missing: qs.filter((q) => !hasAudio(q)) };
  };
  const open = buckets.find((b) => b.id === openId);
  const openQs = open ? membersOf(open) : [];
  const lockedBy = open ? assessmentForBucket(open.id, data) : undefined;

  const saveName = () => {
    if (!naming) return;
    const name = naming.name.trim();
    if (!name) return setNameError("Give the bucket a name");
    if (buckets.some((b) => b.id !== naming.id && b.name.toLowerCase() === name.toLowerCase())) {
      return setNameError("A bucket with this name already exists in this bank");
    }
    if (naming.id) renameQuestionBucket(naming.id, name);
    else addQuestionBucket({ id: `qbk_${crypto.randomUUID().slice(0, 8)}`, subjectId, bank, name, questionIds: [], active: true });
    toast.success(naming.id ? "Bucket renamed" : "Bucket created");
    setNaming(null);
  };
  const remove = (b: QuestionBucket) => {
    const live = setsUsing(b.id, sets).find((s) => s.published);
    if (live) return void toast.error(`Can't delete ${b.name}`, { description: `It is used by the published ${setWord} “${live.title}”.` });
    if (!deleteQuestionBucket(b.id)) return;
    toast.success(`${b.name} deleted — its questions stay in the bank`);
  };
  const makeAudio = (qs: QuestionItem[]) => {
    if (!guardEdit()) return;
    const todo = audioOf(qs).missing.filter((q) => !isTtsInFlight(q.id));
    if (todo.length === 0) return void toast.info("No audio is missing");
    todo.forEach((q) => generateTts(q, updateQuestionTts, ttsStatusOf(q) === "failed" ? "failed" : undefined));
    toast.success(`Making audio for ${todo.length} question${todo.length === 1 ? "" : "s"}`);
  };

  return (
    <div className="grid gap-4">
      <SectionCard
        title="Buckets"
        icon={<Boxes className="h-4 w-4" />}
        action={
          <Button size="sm" className="gap-1.5" onClick={() => { setNameError(""); setNaming({ name: "" }); }}>
            <Plus className="h-3.5 w-3.5" /> New bucket
          </Button>
        }
      >
        <div className="grid gap-3">
          <p className="text-xs text-muted-foreground">
            A bucket is a named group of questions from this bank. A question can be in many buckets. Attach buckets
            to a {setWord} by choosing “Buckets” under Question selection.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {buckets.map((b) => {
              const qs = membersOf(b);
              const audio = audioOf(qs);
              const using = setsUsing(b.id, sets);
              return (
                <Card key={b.id} className="grid gap-2 p-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 font-medium">{b.name}</div>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Rename ${b.name}`} onClick={() => { setNameError(""); setNaming({ id: b.id, name: b.name }); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Delete ${b.name}`} onClick={() => remove(b)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary">{qs.length} question{qs.length === 1 ? "" : "s"}</Badge>
                    <Badge variant="secondary">{qs.filter(isUsable).length} published</Badge>
                    <Badge variant="secondary">Audio {audio.ready} / {audio.total}</Badge>
                    {/* Light: every published question of the bucket; practice buckets are checked only when a set using them requires audio. */}
                    <AudioLightBadge light={audioLight(qs.filter(isUsable), audioRequiredFor({ audioRequired: using.some((u) => u.audioRequired) }, bank))} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span>Used by:</span>
                    {using.length === 0 && <span>no {setWord} yet</span>}
                    {using.map((s) => (
                      <Badge key={s.title} variant="outline">{s.title}{s.published ? " · published" : ""}</Badge>
                    ))}
                  </div>
                  <Button variant="outline" size="sm" className="justify-self-start gap-1.5" onClick={() => setOpenId(b.id)}>
                    <FolderOpen className="h-3.5 w-3.5" /> Open
                  </Button>
                </Card>
              );
            })}
          </div>
          {buckets.length === 0 && (
            <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No buckets yet. Create one, then add questions from the bank.
            </p>
          )}
        </div>
      </SectionCard>

      {/* New / rename */}
      <Dialog open={!!naming} onOpenChange={(o) => !o && setNaming(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{naming?.id ? "Rename bucket" : "New bucket"}</DialogTitle></DialogHeader>
          <div className="grid gap-1.5">
            <Label className="text-xs uppercase text-muted-foreground">Bucket name</Label>
            <Input autoFocus value={naming?.name ?? ""} placeholder="e.g. Mid-term pool"
              onChange={(e) => { setNaming(naming ? { ...naming, name: e.target.value } : naming); setNameError(""); }}
              onKeyDown={(e) => e.key === "Enter" && saveName()} />
            {nameError && <p role="alert" className="text-sm text-destructive">{nameError}</p>}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setNaming(null)}>Cancel</Button>
            <Button onClick={saveName}>{naming?.id ? "Rename" : "Create bucket"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail */}
      <Dialog open={!!open && !adding && !importing} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.name}</DialogTitle>
                <DialogDescription>
                  {openQs.length} question{openQs.length === 1 ? "" : "s"} · {openQs.filter(isUsable).length} published · audio {audioOf(openQs).ready} / {audioOf(openQs).total}
                </DialogDescription>
              </DialogHeader>
              {lockedBy && <p className="text-sm text-muted-foreground">{usedByMessage(lockedBy)} — Unpublish to change</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="gap-1.5" disabled={!!lockedBy} onClick={() => setAdding(true)}>
                  <ListPlus className="h-3.5 w-3.5" /> Add from bank
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5" disabled={!!lockedBy} onClick={() => setImporting(true)}>
                  <Upload className="h-3.5 w-3.5" /> Import from Excel
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5" disabled={audioOf(openQs).missing.length === 0} onClick={() => makeAudio(openQs)}>
                  <Volume2 className="h-3.5 w-3.5" /> Make missing audio
                </Button>
              </div>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Question</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Difficulty</TableHead>
                      <TableHead>BTL</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Audio</TableHead>
                      <TableHead className="w-24" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {openQs.map((q) => {
                      const st = ttsStatusOf(q);
                      return (
                        <TableRow key={q.id}>
                          <TableCell className="min-w-[220px] whitespace-normal">{q.stem}</TableCell>
                          <TableCell className="whitespace-nowrap">{q.viva ? "Viva voce" : (TYPE_LABEL[q.type] ?? q.type)}</TableCell>
                          <TableCell>{difficultyLabel(q.difficulty)}</TableCell>
                          <TableCell className="whitespace-nowrap">{levelsOf(q).map(btlLabel).join(", ")}</TableCell>
                          <TableCell>
                            <Badge className={q.published ? "bg-emerald-500/15 text-emerald-700" : "bg-muted text-muted-foreground"}>
                              {q.published ? "Published" : "Draft"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <button type="button" disabled={!q.ttsUrl} onClick={() => playAudio(q.ttsUrl)} aria-label="Play audio" title={q.ttsUrl ? "Play" : undefined}>
                                <Badge className={TTS_TONE[st]}>{TTS_LABEL[st]}</Badge>
                              </button>
                              {!hasAudio(q) && st !== "queued" && st !== "generating" && (
                                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => makeAudio([q])}>
                                  {st === "failed" ? "Retry" : "Make audio"}
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" disabled={!!lockedBy} onClick={() => removeFromQuestionBucket(open.id, q.id)}>
                              <X className="h-3 w-3" /> Remove
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {openQs.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                          This bucket is empty. Add questions from the bank or import an Excel file.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {open && adding && (
        <QuestionPicker
          open
          onOpenChange={(o) => !o && setAdding(false)}
          questions={bankQs.filter((q) => !open.questionIds.includes(q.id))}
          value={[]}
          onSave={(ids) => {
            if (ids.length === 0) return;
            if (!addToQuestionBucket(open.id, ids)) return false;
            toast.success(`Added ${ids.length} question${ids.length === 1 ? "" : "s"} to ${open.name}`);
          }}
        />
      )}
      {open && importing && (
        <QuestionExcelImport
          subjectId={subjectId}
          bank={bank}
          chapters={chapters}
          topics={topics}
          buckets={buckets}
          initialDest={open.id}
          onClose={() => setImporting(false)}
        />
      )}
    </div>
  );
}
