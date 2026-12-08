import { frozenQuestions } from "@/lib/ops/published-pool";
import { UNPUBLISH_TO_CHANGE } from "@/lib/ops/edit-locks";
import { assessmentsInProgress } from "@/components/academic/assessment/assessment-attempt-store";
import { useState } from "react";
import { CalendarClock, ClipboardList, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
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
import { SectionCard } from "@/components/admin/common";
import {
  useStore, type OpsAssessment, type QuestionItem,
} from "@/data/mockStore";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QuestionPicker } from "./QuestionPicker";
import { SubjectQuestionsTab } from "./SubjectQuestionsTab";
import { isSpoken } from "./question-io";
import { BucketPicker, DifficultyPicker, BtlPicker } from "./BucketPicker";
import { bloomPool, checkPaper, isBucketed, btlAvailability, levelAvailability, ZERO_LEVELS } from "./paper-check";
import { bucketErrors, ZERO_BTL } from "@/lib/ops/buckets";
import { checkEligibility } from "@/lib/ops/eligibility";
import { EligibilityPanel } from "./EligibilityPanel";
import { useOpsPerm } from "./TtsPanel";
import { SetBucketsEditor } from "./SetBucketsEditor";
import { freshAttempts } from "@/lib/ops/generate-paper";
import { SubjectBucketsTab } from "./SubjectBucketsTab";
import { checkSetBuckets, ctxFor } from "@/lib/ops/set-buckets";
import { isUsable } from "@/lib/ops/question-rules";
import { assessmentFieldErrors, filterPool, pickErrors, shuffleModeOf, totalMarksOf } from "@/lib/ops/set-rules";
import { MarkingShuffleFields, SetFiltersSection, StatusField } from "./SetFormParts";
import { ReleaseToBatches, ReleaseSummary } from "./ReleaseToBatches";
import { DEFAULT_RELEASE_ZONE, releaseErrors } from "@/lib/ops/releases";

type Draft = Partial<OpsAssessment> & { subjectId: string; title: string };

const blank = (subjectId: string): Draft => ({
  subjectId,
  title: "",
  instructions: "",
  chapterIds: [],
  difficulty: "Mixed",
  bloomMix: [],
  mode: "auto",
  questionIds: [],
  questionCount: 20,
  outcome: "",
  totalQuestions: 20,
  bucketCounts: {},
  durationMinutes: 45,
  totalMarks: 20,
  passMark: 40,
  negativeMarking: 0,
  attemptsAllowed: 1,
  shuffleQuestions: false,
  shuffleMode: "none",
  multiMarking: "full",
  avoidRepeat: false,
  filterChapterIds: [],
  filterTopicIds: [],
  filterBtl: [],
  proctored: true,
  proctoring: { camera: true, microphone: true, fullScreen: true, tabSwitchLimit: 3 },
  adaptive: false,
  adaptiveStart: "medium",
  adaptiveLength: 12,
  adaptiveMinQuestions: 6,
  adaptiveEarlyStop: true,
  adaptiveCoverage: "spread",
  adaptivePrecision: "standard",
  opensOn: new Date().toISOString().slice(0, 10),
  closesOn: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  published: false,
});

/** Assessment area: the assessments plus the assessment-only question bank. */
export function SubjectAssessmentsTab({ subjectId }: { subjectId: string }) {
  return (
    <Tabs defaultValue="assessments">
      <TabsList className="mb-4">
        <TabsTrigger value="assessments">Assessments</TabsTrigger>
        <TabsTrigger value="bank">Question bank</TabsTrigger>
        <TabsTrigger value="buckets">Buckets</TabsTrigger>
      </TabsList>
      <TabsContent value="assessments">
        <AssessmentsList subjectId={subjectId} />
      </TabsContent>
      <TabsContent value="bank">
        <SubjectQuestionsTab subjectId={subjectId} bank="assessment" />
      </TabsContent>
      <TabsContent value="buckets">
        <SubjectBucketsTab subjectId={subjectId} bank="assessment" />
      </TabsContent>
    </Tabs>
  );
}

function AssessmentsList({ subjectId }: { subjectId: string }) {
  const {
    data, institution, saveOpsAssessment, deleteOpsAssessment, updateQuestionTts,
  } = useStore();
  const { guardSave } = useOpsPerm();

  const [draft, setDraft] = useState<Draft | null>(null);
  const [picker, setPicker] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const timeZone = institution.timeZone ?? DEFAULT_RELEASE_ZONE;

  const chapters = data.chapters.filter((c) => c.subjectId === subjectId).sort((a, b) => a.order - b.order);
  // Viva papers use spoken questions only; regular papers exclude viva questions.
  const bankFor = (viva: boolean) =>
    data.questions.filter(
      (q) => q.subjectId === subjectId && q.bank === "assessment" && q.active !== false && (viva ? isSpoken(q) : !q.viva),
    );
  // The paper's filters narrow the bank in every mode and every bucket.
  const poolFor = (d: Draft) => frozenQuestions(d, bankFor(!!d.viva)) ?? filterPool(d, bankFor(!!d.viva));
  const topics = data.topics.filter((t) => chapters.some((c) => c.id === t.chapterId));
  // Deleted assessments are deactivated and hidden.
  const assessments = data.opsAssessments.filter((a) => a.subjectId === subjectId && a.active !== false);
  const batches = data.batches.filter((b) => b.subjectIds.includes(subjectId));

  const usesTotal = (d: Draft) => d.mode !== "custom";
  const totalFor = (d: Draft) => d.totalQuestions ?? (d.mode === "manual" ? d.questionIds?.length : d.questionCount) ?? 0;
  const usesBuckets = (d: Draft) => (d.mode ?? "auto") === "auto" && !d.adaptive;
  const bucketOf = (q: QuestionItem) => q.chapterId;
  const nameOf = (id: string) => chapters.find((c) => c.id === id)?.name ?? "Chapter";
  // Buckets mode: pool = bucket questions + rule matches, limited to the paper's filter, published and active.
  const eligibleFor = (d: Draft) => poolFor(d).filter(isUsable);
  const library = (data.questionBuckets ?? []).filter((b) => b.subjectId === subjectId && b.bank === "assessment");
  // Avoid repeat questions can't change while the saved assessment is published.
  const paperLocked = !!draft?.id && !!assessments.find((x) => x.id === draft.id)?.published;
  const eligibilityFor = (p: Draft) => checkEligibility(p, { bank: "assessment", questions: bankFor(!!p.viva), library, label: "chapter", nameOf });
  const problemsFor = (p: Draft) => eligibilityFor(p).structural;
  /** Total marks = sum of the paper; every pool (or each bucket) must carry equal marks. */
  const marksFor = (d: Draft) => {
    const pool = eligibleFor(d);
    const total = totalFor(d);
    if (d.mode === "buckets") {
      const ctx = ctxFor(d, library, pool);
      return totalMarksOf(ctx.rows.map((r) => ({ where: ctx.nameOf(r.bucketId), count: r.gives, pool: ctx.pools[r.bucketId] ?? [] })));
    }
    if (d.mode === "manual") {
      const ids = new Set(d.questionIds ?? []);
      return totalMarksOf([{ where: "the picked questions", count: total, pool: pool.filter((q) => ids.has(q.id)) }]);
    }
    if (d.adaptive) return totalMarksOf([{ where: "the question pool", count: d.adaptiveLength ?? 12, pool }]);
    const keys = Object.keys(d.bucketCounts ?? {});
    return totalMarksOf([{ where: "the selected chapters", count: total, pool: pool.filter((q) => keys.includes(q.chapterId ?? "")) }]);
  };
  const openDraft = (d: Draft) => {
    setErrors([]);
    const saved = assessments.find((a) => a.id === d.id);
    if (saved?.published) { setDraft({ ...saved }); return; }
    d = { ...d, shuffleMode: shuffleModeOf(d), multiMarking: d.multiMarking ?? "full", filterBtl: d.filterBtl ?? [], filterTopicIds: d.filterTopicIds ?? [], filterChapterIds: d.filterChapterIds ?? [], ttsEnabled: d.ttsEnabled ?? !!d.viva, bloomMix: [], btlMode: d.btlMode ?? "any", btlCounts: d.btlCounts ?? { ...ZERO_BTL }, difficultyMode: d.difficultyMode ?? "any", difficultyCounts: d.difficultyCounts ?? { ...ZERO_LEVELS } };
    // Legacy papers: seed chapter buckets from the old chapter list.
    setDraft({
      ...d,
      totalQuestions: d.totalQuestions ?? (d.mode === "manual" ? (d.questionIds?.length ?? 0) : d.questionCount),
      bucketCounts: d.bucketCounts ?? Object.fromEntries((d.chapterIds ?? []).map((id) => [id, 0])),
    });
  };

  const save = () => {
    if (!draft || !guardSave()) return;
    const timingErrors = releaseErrors(draft.releases ?? [], "assessment", timeZone);
    if (timingErrors.length) { setErrors(timingErrors); return; }
    if (paperLocked) {
      if (!saveOpsAssessment(draft)) return;
      setDraft(null);
      toast.success("Assessment saved");
      return;
    }
    const errs: string[] = assessmentFieldErrors(draft, usesTotal(draft));
    if (!draft.outcome?.trim()) errs.push("Add the outcome.");
    const total = draft.totalQuestions ?? 0;
    if (usesBuckets(draft) && total >= 1 && total <= 500) {
      errs.push(...bucketErrors(draft.bucketCounts ?? {}, total, "Chapter", (id) => chapters.find((c) => c.id === id)?.name ?? "Chapter", (id) => bloomPool(poolFor(draft), []).filter((x) => x.chapterId === id).length));
    }
    const next = { ...draft, totalQuestions: total };
    if (!errs.length) errs.push(...problemsFor(next));
    const marks = marksFor(next);
    if (!errs.length) errs.push(...marks.errors);
    // Evaluate the proposed values, not the previously saved set. Failure changes nothing.
    if (draft.published) errs.push(...eligibilityFor(next).reasons);
    setErrors([...new Set(errs)]);
    if (errs.length) return;
    const withTts = { ...draft, subjectId, ttsEnabled: true };
    const accepted = saveOpsAssessment({
      ...withTts,
      title: draft.title.trim(),
      difficulty: "Mixed",
      shuffleQuestions: draft.shuffleMode === "all",
      ...(marks.total !== null ? { totalMarks: marks.total } : {}),
      outcome: draft.outcome?.trim() ?? "",
      chapterIds: usesBuckets(draft) ? Object.keys(draft.bucketCounts ?? {}) : (draft.chapterIds ?? []),
      questionCount: usesTotal(draft) ? total : draft.questionCount,
    });
    if (!accepted) return;
    setDraft(null);
    toast.success("Assessment saved");
  };

  return (
    <div className="grid gap-4">
      <SectionCard
        title="Assessments"
        icon={<ClipboardList className="h-4 w-4" />}
        iconTone="coral"
        action={
          <Button size="sm" className="gap-1.5" onClick={() => openDraft(blank(subjectId))}>
            <Plus className="h-3.5 w-3.5" /> New assessment
          </Button>
        }
      >
        <div className="grid gap-3">
          {assessments.map((a) => {
            return (
              <Card key={a.id} className="p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{a.title}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {a.viva ? (
                        <Badge className="bg-violet-500/15 text-violet-700">Viva voce</Badge>
                      ) : (
                        <Badge variant="secondary">{a.mode === "manual" ? "Hand-picked" : a.mode === "buckets" ? "From buckets" : "Auto from bank"}</Badge>
                      )}
                      <Badge variant="secondary">
                        {a.mode === "manual" ? `${a.questionIds?.length ?? 0} questions` : `${a.totalQuestions ?? a.questionCount ?? 0} questions`}
                      </Badge>
                      {(() => {
                        const probs = problemsFor(a);
                        return probs.length > 0 ? <Badge variant="destructive" title={probs.join("\n")}>Not enough questions</Badge> : null;
                      })()}
                      {isBucketed(a) && a.difficultyMode === "counts" && (
                        <Badge variant="secondary">{a.difficultyCounts?.easy ?? 0} Easy · {a.difficultyCounts?.medium ?? 0} Medium · {a.difficultyCounts?.hard ?? 0} Hard</Badge>
                      )}
                      <Badge variant="secondary">{a.durationMinutes} min</Badge>
                      <Badge variant="secondary">{a.attemptsAllowed} attempt(s)</Badge>
                      <Badge variant="outline">Pass {a.passMark ?? 40}%</Badge>
                      {a.proctored && <Badge variant="outline">Proctored</Badge>}
                    </div>
                    <EligibilityPanel result={eligibilityFor(a)} />
                  </div>
                  <label className="flex items-center gap-2 text-xs">Ready to release<Switch checked={a.published} aria-label="Ready to release" onCheckedChange={(on) => {
                if (!guardSave()) return;
                const reasons = eligibilityFor(a).reasons;
                if (on && reasons.length) return toast.error("Cannot publish", { description: reasons.join("\n"), duration: 10000 });
                saveOpsAssessment({ ...a, published: on });
              }} /></label>
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => openDraft({ ...a })}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => deleteOpsAssessment(a.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <ReleaseSummary rows={a.releases ?? []} batches={batches} ready={a.published} timeZone={timeZone} />
                <ReleaseToBatches rows={a.releases ?? []} batches={batches} type="assessment" itemId={a.id} timeZone={timeZone} requireContentOpen={!!a.requireContentOpen} onContentChange={(v) => { if (guardSave()) saveOpsAssessment({ ...a, requireContentOpen: v }); }} onChange={(releases) => { if (guardSave()) saveOpsAssessment({ ...a, releases }); }} />
              </Card>
            );
          })}
          {assessments.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No assessments yet. Create one, then schedule it batch by batch.
            </p>
          )}
        </div>
      </SectionCard>

      {/* Assessment editor */}
      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit assessment" : "New assessment"}</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="grid gap-4">
              <F label="Title">
                <Input value={draft.title} placeholder="DBMS Round 1" onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </F>
              <F label="Outcome">
                <Input value={draft.outcome ?? ""} placeholder="Students can normalise a schema to 3NF" onChange={(e) => setDraft({ ...draft, outcome: e.target.value })} />
              </F>
              {usesTotal(draft) && (
                <F label="Total questions">
                  <Input disabled={paperLocked} aria-label="Total questions" type="number" min={1} max={500} value={totalFor(draft)} onChange={(e) => setDraft({ ...draft, totalQuestions: Math.floor(Number(e.target.value)) || 0 })} />
                </F>
              )}
              <F label="Instructions for students">
                <Textarea rows={2} value={draft.instructions ?? ""} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} />
              </F>

              {paperLocked && <p className="text-sm text-muted-foreground">{UNPUBLISH_TO_CHANGE}</p>}
              <SetFiltersSection
                disabled={paperLocked}
                chapters={chapters}
                topics={topics}
                withChapters
                value={{ filterChapterIds: draft.filterChapterIds ?? [], filterTopicIds: draft.filterTopicIds ?? [], filterBtl: draft.filterBtl ?? [], ...(draft.filterDifficulty ? { filterDifficulty: draft.filterDifficulty } : {}) }}
                onChange={(f) => setDraft({ ...draft, filterDifficulty: undefined, ...f } as Draft)}
              />

              <div className="grid gap-3 rounded-lg border border-violet-500/40 bg-violet-500/5 p-3">
                <Toggle
                  label="Viva voce — AI avatar asks, candidate answers by voice on camera"
                  checked={!!draft.viva}
                  disabled={paperLocked}
                  onChange={(v) =>
                    setDraft({
                      ...draft,
                      viva: v,
                      // Viva papers default to examiner audio on.
                      ttsEnabled: v ? true : draft.ttsEnabled,
                      // Viva needs camera + mic; lock them on when enabled.
                      proctored: v ? true : draft.proctored,
                      proctoring: {
                        camera: v ? true : (draft.proctoring?.camera ?? true),
                        microphone: v ? true : (draft.proctoring?.microphone ?? true),
                        fullScreen: draft.proctoring?.fullScreen ?? true,
                        tabSwitchLimit: draft.proctoring?.tabSwitchLimit ?? 3,
                      },
                      // Viva questions are spoken; no negative marking makes sense.
                      negativeMarking: v ? 0 : draft.negativeMarking,
                      vivaThinkSeconds: v ? (draft.vivaThinkSeconds ?? 20) : draft.vivaThinkSeconds,
                      vivaAnswerSeconds: v ? (draft.vivaAnswerSeconds ?? 120) : draft.vivaAnswerSeconds,
                      vivaFollowUps: v ? (draft.vivaFollowUps ?? 1) : draft.vivaFollowUps,
                      vivaRetake: v ? (draft.vivaRetake ?? true) : draft.vivaRetake,
                    })
                  }
                />
                <p className="-mt-1 text-xs text-muted-foreground">
                  A viva assessment pulls only viva-flagged questions from the assessment
                  bank and runs in a focused interview room: the AI examiner speaks each
                  question, the candidate records a spoken answer within a fixed window,
                  then reviews the transcript before moving on.
                </p>
                {draft.viva && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <F label="Think time (s)">
                      <Input type="number" min={5} value={draft.vivaThinkSeconds ?? 20} onChange={(e) => setDraft({ ...draft, vivaThinkSeconds: Number(e.target.value) || 20 })} />
                    </F>
                    <F label="Answer window (s)">
                      <Input type="number" min={30} value={draft.vivaAnswerSeconds ?? 120} onChange={(e) => setDraft({ ...draft, vivaAnswerSeconds: Number(e.target.value) || 120 })} />
                    </F>
                    <F label="Follow-up probes">
                      <Select value={String(draft.vivaFollowUps ?? 1)} onValueChange={(v) => setDraft({ ...draft, vivaFollowUps: Number(v) })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0">None</SelectItem>
                          <SelectItem value="1">1</SelectItem>
                          <SelectItem value="2">2</SelectItem>
                        </SelectContent>
                      </Select>
                    </F>
                    <div className="grid content-end pb-1">
                      <Toggle label="Allow one re-record" checked={draft.vivaRetake !== false} onChange={(v) => setDraft({ ...draft, vivaRetake: v })} />
                    </div>
                  </div>
                )}
              </div>

              {usesBuckets(draft) && (
                <fieldset disabled={paperLocked} className="min-w-0">
                <BucketPicker
                  kind="chapter"
                  items={chapters.map((c) => ({ id: c.id, name: c.name }))}
                  pool={bloomPool(poolFor(draft), [])}
                  counts={draft.bucketCounts ?? {}}
                  total={draft.totalQuestions ?? 0}
                  onChange={(c) => setDraft({ ...draft, bucketCounts: c })}
                />
                </fieldset>
              )}

              {usesBuckets(draft) && (
                <fieldset disabled={paperLocked} className="min-w-0">
                <DifficultyPicker
                  mode={draft.difficultyMode ?? "any"}
                  counts={draft.difficultyCounts ?? ZERO_LEVELS}
                  total={draft.totalQuestions ?? 0}
                  available={levelAvailability(bloomPool(poolFor(draft), []), Object.keys(draft.bucketCounts ?? {}), bucketOf)}
                  onChange={(m, c) => setDraft({ ...draft, difficultyMode: m, difficultyCounts: c })}
                />
                </fieldset>
              )}

              {usesBuckets(draft) && (
                <fieldset disabled={paperLocked} className="min-w-0">
                <BtlPicker
                  mode={draft.btlMode ?? "any"}
                  counts={draft.btlCounts ?? ZERO_BTL}
                  total={draft.totalQuestions ?? 0}
                  available={btlAvailability(bloomPool(poolFor(draft), []), Object.keys(draft.bucketCounts ?? {}), bucketOf)}
                  onChange={(m, c) => setDraft({ ...draft, btlMode: m, btlCounts: c })}
                />
                </fieldset>
              )}

              <F label="Question selection">
                <Select disabled={paperLocked} value={draft.mode ?? "auto"} onValueChange={(v) => setDraft({ ...draft, mode: v as OpsAssessment["mode"], ...(v === "buckets" ? { adaptive: false } : draft.shuffleMode === "within" ? { shuffleMode: "none" as const } : {}) })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto — pull from the question bank</SelectItem>
                    <SelectItem value="buckets">Buckets — draw from named buckets</SelectItem>
                    <SelectItem value="manual">Pick from the bank — hand-pick questions</SelectItem>
                  </SelectContent>
                </Select>
              </F>

              {draft.mode === "buckets" && (
                <SetBucketsEditor
                  locked={paperLocked}
                  published={draft.published}
                  publicationPool={draft.publicationPool}
                  subjectId={subjectId}
                  bank="assessment"
                  rows={draft.setBuckets ?? []}
                  pins={draft.questionPins ?? []}
                  total={draft.totalQuestions ?? 0}
                  eligible={eligibleFor(draft)}
                  shuffleMode={draft.shuffleMode}
                  onChange={(setBuckets, questionPins) => setDraft({ ...draft, setBuckets, questionPins })}
                />
              )}

              {draft.mode === "manual" ? (
                <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>
                    {draft.questionIds?.length ?? 0} question(s) picked
                    <span className="block text-xs text-muted-foreground">
                      Pick at least {totalFor(draft)}. Each attempt draws {totalFor(draft)} of them at random.
                    </span>
                  </span>
                  <Button variant="outline" size="sm" className="gap-1.5" disabled={paperLocked} onClick={() => setPicker(true)}>
                    <ListChecks className="h-3.5 w-3.5" /> Choose questions
                  </Button>
                </div>
              ) : null}

              {draft.mode !== "manual" && draft.mode !== "custom" && draft.mode !== "buckets" && (
                <fieldset disabled={paperLocked} className="grid min-w-0 gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <Toggle
                    label="Adaptive assessment (computer-adaptive)"
                    checked={!!draft.adaptive}
                    onChange={(v) => setDraft({ ...draft, adaptive: v })}
                  />
                  <p className="-mt-1 text-xs text-muted-foreground">
                    Each next question — MCQ, essay, code or spoken — is drawn live from
                    the assessment bank to match how the candidate is doing. Scoring blends
                    an Elo warm-up with an item-response (IRT) fit, so the mastery figure
                    comes with a confidence band. Needs at least 4 published bank questions.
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
                          <Input type="number" min={3} value={draft.adaptiveLength ?? 12} onChange={(e) => setDraft({ ...draft, adaptiveLength: Number(e.target.value) || 3 })} />
                        </F>
                        <F label="Minimum questions">
                          <Input type="number" min={3} value={draft.adaptiveMinQuestions ?? 6} onChange={(e) => setDraft({ ...draft, adaptiveMinQuestions: Number(e.target.value) || 3 })} />
                        </F>
                        <F label="Topic coverage">
                          <Select
                            value={draft.adaptiveCoverage ?? "spread"}
                            onValueChange={(v) => setDraft({ ...draft, adaptiveCoverage: v as "spread" | "weakest" })}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="spread">Spread across chapters in scope</SelectItem>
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
                      <Toggle
                        label="Stop early once mastery is confident"
                        checked={draft.adaptiveEarlyStop !== false}
                        onChange={(v) => setDraft({ ...draft, adaptiveEarlyStop: v })}
                      />
                    </div>
                  )}
                </fieldset>
              )}

              <div className="grid grid-cols-2 items-start gap-3">
                <F label="Time (minutes)">
                  <Input type="number" min={1} max={1440} value={draft.durationMinutes ?? 45} onChange={(e) => setDraft({ ...draft, durationMinutes: Number(e.target.value) || 0 })} />
                </F>
                <F label="Total marks (calculated)">
                  {(() => {
                    const m = marksFor(draft);
                    return (
                      <div
                        className={`flex min-h-9 items-center rounded-md border bg-muted/40 px-3 py-1.5 text-sm ${m.errors.length ? "border-destructive/50 text-destructive" : ""}`}
                        aria-label="Total marks"
                        title={m.errors.join("\n")}
                      >
                        {m.total !== null ? m.total : m.errors.length ? "Questions carry different marks" : "—"}
                      </div>
                    );
                  })()}
                </F>
                <F label="Pass mark (%)">
                  <Input type="number" min={0} max={100} value={draft.passMark ?? 40} onChange={(e) => setDraft({ ...draft, passMark: Number(e.target.value) || 0 })} />
                </F>
                <F label="Negative marking (per wrong)">
                  <Input
                    type="number"
                    step="0.25"
                    min={0}
                    disabled={paperLocked || !!draft.viva}
                    value={draft.viva ? 0 : draft.negativeMarking ?? 0}
                    onChange={(e) => setDraft({ ...draft, negativeMarking: Number(e.target.value) || 0 })}
                  />
                </F>
                <F label="Attempts allowed">
                  <Input type="number" min={1} max={100} value={draft.attemptsAllowed ?? 1} onChange={(e) => setDraft({ ...draft, attemptsAllowed: Number(e.target.value) || 0 })} />
                </F>
                <div className="hidden sm:block" />
                <MarkingShuffleFields
                  disabled={paperLocked}
                  marking={draft.multiMarking ?? "full"}
                  shuffle={draft.shuffleMode ?? "none"}
                  bucketsMode={draft.mode === "buckets"}
                  onMarking={(m) => setDraft({ ...draft, multiMarking: m })}
                  onShuffle={(m) => setDraft({ ...draft, shuffleMode: m })}
                />
              </div>

              <div className="grid gap-3 rounded-lg border p-3">
                <Toggle label="Avoid repeat questions" checked={!!draft.avoidRepeat} disabled={paperLocked} onChange={(v) => setDraft({ ...draft, avoidRepeat: v })} />
                {paperLocked && <p className="text-xs text-muted-foreground">Unpublish to change</p>}
                {draft.avoidRepeat && <FreshHint n={freshAttempts(draft, { bank: "assessment", eligible: eligibleFor(draft), library })} />}
                <Toggle label="Proctored" checked={!!draft.proctored} onChange={(v) => setDraft({ ...draft, proctored: v })} />
              </div>

              {draft.proctored && (
                <div className="grid gap-3 rounded-lg border p-3">
                  <Label className="text-xs uppercase text-muted-foreground">Proctoring</Label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Toggle
                      label="Candidate camera on"
                      checked={draft.proctoring?.camera !== false}
                      onChange={(v) => setDraft({ ...draft, proctoring: { camera: v, microphone: draft.proctoring?.microphone !== false, fullScreen: draft.proctoring?.fullScreen !== false, tabSwitchLimit: draft.proctoring?.tabSwitchLimit ?? 3 } })}
                    />
                    <Toggle
                      label="Microphone on (needed for spoken answers)"
                      checked={draft.proctoring?.microphone !== false}
                      onChange={(v) => setDraft({ ...draft, proctoring: { camera: draft.proctoring?.camera !== false, microphone: v, fullScreen: draft.proctoring?.fullScreen !== false, tabSwitchLimit: draft.proctoring?.tabSwitchLimit ?? 3 } })}
                    />
                    <Toggle
                      label="Force full screen"
                      checked={draft.proctoring?.fullScreen !== false}
                      onChange={(v) => setDraft({ ...draft, proctoring: { camera: draft.proctoring?.camera !== false, microphone: draft.proctoring?.microphone !== false, fullScreen: v, tabSwitchLimit: draft.proctoring?.tabSwitchLimit ?? 3 } })}
                    />
                    <F label="Tab-switch limit">
                      <Input
                        type="number"
                        min={0}
                        value={draft.proctoring?.tabSwitchLimit ?? 3}
                        onChange={(e) => setDraft({ ...draft, proctoring: { camera: draft.proctoring?.camera !== false, microphone: draft.proctoring?.microphone !== false, fullScreen: draft.proctoring?.fullScreen !== false, tabSwitchLimit: Number(e.target.value) || 0 } })}
                      />
                    </F>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Camera and microphone stay on the candidate's device — nothing is
                    uploaded. Tab switches, lost focus and pasted content are recorded on
                    the integrity report.
                  </p>
                </div>
              )}

              <ReleaseToBatches rows={draft.releases ?? []} batches={batches} type="assessment" itemId={draft.id ?? ""} timeZone={timeZone} requireContentOpen={!!draft.requireContentOpen} onContentChange={(v) => setDraft({ ...draft, requireContentOpen: v })} onChange={(releases) => setDraft({ ...draft, releases })} />

              <EligibilityPanel result={eligibilityFor(draft)} />

              <StatusField published={draft.published === true} onChange={(v) => {
                if (v && !guardSave()) return;
                if (!v && draft.id && assessmentsInProgress().has(draft.id)) {
                  setErrors([`Cannot unpublish ${draft.title}: an attempt is in progress.`]);
                  return;
                }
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
            <Button onClick={save}>Save assessment</Button>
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

function Toggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <Switch checked={checked} aria-label={label} disabled={disabled} onCheckedChange={onChange} />
    </div>
  );
}
