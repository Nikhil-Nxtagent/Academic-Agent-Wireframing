import type { Lesson } from "./lesson-types";
import { DBMS_FOUNDATION_LESSONS } from "./dbms-foundations";

const ALL_LESSONS: Lesson[] = [...DBMS_FOUNDATION_LESSONS];

const BY_KEY = new Map<string, Lesson>(
  ALL_LESSONS.map((l) => [`${l.subjectId}::${l.topicId}`, l]),
);

export function getLesson(
  subjectId: string,
  topicId: string,
): Lesson | undefined {
  return BY_KEY.get(`${subjectId}::${topicId}`);
}

export function hasLesson(subjectId: string, topicId: string): boolean {
  return BY_KEY.has(`${subjectId}::${topicId}`);
}

export type { Lesson };

/** Interactive lessons available to bind from the Operations Admin portal. */
export const LESSON_CATALOG = ALL_LESSONS.map((l) => ({
  key: `${l.subjectId}::${l.topicId}`,
  title: l.title,
  subjectId: l.subjectId,
  topicId: l.topicId,
}));
