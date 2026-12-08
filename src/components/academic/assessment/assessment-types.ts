import type { AdaptiveConfig } from "../practice/adaptive-engine";
import type { PracticeQuestion } from "../practice/practice-types";

/** How the student answers a question. */
export type AnswerFormat = "options" | "short" | "essay" | "code" | "voice";

export type AssessmentQuestion = PracticeQuestion & {
  answerFormat: AnswerFormat;
  /** Viva: examiner audio played when the avatar asks. */
  ttsUrl?: string;
  /** Essay word guidance / hard cap. */
  wordLimit?: { min: number; max: number };
  /** Code answers. */
  language?: string;
  starterCode?: string;
  /** Voice answers. */
  maxRecordSeconds?: number;
  /** Rubric bullets a good written / spoken / code answer covers. */
  rubricPoints?: string[];
  modelAnswer?: string;
};

/** One student response — a question uses only the fields its format needs. */
export type AssessmentResponse = {
  options?: number[];
  text?: string;
  /** Object URL / data URL of the recorded answer (voice only, local). */
  audioUrl?: string;
  transcript?: string;
  seconds?: number;
};

export type ResponseMap = Record<string, AssessmentResponse>;

export type ProctoringSettings = {
  camera: boolean;
  microphone: boolean;
  fullScreen: boolean;
  tabSwitchLimit: number;
};

export const DEFAULT_PROCTORING: ProctoringSettings = {
  camera: true,
  microphone: true,
  fullScreen: true,
  tabSwitchLimit: 3,
};

export type AssessmentSession = {
  assessmentId: string;
  /** The Ops assessment behind this attempt (absent on demo papers). */
  setId?: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  title: string;
  chapterName: string;
  instructions: string;
  durationMinutes: number;
  totalMarks: number;
  passMark: number;
  attemptsAllowed: number;
  negativeMarking: number;
  source: "configured" | "demo";
  sourceLabel: string;
  /** Batch window resolved from the Ops schedule, when there is one. */
  window?: { opensAt: string; closesAt: string; batchName?: string; allowLate?: boolean };
  proctoring: ProctoringSettings;
  questions: AssessmentQuestion[];
  adaptive?: AdaptiveConfig & { pool: AssessmentQuestion[] };
  /** Present on viva voce assessments — drives the avatar-led spoken stage. */
  viva?: {
    thinkSeconds: number;
    answerSeconds: number;
    followUps: number;
    retake: boolean;
  };
};

export const isWritten = (q: AssessmentQuestion) => q.answerFormat !== "options";

export const formatLabel: Record<AnswerFormat, string> = {
  options: "Multiple choice",
  short: "Short answer",
  essay: "Essay",
  code: "Code",
  voice: "Spoken answer",
};
