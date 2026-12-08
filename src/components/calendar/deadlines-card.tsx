import { AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AGENTS, DEADLINES } from "./mock-data";

export function DeadlinesCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Upcoming deadlines</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {DEADLINES.map((d) => {
          const agent = AGENTS[d.agent];
          const urgent = d.inDays <= 2;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                /* future: navigate to agent */
              }}
              className={cn(
                "flex items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent",
                urgent && "border-destructive/40 bg-destructive/5",
              )}
            >
              {urgent ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
              ) : (
                <span className={cn("h-2 w-2 shrink-0 rounded-full", agent.dot)} />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">{d.title}</div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className={cn("rounded-full px-1.5 py-0.5 text-[10px]", agent.chip)}>
                    {agent.label}
                  </span>
                  <span
                    className={cn(
                      "text-xs",
                      urgent ? "font-medium text-destructive" : "text-muted-foreground",
                    )}
                  >
                    in {d.inDays} day{d.inDays === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}
