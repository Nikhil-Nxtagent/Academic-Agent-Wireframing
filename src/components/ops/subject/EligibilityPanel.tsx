import { RefreshCw, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QuestionItem } from "@/data/mockStore";
import type { Eligibility } from "@/lib/ops/eligibility";
import { ttsStatusOf } from "@/lib/ops/tts";
import { AudioLightBadge, useMakeAudio } from "./TtsPanel";

/** Dialogs and cards show the exact same check that gates publish. */
export function EligibilityPanel({ result, updateAudio, currentQuestion }: {
  result: Eligibility;
  updateAudio?: (id: string, patch: Partial<QuestionItem>, detail?: string) => void;
  currentQuestion?: (id: string) => QuestionItem | undefined;
}) {
  const makeAudio = useMakeAudio(updateAudio, currentQuestion);
  return (
    <section className="mt-3 grid min-w-0 gap-2 border-t pt-3 text-xs" aria-label="Eligibility">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Eligibility</span>
        <span>{result.matching} matching</span>
        <span>{result.audio.ready} with audio / {result.pool.length}</span>
        <AudioLightBadge light={result.audio} />
        <span className={result.enough ? "text-muted-foreground" : "text-destructive"}>
          Enough for {result.total}? {result.enough ? "Yes" : "No"}
        </span>
      </div>
      {result.buckets.map((b) => (
        <div key={b.id} className={b.short ? "text-destructive" : "text-muted-foreground"}>
          {b.name}: pool {b.pool}, gives {b.gives}{b.short > 0 && ` — short by ${b.short}`}
        </div>
      ))}
      <div className={result.overlaps.length ? "text-destructive" : "text-muted-foreground"}>
        Bucket overlap: {result.overlaps.length ? result.overlaps.join(" ") : "None"}
      </div>
      <div className={result.mixedMarks.length ? "text-destructive" : "text-muted-foreground"}>
        Mixed marks: {result.mixedMarks.length ? result.mixedMarks.join(" ") : "None"}
      </div>
      {result.reasons.length > 0 && (
        <ul className="grid gap-1 text-destructive" aria-label="Cannot publish">
          {result.reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" className="h-7 gap-1.5 text-xs" disabled={result.pool.length === 0} onClick={() => makeAudio(result.pool)}>
          <Volume2 className="h-3 w-3" /> Make missing audio
        </Button>
        <Button type="button" size="sm" variant="outline" className="h-7 gap-1.5 text-xs" disabled={!result.pool.some((q) => ttsStatusOf(q) === "failed")} onClick={() => makeAudio(result.pool, "failed")}>
          <RefreshCw className="h-3 w-3" /> Regenerate failed
        </Button>
      </div>
    </section>
  );
}
