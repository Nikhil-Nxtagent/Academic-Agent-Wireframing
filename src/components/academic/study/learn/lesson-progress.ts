import { useCallback, useEffect, useRef, useState } from "react";

export type LessonProgress = {
  readSections: string[];
  answers: Record<string, number>;
  completedAt: string | null;
};

const EMPTY: LessonProgress = { readSections: [], answers: {}, completedAt: null };

const keyFor = (subjectId: string, topicId: string) =>
  `academic:lesson:${subjectId}:${topicId}`;

export function useLessonProgress(subjectId: string, topicId: string) {
  const [progress, setProgress] = useState<LessonProgress>(EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const storageKey = keyFor(subjectId, topicId);
  const keyRef = useRef(storageKey);
  keyRef.current = storageKey;

  useEffect(() => {
    setHydrated(false);
    let next = EMPTY;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LessonProgress>;
        next = {
          readSections: Array.isArray(parsed.readSections) ? parsed.readSections : [],
          answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {},
          completedAt: typeof parsed.completedAt === "string" ? parsed.completedAt : null,
        };
      }
    } catch {
      next = EMPTY;
    }
    setProgress(next);
    setHydrated(true);
  }, [storageKey]);

  const persist = useCallback((updater: (p: LessonProgress) => LessonProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(keyRef.current, JSON.stringify(next));
      } catch {
        /* storage unavailable — keep in-memory state */
      }
      return next;
    });
  }, []);

  const markRead = useCallback(
    (sectionId: string) =>
      persist((p) =>
        p.readSections.includes(sectionId)
          ? p
          : { ...p, readSections: [...p.readSections, sectionId] },
      ),
    [persist],
  );

  const answer = useCallback(
    (checkpointId: string, optionIndex: number) =>
      persist((p) =>
        p.answers[checkpointId] === optionIndex
          ? p
          : { ...p, answers: { ...p.answers, [checkpointId]: optionIndex } },
      ),
    [persist],
  );

  const complete = useCallback(
    () =>
      persist((p) =>
        p.completedAt ? p : { ...p, completedAt: new Date().toISOString() },
      ),
    [persist],
  );

  const reset = useCallback(() => persist(() => EMPTY), [persist]);

  return { progress, hydrated, markRead, answer, complete, reset };
}
