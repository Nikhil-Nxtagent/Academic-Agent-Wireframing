/**
 * Bridge between the Operations Admin store and the Academic Agent.
 *
 * There is no backend yet. The Operations portal publishes a plain snapshot
 * of everything it configures; the Academic Agent reads that snapshot and
 * overlays it on top of its built-in demo content. Swapping this file for
 * real API calls later is the only change needed.
 */
import { useEffect, useState } from "react";
import type {
  AssessmentSchedule,
  BloomAxisKey,
  FlashcardItem,
  Institution,
  OpsAssessment,
  OpsPracticeSet,
  QuestionItem,
  QuestionBucket,
  StoreData,
} from "./mockStore";
import { activeSemesterId, batchTermId } from "./mockStore";
import { mergeTutorConfig, type TutorConfig } from "./tutor-config";

export interface AcademicOverrideTopic {
  id: string;
  name: string;
  difficulty: "easy" | "medium" | "hard";
  bloomLevel: BloomAxisKey;
  estimatedMinutes: number;
  published: boolean;
  assessed: boolean;
  /** Interactive lesson key, when one is bound and published. */
  lessonKey?: string;
}

export interface AcademicOverrideChapter {
  id: string;
  name: string;
  order: number;
  topics: AcademicOverrideTopic[];
}

export interface AcademicOverrideSubject {
  /** Academic Agent subject id (e.g. "dbms"), when linked. */
  academicSubjectId?: string;
  opsSubjectId: string;
  code: string;
  name: string;
  credits: number;
  type: "core" | "elective" | "lab";
  description: string;
  outcomes: string[];
  bloomTargets: Record<BloomAxisKey, number>;
  chapters: AcademicOverrideChapter[];
  flashcards: FlashcardItem[];
  practiceSets: OpsPracticeSet[];
  assessments: OpsAssessment[];
  /** Batch-wise windows, keyed by assessment id. */
  schedules: Record<string, AssessmentSchedule[]>;
  questions: QuestionItem[];
  /** Independent assessment-bank questions. */
  assessmentQuestions: QuestionItem[];
  /** Active named buckets (both banks) for Buckets-mode sets. */
  questionBuckets: QuestionBucket[];
  materials: { id: string; title: string; type: string; url?: string; topicId?: string; chapterId?: string; transcript?: string; summary?: string }[];
}

/** Release policy for one subject, resolved for the batch the student is in. */
export interface SubjectAccessConfig {
  batchId: string;
  batchName: string;
  mode: "open" | "sequential" | "scheduled";
  requireMaterials: boolean;
  requirePractice: boolean;
  passMark: number;
  gateAssessments: boolean;
  /** Keyed by topic id (chapter-level rows use the chapter id). */
  releases: Record<string, { open: boolean; opensAt?: string }>;
}

export interface AcademicOverrides {
  institution: Institution;
  subjects: AcademicOverrideSubject[];
  /** Keyed by academic subject id for quick lookup. */
  bySubject: Record<string, AcademicOverrideSubject>;
  /** Admin-authored interactive lessons keyed by `${academicSubjectId}::${topicId}`. */
  lessons: Record<string, unknown>;
  /** Batch-wise content release, keyed by academic subject id. */
  access: Record<string, SubjectAccessConfig>;
  /** Resolved AI Tutor config: institution default + per-subject overrides. */
  tutor: {
    institution: TutorConfig;
    bySubject: Record<string, TutorConfig>;
  };
}


export function buildAcademicOverrides(d: StoreData, institution: Institution): AcademicOverrides {
  const subjects: AcademicOverrideSubject[] = d.subjects.map((s) => {
    const meta = d.subjectMeta.find((m) => m.subjectId === s.id);
    const chapters = d.chapters
      .filter((c) => c.subjectId === s.id)
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        id: c.id,
        name: c.name,
        order: c.order,
        topics: d.topics
          .filter((t) => t.chapterId === c.id)
          .map((t) => {
            const tm = d.topicMeta.find((m) => m.topicId === t.id);
            const binding = d.lessonBindings.find((l) => l.topicId === t.id && l.published);
            return {
              id: t.id,
              name: t.name,
              difficulty: tm?.difficulty ?? "medium",
              bloomLevel: tm?.bloomLevel ?? "understand",
              estimatedMinutes: tm?.estimatedMinutes ?? 30,
              published: tm?.published ?? true,
              assessed: tm?.assessed ?? false,
              lessonKey: binding?.lessonKey,
            };
          }),
      }));

    return {
      academicSubjectId: meta?.academicSubjectId,
      opsSubjectId: s.id,
      code: s.code,
      name: s.name,
      credits: meta?.credits ?? 4,
      type: meta?.type ?? "core",
      description: meta?.description ?? "",
      outcomes: meta?.outcomes ?? [],
      bloomTargets:
        meta?.bloomTargets ?? { remember: 80, understand: 70, apply: 80, analyze: 65, evaluate: 60 },
      chapters,
      flashcards: d.flashcards.filter((f) => f.subjectId === s.id && f.published),
      // Existing published sets remain visible; eligibility gates new publish/save actions only.
      practiceSets: d.opsPracticeSets.filter((p) => p.subjectId === s.id && p.published && p.active !== false),
      assessments: d.opsAssessments.filter((a) => a.subjectId === s.id && a.published && a.active !== false),
      schedules: Object.fromEntries(
        d.opsAssessments
          .filter((a) => a.subjectId === s.id)
          .map((a) => [a.id, d.assessmentSchedules.filter((sc) => sc.assessmentId === a.id)]),
      ),
      questions: d.questions.filter(
        (q) => q.subjectId === s.id && q.published && (q.bank ?? "practice") === "practice",
      ),
      assessmentQuestions: d.questions.filter(
        (q) => q.subjectId === s.id && q.published && q.bank === "assessment",
      ),
      questionBuckets: (d.questionBuckets ?? []).filter((b) => b.subjectId === s.id && b.active !== false),
      materials: d.contentMaterials
        .filter((m) => m.subjectId === s.id)
        .map((m) => ({
          id: m.id,
          title: m.title,
          type: String(m.kind),
          url: m.url,
          topicId: m.topicId,
          chapterId: m.chapterId,
          transcript: m.transcript,
          summary: m.summary,
        })),
    };
  });

  const bySubject: Record<string, AcademicOverrideSubject> = {};
  for (const s of subjects) if (s.academicSubjectId) bySubject[s.academicSubjectId] = s;

  const lessons: Record<string, unknown> = {};
  for (const s of subjects) {
    if (!s.academicSubjectId) continue;
    for (const l of d.authoredLessons) {
      if (l.subjectId !== s.opsSubjectId || !l.published) continue;
      lessons[`${s.academicSubjectId}::${l.topicId}`] = l.lesson;
    }
  }

  const instTutor = mergeTutorConfig(
    d.tutorConfigs.find((t) => t.scope === "institution" && t.scopeId === institution.id)?.patch,
  );
  const tutorBySubject: Record<string, TutorConfig> = {};
  for (const s of subjects) {
    if (!s.academicSubjectId) continue;
    const sub = d.tutorConfigs.find((t) => t.scope === "subject" && t.scopeId === s.opsSubjectId)?.patch;
    tutorBySubject[s.academicSubjectId] = mergeTutorConfig(
      d.tutorConfigs.find((t) => t.scope === "institution" && t.scopeId === institution.id)?.patch,
      sub,
    );
  }

  const access: Record<string, SubjectAccessConfig> = {};
  for (const s of subjects) {
    if (!s.academicSubjectId) continue;
    // Only batches running in the active term drive what a student can open now.
    const enrolled = d.batches.filter(
      (b) => b.subjectIds.includes(s.opsSubjectId) && batchTermId(d, b) === activeSemesterId(d),
    );
    const configured = d.contentAccess.filter((a) => a.subjectId === s.opsSubjectId);
    // A student can be in several batches. The demo learner's batch wins when set,
    // otherwise every batch that studies this subject contributes.
    const demoBatch = d.batches.find((b) => b.id === d.demoBatchId);
    const viewerBatches = demoBatch ? [demoBatch] : enrolled.length ? enrolled : [];
    if (!viewerBatches.length) continue;

    const policies = viewerBatches.map((b) => ({
      batch: b,
      policy: configured.find((a) => a.batchId === b.id),
    }));
    // Most generous wins: a batch with no policy (or an open one) opens everything.
    if (policies.some((p) => !p.policy || p.policy.mode === "open")) continue;

    const gating = policies.filter((p) => p.policy).map((p) => ({ batch: p.batch, policy: p.policy! }));
    const scheduled = gating.filter((p) => p.policy.mode === "scheduled");
    const sequential = gating.filter((p) => p.policy.mode === "sequential");
    // Sequential is the looser of the two — any sequential batch means the student
    // can work ahead rather than wait for a release date.
    const active = sequential.length ? sequential : scheduled;
    const mode = sequential.length ? "sequential" : "scheduled";

    const releases: Record<string, { open: boolean; opensAt?: string }> = {};
    const gatingIds = new Set(gating.map((p) => p.batch.id));
    for (const r of d.topicReleases) {
      if (!gatingIds.has(r.batchId) || r.subjectId !== s.opsSubjectId) continue;
      const prev = releases[r.topicId ?? r.chapterId];
      const earlier =
        !prev ||
        prev.open === false ||
        (!!r.opensAt && !!prev.opensAt && r.opensAt < prev.opensAt);
      if (r.open || earlier) {
        releases[r.topicId ?? r.chapterId] = {
          open: r.open || !!prev?.open,
          opensAt: r.open ? undefined : (r.opensAt ?? prev?.opensAt),
        };
      }
    }

    const first = active[0]!;
    access[s.academicSubjectId] = {
      batchId: first.batch.id,
      batchName: active.length > 1 ? `${first.batch.name} +${active.length - 1}` : first.batch.name,
      mode,
      requireMaterials: active.every((p) => p.policy.requireMaterials),
      requirePractice: active.every((p) => p.policy.requirePractice),
      passMark: Math.min(...active.map((p) => p.policy.passMark)),
      gateAssessments: active.every((p) => p.policy.gateAssessments),
      releases,
    };
  }

  return {
    institution,
    subjects,
    bySubject,
    lessons,
    access,
    tutor: { institution: instTutor, bySubject: tutorBySubject },
  };
}

// ----- Publish / subscribe -----
// v2: pre-multimedia snapshots; v4: rebuild pre-viva snapshots so the seeded
// Viva voce assessments appear everywhere; v5: adds batch-wise content access.
const STORAGE_KEY = "academic.overrides.v5";


let current: AcademicOverrides | null = null;
const listeners = new Set<(o: AcademicOverrides | null) => void>();

export function publishAcademicOverrides(next: AcademicOverrides) {
  current = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  for (const l of listeners) l(next);
}

/** Reads the last published snapshot, hydrating from storage on a fresh page load. */
export function getAcademicOverrides(): AcademicOverrides | null {
  if (current) return current;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) current = JSON.parse(raw) as AcademicOverrides;
  } catch {}
  return current;
}

export function useAcademicOverrides() {
  // Start null so SSR and the first client render agree, then hydrate.
  const [state, setState] = useState<AcademicOverrides | null>(null);
  useEffect(() => {
    setState(getAcademicOverrides());
    const l = (o: AcademicOverrides | null) => setState(o);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return state;
}

/**
 * True once the published snapshot has arrived (or clearly never will).
 * The snapshot is seeded a tick after mount, so screens resolving content
 * from it must wait instead of flashing an "unavailable" message.
 */
export function useAcademicOverridesSettled() {
  const all = useAcademicOverrides();
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return all !== null || waited;
}


/** Overrides for a single Academic Agent subject id, if configured. */
export function useAcademicSubjectOverride(academicSubjectId: string | undefined) {
  const all = useAcademicOverrides();
  if (!academicSubjectId) return null;
  return all?.bySubject[academicSubjectId] ?? null;
}

/** Admin-authored interactive lesson for a topic, if one is published. */
export function useAuthoredLesson(academicSubjectId: string, topicId: string) {
  const all = useAcademicOverrides();
  return all?.lessons?.[`${academicSubjectId}::${topicId}`] ?? null;
}

/** Resolved AI Tutor configuration for the current subject context. */
export function useTutorConfig(academicSubjectId?: string): TutorConfig {
  const all = useAcademicOverrides();
  if (!all?.tutor) return mergeTutorConfig();
  if (academicSubjectId && all.tutor.bySubject[academicSubjectId]) {
    return mergeTutorConfig(all.tutor.bySubject[academicSubjectId]);
  }
  return mergeTutorConfig(all.tutor.institution);
}
