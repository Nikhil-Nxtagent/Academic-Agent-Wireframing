/**
 * AI Tutor configuration.
 *
 * Operations Admin authors these settings at two levels:
 *   - institution: the tenant-wide default persona, policies and guardrails
 *   - subject:     per-subject overrides (only the fields the admin touches)
 *
 * The Academic Agent reads the resolved (merged) config through the
 * academic bridge, so every student-facing tutor surface is driven by Ops.
 */

export type TutorScope = "institution" | "subject";

export type TutorModeKey = "learn" | "doubt" | "practice" | "walkthrough";

export type TutorTone = "friendly" | "formal" | "socratic" | "exam-coach";
export type TutorVerbosity = "brief" | "balanced" | "detailed";
export type TutorReadingLevel = "school" | "undergrad" | "advanced";
export type TutorAnswerPolicy = "hints-first" | "explain" | "direct";
export type TutorBloomKey =
  | "remember"
  | "understand"
  | "apply"
  | "analyze"
  | "evaluate";

export interface TutorModeSetting {
  key: TutorModeKey;
  label: string;
  hint: string;
  enabled: boolean;
}

export interface TutorGlossaryEntry {
  term: string;
  definition: string;
}

export interface TutorScopeNote {
  /** Chapter or topic id this guidance applies to. */
  targetId: string;
  note: string;
}

export interface TutorConfig {
  /** Identity & voice */
  enabled: boolean;
  displayName: string;
  tagline: string;
  greeting: string;
  tone: TutorTone;
  verbosity: TutorVerbosity;
  language: string;
  readingLevel: TutorReadingLevel;
  addressStudentByName: boolean;
  useEmoji: boolean;

  /** Modes */
  modes: TutorModeSetting[];
  defaultMode: TutorModeKey;

  /** Teaching rules */
  answerPolicy: TutorAnswerPolicy;
  hintsBeforeAnswer: number;
  checkUnderstanding: boolean;
  maxStepsPerExplanation: number;
  workedExamples: boolean;
  bloomSteering: TutorBloomKey | "auto";
  gateSolutionsOnAssessedTopics: boolean;
  integrityModeDuringAssessments: boolean;

  /** Grounding */
  strictSyllabus: boolean;
  useMaterials: boolean;
  useQuestionBank: boolean;
  useInteractiveLessons: boolean;
  autoScopeFromPage: boolean;
  allowStudentScopeChange: boolean;
  offSyllabusMessage: string;

  /** Prompting */
  systemInstructions: string;
  extraInstructions: string;
  starterPrompts: string[];
  glossary: TutorGlossaryEntry[];
  scopeNotes: TutorScopeNote[];
  bannedTopics: string[];
  refusalMessage: string;

  /** Practice integration */
  practiceFromQuestionBank: boolean;
  practiceDefaultCount: number;
  practiceMaxCount: number;
  practiceDifficulty: "easy" | "mixed" | "hard";
  practiceBloomLevels: TutorBloomKey[];
  practiceExplainImmediately: boolean;

  /** Guardrails & availability */
  dailyMessageCap: number;
  sessionMinuteCap: number;
  escalateToFacultyAfterTurns: number;
  logTranscripts: boolean;
  availableToBatchIds: string[];
  published: boolean;
}

export const DEFAULT_TUTOR_MODES: TutorModeSetting[] = [
  { key: "learn", label: "Learn", hint: "Learn a concept step-by-step", enabled: true },
  { key: "doubt", label: "Doubt", hint: "Talk through a specific confusion", enabled: true },
  { key: "practice", label: "Custom practice", hint: "Auto-build a practice test for this topic", enabled: true },
  { key: "walkthrough", label: "Walk-through", hint: "Guided study session", enabled: true },
];

export const DEFAULT_TUTOR_CONFIG: TutorConfig = {
  enabled: true,
  displayName: "AI Tutor",
  tagline: "Active session",
  greeting: "",
  tone: "friendly",
  verbosity: "balanced",
  language: "English",
  readingLevel: "undergrad",
  addressStudentByName: true,
  useEmoji: false,

  modes: DEFAULT_TUTOR_MODES,
  defaultMode: "learn",

  answerPolicy: "hints-first",
  hintsBeforeAnswer: 2,
  checkUnderstanding: true,
  maxStepsPerExplanation: 5,
  workedExamples: true,
  bloomSteering: "auto",
  gateSolutionsOnAssessedTopics: true,
  integrityModeDuringAssessments: true,

  strictSyllabus: true,
  useMaterials: true,
  useQuestionBank: true,
  useInteractiveLessons: true,
  autoScopeFromPage: true,
  allowStudentScopeChange: true,
  offSyllabusMessage:
    "That's outside this subject's syllabus. Want me to point you to the closest topic we do cover?",

  systemInstructions:
    "You are a patient academic tutor. Teach with short steps, check understanding often, and always connect answers back to the student's syllabus.",
  extraInstructions: "",
  starterPrompts: [],
  glossary: [],
  scopeNotes: [],
  bannedTopics: [],
  refusalMessage: "I can't help with that here — let's stay on the course material.",

  practiceFromQuestionBank: true,
  practiceDefaultCount: 10,
  practiceMaxCount: 25,
  practiceDifficulty: "mixed",
  practiceBloomLevels: ["remember", "understand", "apply"],
  practiceExplainImmediately: true,

  dailyMessageCap: 200,
  sessionMinuteCap: 60,
  escalateToFacultyAfterTurns: 12,
  logTranscripts: true,
  availableToBatchIds: [],
  published: true,
};

/** A stored record: institution baseline, or a partial subject override. */
export interface TutorConfigRecord {
  id: string;
  scope: TutorScope;
  /** institution id, or Ops subject id */
  scopeId: string;
  patch: Partial<TutorConfig>;
  updatedAt: string;
}

export function tutorConfigId(scope: TutorScope, scopeId: string) {
  return `tcfg_${scope}_${scopeId}`;
}

/** Merge a chain of patches over the built-in defaults. */
export function mergeTutorConfig(...patches: (Partial<TutorConfig> | undefined)[]): TutorConfig {
  let out: TutorConfig = { ...DEFAULT_TUTOR_CONFIG };
  for (const p of patches) {
    if (!p) continue;
    out = { ...out, ...p };
    if (p.modes) out.modes = mergeModes(out.modes, p.modes);
  }
  return out;
}

function mergeModes(base: TutorModeSetting[], next: TutorModeSetting[]): TutorModeSetting[] {
  return DEFAULT_TUTOR_MODES.map((d) => {
    const n = next.find((m) => m.key === d.key);
    const b = base.find((m) => m.key === d.key);
    return { ...d, ...b, ...n };
  });
}

export function enabledTutorModes(cfg: TutorConfig): TutorModeSetting[] {
  const on = cfg.modes.filter((m) => m.enabled);
  return on.length ? on : DEFAULT_TUTOR_MODES;
}
