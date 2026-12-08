import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarPlus, Check, Lock, ArrowUpRight, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CATEGORIES, mockReadiness, isLocked, AGENT_LABEL, type Category } from "./readiness-data";
import {
  getActionsForCategory,
  getTopActionsAcrossPillars,
  type NextAction,
} from "./next-actions-data";
import { addTask, hasTask } from "@/components/calendar/mock-data";

const FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "Top picks" },
  ...CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel })),
];

function actionToTask(a: NextAction) {
  return {
    id: a.id,
    title: a.title,
    agent: a.agent,
    time: a.suggestedTime,
    duration: `${a.durationMin} min`,
    dayOffset: a.suggestedDayOffset,
  };
}

export function InsightsNextActions() {
  const [filter, setFilter] = useState<string>("all");
  const [, setTick] = useState(0);
  const refresh = () => setTick((n) => n + 1);

  const selectedCategory = useMemo(
    () => (filter === "all" ? null : CATEGORIES.find((c) => c.id === filter) ?? null),
    [filter],
  );

  const topActions = useMemo(() => getTopActionsAcrossPillars(3), []);
  const pillarActions = useMemo(
    () => (selectedCategory ? getActionsForCategory(selectedCategory) : []),
    [selectedCategory],
  );

  const handleAdd = (a: NextAction) => {
    if (hasTask(a.id)) {
      toast("Already on your calendar");
      return;
    }
    addTask(actionToTask(a));
    refresh();
    toast.success("Added to your calendar", {
      description: `${a.suggestedSlot} · ${a.durationMin} min`,
      action: { label: "View", onClick: () => (window.location.href = "/readiness/calendar") },
    });
  };

  const handleAddTop3 = () => {
    const top = topActions.filter((a) => !hasTask(a.id));
    if (top.length === 0) {
      toast("Top picks are already on your calendar");
      return;
    }
    top.forEach((a) => addTask(actionToTask(a)));
    refresh();
    toast.success(`Added ${top.length} top picks to your calendar`, {
      action: { label: "View", onClick: () => (window.location.href = "/readiness/calendar") },
    });
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Insights
          </span>
          <h2 className="mt-0.5 text-lg font-semibold text-foreground">Next actions</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {filter === "all"
              ? "Your top 3 highest-impact actions right now. Filter by pillar to see more."
              : `Personalised actions to lift your ${selectedCategory?.shortLabel} score.`}
          </p>
        </div>
        {filter === "all" && (
          <Button
            size="sm"
            variant="ghost"
            onClick={handleAddTop3}
            className="gap-1.5 self-start text-muted-foreground hover:text-foreground sm:self-auto"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Add all to calendar
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-1">
        {FILTERS.map((f) => {
          const cat = CATEGORIES.find((c) => c.id === f.id);
          const locked = cat ? isLocked(cat) : false;
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              disabled={locked}
              onClick={() => setFilter(f.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                locked && "cursor-not-allowed opacity-40 hover:bg-transparent",
              )}
            >
              {locked && <Lock className="h-3 w-3" />}
              {f.label}
            </button>
          );
        })}
      </div>

      {filter === "all" ? (
        <TopPicksList actions={topActions} onAdd={handleAdd} />
      ) : selectedCategory ? (
        <PillarPanel category={selectedCategory} actions={pillarActions} onAdd={handleAdd} />
      ) : null}
    </section>
  );
}

function TopPicksList({
  actions,
  onAdd,
}: {
  actions: NextAction[];
  onAdd: (a: NextAction) => void;
}) {
  if (actions.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
        You're tracking well — no urgent recommendations right now.
      </div>
    );
  }
  return (
    <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
      {actions.map((a, idx) => (
        <TopPickRow key={a.id} action={a} rank={idx + 1} onAdd={onAdd} />
      ))}
    </ul>
  );
}

function TopPickRow({
  action,
  rank,
  onAdd,
}: {
  action: NextAction;
  rank: number;
  onAdd: (a: NextAction) => void;
}) {
  const added = hasTask(action.id);
  const agentLabel =
    (AGENT_LABEL as Record<string, string>)[action.agent] ?? action.agentLabel;
  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums text-muted-foreground">
        {rank}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-foreground">{action.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            <span className="font-medium text-foreground">+{action.expectedLiftPct}%</span> lift ·{" "}
            {action.pillarLabel.split(" ")[0]}
          </span>
          <span className="rounded-full border border-border px-1.5 py-0.5">{agentLabel}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {action.durationMin} min
          </span>
          <span>{action.suggestedSlot}</span>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button asChild size="sm" variant="ghost" className="h-8 gap-1 px-2 text-xs">
          <Link to={action.route}>
            Open
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </Button>
        {added ? (
          <Link
            to="/readiness/calendar"
            className="inline-flex h-8 items-center gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <Check className="h-3.5 w-3.5" />
            Added
          </Link>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onAdd(action)}
            className="h-8 gap-1 px-2.5 text-xs"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Add
          </Button>
        )}
      </div>
    </li>
  );
}

function PillarPanel({
  category,
  actions,
  onAdd,
}: {
  category: Category;
  actions: NextAction[];
  onAdd: (a: NextAction) => void;
}) {
  const locked = isLocked(category);
  const score = locked ? 0 : mockReadiness[category.id].current;
  const why = locked
    ? null
    : actions.length
      ? `${actions[0].sourceTopic}${actions[1] ? ` and ${actions[1].sourceTopic}` : ""} are pulling ${category.shortLabel} below target.`
      : "You're tracking well — keep current routine.";

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            {locked && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
            <span className="truncate text-sm font-semibold text-foreground">{category.label}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {locked ? "—" : `${score}%`}
            </span>
          </div>
          {why && <p className="mt-0.5 truncate text-xs text-muted-foreground">{why}</p>}
        </div>
      </div>

      {locked ? (
        <div className="flex items-start gap-3 p-4">
          <Lock className="mt-0.5 h-4 w-4 text-muted-foreground" />
          <div>
            <div className="text-sm font-medium text-foreground">Not enabled at your college</div>
            <p className="text-xs text-muted-foreground">
              Enable {category.agents.map((a) => (AGENT_LABEL as Record<string, string>)[a] ?? a).join(" or ")} to unlock recommendations here.
            </p>
          </div>
        </div>
      ) : actions.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">No actions yet — check back as you complete more activities.</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {actions.map((a) => (
            <ActionRow key={a.id} action={a} onAdd={onAdd} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ActionRow({ action, onAdd }: { action: NextAction; onAdd: (a: NextAction) => void }) {
  const added = hasTask(action.id);
  return (
    <li className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-foreground">{action.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            <span className="font-medium text-foreground">+{action.expectedLiftPct}%</span> lift
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {action.durationMin} min
          </span>
          <span>{action.suggestedSlot}</span>
          <span className="text-muted-foreground/70">{action.rationale}</span>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button asChild size="sm" variant="ghost" className="h-8 gap-1 px-2 text-xs">
          <Link to={action.route}>
            Open
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </Button>
        {added ? (
          <Link
            to="/readiness/calendar"
            className="inline-flex h-8 items-center gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <Check className="h-3.5 w-3.5" />
            Added
          </Link>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onAdd(action)}
            className="h-8 gap-1 px-2.5 text-xs"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Add
          </Button>
        )}
      </div>
    </li>
  );
}
