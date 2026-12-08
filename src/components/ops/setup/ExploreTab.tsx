import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useStore } from "@/data/mockStore";
import { moduleGuides, type ModuleGuide } from "./knowledge";
import { highlight, matches } from "./useKnowledgeSearch";

const MODULE_ORDER = [
  "institution",
  "calendar",
  "campuses",
  "institutes",
  "programs",
  "departments",
  "subjects",
  "batches",
  "faculty",
  "assignments",
  "students",
  "tutor",
  "structure",
  "reports",
  "audit",
  "settings",
  "bulk-import",
];

function inSetupOrder(modules: ModuleGuide[]) {
  return [...modules].sort((a, b) => {
    const aIndex = MODULE_ORDER.indexOf(a.id);
    const bIndex = MODULE_ORDER.indexOf(b.id);
    return (aIndex === -1 ? MODULE_ORDER.length : aIndex) -
      (bIndex === -1 ? MODULE_ORDER.length : bIndex);
  });
}

export function moduleText(m: ModuleGuide): string[] {
  return [m.title, m.group, m.summary, ...m.capabilities, ...m.dependsOn, ...m.feeds, ...m.keywords];
}

export function ModuleCard({ m, query }: { m: ModuleGuide; query: string }) {
  const { data } = useStore();
  const count =
    m.countKey && Array.isArray((data as unknown as Record<string, unknown>)[m.countKey])
      ? ((data as unknown as Record<string, unknown[]>)[m.countKey]).length
      : null;

  return (
    <Card className="flex h-full flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            {m.group}
          </div>
          <h3 className="text-base font-semibold">{highlight(m.title, query)}</h3>
        </div>
        {count !== null && (
          <Badge variant="secondary" className="shrink-0">
            {count} {m.countLabel}
          </Badge>
        )}
      </div>

      <p className="text-sm text-muted-foreground">{highlight(m.summary, query)}</p>

      <div className="grid gap-2 text-sm">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground/70">
            What you can do
          </div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
            {m.capabilities.map((c) => (
              <li key={c}>{highlight(c, query)}</li>
            ))}
          </ul>
        </div>
        <div className="grid gap-1 sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground/70">
              Needs first
            </div>
            <div className="text-muted-foreground">{m.dependsOn.join(", ")}</div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground/70">
              Feeds into
            </div>
            <div className="text-muted-foreground">{m.feeds.join(", ")}</div>
          </div>
        </div>
      </div>

      <div className="mt-auto pt-1">
        <Link
          to={m.to}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-purple hover:underline"
        >
          Open {m.title} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Card>
  );
}

export function ExploreTab({ query }: { query: string }) {
  const results = inSetupOrder(moduleGuides.filter((m) => matches(query, moduleText(m))));

  if (results.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">No module matches “{query}”.</p>;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {results.map((m) => (
        <ModuleCard key={m.id} m={m} query={query} />
      ))}
    </div>
  );
}
