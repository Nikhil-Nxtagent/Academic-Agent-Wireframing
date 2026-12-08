export type CalloutTone = "info" | "tip" | "warn" | "danger";

export type LessonBlock =
  | { kind: "prose"; id: string; text: string }
  | { kind: "keyPoints"; id: string; title?: string; points: string[] }
  | {
      kind: "diagram";
      id: string;
      caption?: string;
      /** Simple left-to-right flow rendered as chips + arrows */
      flow: string[];
    }
  | {
      kind: "table";
      id: string;
      caption?: string;
      columns: string[];
      rows: string[][];
    }
  | { kind: "callout"; id: string; tone: CalloutTone; title: string; text: string }
  | { kind: "code"; id: string; language?: string; caption?: string; code: string }
  | {
      kind: "checkpoint";
      id: string;
      question: string;
      options: { text: string; correct?: boolean; why: string }[];
    }
  | { kind: "reflection"; id: string; title?: string; prompts: string[] }
  /** Hands-on widgets. `variant` selects which interactive component renders. */
  | {
      kind: "interactive";
      id: string;
      variant:
        | "dataExplorer"
        | "queryPlayground"
        | "fsVsDbms"
        | "storageViewer"
        | "queryPipeline"
        | "tierSwitcher";
    }
  /** SQLBolt-style query exercise: edit the query, the table redraws, tasks tick off. */
  | {
      kind: "exercise";
      id: string;
      title: string;
      intro?: string;
      /** key into TABLES in interactive/exercise-data.ts */
      tableName: "students" | "records";
      starterQuery: string;
      tasks: { prompt: string; solution: string; hint?: string }[];
      mode?: "plain" | "integrity" | "engine";
      indexColumn?: string;
    };

export type LessonSection = {
  id: string;
  title: string;
  /** Short one-liner shown under the section title */
  summary?: string;
  blocks: LessonBlock[];
};

export type Lesson = {
  subjectId: string;
  topicId: string;
  title: string;
  readingMin: number;
  intro: string;
  outcomes: string[];
  sections: LessonSection[];
  /** Wrap-up copy shown in the completion block */
  wrapUp: string;
};

/** Counts every graded/acknowledged interaction: checkpoints + interactive widgets. */
export function countCheckpoints(lesson: Lesson): number {
  return lesson.sections.reduce(
    (n, s) =>
      n +
      s.blocks.filter((b) => b.kind === "checkpoint" || b.kind === "interactive")
        .length,
    0,
  );
}
