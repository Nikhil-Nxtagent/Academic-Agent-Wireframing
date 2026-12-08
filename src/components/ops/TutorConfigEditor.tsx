import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Save, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { SectionCard } from "@/components/admin/common";
import { useStore } from "@/data/mockStore";
import {
  DEFAULT_TUTOR_MODES,
  mergeTutorConfig,
  type TutorBloomKey,
  type TutorConfig,
  type TutorScope,
} from "@/data/tutor-config";
import { toast } from "sonner";

const BLOOMS: TutorBloomKey[] = ["remember", "understand", "apply", "analyze", "evaluate"];

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5 py-2">
      <Label className="text-xs font-medium">{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ToggleRow({
  label, hint, checked, onChange,
}: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b py-3 last:border-0">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function StringList({
  value, onChange, placeholder,
}: { value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {value.map((v, i) => (
          <Badge key={`${v}-${i}`} variant="secondary" className="gap-1">
            {v}
            <button onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove ${v}`}>
              <Trash2 className="h-3 w-3" />
            </button>
          </Badge>
        ))}
        {value.length === 0 && <span className="text-[11px] text-muted-foreground">None</span>}
      </div>
      <div className="flex gap-2">
        <Input
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              e.preventDefault();
              onChange([...value, draft.trim()]);
              setDraft("");
            }
          }}
          className="h-8"
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => { if (draft.trim()) { onChange([...value, draft.trim()]); setDraft(""); } }}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function TutorConfigEditor({
  scope,
  scopeId,
  title,
  subtitle,
}: {
  scope: TutorScope;
  scopeId: string;
  title: string;
  subtitle?: string;
}) {
  const { tutorConfig, tutorConfigPatch, saveTutorConfig, resetTutorConfig, data, activeInstitutionId } =
    useStore();

  // Inherited baseline (defaults for institution scope, institution config for subject scope).
  const inherited = useMemo<TutorConfig>(
    () => (scope === "institution" ? mergeTutorConfig() : tutorConfig()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope, activeInstitutionId, data.tutorConfigs],
  );
  const stored = tutorConfigPatch(scope, scopeId);
  const [cfg, setCfg] = useState<TutorConfig>(() => mergeTutorConfig(inherited, stored));

  useEffect(() => {
    setCfg(mergeTutorConfig(inherited, tutorConfigPatch(scope, scopeId)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, scopeId, activeInstitutionId, data.tutorConfigs]);

  const set = <K extends keyof TutorConfig>(k: K, v: TutorConfig[K]) =>
    setCfg((c) => ({ ...c, [k]: v }));

  const overriddenKeys = Object.keys(stored).length;

  const save = () => {
    saveTutorConfig(scope, scopeId, cfg);
    toast.success("AI Tutor settings saved", {
      description: "The Academic Agent picks these up immediately.",
    });
  };

  const reset = () => {
    resetTutorConfig(scope, scopeId);
    toast("Reset to inherited settings");
  };

  const batches = data.batches ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {overriddenKeys > 0 && (
            <Badge variant="secondary">
              {scope === "subject" ? "Overrides institution defaults" : "Customised"}
            </Badge>
          )}
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
          </Button>
          <Button size="sm" onClick={save}>
            <Save className="mr-1.5 h-3.5 w-3.5" /> Save
          </Button>
        </div>
      </div>

      <Tabs defaultValue="persona">
        <TabsList className="flex-wrap">
          <TabsTrigger value="persona">Persona</TabsTrigger>
          <TabsTrigger value="modes">Modes</TabsTrigger>
          <TabsTrigger value="teaching">Teaching rules</TabsTrigger>
          <TabsTrigger value="grounding">Grounding</TabsTrigger>
          <TabsTrigger value="prompts">Prompts</TabsTrigger>
          <TabsTrigger value="practice">Practice</TabsTrigger>
          <TabsTrigger value="guardrails">Guardrails</TabsTrigger>
        </TabsList>

        {/* ---------- Persona ---------- */}
        <TabsContent value="persona" className="space-y-4 pt-4">
          <SectionCard title="Identity">
            <ToggleRow
              label="AI Tutor enabled"
              hint="Turn the tutor off entirely for this scope."
              checked={cfg.enabled}
              onChange={(v) => set("enabled", v)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Row label="Display name">
                <Input value={cfg.displayName} onChange={(e) => set("displayName", e.target.value)} />
              </Row>
              <Row label="Status tagline" hint="Shown under the tutor name in the chat header.">
                <Input value={cfg.tagline} onChange={(e) => set("tagline", e.target.value)} />
              </Row>
            </div>
            <Row label="Opening greeting" hint="Leave blank to use the contextual default greeting.">
              <Textarea
                rows={2}
                value={cfg.greeting}
                placeholder="Hi! I'm here to help you with this chapter…"
                onChange={(e) => set("greeting", e.target.value)}
              />
            </Row>
          </SectionCard>

          <SectionCard title="Voice">
            <div className="grid gap-3 sm:grid-cols-2">
              <Row label="Tone">
                <Select value={cfg.tone} onValueChange={(v) => set("tone", v as TutorConfig["tone"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="friendly">Friendly mentor</SelectItem>
                    <SelectItem value="formal">Formal academic</SelectItem>
                    <SelectItem value="socratic">Socratic questioner</SelectItem>
                    <SelectItem value="exam-coach">Exam coach</SelectItem>
                  </SelectContent>
                </Select>
              </Row>
              <Row label="Verbosity">
                <Select value={cfg.verbosity} onValueChange={(v) => set("verbosity", v as TutorConfig["verbosity"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="brief">Brief</SelectItem>
                    <SelectItem value="balanced">Balanced</SelectItem>
                    <SelectItem value="detailed">Detailed</SelectItem>
                  </SelectContent>
                </Select>
              </Row>
              <Row label="Language">
                <Input value={cfg.language} onChange={(e) => set("language", e.target.value)} />
              </Row>
              <Row label="Reading level">
                <Select value={cfg.readingLevel} onValueChange={(v) => set("readingLevel", v as TutorConfig["readingLevel"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="school">School</SelectItem>
                    <SelectItem value="undergrad">Undergraduate</SelectItem>
                    <SelectItem value="advanced">Advanced</SelectItem>
                  </SelectContent>
                </Select>
              </Row>
            </div>
            <ToggleRow
              label="Address the student by name"
              checked={cfg.addressStudentByName}
              onChange={(v) => set("addressStudentByName", v)}
            />
            <ToggleRow label="Allow emoji" checked={cfg.useEmoji} onChange={(v) => set("useEmoji", v)} />
          </SectionCard>
        </TabsContent>

        {/* ---------- Modes ---------- */}
        <TabsContent value="modes" className="space-y-4 pt-4">
          <SectionCard title="Chat modes">
            <p className="pb-2 text-[11px] text-muted-foreground">Enable, rename and describe the pills shown in the composer.</p>
            <div className="space-y-3">
              {DEFAULT_TUTOR_MODES.map((d) => {
                const m = cfg.modes.find((x) => x.key === d.key) ?? d;
                const update = (patch: Partial<typeof m>) =>
                  set("modes", cfg.modes.map((x) => (x.key === d.key ? { ...x, ...patch } : x)));
                return (
                  <div key={d.key} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {d.key}
                      </span>
                      <Switch checked={m.enabled} onCheckedChange={(v) => update({ enabled: v })} />
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <Input value={m.label} onChange={(e) => update({ label: e.target.value })} placeholder="Label" />
                      <Input value={m.hint} onChange={(e) => update({ hint: e.target.value })} placeholder="Tooltip / hint" />
                    </div>
                  </div>
                );
              })}
            </div>
            <Row label="Default mode on open">
              <Select value={cfg.defaultMode} onValueChange={(v) => set("defaultMode", v as TutorConfig["defaultMode"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {cfg.modes.filter((m) => m.enabled).map((m) => (
                    <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
          </SectionCard>
        </TabsContent>

        {/* ---------- Teaching rules ---------- */}
        <TabsContent value="teaching" className="space-y-4 pt-4">
          <SectionCard title="How answers are given">
            <Row label="Answer policy">
              <Select value={cfg.answerPolicy} onValueChange={(v) => set("answerPolicy", v as TutorConfig["answerPolicy"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="hints-first">Hints first, answer on request</SelectItem>
                  <SelectItem value="explain">Explain with reasoning</SelectItem>
                  <SelectItem value="direct">Direct answer</SelectItem>
                </SelectContent>
              </Select>
            </Row>
            <Row label={`Hints before revealing the answer — ${cfg.hintsBeforeAnswer}`}>
              <Slider min={0} max={5} step={1} value={[cfg.hintsBeforeAnswer]}
                onValueChange={([v]) => set("hintsBeforeAnswer", v)} />
            </Row>
            <Row label={`Max steps per explanation — ${cfg.maxStepsPerExplanation}`}>
              <Slider min={2} max={12} step={1} value={[cfg.maxStepsPerExplanation]}
                onValueChange={([v]) => set("maxStepsPerExplanation", v)} />
            </Row>
            <ToggleRow label="Check understanding after each step"
              checked={cfg.checkUnderstanding} onChange={(v) => set("checkUnderstanding", v)} />
            <ToggleRow label="Always include a worked example"
              checked={cfg.workedExamples} onChange={(v) => set("workedExamples", v)} />
            <Row label="Bloom's steering" hint="Auto follows the student's weakest level from their analytics.">
              <Select value={cfg.bloomSteering} onValueChange={(v) => set("bloomSteering", v as TutorConfig["bloomSteering"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto (adaptive)</SelectItem>
                  {BLOOMS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                </SelectContent>
              </Select>
            </Row>
          </SectionCard>

          <SectionCard title="Academic integrity">
            <ToggleRow
              label="Gate full solutions on assessed topics"
              hint="On topics flagged as assessed, coach instead of giving the final answer."
              checked={cfg.gateSolutionsOnAssessedTopics}
              onChange={(v) => set("gateSolutionsOnAssessedTopics", v)}
            />
            <ToggleRow
              label="Integrity mode during live assessments"
              hint="While an assessment window is open, the tutor refuses direct help on that subject."
              checked={cfg.integrityModeDuringAssessments}
              onChange={(v) => set("integrityModeDuringAssessments", v)}
            />
          </SectionCard>
        </TabsContent>

        {/* ---------- Grounding ---------- */}
        <TabsContent value="grounding" className="space-y-4 pt-4">
          <SectionCard title="Knowledge sources">
            <ToggleRow label="Chapter & topic materials" checked={cfg.useMaterials} onChange={(v) => set("useMaterials", v)} />
            <ToggleRow label="Question bank" checked={cfg.useQuestionBank} onChange={(v) => set("useQuestionBank", v)} />
            <ToggleRow label="Interactive lessons" checked={cfg.useInteractiveLessons} onChange={(v) => set("useInteractiveLessons", v)} />
            <ToggleRow
              label="Strict syllabus mode"
              hint="Refuse anything outside the configured chapters and topics."
              checked={cfg.strictSyllabus}
              onChange={(v) => set("strictSyllabus", v)}
            />
            <Row label="Off-syllabus message">
              <Textarea rows={2} value={cfg.offSyllabusMessage} onChange={(e) => set("offSyllabusMessage", e.target.value)} />
            </Row>
          </SectionCard>

          <SectionCard title="Scoping">
            <ToggleRow
              label="Auto-scope from the page the student is on"
              checked={cfg.autoScopeFromPage}
              onChange={(v) => set("autoScopeFromPage", v)}
            />
            <ToggleRow
              label="Let students change the scope"
              checked={cfg.allowStudentScopeChange}
              onChange={(v) => set("allowStudentScopeChange", v)}
            />
          </SectionCard>
        </TabsContent>

        {/* ---------- Prompts ---------- */}
        <TabsContent value="prompts" className="space-y-4 pt-4">
          <SectionCard title="Instructions">
            <Row label="System instructions">
              <Textarea rows={5} value={cfg.systemInstructions} onChange={(e) => set("systemInstructions", e.target.value)} />
            </Row>
            <Row label={scope === "subject" ? "Additional subject instructions" : "Additional instructions"}>
              <Textarea
                rows={4}
                placeholder="e.g. Always relate SQL answers back to relational algebra."
                value={cfg.extraInstructions}
                onChange={(e) => set("extraInstructions", e.target.value)}
              />
            </Row>
          </SectionCard>

          <SectionCard title="Starter prompts">
            <p className="pb-2 text-[11px] text-muted-foreground">Shown as suggestions on an empty chat. Leave empty for smart defaults.</p>
            <StringList
              value={cfg.starterPrompts}
              onChange={(v) => set("starterPrompts", v)}
              placeholder="Explain normalization with an example"
            />
          </SectionCard>

          <SectionCard title="Glossary">
            <p className="pb-2 text-[11px] text-muted-foreground">Preferred definitions the tutor must use.</p>
            <div className="space-y-2">
              {cfg.glossary.map((g, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[200px_1fr_auto]">
                  <Input value={g.term} placeholder="Term"
                    onChange={(e) => set("glossary", cfg.glossary.map((x, j) => j === i ? { ...x, term: e.target.value } : x))} />
                  <Input value={g.definition} placeholder="Definition"
                    onChange={(e) => set("glossary", cfg.glossary.map((x, j) => j === i ? { ...x, definition: e.target.value } : x))} />
                  <Button variant="ghost" size="icon" onClick={() => set("glossary", cfg.glossary.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => set("glossary", [...cfg.glossary, { term: "", definition: "" }])}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add term
              </Button>
            </div>
          </SectionCard>

          <SectionCard title="Restrictions">
            <Row label="Banned topics">
              <StringList value={cfg.bannedTopics} onChange={(v) => set("bannedTopics", v)} placeholder="e.g. exam paper leaks" />
            </Row>
            <Row label="Refusal message">
              <Textarea rows={2} value={cfg.refusalMessage} onChange={(e) => set("refusalMessage", e.target.value)} />
            </Row>
          </SectionCard>
        </TabsContent>

        {/* ---------- Practice ---------- */}
        <TabsContent value="practice" className="space-y-4 pt-4">
          <SectionCard title="Custom practice built by the tutor">
            <ToggleRow
              label="Draw questions from the subject question bank"
              hint="Off = the tutor generates fresh questions."
              checked={cfg.practiceFromQuestionBank}
              onChange={(v) => set("practiceFromQuestionBank", v)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Row label={`Default question count — ${cfg.practiceDefaultCount}`}>
                <Slider min={3} max={30} step={1} value={[cfg.practiceDefaultCount]}
                  onValueChange={([v]) => set("practiceDefaultCount", v)} />
              </Row>
              <Row label={`Maximum question count — ${cfg.practiceMaxCount}`}>
                <Slider min={5} max={60} step={5} value={[cfg.practiceMaxCount]}
                  onValueChange={([v]) => set("practiceMaxCount", v)} />
              </Row>
            </div>
            <Row label="Default difficulty">
              <Select value={cfg.practiceDifficulty} onValueChange={(v) => set("practiceDifficulty", v as TutorConfig["practiceDifficulty"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="mixed">Mixed</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                </SelectContent>
              </Select>
            </Row>
            <Row label="Allowed Bloom's levels">
              <div className="flex flex-wrap gap-1.5">
                {BLOOMS.map((b) => {
                  const on = cfg.practiceBloomLevels.includes(b);
                  return (
                    <button
                      key={b}
                      onClick={() =>
                        set("practiceBloomLevels", on
                          ? cfg.practiceBloomLevels.filter((x) => x !== b)
                          : [...cfg.practiceBloomLevels, b])
                      }
                      className={`rounded-full border px-3 py-1 text-xs capitalize transition ${
                        on ? "border-transparent bg-primary text-primary-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {b}
                    </button>
                  );
                })}
              </div>
            </Row>
            <ToggleRow
              label="Explain answers immediately"
              checked={cfg.practiceExplainImmediately}
              onChange={(v) => set("practiceExplainImmediately", v)}
            />
          </SectionCard>
        </TabsContent>

        {/* ---------- Guardrails ---------- */}
        <TabsContent value="guardrails" className="space-y-4 pt-4">
          <SectionCard title="Usage limits">
            <div className="grid gap-3 sm:grid-cols-2">
              <Row label="Daily message cap per student">
                <Input type="number" value={cfg.dailyMessageCap}
                  onChange={(e) => set("dailyMessageCap", Number(e.target.value) || 0)} />
              </Row>
              <Row label="Session length cap (minutes)">
                <Input type="number" value={cfg.sessionMinuteCap}
                  onChange={(e) => set("sessionMinuteCap", Number(e.target.value) || 0)} />
              </Row>
            </div>
            <Row label="Escalate to faculty after N unresolved turns">
              <Input type="number" value={cfg.escalateToFacultyAfterTurns}
                onChange={(e) => set("escalateToFacultyAfterTurns", Number(e.target.value) || 0)} />
            </Row>
            <ToggleRow label="Log transcripts for faculty review"
              checked={cfg.logTranscripts} onChange={(v) => set("logTranscripts", v)} />
          </SectionCard>

          <SectionCard title="Availability">
            <p className="pb-2 text-[11px] text-muted-foreground">Leave batches empty to release to every batch/section.</p>
            <div className="flex flex-wrap gap-1.5">
              {batches.map((b) => {
                const on = cfg.availableToBatchIds.includes(b.id);
                return (
                  <button
                    key={b.id}
                    onClick={() =>
                      set("availableToBatchIds", on
                        ? cfg.availableToBatchIds.filter((x) => x !== b.id)
                        : [...cfg.availableToBatchIds, b.id])
                    }
                    className={`rounded-full border px-3 py-1 text-xs transition ${
                      on ? "border-transparent bg-primary text-primary-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {b.name}
                  </button>
                );
              })}
              {batches.length === 0 && <span className="text-xs text-muted-foreground">No batches configured.</span>}
            </div>
            <div className="pt-2">
              <ToggleRow label="Published to students" checked={cfg.published} onChange={(v) => set("published", v)} />
            </div>
          </SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
