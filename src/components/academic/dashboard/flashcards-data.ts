import type { AcademicSubjectDetail } from "../subject-detail";

export type Flashcard = {
  id: string;
  topicId: string;
  topicName: string;
  chapterName: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function pickDistractors<T>(
  pool: T[],
  exclude: T,
  count: number,
  rand: () => number,
): T[] {
  const filtered = pool.filter((p) => p !== exclude);
  const out: T[] = [];
  const used = new Set<number>();
  while (out.length < count && used.size < filtered.length) {
    const idx = Math.floor(rand() * filtered.length);
    if (used.has(idx)) continue;
    used.add(idx);
    out.push(filtered[idx]);
  }
  while (out.length < count) out.push(`Option ${out.length + 1}` as unknown as T);
  return out;
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildFlashcards(detail: AcademicSubjectDetail): Flashcard[] {
  const { chapters, practiceItems, subject } = detail;

  const attemptedTopicIds = new Set<string>();
  for (const p of practiceItems) {
    if (p.attemptedAt) attemptedTopicIds.add(p.topicId);
  }
  for (const c of chapters) {
    for (const t of c.topics) {
      if (t.score > 0) attemptedTopicIds.add(t.id);
    }
  }

  const allTopicNames = chapters.flatMap((c) => c.topics.map((t) => t.name));
  const allChapterNames = chapters.map((c) => c.name);

  const cards: Flashcard[] = [];

  for (const c of chapters) {
    for (const t of c.topics) {
      if (!attemptedTopicIds.has(t.id)) continue;
      const seed = hashStr(`${subject.id}:${t.id}`);
      const rand = seededRand(seed);
      const template = seed % 3;

      let question = "";
      let correct = "";
      let pool: string[] = [];
      let explanation = "";

      if (template === 0) {
        question = `Which chapter does "${t.name}" belong to?`;
        correct = c.name;
        pool = allChapterNames;
        explanation = `"${t.name}" sits inside the "${c.name}" chapter of ${subject.name}. Chapters group related topics so ideas compound as you study. Recognising the parent chapter helps you review "${t.name}" alongside sibling topics and recall it in context during assessments.`;
      } else if (template === 1) {
        const siblings = c.topics
          .filter((x) => x.id !== t.id)
          .map((x) => x.name);
        question = `Which of these topics is part of "${c.name}"?`;
        correct = t.name;
        pool =
          siblings.length >= 3
            ? [t.name, ...siblings]
            : allTopicNames;
        explanation = `"${t.name}" is one of the topics that make up "${c.name}". Mapping topics back to their chapter builds a mental index of ${subject.name}, which makes retrieval faster in mixed-topic assessments and viva questions.`;
      } else {
        question = `"${t.name}" is most closely associated with which subject?`;
        correct = subject.name;
        pool = [
          subject.name,
          "General Studies",
          "Communication Skills",
          "Business Ethics",
          "Environmental Science",
          "Mathematics I",
        ];
        explanation = `"${t.name}" is a core concept in ${subject.name}, introduced within the "${c.name}" chapter. Tying every topic back to the parent subject keeps your syllabus map clean and prevents cross-subject confusion in revision.`;
      }

      const distractors = pickDistractors(pool, correct, 3, rand);
      const options = shuffle([correct, ...distractors], rand);
      const answerIndex = options.indexOf(correct);

      cards.push({
        id: `${t.id}-fc`,
        topicId: t.id,
        topicName: t.name,
        chapterName: c.name,
        question,
        options,
        answerIndex,
        explanation,
      });
    }
  }

  return cards;
}

export function shuffleCards(cards: Flashcard[], seed: number): Flashcard[] {
  return shuffle(cards, seededRand(seed || 1));
}
