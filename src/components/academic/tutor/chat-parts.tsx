import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Layers,
  ListChecks,
  Maximize2,
  Play,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { LearningItem } from "@/components/academic/subject-detail";
import { MATERIAL_TYPE_META } from "@/components/academic/study/material-meta";
import {
  TUTOR_MODES,
  type AutoPracticeConfig,
  type TutorMode,
} from "./mock-tutor";


export type ChatMsg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  practice?: AutoPracticeConfig;
  materials?: LearningItem[];
  activeMaterialId?: string;
  attachedMaterial?: LearningItem;
  nudge?: boolean;
  /** When set, the entry renders as a session divider instead of a bubble. */
  kind?: "divider";
  sessionMode?: TutorMode;
  sessionAt?: number;
};



export type FlowState = {
  suggestions: string[];
  awaitingConfirm: boolean;
};

export function MessageBubble({
  msg,
  onRegenerate,
  onLaunch,
  onOpenMaterial,
}: {
  msg: ChatMsg;
  onRegenerate?: () => void;
  onLaunch?: () => void;
  onOpenMaterial?: (item: LearningItem) => void;
}) {
  if (msg.kind === "divider") {
    return <SessionDivider mode={msg.sessionMode} at={msg.sessionAt} />;
  }
  if (msg.role === "user") {
    return (
      <div className="flex justify-end">
        <div
          className="max-w-[85%] rounded-[22px] rounded-tr-md bg-gradient-to-br from-primary to-primary-glow px-4 py-2.5 text-[13.5px] leading-relaxed text-primary-foreground shadow-lg shadow-primary/20"
        >
          {msg.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {msg.attachedMaterial && (
        <AttachedMaterialPill item={msg.attachedMaterial} />
      )}
      <div className="max-w-[92%] whitespace-pre-wrap text-[13.5px] leading-relaxed text-foreground">
        {renderMarkdownish(msg.content)}
      </div>
      {msg.materials && msg.materials.length > 0 && (
        <MaterialTilesCard
          items={msg.materials}
          activeItemId={msg.activeMaterialId}
          onOpen={onOpenMaterial ?? (() => {})}
        />
      )}
      {msg.practice && (
        <PracticeLaunchCard
          cfg={msg.practice}
          nudge={msg.nudge}
          onRegenerate={onRegenerate ?? (() => {})}
          onLaunch={onLaunch ?? (() => {})}
        />
      )}
    </div>
  );
}

function AttachedMaterialPill({ item }: { item: LearningItem }) {
  const meta = MATERIAL_TYPE_META[item.type];
  return (
    <div className="inline-flex max-w-[95%] items-center gap-1.5 rounded-full border border-white/70 bg-white/70 px-2.5 py-1 text-[10.5px] font-semibold text-primary shadow-sm backdrop-blur-md">
      <span className={cn("flex h-4 w-4 items-center justify-center rounded-full", meta.cls)}>
        <meta.Icon className="h-2.5 w-2.5" />
      </span>
      <span className="truncate">Attached: {item.title}</span>
    </div>
  );
}


export function MaterialTilesCard({
  items,
  activeItemId,
  onOpen,
}: {
  items: LearningItem[];
  activeItemId?: string;
  onOpen: (item: LearningItem) => void;
}) {
  const hasSelection = Boolean(activeItemId);
  return (
    <div className="w-full max-w-[95%] rounded-[22px] border border-white/70 bg-card/70 p-4 shadow-[0_8px_32px_-12px_oklch(0.42_0.18_285/0.15)] backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-md shadow-primary/25">
          <BookOpen className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-bold text-foreground">
            Materials for this topic
          </div>
          <div className="text-[10.5px] text-muted-foreground">
            {hasSelection
              ? "Loaded into the tutor — ask anything about it"
              : "Tap to open with the tutor rail attached"}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-1.5">
        {items.map((item) => {
          const meta = MATERIAL_TYPE_META[item.type];
          const isActive = activeItemId === item.id;
          const dimmed = hasSelection && !isActive;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpen(item)}
              aria-pressed={isActive}
              className={cn(
                "group flex items-start gap-2.5 rounded-2xl border p-2.5 text-left transition-all active:scale-[0.99]",
                isActive
                  ? "border-primary/40 bg-primary/10 shadow-sm shadow-primary/10 ring-1 ring-primary/30"
                  : "border-white/60 bg-background/60 hover:border-primary/40 hover:bg-primary/5",
                dimmed && "opacity-60",
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  meta.cls,
                )}
              >
                <meta.Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-semibold text-foreground">
                  {item.title}
                </div>
                <div className="truncate text-[10.5px] text-muted-foreground">
                  {meta.label}
                  {item.topicName ? ` · ${item.topicName}` : ""}
                  {item.durationMin ? ` · ${item.durationMin} min` : ""}
                </div>
              </div>
              {isActive ? (
                <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-primary-foreground">
                  <Check className="h-2.5 w-2.5" />
                  Loaded
                </span>
              ) : (
                <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground group-hover:text-primary">
                  Open
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}


export function PracticeLaunchCard({
  cfg,
  nudge,
  onRegenerate,
  onLaunch,
}: {
  cfg: AutoPracticeConfig;
  nudge?: boolean;
  onRegenerate: () => void;
  onLaunch: () => void;
}) {
  const navigate = useNavigate();

  const go = (autostart: boolean) => {
    onLaunch();
    navigate({
      to: "/academic/dashboard/$subjectId/custom-practice",
      params: { subjectId: cfg.subjectId },
      search: {
        btl: cfg.btlLevels[0],
        chapterId: cfg.chapterId,
        autostart,
        source: "tutor",
      },
    });
  };

  return (
    <div
      className={cn(
        "w-full max-w-[95%] rounded-[22px] border bg-card/70 p-4 shadow-[0_8px_32px_-12px_oklch(0.42_0.18_285/0.15)] backdrop-blur-md",
        nudge
          ? "border-primary/50 ring-2 ring-primary/20"
          : "border-white/70",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-md shadow-primary/25">
          <SlidersHorizontal className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-bold text-foreground">
            {nudge ? "Ready to check what stuck?" : "Custom practice — ready to launch"}
          </div>
          <div className="text-[10.5px] text-muted-foreground">
            AI-built from your context
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
        <MetaRow
          Icon={Target}
          label="Scope"
          value={cfg.topicName ?? cfg.chapterName ?? cfg.subjectName ?? "Subject"}
        />
        <MetaRow
          Icon={Layers}
          label="Bloom tier"
          value={cfg.btlLevels.join(", ")}
        />
        <MetaRow
          Icon={ListChecks}
          label="Questions"
          value={`${cfg.numQuestions} · ${cfg.difficulty === "Mixed-all" ? "Mixed" : cfg.difficulty}`}
        />
        <MetaRow Icon={BookOpen} label="Time" value={`${cfg.timeLimitMin} min`} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Button
          size="sm"
          className="h-8 gap-1.5 rounded-full bg-gradient-to-br from-primary to-primary-glow shadow-md shadow-primary/25"
          onClick={() => go(true)}
        >
          <Play className="h-3.5 w-3.5" />
          Launch practice
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-8 gap-1.5 rounded-full border-border/70 bg-background/60 backdrop-blur"
          onClick={() => go(false)}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Tune settings
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 gap-1.5 rounded-full text-muted-foreground"
          onClick={onRegenerate}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Regenerate
        </Button>
      </div>
    </div>
  );
}

function MetaRow({
  Icon,
  label,
  value,
}: {
  Icon: typeof Target;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-1.5 rounded-lg bg-background/70 px-2 py-1.5 backdrop-blur-sm">
      <Icon className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
      <div className="min-w-0">
        <div className="text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </div>
        <div className="truncate text-[11px] font-semibold text-foreground">
          {value}
        </div>
      </div>
    </div>
  );
}

/** Very lightweight markdown-ish rendering: **bold** and simple lists. */
export function renderMarkdownish(text: string) {
  return text.split("\n").map((line, i) => {
    const bolded = line.split(/(\*\*[^*]+\*\*)/g).map((seg, j) =>
      seg.startsWith("**") && seg.endsWith("**") ? (
        <strong key={j} className="font-semibold text-foreground">
          {seg.slice(2, -2)}
        </strong>
      ) : (
        <span key={j}>{seg}</span>
      ),
    );
    return (
      <div key={i} className={line.trim() === "" ? "h-2" : ""}>
        {bolded}
      </div>
    );
  });
}

/**
 * Suggestion chips row rendered under the transcript.
 * Handles the "Yes, got it / Still confused" pair when `awaitingConfirm`.
 */
export function FlowSuggestions({
  flow,
  onPick,
}: {
  flow: FlowState;
  onPick: (text: string) => void;
}) {
  if (flow.suggestions.length === 0 && !flow.awaitingConfirm) return null;
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {flow.awaitingConfirm && (
        <>
          <button
            onClick={() => onPick("Yes, got it")}
            className="rounded-full border border-[oklch(0.62_0.16_150)]/40 bg-[oklch(0.62_0.16_150)]/10 px-3 py-1.5 text-[11px] font-bold text-[oklch(0.42_0.16_150)] transition-colors hover:bg-[oklch(0.62_0.16_150)]/20"
          >
            ✓ Yes, got it
          </button>
          <button
            onClick={() => onPick("Still confused")}
            className="rounded-full border border-white/70 bg-card/70 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground backdrop-blur-md transition-colors hover:border-primary/40 hover:text-foreground"
          >
            Still confused
          </button>
        </>
      )}
      {flow.suggestions.map((s) => (
        <button
          key={s}
          onClick={() => onPick(s)}
          className="rounded-full border border-white/70 bg-card/70 px-3 py-1.5 text-[11px] font-medium text-foreground backdrop-blur-md transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          {s}
        </button>
      ))}
    </div>
  );
}

/**
 * The glass composer shell containing mode pills + textarea + send.
 * Shared by TutorDrawer and MaterialViewer's TutorRail.
 */
export function ComposerShell({
  mode,
  onModeChange,
  value,
  onChange,
  onSend,
  disabled,
  placeholder,
  inputRef,
  modes,
}: {
  mode: TutorMode;
  onModeChange: (m: TutorMode) => void;
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  disabled?: boolean;
  placeholder: string;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** Admin-configured modes (label/hint/order). Falls back to the built-ins. */
  modes?: { key: TutorMode; label: string; hint: string }[];
}) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const setRefs = (el: HTMLTextAreaElement | null) => {
    localRef.current = el;
    if (inputRef) {
      (inputRef as React.MutableRefObject<HTMLTextAreaElement | null>).current = el;
    }
  };

  const MIN_H = 64; // ~2 lines of text-sm leading-relaxed
  const MAX_H = 112; // ~4 lines
  const [overflowing, setOverflowing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState(value);
  const modeList = modes && modes.length ? modes : TUTOR_MODES;

  // Auto-grow the textarea between MIN_H and MAX_H.
  useLayoutEffect(() => {
    const ta = localRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    const next = Math.min(Math.max(ta.scrollHeight, MIN_H), MAX_H);
    ta.style.height = `${next}px`;
    setOverflowing(ta.scrollHeight > MAX_H + 1);
  }, [value]);

  // Sync dialog draft with parent value when opening.
  useEffect(() => {
    if (expanded) setDraft(value);
  }, [expanded, value]);

  const submitFromDialog = () => {
    onChange(draft);
    setExpanded(false);
    // Defer send until parent value has updated.
    setTimeout(() => onSend(), 0);
  };

  return (
    <div className="space-y-2.5">
      {/* Mode pills */}
      <div
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
        style={{ scrollbarWidth: "none" }}
      >
        {modeList.map((m) => {
          const active = mode === m.key;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                if (mode === m.key) return;
                onModeChange(m.key);
              }}
              className={cn(
                "flex-none rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all",
                active
                  ? "bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-md shadow-primary/25"
                  : "border border-white/70 bg-card/70 text-muted-foreground backdrop-blur-md hover:text-foreground",
              )}
              title={m.hint}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Textarea + actions (single row) */}
      <div className="flex items-end gap-1.5 overflow-hidden rounded-2xl border border-border bg-card px-2 py-2 shadow-sm transition-colors focus-within:border-primary/60 focus-within:ring-1 focus-within:ring-primary/20">
        <Textarea
          ref={setRefs}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
          placeholder={placeholder}
          className="flex-1 resize-none overflow-y-auto border-0 bg-transparent px-2 py-2 text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
          style={{ minHeight: MIN_H, maxHeight: MAX_H }}
          rows={2}
        />
        {overflowing && (
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setExpanded(true)}
            aria-label="Expand editor"
            title="Expand editor"
            className="h-9 w-9 shrink-0 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
        )}
        <Button
          size="icon"
          onClick={onSend}
          disabled={disabled}
          className="h-9 w-9 shrink-0 rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform hover:bg-primary/90 active:scale-95 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>

      {/* Expanded editor dialog */}
      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Compose message</DialogTitle>
          </DialogHeader>
          <Textarea
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            className="min-h-[240px] resize-none text-sm leading-relaxed"
          />
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setExpanded(false)}>
              Cancel
            </Button>
            <Button
              onClick={submitFromDialog}
              disabled={disabled || !draft.trim()}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Send className="mr-2 h-4 w-4" /> Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


export function placeholderForMode(mode: TutorMode, scopeName?: string) {
  return mode === "learn"
    ? `Reply to the tutor or ask about ${scopeName ?? "a topic"}…`
    : mode === "doubt"
      ? "Type your doubt in your own words…"
      : mode === "practice"
        ? "Answer the setup question or ask for a tweak…"
        : "Reply to the tutor to plan your session…";
}

export function SessionDivider({
  mode,
  at,
}: {
  mode?: TutorMode;
  at?: number;
}) {
  const label = TUTOR_MODES.find((m) => m.key === mode)?.label ?? "Session";
  const time = at
    ? new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : "";
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="h-px flex-1 bg-border/70" />
      <span className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
        New session · {label}
        {time ? ` · ${time}` : ""}
      </span>
      <span className="h-px flex-1 bg-border/70" />
    </div>
  );
}

export function SessionStarters({
  mode,
  hasSubject,
  scopeName,
  onPick,
  custom,
}: {
  mode: TutorMode;
  hasSubject: boolean;
  scopeName?: string;
  onPick: (t: string) => void;
  /** Admin-authored starter prompts; when present they replace the defaults. */
  custom?: string[];
}) {
  const topic = scopeName ?? "your subjects";
  const starters: Record<TutorMode, string[]> = {
    learn: hasSubject
      ? [
          `Give me the intuition behind ${topic}`,
          `What are the key building blocks of ${topic}?`,
          `Teach me ${topic} like I'm new to it`,
        ]
      : [
          `Help me pick where to study`,
          `Teach me my weakest topic`,
          `Give me a quick concept refresher`,
        ],
    doubt: hasSubject
      ? [
          `I'm confused about a step in ${topic}`,
          `Why does this formula work in ${topic}?`,
          `Where do students usually get ${topic} wrong?`,
        ]
      : [
          `I have a doubt — let me pick the subject`,
          `Help me debug my thinking`,
          `Common mistakes I should watch out for`,
        ],
    practice: hasSubject
      ? [
          `Build me a quick check on ${topic}`,
          `Focus on my weakest chapter`,
          `Apply-level test, 10 minutes`,
        ]
      : [
          `Focus on my weakest chapter`,
          `Build me an Apply-level check`,
          `10-minute mixed test`,
        ],
    walkthrough: hasSubject
      ? [
          `Walk me through ${topic} using the chapter resources`,
          `Plan me a 30-min session on ${topic}`,
          `What should I study first for ${topic}?`,
        ]
      : [
          `Plan me a 30-min study session`,
          `What should I study first today?`,
          `Walk me through my weakest chapter`,
        ],
  };
  return (
    <div className="space-y-3 pt-1">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border/70" />
        <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Try one of these
        </span>
        <span className="h-px flex-1 bg-border/70" />
      </div>
      <div className="space-y-2.5">
        {(custom && custom.length ? custom : starters[mode]).map((s, i) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="group flex w-full items-start gap-4 rounded-[22px] border border-white/70 bg-card/50 p-4 text-left backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-white hover:bg-card hover:shadow-xl hover:shadow-primary/5"
          >
            <span className="mt-0.5 text-[11px] font-bold text-primary/40 transition-colors group-hover:text-primary">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="flex-1 text-[13.5px] font-medium leading-relaxed text-foreground/80 group-hover:text-foreground">
              {s}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
