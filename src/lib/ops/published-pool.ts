/** Immutable membership for one publication. Questions keep their live audio/details. */
export interface PublicationPool {
  questionIds: string[];
  /** Named buckets or Auto chapter/topic allocations, captured at publication. */
  bucketQuestionIds: Record<string, string[]>;
}
export interface PublishedPoolSet { published?: boolean; publicationPool?: PublicationPool }
export function frozenQuestions<Q extends { id: string }>(set: PublishedPoolSet, questions: Q[]): Q[] | null {
  if (!set.published || !set.publicationPool) return null;
  const ids = new Set(set.publicationPool.questionIds);
  return questions.filter((q) => ids.has(q.id));
}
