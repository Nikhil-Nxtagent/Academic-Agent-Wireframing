// Academic report mock data.
// Reuses the skill module's summary/question generators (deterministic by id)
// and overlays academic topic names from the subject detail so the heatmap
// and per-question tags match the student's actual chapters.

import {
  getAssessmentSummary as getSkillSummary,
  getAssessmentQuestions as getSkillQuestions,
  type AssessmentSummary,
  type QuestionReview,
} from "@/components/skill/improvements/mock-data";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";

export type AttemptMode = "practice" | "assessment";

export type AcademicAttemptMeta = {
  mode: AttemptMode;
  subjectName: string;
  subjectCode: string;
  chapterName: string;
  topicName?: string;
  title: string;
  eyebrow: string;
  description: string;
};

function academicTopicsForAttempt(
  subjectId: string,
  attemptId: string,
): string[] {
  const detail = getAcademicSubjectDetail(subjectId);
  if (!detail) return ["Concepts", "Applications", "Edge cases"];

  // Practice items are keyed by topicId; assessments by chapterId.
  const prac = detail.practiceItems.find((p) => p.id === attemptId);
  if (prac) {
    const ch = detail.chapters.find((c) => c.id === prac.chapterId);
    if (ch) return ch.topics.map((t) => t.name);
  }
  const asmt = detail.assessmentItems.find((a) => a.id === attemptId);
  if (asmt) {
    const ch = detail.chapters.find((c) => c.id === asmt.chapterId);
    if (ch) return ch.topics.map((t) => t.name);
  }
  return detail.chapters[0]?.topics.map((t) => t.name) ?? ["Concepts"];
}

export function getAcademicAttemptMeta(
  subjectId: string,
  attemptId: string,
  mode: AttemptMode,
): AcademicAttemptMeta | null {
  const detail = getAcademicSubjectDetail(subjectId);
  if (!detail) return null;
  const { subject } = detail;

  if (mode === "practice") {
    const item = detail.practiceItems.find((p) => p.id === attemptId);
    if (!item) return null;
    return {
      mode,
      subjectName: subject.name,
      subjectCode: subject.code,
      chapterName: item.chapterName,
      topicName: item.topicName,
      title: `Practice set ${item.setIndex} — ${item.topicName}`,
      eyebrow: `${subject.code} · ${item.chapterName} · ${item.topicName}`,
      description: `${item.questionCount}-question ${item.difficulty.toLowerCase()} practice set on ${item.topicName}. Mix of recall, application and analysis.`,
    };
  }

  const item = detail.assessmentItems.find((a) => a.id === attemptId);
  if (!item) return null;
  return {
    mode,
    subjectName: subject.name,
    subjectCode: subject.code,
    chapterName: item.chapterName,
    title: item.title,
    eyebrow: `${subject.code} · ${item.chapterName}`,
    description: `${item.questionCount}-question assessment, ${item.durationMin} min. Covers the full chapter — recall, application, and analysis.`,
  };
}

export type PriorityActionResource = {
  id: string;
  title: string;
  type: "pdf" | "image" | "youtube" | "ppt" | "video";
  url: string;
  durationMin?: number;
};

export type PriorityActionWithResources =
  AssessmentSummary["priorityActions"][number] & {
    resources?: PriorityActionResource[];
    topicLabel?: string;
  };

export type AcademicAssessmentSummary = Omit<
  AssessmentSummary,
  "priorityActions"
> & {
  priorityActions: PriorityActionWithResources[];
};

function pickResourcesForAction(
  subjectId: string,
  attemptId: string,
  topicName: string | undefined,
): PriorityActionResource[] {
  const detail = getAcademicSubjectDetail(subjectId);
  if (!detail) return [];
  const prac = detail.practiceItems.find((p) => p.id === attemptId);
  const asmt = detail.assessmentItems.find((a) => a.id === attemptId);
  const chapterId = prac?.chapterId ?? asmt?.chapterId;
  const chapterItems = detail.learningItems.filter(
    (l) => !chapterId || l.chapterId === chapterId,
  );
  const topicMatches = topicName
    ? chapterItems.filter(
        (l) =>
          l.topicName && l.topicName.toLowerCase() === topicName.toLowerCase(),
      )
    : [];
  const out = [...topicMatches];
  if (out.length < 2) {
    const fillers = chapterItems.filter(
      (l) => !out.some((x) => x.id === l.id),
    );
    out.push(...fillers.slice(0, 3 - out.length));
  }
  return out.slice(0, 3).map((l) => ({
    id: l.id,
    title: l.title,
    type: l.type,
    url: l.url,
    durationMin: l.durationMin,
  }));
}

export function getAcademicReportSummary(
  subjectId: string,
  attemptId: string,
): AcademicAssessmentSummary {
  const base = getSkillSummary(attemptId);
  const topics = academicTopicsForAttempt(subjectId, attemptId);
  const subSkillHeatmap = base.subSkillHeatmap.map((row, i) => ({
    ...row,
    topic: topics[i % topics.length] ?? row.topic,
  }));
  const sorted = [...subSkillHeatmap].sort((a, b) => a.scorePct - b.scorePct);
  const weakest = sorted[0];
  const second = sorted[1] ?? weakest;
  const detail = getAcademicSubjectDetail(subjectId);
  const prac = detail?.practiceItems.find((p) => p.id === attemptId);
  const asmt = detail?.assessmentItems.find((a) => a.id === attemptId);
  const fallbackTopic = prac?.topicName ?? asmt?.chapterName;
  const priorityActions: PriorityActionWithResources[] = base.priorityActions.map(
    (p, i) => {
      let action: PriorityActionWithResources = p;
      let topicForAction: string | undefined = fallbackTopic;
      if (i === 0 && weakest) {
        topicForAction = weakest.topic;
        action = {
          ...p,
          title: `Revise ${weakest.topic}`,
          rationale: `Lowest sub-skill at ${weakest.scorePct}%. A focused 30-min refresher will lift your overall knowledge score.`,
        };
      } else if (i === 2 && second) {
        topicForAction = second.topic;
        action = {
          ...p,
          title: `Solve 3 problems on ${second.topic}`,
          rationale: `Second-weakest area at ${second.scorePct}%. Active practice cements the concept.`,
        };
      }
      const resources = pickResourcesForAction(subjectId, attemptId, topicForAction);
      return resources.length
        ? { ...action, resources, topicLabel: topicForAction }
        : { ...action, topicLabel: topicForAction };
    },
  );
  return { ...base, subSkillHeatmap, priorityActions };
}

export function getAcademicReportQuestions(
  subjectId: string,
  attemptId: string,
): QuestionReview[] {
  const base = getSkillQuestions(attemptId);
  const topics = academicTopicsForAttempt(subjectId, attemptId);
  return base.map((q, i) => {
    const topic = topics[i % topics.length] ?? q.subSkillTag;
    return {
      ...q,
      subSkillTag: topic,
      text: q.text.replace(/\bthe topic\b/gi, topic),
    };
  });
}

export type { AssessmentSummary, QuestionReview };
