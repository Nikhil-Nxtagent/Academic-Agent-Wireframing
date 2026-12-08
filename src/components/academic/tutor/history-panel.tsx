import { useMemo, useState } from "react";
import { MessageSquarePlus, Search, Trash2, X, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TUTOR_MODES } from "./mock-tutor";
import { relativeTime, type TutorSession } from "./tutor-history";

type Props = {
  sessions: TutorSession[];
  activeSessionId?: string;
  onClose: () => void;
  onNewChat: () => void;
  onSelect: (session: TutorSession) => void;
  onDelete: (id: string) => void;
};

export function HistoryPanel({
  sessions,
  activeSessionId,
  onClose,
  onNewChat,
  onSelect,
  onDelete,
}: Props) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(needle) ||
        s.scopeLabel.toLowerCase().includes(needle),
    );
  }, [q, sessions]);

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-background">
      <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
        <History className="h-4 w-4 text-primary" />
        <div className="flex-1 text-sm font-semibold text-foreground">
          Chat history
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8"
          onClick={onClose}
          aria-label="Close history"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-2 border-b border-border/60 px-4 py-3">
        <Button
          onClick={onNewChat}
          className="h-9 w-full justify-start gap-2"
          variant="outline"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New chat
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search conversations"
            className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-2 text-xs outline-none placeholder:text-muted-foreground focus:border-primary/50"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-xs text-muted-foreground">
            <History className="h-6 w-6 text-muted-foreground/60" />
            <div>
              {sessions.length === 0
                ? "No conversations yet. Start chatting and they'll appear here."
                : "No matches for your search."}
            </div>
          </div>
        ) : (
          <ul className="space-y-1">
            {filtered.map((s) => {
              const mode = TUTOR_MODES.find((m) => m.key === s.mode);
              const isActive = s.id === activeSessionId;
              return (
                <li key={s.id}>
                  <div
                    className={cn(
                      "group relative flex items-start gap-2 rounded-lg border px-2.5 py-2 transition-colors",
                      isActive
                        ? "border-primary/60 bg-primary/10"
                        : "border-transparent hover:border-border hover:bg-muted/60",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(s)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-[12.5px] font-medium text-foreground">
                        {s.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                        <span className="rounded-sm bg-muted px-1 py-px font-semibold uppercase tracking-wide">
                          {mode?.label ?? s.mode}
                        </span>
                        {s.scopeLabel && (
                          <span className="truncate">{s.scopeLabel}</span>
                        )}
                        <span className="ml-auto shrink-0">
                          {relativeTime(s.updatedAt)}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(s.id);
                      }}
                      className="shrink-0 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                      aria-label="Delete conversation"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
