import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { DEFAULT_EXAMINER, loadExaminer, type Examiner } from "./stage/examiners";
import { ExaminerTile } from "./stage/examiner-tile";

/**
 * The silent AI examiner. Its portrait animates while a new question is
 * "asked" and then settles — no audio, so the room stays quiet.
 */
export function AvatarPresenter({
  questionIndex,
  prompt,
  className,
}: {
  questionIndex: number;
  prompt: string;
  className?: string;
}) {
  const [speaking, setSpeaking] = useState(true);
  const [examiner, setExaminer] = useState<Examiner>(DEFAULT_EXAMINER);

  useEffect(() => {
    setExaminer(loadExaminer() ?? DEFAULT_EXAMINER);
  }, []);

  useEffect(() => {
    setSpeaking(true);
    const t = setTimeout(() => setSpeaking(false), 2200);
    return () => clearTimeout(t);
  }, [questionIndex]);

  return (
    <div className={cn("overflow-hidden rounded-2xl bg-stage p-3", className)}>
      <ExaminerTile
        examiner={examiner}
        speaking={speaking}
        statusLabel={speaking ? "Asking question…" : "Listening for your answer"}
        tone={speaking ? "accent" : "live"}
      />
      <p className="mt-3 line-clamp-4 rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-white/85">
        {prompt}
      </p>
    </div>
  );
}
