import { Link } from "@tanstack/react-router";
import { Sparkles, Target, AlertTriangle, BookOpen, Mic, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECTS, ASSESSMENTS, PRACTICE_COMM } from "../mock-data";

type FocusItem = {
  id: string;
  kind: "weak" | "deadline" | "untouched" | "comm";
  title: string;
  reason: string;
  scoreChip?: string;
  ctaLabel: string;
  href: string;
};

function buildFocusItems(): FocusItem[] {
  const items: FocusItem[] = [];

  // 1. Weakest attempted topics
  const allTopics = SUBJECTS.flatMap((s) =>
    s.chapters.flatMap((c) =>
      c.topics.map((t) => ({ ...t, subject: s.name, subjectId: s.id, chapter: c.name })),
    ),
  );
  const weakest = allTopics
    .filter((t) => t.score > 0)
    .sort((a, b) => a.score - b.score)
    .slice(0, 2);
  weakest.forEach((t) =>
    items.push({
      id: `weak-${t.id}`,
      kind: "weak",
      title: `Re-attempt ${t.name}`,
      reason: `Your weakest topic in ${t.subject}`,
      scoreChip: `${t.score}%`,
      ctaLabel: "Practice",
      href: "/skill/practice",
    }),
  );

  // 2. Upcoming / ongoing assessments
  ASSESSMENTS.filter((a) => a.status === "upcoming" || a.status === "ongoing")
    .slice(0, 1)
    .forEach((a) =>
      items.push({
        id: `dead-${a.id}`,
        kind: "deadline",
        title: `${a.subject} Round ${a.round}`,
        reason: `Due ${a.deadline.split(",")[0]} — review key topics`,
        ctaLabel: "Start",
        href: "/skill/assessments",
      }),
    );

  // 3. Untouched subjects
  const untouched = SUBJECTS.filter((s) =>
    s.chapters.every((c) => c.topics.every((t) => t.score === 0)),
  ).slice(0, 1);
  untouched.forEach((s) =>
    items.push({
      id: `un-${s.id}`,
      kind: "untouched",
      title: `Start ${s.name}`,
      reason: "You haven't practiced this subject yet",
      ctaLabel: "Begin",
      href: "/skill/practice",
    }),
  );

  // 4. Communication weakest metric
  const weakComm = [...PRACTICE_COMM].sort((a, b) => a.score - b.score)[0];
  if (weakComm) {
    items.push({
      id: `comm-${weakComm.key}`,
      kind: "comm",
      title: `Improve ${weakComm.label}`,
      reason: `${weakComm.band} band — currently ${weakComm.score}%`,
      scoreChip: `${weakComm.score}%`,
      ctaLabel: "Drill",
      href: "/skill/practice/communication",
    });
  }

  return items.slice(0, 5);
}

const KIND_META = {
  weak: { icon: Target, color: "text-destructive", bg: "bg-destructive/10" },
  deadline: { icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-500/10" },
  untouched: { icon: BookOpen, color: "text-primary", bg: "bg-primary/10" },
  comm: { icon: Mic, color: "text-emerald-600", bg: "bg-emerald-500/10" },
} as const;

export function FocusNext() {
  const items = buildFocusItems();
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-foreground">Focus Next</h3>
          <p className="text-xs text-muted-foreground">
            Personalized actions based on your recent activity
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {items.map((item) => {
          const meta = KIND_META[item.kind];
          const Icon = meta.icon;
          return (
            <li
              key={item.id}
              className="group flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-md",
                  meta.bg,
                  meta.color,
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <span className="truncate">{item.title}</span>
                  {item.scoreChip && (
                    <span className="rounded-full border border-border bg-muted px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                      {item.scoreChip}
                    </span>
                  )}
                </div>
                <div className="truncate text-xs text-muted-foreground">{item.reason}</div>
              </div>
              <Link
                to={item.href}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                {item.ctaLabel}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
