import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTutorConfig } from "@/data/academic-bridge";
import { enabledTutorModes } from "@/data/tutor-config";
import { History, Info, MessageSquarePlus, X } from "lucide-react";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { Button } from "@/components/ui/button";
import type { LearningItem } from "@/components/academic/subject-detail";
import {
  nextTutorReply,
  type TutorContext,
  type TutorMode,
  type TutorTurn,
} from "@/components/academic/tutor/mock-tutor";
import {
  ComposerShell,
  FlowSuggestions,
  MessageBubble,
  SessionStarters,
  placeholderForMode,
  type ChatMsg,
  type FlowState,
} from "@/components/academic/tutor/chat-parts";
import { HistoryPanel } from "@/components/academic/tutor/history-panel";
import {
  makeSessionTitle,
  newSessionId,
  scopeLabelOf,
  useTutorHistory,
  type TutorSession,
} from "@/components/academic/tutor/tutor-history";
import { formatTime } from "./format";

/* ---------- Tutor rail (mini chat) ---------- */

let railMsgSeq = 0;
const nextRailId = (p: string) => `${p}-${Date.now()}-${++railMsgSeq}`;

export function TutorRail({
  ctx,
  onClearSelection,
  onClearTimestamp,
  onClearRegion,
  onPickMaterial,
  injectPrompt,
}: {
  ctx: TutorContext;
  onClearSelection: () => void;
  onClearTimestamp: () => void;
  onClearRegion?: () => void;
  onPickMaterial?: (item: LearningItem) => void;
  /** Bump `nonce` to auto-send `text` into the chat. */
  injectPrompt?: { text: string; nonce: number };
}) {
  const [mode, setMode] = useState<TutorMode>("learn");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [flow, setFlow] = useState<FlowState>({
    suggestions: [],
    awaitingConfirm: false,
  });
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [sessionHasUser, setSessionHasUser] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => newSessionId());
  const [historyOpen, setHistoryOpen] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const historyRef = useRef<TutorTurn[]>([]);
  const seedRef = useRef<number>(Math.floor(Math.random() * 1000));

  const { sessions, save, remove } = useTutorHistory();

  const tutorCfg = useTutorConfig(ctx.subjectId);
  const composerModes = enabledTutorModes(tutorCfg).map((m) => ({
    key: m.key as TutorMode,
    label: m.label,
    hint: m.hint,
  }));
  const stateRef = useRef({ messages, mode, ctx, sessionHasUser, activeSessionId });
  stateRef.current = { messages, mode, ctx, sessionHasUser, activeSessionId };

  function persistIfNeeded() {
    const { messages: m, mode: md, ctx: c, sessionHasUser: u, activeSessionId: id } = stateRef.current;
    if (!u || m.length === 0) return;
    const session: TutorSession = {
      id,
      title: makeSessionTitle(m, `${md} · ${scopeLabelOf(c) || c.materialTitle || "Untutored"}`),
      mode: md,
      scopeLabel: scopeLabelOf(c) || c.materialTitle || "",
      ctx: c,
      messages: m,
      updatedAt: Date.now(),
    };
    save(session);
  }

  // Save on unmount (rail closes when the material viewer closes).
  useEffect(() => {
    return () => {
      persistIfNeeded();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When material changes, save the previous conversation and start fresh.
  const prevMaterialRef = useRef(ctx.materialId);
  useEffect(() => {
    if (prevMaterialRef.current !== ctx.materialId) {
      persistIfNeeded();
      resetToNewChat();
      prevMaterialRef.current = ctx.materialId;
    }
    setTimeout(() => inputRef.current?.focus(), 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.materialId]);

  const injectRef = useRef(0);
  useEffect(() => {
    if (!injectPrompt || injectPrompt.nonce === injectRef.current) return;
    injectRef.current = injectPrompt.nonce;
    send(injectPrompt.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [injectPrompt?.nonce]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, typing]);

  function resetToNewChat() {
    setMessages([]);
    setFlow({ suggestions: [], awaitingConfirm: false });
    setSessionHasUser(false);
    setInput("");
    setTyping(false);
    historyRef.current = [];
    setActiveSessionId(newSessionId());
  }

  function handleNewChat() {
    persistIfNeeded();
    resetToNewChat();
    setHistoryOpen(false);
    setTimeout(() => inputRef.current?.focus(), 30);
  }

  function handleSelectSession(s: TutorSession) {
    if (s.id !== activeSessionId) persistIfNeeded();
    setMessages(s.messages);
    setFlow({ suggestions: [], awaitingConfirm: false });
    setSessionHasUser(true);
    setActiveSessionId(s.id);
    setMode(s.mode);
    historyRef.current = [];
    setHistoryOpen(false);
    setTimeout(() => inputRef.current?.focus(), 30);
  }

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;
    setMessages((m) => [
      ...m,
      { id: nextRailId("u"), role: "user", content: trimmed },
    ]);
    setSessionHasUser(true);
    setInput("");

    const history = [
      ...historyRef.current,
      { role: "user" as const, content: trimmed },
    ];
    historyRef.current = history;
    setTyping(true);
    if (mode === "practice") seedRef.current += 1;
    window.setTimeout(
      () => {
        const reply = nextTutorReply({
          mode,
          ctx,
          history,
          userInput: trimmed,
          seed: seedRef.current,
        });
        setMessages((m) => [
          ...m,
          {
            id: nextRailId("a"),
            role: "assistant",
            content: reply.content,
            practice: reply.practice,
            materials: reply.materials,
          },
        ]);
        historyRef.current = [
          ...history,
          { role: "assistant", content: reply.content },
        ];
        setFlow({
          suggestions: reply.suggestions,
          awaitingConfirm: reply.awaitingConfirm ?? false,
        });
        setTyping(false);
        onClearSelection();
        setTimeout(() => inputRef.current?.focus(), 30);
      },
      500 + Math.random() * 400,
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[oklch(0.985_0.005_285)] via-background to-[oklch(0.97_0.015_285)]">
      {/* Decorative blobs */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-16 h-72 w-72 rounded-full bg-[oklch(0.72_0.16_320)]/10 blur-3xl" />

      {/* Header */}
      <div className="relative border-b border-white/60 bg-white/40 px-4 py-3 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <TutorIcon className="h-11 w-11" />

          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-bold tracking-tight text-foreground">{tutorCfg.displayName}</div>
            <div className="truncate text-[10.5px] font-medium text-muted-foreground">
              {ctx.materialTitle}
            </div>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="h-9 w-9 rounded-xl hover:bg-white/60"
            onClick={handleNewChat}
            aria-label="New chat"
            title="New chat"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="relative h-9 w-9 rounded-xl hover:bg-white/60"
            onClick={() => setHistoryOpen(true)}
            aria-label="Chat history"
            title="Chat history"
          >
            <History className="h-4 w-4" />
            {sessions.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-glow px-1 text-[9px] font-bold text-primary-foreground shadow-md shadow-primary/30">
                {sessions.length > 99 ? "99+" : sessions.length}
              </span>
            )}
          </Button>
        </div>
      </div>


      {/* Context chips */}
      {(ctx.selection || typeof ctx.timestamp === "number" || ctx.region) && (
        <div className="space-y-1.5 border-b border-border/60 bg-primary/5 px-4 py-2.5">
          {ctx.selection && (
            <div className="flex items-start gap-2 rounded-md border border-primary/30 bg-background px-2.5 py-1.5">
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                Quote
              </div>
              <div className="line-clamp-3 flex-1 text-[11.5px] italic text-foreground">
                "{ctx.selection}"
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Clear quote"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {typeof ctx.timestamp === "number" && (
            <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-background px-2.5 py-1.5 text-[11.5px] text-foreground">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                @ {formatTime(ctx.timestamp)}
              </span>
              <span className="flex-1 text-muted-foreground">Timestamp attached</span>
              <button
                type="button"
                onClick={onClearTimestamp}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Clear timestamp"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {ctx.region && (
            <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-background px-2.5 py-1.5 text-[11.5px] text-foreground">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                Region
              </span>
              <span className="flex-1 text-muted-foreground">{ctx.region}</span>
              {onClearRegion && (
                <button
                  type="button"
                  onClick={onClearRegion}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label="Clear region"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Transcript */}
      <div ref={listRef} className="flex-1 overflow-y-auto">
        <div className="flex min-h-full flex-col gap-3 px-4 py-4">
          {messages.map((m) => (
            <div key={m.id}>
              <MessageBubble
                msg={m}
                onRegenerate={() => send("Regenerate with a different tier")}
                onLaunch={() => {
                  /* rail stays open; navigation handled inside card */
                }}
                onOpenMaterial={(item) => {
                  setMessages((prev) => {
                    const next = prev.map((x) =>
                      x.id === m.id ? { ...x, activeMaterialId: item.id } : x,
                    );
                    next.push({
                      id: nextRailId("a"),
                      role: "assistant",
                      content: `**Loaded ${item.title}** — swapping the preview now. Ask me to summarize it, explain a specific part, or quiz you on the key ideas.`,
                      attachedMaterial: item,
                    });
                    return next;
                  });
                  setFlow({
                    suggestions: [
                      `Summarize ${item.title}`,
                      "Explain the key concepts",
                      "Quiz me on this",
                    ],
                    awaitingConfirm: false,
                  });
                  onPickMaterial?.(item);
                }}
              />
            </div>
          ))}

          {typing && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
              <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
              <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
              <span className="ml-1">Tutor is thinking…</span>
            </div>
          )}

          <div className="flex-1" />

          {!typing && sessionHasUser && (
            <FlowSuggestions flow={flow} onPick={(t) => send(t)} />
          )}
          {!typing && !sessionHasUser && (
            <SessionStarters
              custom={tutorCfg.starterPrompts}
              mode={mode}
              hasSubject={Boolean(ctx.subjectId)}
              scopeName={ctx.topicName ?? ctx.chapterName ?? ctx.materialTitle}
              onPick={(t) => send(t)}
            />
          )}
        </div>
      </div>

      {historyOpen && (
        <HistoryPanel
          sessions={sessions}
          activeSessionId={activeSessionId}
          onClose={() => setHistoryOpen(false)}
          onNewChat={handleNewChat}
          onSelect={handleSelectSession}
          onDelete={remove}
        />
      )}

      {/* Composer with inline mode selector */}
      <div className="relative border-t border-white/60 bg-white/40 px-3 py-3 backdrop-blur-xl">
        <ComposerShell
          modes={composerModes}
          mode={mode}
          onModeChange={setMode}
          value={input}
          onChange={setInput}
          onSend={() => send(input)}
          disabled={!input.trim() || typing}
          placeholder={placeholderForMode(
            mode,
            ctx.topicName ?? ctx.chapterName ?? ctx.materialTitle,
          )}
          inputRef={inputRef}
        />
        <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
          <Info className="h-3 w-3" />
          AI-generated responses. Verify critical facts.
        </p>
      </div>

    </div>
  );
}


