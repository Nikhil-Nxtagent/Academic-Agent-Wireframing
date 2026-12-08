import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type { QuestionBloomLevel } from "@/data/mockStore";
import { BTL_LEVELS, btlName } from "@/lib/ops/buckets";
import type { Marking, SetFilters, ShuffleMode } from "@/lib/ops/set-rules";

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs uppercase text-muted-foreground">{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Set filters: they narrow the bank in every question-selection mode and every bucket. */
export function SetFiltersSection({ chapters, topics, withChapters, btlRequired, value, onChange, disabled }: {
  chapters: { id: string; name: string }[];
  topics: { id: string; name: string; chapterId: string }[];
  /** Assessments filter by chapter OR topic; practice sets by topic only. */
  withChapters?: boolean;
  btlRequired?: boolean;
  disabled?: boolean;
  value: SetFilters;
  onChange: (next: SetFilters) => void;
}) {
  const chapterIds = value.filterChapterIds ?? [];
  const topicIds = value.filterTopicIds ?? [];
  const btl = (value.filterBtl ?? []) as QuestionBloomLevel[];
  const scopeEmpty = chapterIds.length + topicIds.length === 0;
  return (
    <fieldset disabled={disabled} className="grid min-w-0 gap-3 rounded-lg border p-3">
      <div>
        <Label className="text-xs uppercase text-muted-foreground">Filters</Label>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Only matching questions are used, whichever way questions are selected.
          {withChapters ? " A question matches when its chapter or its topic is ticked." : ""}
        </p>
      </div>

      {withChapters && (
        <Field label="Chapters">
          <div className="flex flex-wrap gap-1.5">
            {chapters.map((c) => (
              <Button
                key={c.id}
                type="button"
                size="sm"
                className="h-auto min-h-8 whitespace-normal py-1 text-left"
                variant={chapterIds.includes(c.id) ? "default" : "outline"}
                aria-pressed={chapterIds.includes(c.id)}
                onClick={() => onChange({ ...value, filterChapterIds: toggle(chapterIds, c.id) })}
              >
                {c.name}
              </Button>
            ))}
          </div>
        </Field>
      )}

      <Field label={`Topics${topicIds.length ? ` (${topicIds.length} selected)` : ""}`}>
        <div className="max-h-44 overflow-y-auto rounded-md border p-2" role="group" aria-label="Topics filter">
          {chapters.map((c) => {
            const own = topics.filter((t) => t.chapterId === c.id);
            if (!own.length) return null;
            return (
              <div key={c.id} className="mb-2 last:mb-0">
                <div className="text-xs font-medium text-muted-foreground">{c.name}</div>
                <div className="mt-1 grid gap-1 sm:grid-cols-2">
                  {own.map((t) => (
                    <label key={t.id} className="flex cursor-pointer items-start gap-2 text-sm">
                      <Checkbox
                        className="mt-0.5"
                        checked={topicIds.includes(t.id)}
                        onCheckedChange={() => onChange({ ...value, filterTopicIds: toggle(topicIds, t.id) })}
                      />
                      <span className="min-w-0 break-words">{t.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
          {topics.length === 0 && <span className="text-sm text-muted-foreground">No topics in this subject yet.</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{scopeEmpty ? "Nothing ticked = the whole subject." : "Only the ticked items are used."}</span>
          {!scopeEmpty && (
            <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => onChange({ ...value, filterChapterIds: [], filterTopicIds: [] })}>
              Clear
            </Button>
          )}
        </div>
      </Field>

      <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,10rem)_1fr]">
        <Field label="Difficulty">
          <Select
            value={value.filterDifficulty ?? "any"}
            onValueChange={(v) => {
              const { filterDifficulty: _drop, ...rest } = value;
              onChange(v === "any" ? rest : { ...rest, filterDifficulty: v as "easy" | "medium" | "hard" });
            }}
          >
            <SelectTrigger aria-label="Difficulty filter"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any</SelectItem>
              <SelectItem value="easy">Easy only</SelectItem>
              <SelectItem value="medium">Medium only</SelectItem>
              <SelectItem value="hard">Hard only</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field
          label={btlRequired ? "BTL levels (required)" : "BTL levels"}
          hint={btlRequired ? "A question matches when it sits at any ticked level." : "None ticked = any level. A question matches when it sits at any ticked level."}
        >
          <div className="flex flex-wrap gap-1.5">
            {BTL_LEVELS.map((b) => (
              <Button
                key={b}
                type="button"
                size="sm"
                variant={btl.includes(b) ? "default" : "outline"}
                aria-pressed={btl.includes(b)}
                onClick={() => onChange({ ...value, filterBtl: toggle(btl, b) })}
              >
                {btlName(b)}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onChange({ ...value, filterBtl: btl.length === BTL_LEVELS.length ? [] : [...BTL_LEVELS] })}
            >
              {btl.length === BTL_LEVELS.length ? "Clear" : "All"}
            </Button>
          </div>
        </Field>
      </div>
    </fieldset>
  );
}

/** Several-answers marking + Shuffle mode (shared by practice sets and assessments). */
export function MarkingShuffleFields({ marking, shuffle, bucketsMode, onMarking, onShuffle, disabled }: {
  marking: Marking;
  shuffle: ShuffleMode;
  bucketsMode: boolean;
  disabled?: boolean;
  onMarking: (m: Marking) => void;
  onShuffle: (m: ShuffleMode) => void;
}) {
  return (
    <>
      <Field label="Several-answers marking" hint={marking === "partial" ? "Marks × correct picked ÷ total correct. Any wrong option = wrong." : "Marks only for exactly the correct answers."}>
        <Select disabled={disabled} value={marking} onValueChange={(v) => onMarking(v as Marking)}>
          <SelectTrigger aria-label="Several-answers marking"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="full">Full</SelectItem>
            <SelectItem value="partial">Partial</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Field label="Shuffle mode" hint="Pinned questions never move.">
        <Select disabled={disabled} value={shuffle === "within" && !bucketsMode ? "none" : shuffle} onValueChange={(v) => onShuffle(v as ShuffleMode)}>
          <SelectTrigger aria-label="Shuffle mode"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            {bucketsMode && <SelectItem value="within">Within buckets</SelectItem>}
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </>
  );
}

/** Draft / Published, the same value as the switch on the list. */
export function StatusField({ published, onChange }: { published: boolean; onChange: (published: boolean) => void }) {
  return (
    <Field label="Ready to release">
      <Select value={published ? "published" : "draft"} onValueChange={(v) => onChange(v === "published")}>
        <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="draft">Draft</SelectItem>
          <SelectItem value="published">Ready to release</SelectItem>
        </SelectContent>
      </Select>
    </Field>
  );
}
