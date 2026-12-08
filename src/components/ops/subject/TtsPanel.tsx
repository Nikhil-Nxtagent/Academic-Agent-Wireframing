import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { AlertTriangle, Play, RefreshCw, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useStore, type QuestionItem, type TtsStatus } from "@/data/mockStore";
import { ALL_SUB_MODULES, useAccess } from "@/lib/access";
import {
  audioLightLabel, bucketKeyOf, hasAudio, ttsCounts, ttsOn, ttsStatusOf, ttsTargets, type AudioLight, type TtsBank, type TtsSetFields,
} from "@/lib/ops/tts";
import { generateTts, isTtsInFlight, setTtsSource, type TtsReason } from "./tts-jobs";

const LIGHT_TONE: Record<AudioLight["state"], string> = {
  ready: "bg-accent-green-soft text-accent-green",
  not_ready: "bg-destructive/15 text-destructive",
  not_checked: "bg-muted text-muted-foreground",
};
/** Audio light for set and bucket cards: green / red X/Y / grey. */
export function AudioLightBadge({ light }: { light: AudioLight }) {
  return (
    <Badge className={`gap-1.5 ${LIGHT_TONE[light.state]}`}>
      <span className="h-2 w-2 rounded-full bg-current" aria-hidden />
      {audioLightLabel(light)}
    </Badge>
  );
}

/** "Make missing audio" / "Regenerate failed" for any list of questions (a question, a bucket or a whole set). */
export function useMakeAudio(override?: (id: string, patch: Partial<QuestionItem>, detail?: string) => void, current?: (id: string) => QuestionItem | undefined) {
  const { updateQuestionTts } = useStore();
  const { guardEdit } = useOpsPerm();
  return (qs: QuestionItem[], only?: "failed") => {
    if (!guardEdit()) return;
    const todo = qs.filter((q) => (only === "failed" ? ttsStatusOf(q) === "failed" : !hasAudio(q)) && !isTtsInFlight(q.id));
    if (todo.length === 0) return void toast.info(only === "failed" ? "No failed audio to retry" : "No audio is missing");
    todo.forEach((q) => generateTts(q, override ?? updateQuestionTts, ttsStatusOf(q) === "failed" ? "failed" : undefined, current ? () => current(q.id) : undefined));
    toast.success(`Making audio for ${todo.length} question${todo.length === 1 ? "" : "s"}`);
  };
}

export const TTS_LABEL: Record<TtsStatus, string> = {
  not_generated: "Not generated",
  queued: "Queued",
  generating: "Processing",
  ready: "Completed",
  failed: "Failed",
};
export const TTS_TONE: Record<TtsStatus, string> = {
  not_generated: "bg-muted text-muted-foreground",
  queued: "bg-muted text-muted-foreground",
  generating: "bg-amber-500/15 text-amber-700",
  ready: "bg-accent-green-soft text-accent-green",
  failed: "bg-destructive/15 text-destructive",
};

export const playAudio = (url?: string) => {
  if (url) void new Audio(url).play().catch(() => toast.error("Could not play the audio"));
};

/** Acting admin's rights on the current Ops module, plus the standard blocked-access toast. */
export function useOpsPerm() {
  const { activeInstitutionId } = useStore();
  const access = useAccess(activeInstitutionId);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const perm = access.permForPath(pathname);
  const label = ALL_SUB_MODULES.find((m) => pathname === m.to || pathname.startsWith(m.to + "/"))?.label ?? "this module";
  const can = (kind: "edit" | "create") => !perm || perm[kind];
  const deny = (kind: string) => toast.error(`You don't have ${(kind[0] ?? "").toUpperCase() + kind.slice(1)} access to ${label}`);
  return {
    /** Save and "Visible to students" need Edit or Create. */
    guardSave: () => (can("edit") || can("create") ? true : (deny("edit"), false)),
    /** Regenerate needs Edit. */
    guardEdit: () => (can("edit") ? true : (deny("edit"), false)),
  };
}

/** Starts audio for every target ≠ ready (used right after Save). */
export function startTtsFor(targets: QuestionItem[], update: ReturnType<typeof useStore>["updateQuestionTts"]) {
  for (const q of targets) {
    const st = ttsStatusOf(q);
    if (st !== "ready" && st !== "generating" && st !== "queued") generateTts(q, update, st === "failed" ? "failed" : undefined);
  }
}

/** Watches TTS-enabled sets; a spoken question saved into / edited in one of their buckets gets audio. */
export function TtsAutoRunner() {
  const { data, updateQuestionTts } = useStore();
  const allQuestions = [...data.questions, ...data.opsPracticeSets.flatMap((s) => s.customQuestions ?? []), ...data.opsAssessments.flatMap((s) => s.customQuestions ?? [])];
  const questionsRef = useRef(allQuestions);
  questionsRef.current = allQuestions;
  useEffect(() => setTtsSource(() => questionsRef.current), []);
  useEffect(() => {
    // Spoken text changed on a question that had audio → new audio; jobs lost on reload start again.
    for (const q of data.questions) {
      if (q.active === false || isTtsInFlight(q.id)) continue;
      const st = ttsStatusOf(q);
      if (st === "queued" || st === "generating") generateTts(q, updateQuestionTts);
      else if (st === "not_generated" && (q.ttsNeedsRegeneration || (q.ttsVersion ?? 0) > 0)) generateTts(q, updateQuestionTts, "edited");
    }
    const sets: [TtsSetFields, TtsBank][] = [
      ...data.opsPracticeSets.map((s) => [s, "practice"] as [TtsSetFields, TtsBank]),
      ...data.opsAssessments.map((s) => [s, "assessment"] as [TtsSetFields, TtsBank]),
    ];
    const seen = new Set<string>();
    for (const [s, bank] of sets) {
      if (!ttsOn(s, bank) || s.active === false) continue;
      for (const q of ttsTargets(s, data.questions, bank, data.questionBuckets ?? [])) {
        if (seen.has(q.id) || isTtsInFlight(q.id)) continue;
        seen.add(q.id);
        if (ttsStatusOf(q) === "not_generated" && (q.ttsNeedsRegeneration || (q.ttsVersion ?? 0) > 0)) generateTts(q, updateQuestionTts, "edited");
      }
    }
  }, [data.questions, data.opsPracticeSets, data.opsAssessments, updateQuestionTts]);
  return null;
}

/** Form section: TTS switch, "Audio needed" line and the per-bucket audio panel. */
export function TtsFormSection({
  set, bank, nameOf, onToggle,
}: {
  set: TtsSetFields;
  bank: TtsBank;
  nameOf: (bucketId: string) => string;
  onToggle?: (on: boolean) => void;
}) {
  const { data, updateQuestionTts } = useStore();
  const { guardEdit } = useOpsPerm();
  const targets = ttsTargets(set, data.questions, bank);
  if (targets.length === 0) return null;
  const on = ttsOn(set);
  const c = ttsCounts(targets);
  const key = bucketKeyOf(bank);
  const groups = new Map<string, QuestionItem[]>();
  for (const q of targets) {
    const k = set.mode === "manual" ? "__picked" : (key(q) ?? "");
    groups.set(k, [...(groups.get(k) ?? []), q]);
  }
  const regen = (q: QuestionItem, reason: TtsReason) => generateTts(q, updateQuestionTts, reason);

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <Label className="flex items-center gap-2 text-sm"><Volume2 className="h-4 w-4" /> Examiner audio (text-to-speech)</Label>
      <p className="text-xs text-muted-foreground">
        Audio needed for {c.needed} of {c.total} viva questions. Audio is generated when you save; students can't see this until every viva question's audio is ready.
      </p>
      {on && (
        <div className="grid gap-3">
          {[...groups.entries()].map(([bucket, qs]) => {
            const stale = qs.filter((q) => ttsStatusOf(q) === "failed");
            const gc = ttsCounts(qs);
            return (
              <div key={bucket} className="grid gap-1.5 rounded-md border bg-muted/30 p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{bucket === "__picked" ? "Picked questions" : nameOf(bucket)}</span>
                  <Badge variant="secondary">Audio ready {gc.ready} / {gc.total}</Badge>
                  <Button
                    type="button" size="sm" variant="outline" className="ml-auto h-7 gap-1.5 text-xs"
                    disabled={stale.length === 0}
                    onClick={() => {
                      if (!guardEdit()) return;
                      stale.forEach((q) => regen(q, "failed"));
                    }}
                  >
                    <RefreshCw className="h-3 w-3" /> Regenerate all failed
                  </Button>
                </div>
                {qs.map((q) => <AudioRow key={q.id} q={q} onRegen={() => guardEdit() && regen(q, "manual")} />)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AudioRow({ q, onRegen, hideStem }: { q: QuestionItem; onRegen: () => void; hideStem?: boolean }) {
  const st = ttsStatusOf(q);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded bg-background px-2 py-1.5 text-xs">
      {hideStem ? <span className="font-medium text-muted-foreground">Audio</span> : <span className="min-w-0 flex-1 truncate" title={q.stem}>{q.stem}</span>}
      <Button type="button" size="sm" variant="ghost" className="h-7 gap-1" disabled={!q.ttsUrl} onClick={() => playAudio(q.ttsUrl)} aria-label="Play audio">
        <Play className="h-3 w-3" /> Play
      </Button>
      <Badge className={TTS_TONE[st]}>{TTS_LABEL[st]}</Badge>
      {st === "failed" && q.ttsError && <span className="text-destructive">{q.ttsError}</span>}
      <Button type="button" size="sm" variant="ghost" className="h-7 gap-1" disabled={st === "generating" || st === "queued"} onClick={onRegen} aria-label={q.ttsUrl || st === "failed" ? "Regenerate audio" : "Make audio"}>
        <RefreshCw className="h-3 w-3" /> {q.ttsUrl ? "Regenerate" : st === "failed" ? "Retry" : "Make audio"}
      </Button>
    </div>
  );
}

/** Card line: progress while generating, ready count, opens-on warning. */
export function TtsCardStatus({ set, bank, opensOn }: { set: TtsSetFields; bank: TtsBank; opensOn?: string }) {
  const { data } = useStore();
  if (!ttsOn(set)) return null;
  const targets = ttsTargets(set, data.questions, bank);
  if (targets.length === 0) return null;
  const c = ttsCounts(targets);
  const working = c.generating + c.pending > 0;
  const opened = !!opensOn && opensOn <= new Date().toISOString().slice(0, 10);
  return (
    <div className="mt-2 grid gap-1.5">
      {working && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="shrink-0">Generating audio {c.ready} / {c.total}</span>
          <Progress value={(c.ready / c.total) * 100} className="h-1.5" />
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Badge className={c.needed ? TTS_TONE.generating : TTS_TONE.ready}>Audio ready {c.ready} / {c.total}</Badge>
        {c.failed > 0 && <Badge className={TTS_TONE.failed}>{c.failed} audio failed</Badge>}
        {opened && c.needed > 0 && (
          <Badge variant="outline" className="gap-1 border-amber-500/50 text-amber-700">
            <AlertTriangle className="h-3 w-3" /> Opens-on date reached — hidden until audio is ready
          </Badge>
        )}
      </div>
    </div>
  );
}
