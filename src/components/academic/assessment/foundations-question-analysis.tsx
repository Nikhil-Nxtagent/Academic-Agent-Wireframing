import { BookOpenCheck, CheckCircle2, Lightbulb, Search, Target, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AssessmentAttempt, QuestionOutcome } from "./assessment-attempt-store";
import type { AssessmentQuestion, AssessmentResponse } from "./assessment-types";

type AnalysisItem = {
  label: string;
  text: string;
  icon: typeof Target;
  tone: "primary" | "emerald" | "amber" | "destructive";
};

const optionText = (q: AssessmentQuestion, index: number) =>
  q.options[index]?.text ?? `Option ${index + 1}`;

function listOptions(q: AssessmentQuestion, indexes: number[]) {
  return indexes.map((index) => optionText(q, index)).join("; ");
}

function verdict(q: AssessmentQuestion, outcome: QuestionOutcome | undefined, answered: boolean) {
  if (!answered) return "Skipped";
  if (outcome?.correct) return "Correct";
  if ((outcome?.earned ?? 0) > 0) return "Partially correct";
  return "Incorrect";
}

function analysisItems(
  q: AssessmentQuestion,
  response: AssessmentResponse | undefined,
  outcome: QuestionOutcome | undefined,
): AnalysisItem[] {
  const answered = q.answerFormat === "options"
    ? (response?.options?.length ?? 0) > 0
    : Boolean((q.answerFormat === "voice" ? response?.transcript : response?.text)?.trim());
  const earned = outcome?.earned ?? 0;
  const marks = `${Number.isInteger(earned) ? earned : earned.toFixed(1)} of ${q.marks} marks`;
  const state = verdict(q, outcome, answered);

  if (q.answerFormat === "options") {
    const selected = response?.options ?? [];
    const expected = q.correctIndexes ?? [];
    const selectedCorrect = selected.filter((index) => expected.includes(index));
    const selectedWrong = selected.filter((index) => !expected.includes(index));
    const missed = expected.filter((index) => !selected.includes(index));
    const answerSignal = !answered
      ? "No option was selected, so this response does not yet show evidence of the concept."
      : outcome?.correct
        ? `You selected ${listOptions(q, selected)}, matching every expected choice.`
        : [
            selectedCorrect.length ? `You correctly recognised ${listOptions(q, selectedCorrect)}.` : "No expected choice was identified.",
            selectedWrong.length ? `The selection ${listOptions(q, selectedWrong)} was a distractor.` : "",
          ].filter(Boolean).join(" ");
    const gap = !answered
      ? `The missing decision was to identify ${listOptions(q, expected)}.`
      : missed.length
        ? `You missed ${listOptions(q, missed)}${selectedWrong.length ? ` and included ${listOptions(q, selectedWrong)}` : ""}.`
        : selectedWrong.length
          ? `You found the expected choice but also included ${listOptions(q, selectedWrong)}.`
          : "No concept gap was detected in this response.";
    const improve = outcome?.correct
      ? `Keep the same reasoning: connect the question wording to ${q.topicName}, then eliminate choices that contradict that definition.`
      : `Re-read the stem, state the ${q.topicName} rule in one sentence, and test each choice against it before selecting.`;

    return [
      { label: "Performance verdict", text: `${state} — ${marks}.`, icon: outcome?.correct ? CheckCircle2 : XCircle, tone: outcome?.correct ? "emerald" : "destructive" },
      { label: "What your answer shows", text: answerSignal, icon: Search, tone: "primary" },
      { label: "Expected concept", text: `${listOptions(q, expected)}. ${q.explanation}`, icon: BookOpenCheck, tone: "emerald" },
      { label: "Gap identified", text: gap, icon: Target, tone: missed.length || selectedWrong.length || !answered ? "amber" : "emerald" },
      { label: "How to improve", text: improve, icon: Lightbulb, tone: "primary" },
    ];
  }

  const rubric = outcome?.rubric;
  const hit = rubric?.coverage.filter((point) => point.hit).map((point) => point.point) ?? [];
  const missed = rubric?.coverage.filter((point) => !point.hit).map((point) => point.point) ?? [];
  const answerSignal = !answered
    ? "No answer was submitted, so the report cannot find evidence of recall, reasoning, or application."
    : hit.length
      ? `The response demonstrates ${hit.slice(0, 3).join("; ")}.`
      : "The response engages with the prompt, but it does not yet state the rubric concepts clearly enough to evidence mastery.";
  const gap = missed.length
    ? `The answer needs to cover ${missed.slice(0, 3).join("; ")}.`
    : "All required ideas are present; the next gain comes from precision, examples, and a clearer conclusion.";
  const improve = q.answerFormat === "code"
    ? "Rewrite the solution in four checks: required columns, correct join, grouping logic, then final ordering. Explain why each clause is necessary."
    : q.answerFormat === "voice"
      ? "Use a three-part spoken structure: define the concept, give one concrete example, then explain why it matters."
      : "Rebuild the answer around the missed rubric points, with one sentence of explanation and one concrete example for each.";

  return [
    { label: "Performance verdict", text: `${state} — ${marks}${rubric ? `, with ${Math.round(rubric.score * 100)}% rubric alignment` : ""}.`, icon: outcome?.correct ? CheckCircle2 : XCircle, tone: outcome?.correct ? "emerald" : "destructive" },
    { label: "What your answer shows", text: answerSignal, icon: Search, tone: "primary" },
    { label: "Expected concept", text: q.modelAnswer || q.explanation, icon: BookOpenCheck, tone: "emerald" },
    { label: "Gap identified", text: gap, icon: Target, tone: missed.length ? "amber" : "emerald" },
    { label: "How to improve", text: improve, icon: Lightbulb, tone: "primary" },
  ];
}

const tones = {
  primary: "bg-primary/10 text-primary",
  emerald: "bg-emerald-500/10 text-emerald-700",
  amber: "bg-amber-500/10 text-amber-700",
  destructive: "bg-destructive/10 text-destructive",
};

export function FoundationsQuestionAnalysis({
  attempt,
  question,
  response,
  outcome,
}: {
  attempt: AssessmentAttempt;
  question: AssessmentQuestion;
  response: AssessmentResponse | undefined;
  outcome: QuestionOutcome | undefined;
}) {
  const items = analysisItems(question, response, outcome);
  return (
    <section className="mt-4 overflow-hidden rounded-xl border border-primary/20 bg-primary/5">
      <header className="border-b border-primary/15 px-4 py-3">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Foundations question analysis</h3>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Evidence-based feedback for this {question.answerFormat === "options" ? "selected response" : "submitted answer"}.</p>
      </header>
      <div className="grid gap-px bg-border/70 md:grid-cols-2 xl:grid-cols-5">
        {items.map(({ label, text, icon: Icon, tone }) => (
          <article key={label} className="bg-card p-4">
            <div className="flex items-center gap-2">
              <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", tones[tone])}><Icon className="h-3.5 w-3.5" /></span>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">{label}</h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{text}</p>
          </article>
        ))}
      </div>
      <footer className="border-t border-primary/15 px-4 py-2 text-[10px] text-muted-foreground">
        {attempt.subjectCode} · {question.topicName} · {question.bloomLevel} thinking
      </footer>
    </section>
  );
}