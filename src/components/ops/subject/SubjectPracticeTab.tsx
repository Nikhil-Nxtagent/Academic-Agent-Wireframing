import { useRef, useState } from "react";
import { Dumbbell, ListChecks, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SectionCard } from "@/components/admin/common";
import { useStore, type OpsPracticeSet, type QuestionItem } from "@/data/mockStore";
import { QuestionPicker } from "./QuestionPicker";
import { SubjectQuestionsTab } from "./SubjectQuestionsTab";
import { QuestionEditorDialog, emptyQuestionDraft, type QuestionDraft } from "./QuestionEditor";

import { BucketPicker, DifficultyPicker, BtlPicker } from "./BucketPicker";
import { bloomPool, checkPaper, isBucketed, btlAvailability, levelAvailability, ZERO_LEVELS } from "./paper-check";
import { bucketErrors, ZERO_BTL } from "@/lib/ops/buckets";
import { audioAfterEdit, spokenTextOf } from "@/lib/ops/tts";
import { checkEligibility } from "@/lib/ops/eligibility";
import { EligibilityPanel } from "./EligibilityPanel";
import { useOpsPerm } from "./TtsPanel";
import { SetBucketsEditor } from "./SetBucketsEditor";
import { freshAttempts } from "@/lib/ops/generate-paper";
import { SubjectBucketsTab } from "./SubjectBucketsTab";
import { checkSetBuckets, ctxFor } from "@/lib/ops/set-buckets";
import { isUsable } from "@/lib/ops/question-rules";
import { filterPool, pickErrors, practiceFieldErrors, shuffleModeOf } from "@/lib/ops/set-rules";
import { MarkingShuffleFields, SetFiltersSection, StatusField } from "./SetFormParts";
import { ReleaseToBatches, ReleaseSummary } from "./ReleaseToBatches";
import { DEFAULT_RELEASE_ZONE, releaseErrors } from "@/lib/ops/releases";

type Draft = Partial<OpsPracticeSet> & { subjectId: string; title: string };

const blank = (subjectId: string): Draft => ({
  subjectId,
  title: "",
  difficulty: "Mixed",
  questionCount: 10,
  outcome: "",
  totalQuestions: 10,
  bucketCounts: {},
  bloomMix: [],
  mode: "auto",
  questionIds: [],
  customQuestions: [],
  shuffleQuestions: false,
  shuffleMode: "none",
  shuffleOptions: true,
  multiMarking: "full",
  audioRequired: true,
  avoidRepeat: false,
  filterTopicIds: [],
  filterBtl: [],
  reveal: "immediate",
  retakes: 0,
  timeLimitMinutes: 0,
  adaptive: false,
  adaptiveStart: "medium",
  adaptiveLength: 12,
  adaptiveMinQuestions: 6,
  adaptiveEarlyStop: true,
  adaptiveCoverage: "spread",
  adaptivePrecision: "standard",
  published: true,
});

const localId = () => `cq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

/** Practice area: the practice sets plus the practice-only question bank. */
export function SubjectPracticeTab({ subjectId }: { subjectId: string }) {
  return (
    <Tabs defaultValue="sets">
      <TabsList className="mb-4">
        <TabsTrigger value="sets">Practice sets</TabsTrigger>
        <TabsTrigger value="bank">Question bank</TabsTrigger>
        <TabsTrigger value="buckets">Buckets</TabsTrigger>
      </TabsList>
      <TabsContent value="sets">
        <PracticeSets subjectId={subjectId} />
      </TabsContent>
      <TabsContent value="bank">
        <SubjectQuestionsTab subjectId={subjectId} bank="practice" />
      </TabsContent>
      <TabsContent value="buckets">
        <SubjectBucketsTab subjectId={subjectId} bank="practice" />
      </TabsContent>
    </Tabs>
  );
}

function PracticeSets({ subjectId }: { subjectId: string }) {
  const { data, institution, saveOpsPracticeSet, deleteOpsPracticeSet, updateQuestionTts } = useStore();
  const timeZone = institution.timeZone ?? DEFAULT_RELEASE_ZONE;
  const batches = data.batches.filter((b) => b.subjectIds.includes(subjectId));
  const { guardSave } = useOpsPerm();
  const [draft, setDraft] = useState<Draft | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [picker, setPicker] = useState(false);
  const [customDraft, setCustomDraft] = useState<QuestionDraft | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const chapters = data.chapters.filter((c) => c.subjectId === subjectId).sort((a, b) => a.order - b.order);
  const chapterIds = new Set(chapters.map((c) => c.id));
  const topics = data.topics.filter((t) => chapterIds.has(t.chapterId));
  const bank = data.questions.filter(
    (q) => q.subjectId === subjectId && q.active !== false && (q.bank ?? "practice") === "practice",
  );
  // Short-answer questions aren't served in practice attempts, so they don't count toward buckets.
  const drawBank = bank.filter((q) => q.type !== "short" && q.type !== "video" && q.active !== false);
  // Deleted sets are deactivated and hidden.
  const sets = data.opsPracticeSets.filter((p) => p.subjectId === subjectId && p.active !== false);

  const topicItems = chapters.flatMap((c) =>
    topics.filter((t) => t.chapterId === c.id).map((t) => ({ id: t.id, name: t.name, group: { id: c.id, name: c.name } })),
  );
  const usesBuckets = (d: Draft) => (d.mode ?? "auto") === "auto" && !d.adaptive;
  const usesTotal = (d: Draft) => d.mode !== "custom";
  // The set's filters narrow the bank in every mode and every bucket.
  const poolFor = (d: Draft) => filterPool(d, drawBank);
  const bucketOf = (q: QuestionItem) => q.topicId;
  const nameOf = (id: string) => topics.find((t) => t.id === id)?.name ?? "Topic";
  // Buckets mode: pool = bucket questions + rule matches, limited to drawable, published, active questions.
  const eligibleFor = (d: Draft) => poolFor(d).filter(isUsable);
  const library = (data.questionBuckets ?? []).filter((b) => b.subjectId === subjectId && b.bank === "practice");
  const eligibilityFor = (p: Draft) => checkEligibility(p, { bank: "practice", questions: drawBank, library, label: "topic", nameOf });
  const problemsFor = (p: Draft) => eligibilityFor(p).structural;
  const openDraft = (d: Draft) => {
    setErrors([]);
    d = { ...d, shuffleMode: shuffleModeOf(d), multiMarking: d.multiMarking ?? "full", filterBtl: d.filterBtl ?? [], filterTopicIds: d.filterTopicIds ?? [], bloomMix: [], btlMode: d.btlMode ?? "any", btlCounts: d.btlCounts ?? { ...ZERO_BTL }, difficultyMode: d.difficultyMode ?? "any", difficultyCounts: d.difficultyCounts ?? { ...ZERO_LEVELS } };
    // Legacy sets: carry the old single-topic scope and question count into the new fields.
    setDraft({
      ...d,
      totalQuestions: d.totalQuestions ?? (d.mode === "manual" ? (d.questionIds?.length ?? 0) : d.questionCount),
      bucketCounts: d.bucketCounts ?? (d.topicId ? { [d.topicId]: d.questionCount ?? 0 } : {}),
    });
  };

  const countFor = (p: OpsPracticeSet) =>
    p.mode === "custom"
      ? `${p.customQuestions?.length ?? 0} custom questions`
      : p.mode === "manual"
        ? `${p.questionIds?.length ?? 0} questions`
        : `${p.totalQuestions ?? p.questionCount} questions`;

  const modeLabel = (p: OpsPracticeSet) =>
    p.mode === "custom" ? "Custom test" : p.mode === "manual" ? "Hand-picked" : p.mode === "buckets" ? "From buckets" : "Auto from bank";

  const save = () => {
    if (!draft || !guardSave()) return;
    const errs: string[] = [...practiceFieldErrors(draft, usesTotal(draft)), ...releaseErrors(draft.releases ?? [], "practice", timeZone)];
    if (!draft.outcome?.trim()) errs.push("Add the outcome.");
    const total = draft.totalQuestions ?? 0;
    if (usesBuckets(draft) && total >= 1 && total <= 100) {
      errs.push(...bucketErrors(draft.bucketCounts ?? {}, total, "Topic", (id) => topics.find((t) => t.id === id)?.name ?? "Topic", (id) => bloomPool(poolFor(draft), []).filter((x) => x.topicId === id).length));
    }
    if (draft.mode === "custom" && (draft.customQuestions?.length ?? 0) === 0) {
      errs.push("Add at least one question to the custom test.");
    }
    const next = { ...draft, totalQuestions: total };
    if (!errs.length) errs.push(...problemsFor(next));
    // Evaluate the proposed values, not the previously saved set. Failure changes nothing.
    if (draft.published) errs.push(...eligibilityFor(next).reasons);
    setErrors([...new Set(errs)]);
    if (errs.length) return;
    const withTts = { ...draft, subjectId, ttsEnabled: !!draft.audioRequired };
    const accepted = saveOpsPracticeSet({
      ...withTts,
      title: draft.title.trim(),
      outcome: draft.outcome?.trim() ?? "",
      topicId: undefined,
      shuffleQuestions: draft.shuffleMode === "all",
      difficulty: "Mixed",
      questionCount: usesTotal(draft) ? total : (draft.questionCount ?? total),
    });
    if (!accepted) return;
    setDraft(null);
    toast.success("Practice set saved");
  };

  const upsertCustom = (q: QuestionDraft) => {
    if (!draft) return;
    const list = draft.customQuestions ?? [];
    const item = { ...q, id: q.id ?? localId(), subjectId, bank: "practice" } as QuestionItem;
    const before = list.find((x) => x.id === item.id);
    if (before) Object.assign(item, audioAfterEdit(before, item));
    setDraft({
      ...draft,
      customQuestions: q.id ? list.map((x) => (x.id === q.id ? item : x)) : [...list, item],
    });
    setCustomDraft(null);
  };

  return (
    <div className="grid gap-4">
      <SectionCard
        title="Practice sets"
        icon={<Dumbbell className="h-4 w-4" />}
        action={
          <Button size="sm" className="gap-1.5" onClick={() => openDraft(blank(subjectId))}>
            <Plus className="h-3.5 w-3.5" /> New set
          </Button>
        }
      >
        <div className="grid gap-2">
          {sets.map((p) => (
            <Card key={p.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{p.title}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge variant="secondary">{modeLabel(p)}</Badge>
                  {p.adaptive && p.mode !== "manual" && p.mode !== "custom" && (
                    <Badge className="gap-1">
                      <Sparkles className="h-3 w-3" /> Adaptive
                    </Badge>
                  )}
                  {(() => {
                    const probs = problemsFor(p);
                    return probs.length > 0 ? <Badge variant="destructive" title={probs.join("\n")}>Not enough questions</Badge> : null;
                  })()}
                  {isBucketed(p) && p.difficultyMode === "counts" && (
                    <Badge variant="secondary">{p.difficultyCounts?.easy ?? 0} Easy · {p.difficultyCounts?.medium ?? 0} Medium · {p.difficultyCounts?.hard ?? 0} Hard</Badge>
                  )}
                  <Badge variant="secondary">{countFor(p)}</Badge>
                  {p.bloomMix.map((b) => <Badge key={b} variant="secondary" className="capitalize">{b}</Badge>)}
                  {Object.keys(p.bucketCounts ?? {}).length > 0
                    ? <Badge variant="outline">{Object.keys(p.bucketCounts ?? {}).length} topics</Badge>
                    : p.topicId && <Badge variant="outline">{topics.find((t) => t.id === p.topicId)?.name}</Badge>}
                  {!!p.timeLimitMinutes && <Badge variant="outline">{p.timeLimitMinutes} min</Badge>}
                  <Badge variant="outline">Reveal: {p.reveal ?? "immediate"}</Badge>
                </div>
                <EligibilityPanel result={eligibilityFor(p)} />
              </div>
              <label className="flex items-center gap-2 text-xs">Ready to release<Switch checked={p.published} aria-label="Ready to release" onCheckedChange={(on) => {
                if (!guardSave()) return;
                const reasons = eligibilityFor(p).reasons;
                if (on && reasons.length) return toast.error("Cannot publish", { description: reasons.join("\n"), duration: 10000 });
                saveOpsPracticeSet({ ...p, published: on });
              }} /></label>
              <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => openDraft({ ...p })}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => deleteOpsPracticeSet(p.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
              <ReleaseSummary rows={p.releases ?? []} batches={batches} ready={p.published} timeZone={timeZone} />
              <div className="w-full"><ReleaseToBatches rows={p.releases ?? []} batches={batches} type="practice" itemId={p.id} timeZone={timeZone} requireContentOpen={!!p.requireContentOpen} onContentChange={(v) => { if (guardSave()) saveOpsPracticeSet({ ...p, requireContentOpen: v }); }} onChange={(releases) => { if (guardSave()) saveOpsPracticeSet({ ...p, releases }); }} /></div>
            </Card>
          ))}
          {sets.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No practice sets yet. Pull questions from the practice bank, or build a custom test question by question.
            </p>
          )}
        </div>
      </SectionCard>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit practice set" : "New practice set"}</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="grid gap-4">
              <F label="Title">
                <Input value={draft.title} maxLength={150} placeholder="Foundations — quick drill" onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </F>

              <F label="Outcome">
                <Input value={draft.outcome ?? ""} placeholder="Students can trace and apply stack operations" onChange={(e) => setDraft({ ...draft, outcome: e.target.value })} />
              </F>

              <SetFiltersSection
                chapters={chapters}
                topics={topics}
                btlRequired
                value={{ filterTopicIds: draft.filterTopicIds ?? [], filterBtl: draft.filterBtl ?? [], ...(draft.filterDifficulty ? { filterDifficulty: draft.filterDifficulty } : {}) }}
                onChange={(f) => setDraft({ ...draft, filterDifficulty: undefined, ...f } as Draft)}
              />

              {usesTotal(draft) && (
                <F label="Total questions">
                  <Input type="number" min={1} max={100} value={draft.totalQuestions ?? ""} onChange={(e) => setDraft({ ...draft, totalQuestions: Math.floor(Number(e.target.value)) || 0 })} />
                </F>
              )}

              {usesBuckets(draft) && (
                <BucketPicker
                  kind="topic"
                  items={topicItems}
                  pool={bloomPool(poolFor(draft), [])}
                  counts={draft.bucketCounts ?? {}}
                  total={draft.totalQuestions ?? 0}
                  onChange={(c) => setDraft({ ...draft, bucketCounts: c })}
                />
              )}

              {usesBuckets(draft) && (
                <DifficultyPicker
                  mode={draft.difficultyMode ?? "any"}
                  counts={draft.difficultyCounts ?? ZERO_LEVELS}
                  total={draft.totalQuestions ?? 0}
                  available={levelAvailability(bloomPool(poolFor(draft), []), Object.keys(draft.bucketCounts ?? {}), bucketOf)}
                  onChange={(m, c) => setDraft({ ...draft, difficultyMode: m, difficultyCounts: c })}
                />
              )}

              {usesBuckets(draft) && (
                <BtlPicker
                  mode={draft.btlMode ?? "any"}
                  counts={draft.btlCounts ?? ZERO_BTL}
                  total={draft.totalQuestions ?? 0}
                  available={btlAvailability(bloomPool(poolFor(draft), []), Object.keys(draft.bucketCounts ?? {}), bucketOf)}
                  onChange={(m, c) => setDraft({ ...draft, btlMode: m, btlCounts: c })}
                />
              )}

              <F label="Question selection">
                <Select value={draft.mode ?? "auto"} onValueChange={(v) => setDraft({ ...draft, mode: v as OpsPracticeSet["mode"], ...(v === "buckets" ? { adaptive: false } : draft.shuffleMode === "within" ? { shuffleMode: "none" as const } : {}) })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto — pull from the practice question bank</SelectItem>
                    <SelectItem value="buckets">Buckets — draw from named buckets</SelectItem>
                    <SelectItem value="manual">Pick from the bank — hand-pick questions</SelectItem>
                    <SelectItem value="custom">Custom test — write each question here</SelectItem>
                  </SelectContent>
                </Select>
              </F>

              {draft.mode === "buckets" && (
                <SetBucketsEditor
                  subjectId={subjectId}
                  bank="practice"
                  rows={draft.setBuckets ?? []}
                  pins={draft.questionPins ?? []}
                  total={draft.totalQuestions ?? 0}
                  eligible={eligibleFor(draft)}
                  shuffleMode={draft.shuffleMode}
                  onChange={(setBuckets, questionPins) => setDraft({ ...draft, setBuckets, questionPins })}
                />
              )}

              {draft.mode === "manual" && (
                <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>
                    {draft.questionIds?.length ?? 0} question(s) picked
                    <span className="block text-xs text-muted-foreground">
                      Pick at least {draft.totalQuestions ?? 0}. Each attempt draws {draft.totalQuestions ?? 0} of them at random.
                    </span>
                  </span>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setPicker(true)}>
                    <ListChecks className="h-3.5 w-3.5" /> Choose questions
                  </Button>
                </div>
              )}

              {draft.mode === "custom" && (
                <CustomQuestionList
                  items={draft.customQuestions ?? []}
                  onAdd={() => setCustomDraft(emptyQuestionDraft(subjectId, "practice"))}
                  onEdit={(q) => setCustomDraft({ ...q, options: [...q.options] })}
                  onDelete={(id) =>
                    setDraft({ ...draft, customQuestions: (draft.customQuestions ?? []).filter((x) => x.id !== id) })
                  }
                  onMove={(id, dir) => {
                    const list = [...(draft.customQuestions ?? [])];
                    const i = list.findIndex((x) => x.id === id);
                    const j = i + dir;
                    if (i < 0 || j < 0 || j >= list.length) return;
                    [list[i], list[j]] = [list[j], list[i]];
                    setDraft({ ...draft, customQuestions: list });
                  }}
                />
              )}

              {draft.mode !== "manual" && draft.mode !== "custom" && draft.mode !== "buckets" && (
                <div className="grid gap-3">
                  <div className="grid gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                    <Toggle
                      label="Adaptive test (computer-adaptive)"
                      checked={!!draft.adaptive}
                      onChange={(v) => setDraft({ ...draft, adaptive: v })}
                    />
                    <p className="-mt-1 text-xs text-muted-foreground">
                      Each next question is drawn live from the practice bank to
                      match how the student is doing, so the test settles on their
                      true mastery of the topic. Needs at least 4 published bank
                      questions in scope.
                    </p>
                    {draft.adaptive && (
                      <div className="grid gap-3">
                        <div className="grid grid-cols-2 gap-3">
                          <F label="Start difficulty">
                            <Select
                              value={draft.adaptiveStart ?? "medium"}
                              onValueChange={(v) => setDraft({ ...draft, adaptiveStart: v as "easy" | "medium" | "hard" })}
                            >
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="easy">Easy</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="hard">Hard</SelectItem>
                              </SelectContent>
                            </Select>
                          </F>
                          <F label="Max questions">
                            <Input
                              type="number"
                              min={3}
                              value={draft.adaptiveLength ?? 12}
                              onChange={(e) => setDraft({ ...draft, adaptiveLength: Number(e.target.value) || 3 })}
                            />
                          </F>
                          <F label="Minimum questions">
                            <Input
                              type="number"
                              min={3}
                              value={draft.adaptiveMinQuestions ?? 6}
                              onChange={(e) => setDraft({ ...draft, adaptiveMinQuestions: Number(e.target.value) || 3 })}
                            />
                          </F>
                          <F label="Topic coverage">
                            <Select
                              value={draft.adaptiveCoverage ?? "spread"}
                              onValueChange={(v) => setDraft({ ...draft, adaptiveCoverage: v as "spread" | "weakest" })}
                            >
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="spread">Spread across topics in scope</SelectItem>
                                <SelectItem value="weakest">Follow the weakest topic</SelectItem>
                              </SelectContent>
                            </Select>
                          </F>
                          <F label="Precision target">
                            <Select
                              value={draft.adaptivePrecision ?? "standard"}
                              onValueChange={(v) => setDraft({ ...draft, adaptivePrecision: v as "standard" | "high" })}
                            >
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="standard">Standard — stop sooner</SelectItem>
                                <SelectItem value="high">High — tighter confidence</SelectItem>
                              </SelectContent>
                            </Select>
                          </F>
                        </div>
                        <p className="-mt-1 text-xs text-muted-foreground">
                          Scoring blends an Elo warm-up with an item-response
                          (IRT) fit over every answer, so the mastery figure is
                          order-independent and comes with a confidence band.
                          Precision sets how tight that band must be before the
                          test may finish early.
                        </p>
                        <Toggle
                          label="Stop early once mastery is confident"
                          checked={draft.adaptiveEarlyStop !== false}
                          onChange={(v) => setDraft({ ...draft, adaptiveEarlyStop: v })}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}



              <div className="grid grid-cols-2 items-start gap-3">
                <F label="Time limit in minutes (0 = none)">
                  <Input type="number" min={0} max={600} value={draft.timeLimitMinutes ?? 0} onChange={(e) => setDraft({ ...draft, timeLimitMinutes: Number(e.target.value) || 0 })} />
                </F>
                <F label="Retakes allowed">
                  <Input type="number" min={0} max={100} value={draft.retakes ?? 0} onChange={(e) => setDraft({ ...draft, retakes: Number(e.target.value) || 0 })} />
                </F>
                <F label="Answer reveal">
                  <Select value={draft.reveal ?? "immediate"} onValueChange={(v) => setDraft({ ...draft, reveal: v as OpsPracticeSet["reveal"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="immediate">After each question</SelectItem>
                      <SelectItem value="end">At the end</SelectItem>
                      <SelectItem value="never">Never</SelectItem>
                    </SelectContent>
                  </Select>
                </F>
                <MarkingShuffleFields
                  marking={draft.multiMarking ?? "full"}
                  shuffle={draft.shuffleMode ?? "none"}
                  bucketsMode={draft.mode === "buckets"}
                  onMarking={(m) => setDraft({ ...draft, multiMarking: m })}
                  onShuffle={(m) => setDraft({ ...draft, shuffleMode: m })}
                />
              </div>

              <div className="grid gap-3 rounded-lg border p-3">
                <Toggle label="Shuffle options" checked={!!draft.shuffleOptions} onChange={(v) => setDraft({ ...draft, shuffleOptions: v })} />
                <Toggle label="Audio required" checked={!!draft.audioRequired} onChange={(v) => setDraft({ ...draft, audioRequired: v })} />
                <Toggle label="Avoid repeat questions" checked={!!draft.avoidRepeat} onChange={(v) => setDraft({ ...draft, avoidRepeat: v })} />
                {draft.avoidRepeat && <FreshHint n={freshAttempts(draft, { bank: "practice", eligible: eligibleFor(draft), library })} />}
              </div>

              <EligibilityPanel result={eligibilityFor(draft)} updateAudio={draft.mode === "custom" ? (id, patch, detail) => {
                updateQuestionTts(id, patch, detail);
                setDraft((d) => d ? { ...d, customQuestions: (d.customQuestions ?? []).map((q) => q.id === id && (patch.ttsSourceText === undefined || patch.ttsSourceText === spokenTextOf(q)) ? { ...q, ...patch } : q) } : d);
              } : undefined} currentQuestion={draft.mode === "custom" ? (id) => draftRef.current?.customQuestions?.find((q) => q.id === id) : undefined} />

              <ReleaseToBatches rows={draft.releases ?? []} batches={batches} type="practice" itemId={draft.id ?? ""} timeZone={timeZone} requireContentOpen={!!draft.requireContentOpen} onContentChange={(v) => setDraft({ ...draft, requireContentOpen: v })} onChange={(releases) => setDraft({ ...draft, releases })} />
              <StatusField published={draft.published !== false} onChange={(v) => {
                if (v && !guardSave()) return;
                const reasons = eligibilityFor({ ...draft, published: v }).reasons;
                if (v && reasons.length) { setErrors(reasons); return; }
                setErrors([]);
                setDraft({ ...draft, published: v });
              }} />
            </div>
          )}
          {errors.length > 0 && (
            <ul className="grid gap-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
              {errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
            <Button onClick={save}>Save practice set</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {draft && (
        <QuestionPicker
          open={picker}
          onOpenChange={setPicker}
          questions={eligibleFor(draft)}
          value={draft.questionIds ?? []}
          onSave={(ids) => setDraft({ ...draft, questionIds: ids })}
        />
      )}

      {draft && customDraft && (
        <QuestionEditorDialog
          key={customDraft.id ?? "new-custom"}
          open
          onOpenChange={(o) => !o && setCustomDraft(null)}
          initial={customDraft}
          chapters={chapters}
          topics={topics}
          onSave={upsertCustom}
          title={customDraft.id ? "Edit test question" : "New test question"}
        />
      )}
    </div>
  );
}

function CustomQuestionList({
  items,
  onAdd,
  onEdit,
  onDelete,
  onMove,
}: {
  items: QuestionItem[];
  onAdd: () => void;
  onEdit: (q: QuestionItem) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
}) {
  return (
    <div className="grid gap-2 rounded-lg border p-3">
      <div className="flex items-center justify-between">
        <Label className="text-xs uppercase text-muted-foreground">Test questions ({items.length})</Label>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" /> Add question
        </Button>
      </div>
      {items.map((q, i) => (
        <div key={q.id} className="flex flex-wrap items-start gap-2 rounded-lg border border-dashed p-2 text-sm">
          <span className="mt-0.5 text-xs text-muted-foreground">{i + 1}.</span>
          <div className="min-w-[160px] flex-1">
            <div className="font-medium">{q.stem}</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Badge variant="secondary">{q.type}</Badge>
              <Badge variant="secondary" className="capitalize">{q.bloomLevel}</Badge>
              <Badge variant="secondary" className="capitalize">{q.difficulty}</Badge>
              {q.media && <Badge variant="outline" className="capitalize">{q.media.kind}</Badge>}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" aria-label="Move up" onClick={() => onMove(q.id, -1)}>↑</Button>
            <Button variant="ghost" size="sm" aria-label="Move down" onClick={() => onMove(q.id, 1)}>↓</Button>
            <Button variant="ghost" size="icon" aria-label="Edit question" onClick={() => onEdit(q)}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Delete question" onClick={() => onDelete(q.id)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}
      {items.length === 0 && (
        <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
          No questions yet — add them one by one. They belong to this practice set only.
        </p>
      )}
    </div>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs uppercase text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function FreshHint({ n }: { n: number | null }) {
  if (n === null) return null;
  return <p className="text-xs text-muted-foreground">About {n} fully fresh attempt{n === 1 ? "" : "s"}</p>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <Switch checked={checked} aria-label={label} onCheckedChange={onChange} />
    </div>
  );
}
