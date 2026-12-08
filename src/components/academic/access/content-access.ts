/**
 * Batch-wise content release, read by the student app.
 *
 * Operations Admin decides, per batch and subject, whether everything is open
 * (default), whether topics unlock linearly, or whether an admin hand-releases
 * chapters and topics in step with the academic calendar. This module resolves
 * that policy against the learner's local progress and hands the UI a simple
 * "is this open, and if not, why" answer.
 */
import { useMemo } from "react";
import { useAcademicOverrides } from "@/data/academic-bridge";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import { attemptKey, loadAttempts } from "@/components/academic/practice/attempt-store";

export type ContentAccessMode = "open" | "sequential" | "scheduled";

export type TopicAccess = {
  open: boolean;
  /** Plain-language explanation shown to the student when locked. */
  reason?: string;
};

export type ContentAccess = {
  /** False when everything is open — callers can skip all lock UI. */
  gated: boolean;
  mode: ContentAccessMode;
  batchName?: string;
  topic: (topicId: string) => TopicAccess;
  chapter: (chapterId: string) => TopicAccess;
  /** The first still-locked topic the student can work towards. */
  nextTopicId?: string;
  /** Assessments follow the topic gate. */
  gateAssessments: boolean;
};

const OPEN: TopicAccess = { open: true };

function lessonDone(subjectId: string, topicId: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(`academic:lesson:${subjectId}:${topicId}`);
    if (!raw) return false;
    return !!(JSON.parse(raw) as { completedAt?: string | null }).completedAt;
  } catch {
    return false;
  }
}

function bestPracticeScore(subjectId: string, practiceIds: string[], fallback: number): number {
  let best = fallback;
  for (const id of practiceIds) {
    for (const a of loadAttempts(attemptKey(subjectId, id))) best = Math.max(best, a.score);
  }
  return best;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export function useContentAccess(subjectId: string): ContentAccess {
  const overrides = useAcademicOverrides();
  const config = overrides?.access?.[subjectId];

  return useMemo<ContentAccess>(() => {
    const detail = getAcademicSubjectDetail(subjectId);
    if (!config || config.mode === "open" || !detail) {
      return {
        gated: false,
        mode: "open",
        topic: () => OPEN,
        chapter: () => OPEN,
        gateAssessments: false,
      };
    }

    const topicMap = new Map<string, TopicAccess>();
    const chapterMap = new Map<string, TopicAccess>();
    let nextTopicId: string | undefined;

    if (config.mode === "scheduled") {
      for (const c of detail.chapters) {
        const chapterRow = config.releases[c.id];
        let chapterOpen = false;
        for (const t of c.topics) {
          const row = config.releases[t.id] ?? chapterRow;
          const released =
            !!row && (row.open || (!!row.opensAt && row.opensAt <= todayIso()));
          const reason = row?.opensAt
            ? `Opens on ${row.opensAt}`
            : "Your department hasn't opened this topic yet";
          topicMap.set(t.id, released ? OPEN : { open: false, reason });
          if (released) chapterOpen = true;
          else if (!nextTopicId) nextTopicId = t.id;
        }
        chapterMap.set(
          c.id,
          chapterOpen
            ? OPEN
            : { open: false, reason: "Your department hasn't opened this chapter yet" },
        );
      }
    } else {
      // Sequential: the first unfinished topic is open, everything after it locks.
      let blockedBy: string | null = null;
      for (const c of detail.chapters) {
        let chapterOpen = false;
        for (const t of c.topics) {
          if (blockedBy) {
            topicMap.set(t.id, { open: false, reason: `Finish “${blockedBy}” first` });
            continue;
          }
          topicMap.set(t.id, OPEN);
          chapterOpen = true;

          const sets = detail.practiceItems.filter((p) => p.topicId === t.id);
          const fallback = Math.max(0, ...sets.map((p) => (p.attemptedAt ? p.lastScore : 0)), 0);
          const materialsOk = !config.requireMaterials || lessonDone(subjectId, t.id);
          const practiceOk =
            !config.requirePractice ||
            (sets.length > 0 &&
              bestPracticeScore(subjectId, sets.map((p) => p.id), fallback) >= config.passMark);

          if (!(materialsOk && practiceOk)) {
            blockedBy = t.name;
            nextTopicId = t.id;
          }
        }
        chapterMap.set(
          c.id,
          chapterOpen ? OPEN : { open: false, reason: `Finish “${blockedBy}” first` },
        );
      }
    }

    return {
      gated: true,
      mode: config.mode,
      batchName: config.batchName,
      topic: (id) => topicMap.get(id) ?? OPEN,
      chapter: (id) => chapterMap.get(id) ?? OPEN,
      nextTopicId,
      gateAssessments: config.gateAssessments,
    };
  }, [config, subjectId]);
}
