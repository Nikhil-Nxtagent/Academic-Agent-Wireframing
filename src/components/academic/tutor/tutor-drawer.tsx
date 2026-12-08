import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { askTutorLive } from "@/lib/tutor.functions";
import { useTutorConfig } from "@/data/academic-bridge";
import { enabledTutorModes } from "@/data/tutor-config";
import {
  ChevronDown,
  History,
  Info,
  MessageSquarePlus,
  PanelRightClose,
  RotateCcw,
  X,
} from "lucide-react";
import { TutorIcon } from "./tutor-icon";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { academicSubjects } from "@/components/academic/mock-data";
import { getAcademicSubjectDetail, type LearningItem } from "@/components/academic/subject-detail";
import {
  buildAutoPracticeConfig,
  describePracticeConfig,
  nextTutorReply,
  type TutorContext,
  type TutorMode,
  type TutorTurn,
} from "./mock-tutor";
import {
  ComposerShell,
  FlowSuggestions,
  MessageBubble,
  SessionStarters,
  placeholderForMode,
  type ChatMsg,
  type FlowState,
} from "./chat-parts";
import { HistoryPanel } from "./history-panel";
import {
  makeSessionTitle,
  newSessionId,
  scopeLabelOf,
  useTutorHistory,
  type TutorSession,
} from "./tutor-history";

type Props = {
  isOpen: boolean;
  onOpenChange: (v: boolean) => void;
  context: TutorContext;
  mode: TutorMode;
  onModeChange: (m: TutorMode) => void;
  initialPrompt?: string;
  autoSend?: boolean;
  onConsumedInitial?: () => void;
  onOpenMaterial?: (item: LearningItem) => void;
  /** "sheet" = right-side overlay (default), "docked" = inline column. */
  variant?: "sheet" | "docked";
  onCollapse?: () => void;
};

const ALL = "__all__";

let msgSeq = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now()}-${++msgSeq}`;

export function TutorDrawer({
  isOpen,
  onOpenChange,
  context,
  mode,
  onModeChange,
  initialPrompt,
  autoSend,
  onConsumedInitial,
  onOpenMaterial,
  variant = "sheet",
  onCollapse,
}: Props) {

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [pickedCtx, setPickedCtx] = useState<TutorContext>({});
  const [clearedSelection, setClearedSelection] = useState(false);
  const [clearedLevels, setClearedLevels] = useState<Set<"subject" | "chapter" | "topic">>(
    () => new Set(),
  );
  const [scopeOpen, setScopeOpen] = useState(false);
  const [flow, setFlow] = useState<FlowState>({ suggestions: [], awaitingConfirm: false });
  const [sessionHasUser, setSessionHasUser] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => newSessionId());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const practiceSeedRef = useRef(0);
  const modeHistoryRef = useRef<Map<TutorMode, TutorTurn[]>>(new Map());

  const { sessions, save, remove } = useTutorHistory();

  // Effective context = prop context overlaid with in-chat picks,
  // then with cleared levels stripped out.
  const effCtx: TutorContext = useMemo(() => {
    const merged: TutorContext = { ...context, ...pickedCtx };
    if (clearedLevels.has("subject")) {
      merged.subjectId = undefined;
      merged.subjectName = undefined;
      merged.chapterId = undefined;
      merged.chapterName = undefined;
      merged.topicId = undefined;
      merged.topicName = undefined;
    }
    if (clearedLevels.has("chapter")) {
      merged.chapterId = undefined;
      merged.chapterName = undefined;
      merged.topicId = undefined;
      merged.topicName = undefined;
    }
    if (clearedLevels.has("topic")) {
      merged.topicId = undefined;
      merged.topicName = undefined;
    }
    if (clearedSelection) {
      merged.selection = undefined;
    }
    return merged;
  }, [context, pickedCtx, clearedLevels, clearedSelection]);

  // Admin-configured tutor (Operations Admin -> AI Tutor).
  const tutorCfg = useTutorConfig(effCtx.subjectId);
  const composerModes = useMemo(
    () => enabledTutorModes(tutorCfg).map((m) => ({ key: m.key as TutorMode, label: m.label, hint: m.hint })),
    [tutorCfg],
  );
  // Keep the active mode valid when an admin disables one.
  useEffect(() => {
    if (!composerModes.some((m) => m.key === mode)) {
      onModeChange((composerModes[0]?.key ?? "learn") as TutorMode);
    }
  }, [composerModes, mode, onModeChange]);



  // Refs for save-on-close (avoid stale closure).
  const stateRef = useRef({ messages, mode, effCtx, sessionHasUser, activeSessionId });
  stateRef.current = { messages, mode, effCtx, sessionHasUser, activeSessionId };

  function persistIfNeeded() {
    const { messages: m, mode: md, effCtx: c, sessionHasUser: u, activeSessionId: id } = stateRef.current;
    if (!u || m.length === 0) return;
    const session: TutorSession = {
      id,
      title: makeSessionTitle(m, `${md} · ${scopeLabelOf(c) || "Untutored"}`),
      mode: md,
      scopeLabel: scopeLabelOf(c),
      ctx: c,
      messages: m,
      updatedAt: Date.now(),
    };
    save(session);
  }

  function resetToNewChat() {
    setMessages([]);
    setFlow({ suggestions: [], awaitingConfirm: false });
    setSessionHasUser(false);
    setInput("");
    setTyping(false);
    modeHistoryRef.current = new Map();
    setActiveSessionId(newSessionId());
  }

  // Save when drawer closes; when it opens, always start a clean session
  // (unless a session was explicitly loaded from history via selectSession).
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (wasOpenRef.current && !isOpen) {
      persistIfNeeded();
      // Reset local picks so next open reflects current route context.
      setPickedCtx({});
      setClearedLevels(new Set());
      resetToNewChat();
      setHistoryOpen(false);
    }
    if (!wasOpenRef.current && isOpen) {
      // If reopening with an empty session (typical case), keep it clean.
      // Do nothing here — messages already cleared on last close.
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  // Reset cleared levels when the underlying subject changes (new route context)
  useEffect(() => {
    setClearedLevels(new Set());
  }, [context.subjectId, context.chapterId, context.topicId]);

  // New selection (another highlight) re-shows the quoted chip.
  useEffect(() => {
    setClearedSelection(false);
  }, [context.selection]);

  // Prefill / autosend when opened with an initial prompt — also fires when a
  // new prompt arrives while the drawer is already open (e.g. docked tutor and
  // the student highlights another passage).
  const lastPromptRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen) {
      lastPromptRef.current = null;
      return;
    }
    if (initialPrompt && initialPrompt !== lastPromptRef.current) {
      lastPromptRef.current = initialPrompt;
      if (autoSend) {
        send(initialPrompt);
        onConsumedInitial?.();
      } else {
        setInput(initialPrompt);
        onConsumedInitial?.();
      }
    }
    setTimeout(() => inputRef.current?.focus(), 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialPrompt]);

  // Standard scroll-to-bottom on new messages.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setShowJump(false);
  }, [messages, typing]);

  function echoUser(text: string) {
    setMessages((m) => [
      ...m,
      { id: nextId("u"), role: "user", content: text },
    ]);
  }

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;
    echoUser(trimmed);
    setSessionHasUser(true);
    setInput("");

    if (!effCtx.subjectId) {
      setTimeout(() => {
        setMessages((m) => [
          ...m,
          {
            id: nextId("a"),
            role: "assistant",
            content:
              "Pick a subject from the Scope selector above and I'll take it from there.",
          },
        ]);
      }, 250);
      return;
    }

    const history = [
      ...(modeHistoryRef.current.get(mode) ?? []),
      { role: "user" as const, content: trimmed },
    ];
    modeHistoryRef.current.set(mode, history);

    setTyping(true);
    if (mode === "practice") {
      // Practice authoring stays fully local so practice-set generation is instant.
      practiceSeedRef.current += 1;
      window.setTimeout(
        () => {
          const reply = nextTutorReply({
            mode,
            ctx: effCtx,
            history,
            userInput: trimmed,
            seed: practiceSeedRef.current,
          });
          setMessages((m) => [
            ...m,
            {
              id: nextId("a"),
              role: "assistant",
              content: reply.content,
              practice: reply.practice,
              materials: reply.materials,
            },
          ]);
          modeHistoryRef.current.set(mode, [
            ...history,
            { role: "assistant", content: reply.content },
          ]);
          setFlow({
            suggestions: reply.suggestions,
            awaitingConfirm: reply.awaitingConfirm ?? false,
          });
          setTyping(false);
          setTimeout(() => inputRef.current?.focus(), 30);
        },
        500 + Math.random() * 500,
      );
      return;
    }

    // Live tutor: answers stream from the AI service, grounded in the lesson.
    void replyLive(trimmed, history);
  }

  /** Ask the live tutor; reveal the reply word by word. Falls back to the
   *  built-in assistant if the service is unreachable. */
  async function replyLive(
    trimmed: string,
    history: { role: "user" | "assistant"; content: string }[],
  ) {
    const finish = (text: string) => {
      modeHistoryRef.current.set(mode, [
        ...history,
        { role: "assistant", content: text },
      ]);
      setTyping(false);
      setTimeout(() => inputRef.current?.focus(), 30);
    };

    let liveText: string | null = null;
    try {
      const res = await askTutorLive({
        data: {
          mode,
          userInput: trimmed,
          history: history.slice(-12),
          context: {
            subjectName: effCtx.subjectName,
            chapterName: effCtx.chapterName,
            topicName: effCtx.topicName,
            selection: effCtx.selection,
            sectionTitle: effCtx.sectionTitle,
            lessonTitle: effCtx.lessonTitle,
            lessonText: effCtx.lessonText,
            activityTitle: effCtx.activityTitle,
            activityState: effCtx.activityState,
            materialTitle: effCtx.materialTitle,
            materialType: effCtx.materialType,
          },
        },
      });
      liveText = res.text;
    } catch {
      liveText = null;
    }

    if (liveText === null) {
      // Built-in assistant fallback — keeps the conversation going offline.
      const reply = nextTutorReply({
        mode,
        ctx: effCtx,
        history,
        userInput: trimmed,
        seed: practiceSeedRef.current,
      });
      setMessages((m) => [
        ...m,
        { id: nextId("a"), role: "assistant", content: reply.content },
      ]);
      setFlow({
        suggestions: reply.suggestions,
        awaitingConfirm: reply.awaitingConfirm ?? false,
      });
      finish(reply.content);
      return;
    }

    // Progressive reveal for a live-chat feel.
    const id = nextId("a");
    setMessages((m) => [...m, { id, role: "assistant", content: "" }]);
    const words = liveText.split(/(?<=\s)/);
    let i = 0;
    const step = () => {
      i = Math.min(words.length, i + 3);
      const partial = words.slice(0, i).join("");
      setMessages((m) =>
        m.map((msg) => (msg.id === id ? { ...msg, content: partial } : msg)),
      );
      if (i < words.length) {
        window.setTimeout(step, 24);
      } else {
        setFlow({ suggestions: [], awaitingConfirm: false });
        finish(liveText!);
      }
    };
    window.setTimeout(step, 60);
  }

  function regeneratePractice() {
    practiceSeedRef.current += 1;
    const cfg = buildAutoPracticeConfig(effCtx, practiceSeedRef.current);
    if (!cfg) return;
    setMessages((m) => [
      ...m,
      {
        id: nextId("a"),
        role: "assistant",
        content: `Regenerated:\n\n${describePracticeConfig(cfg)}`,
        practice: cfg,
      },
    ]);
  }

  function handleNewChat() {
    persistIfNeeded();
    resetToNewChat();
    setHistoryOpen(false);
    setTimeout(() => inputRef.current?.focus(), 30);
  }

  function handleSelectSession(s: TutorSession) {
    // Save current before switching.
    if (s.id !== activeSessionId) persistIfNeeded();
    setMessages(s.messages);
    setFlow({ suggestions: [], awaitingConfirm: false });
    setSessionHasUser(true);
    setActiveSessionId(s.id);
    setPickedCtx(s.ctx);
    setClearedLevels(new Set());
    onModeChange(s.mode);
    setHistoryOpen(false);
    setTimeout(() => inputRef.current?.focus(), 30);
  }

  // ─── Scope selector handlers ───────────────────────────────────────
  const subjectDetail = effCtx.subjectId
    ? getAcademicSubjectDetail(effCtx.subjectId)
    : undefined;
  const chapters = subjectDetail?.chapters ?? [];
  const currentChapter = chapters.find((c) => c.id === effCtx.chapterId);
  const topics = currentChapter?.topics ?? [];

  function chooseSubject(value: string) {
    if (value === ALL) {
      setPickedCtx({});
      setClearedLevels(new Set(["subject", "chapter", "topic"]));
      return;
    }
    const s = academicSubjects.find((x) => x.id === value);
    if (!s) return;
    setPickedCtx({
      subjectId: s.id,
      subjectName: s.name,
      chapterId: undefined,
      chapterName: undefined,
      topicId: undefined,
      topicName: undefined,
    });
    setClearedLevels(new Set());
  }

  function chooseChapter(value: string) {
    if (value === ALL) {
      setPickedCtx((c) => ({
        ...c,
        chapterId: undefined,
        chapterName: undefined,
        topicId: undefined,
        topicName: undefined,
      }));
      setClearedLevels((s) => {
        const next = new Set(s);
        next.add("chapter");
        next.add("topic");
        return next;
      });
      return;
    }
    const ch = chapters.find((c) => c.id === value);
    if (!ch) return;
    setPickedCtx((c) => ({
      ...c,
      chapterId: ch.id,
      chapterName: ch.name,
      topicId: undefined,
      topicName: undefined,
    }));
    setClearedLevels((s) => {
      const next = new Set(s);
      next.delete("chapter");
      next.add("topic");
      return next;
    });
  }

  function chooseTopic(value: string) {
    if (value === ALL) {
      setPickedCtx((c) => ({ ...c, topicId: undefined, topicName: undefined }));
      setClearedLevels((s) => {
        const next = new Set(s);
        next.add("topic");
        return next;
      });
      return;
    }
    const t = topics.find((x) => x.id === value);
    if (!t) return;
    setPickedCtx((c) => ({ ...c, topicId: t.id, topicName: t.name }));
    setClearedLevels((s) => {
      const next = new Set(s);
      next.delete("topic");
      return next;
    });
  }

  function resetToPageContext() {
    setPickedCtx({});
    setClearedLevels(new Set());
  }

  const scopeLabel = [effCtx.subjectName, effCtx.chapterName, effCtx.topicName]
    .filter(Boolean)
    .join(" › ");

  const docked = variant === "docked";

  const body = (
    <>
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-[oklch(0.72_0.16_320)]/15 blur-3xl" />

        {/* Header */}
        <div className="relative space-y-0 border-b border-white/60 bg-white/40 px-6 pb-4 pt-6 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <TutorIcon className="h-14 w-14 drop-shadow-sm" />
            <div className="flex min-w-0 flex-col">
              <span className="text-[17px] font-bold leading-none tracking-tight text-foreground">
                {tutorCfg.displayName}
              </span>
              <span className="mt-1.5 inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.15em] text-[oklch(0.55_0.15_150)]">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[oklch(0.62_0.16_150)] opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[oklch(0.62_0.16_150)]" />
                </span>
                {tutorCfg.tagline}
              </span>
            </div>
            <div className="ml-auto flex items-center gap-1">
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
                  <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                    {sessions.length > 99 ? "99+" : sessions.length}
                  </span>
                )}
              </Button>
              {docked && onCollapse && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9 rounded-xl hover:bg-white/60"
                  onClick={onCollapse}
                  aria-label="Minimise tutor"
                  title="Minimise tutor"
                >
                  <PanelRightClose className="h-4 w-4" />
                </Button>
              )}
              <Button
                size="icon"
                variant="ghost"
                className="h-9 w-9 rounded-xl hover:bg-white/60"
                onClick={() => onOpenChange(false)}
                aria-label="Close"
                title="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>



        {/* Scope selector row */}
        <div className="relative border-b border-white/60 bg-white/30 px-6 py-3 backdrop-blur-xl">
          <Popover open={scopeOpen} onOpenChange={setScopeOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="group flex w-full items-center justify-between gap-2 rounded-2xl border border-white/70 bg-white/60 px-3.5 py-2 shadow-sm backdrop-blur-md transition-all hover:border-primary/40 hover:bg-white/80 hover:shadow-md"
                title={scopeLabel || "All subjects"}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    Scope
                  </span>
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      effCtx.subjectId
                        ? "animate-pulse bg-primary shadow-[0_0_8px_oklch(0.55_0.19_285)]"
                        : "bg-muted-foreground/40",
                    )}
                  />
                  <span className="truncate text-[13px] font-semibold text-foreground">
                    {scopeLabel || "All subjects"}
                  </span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[320px] rounded-2xl border-white/70 bg-white/90 p-3 shadow-xl backdrop-blur-xl">
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Subject
                  </label>
                  <Select
                    value={effCtx.subjectId ?? ALL}
                    onValueChange={chooseSubject}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>All subjects</SelectItem>
                      {academicSubjects.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          <span>{s.name}</span>
                          <span className="ml-1.5 text-muted-foreground">
                            {s.code}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Chapter
                  </label>
                  <Select
                    value={effCtx.chapterId ?? ALL}
                    onValueChange={chooseChapter}
                    disabled={!effCtx.subjectId}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Whole subject" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>Whole subject</SelectItem>
                      {chapters.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Topic
                  </label>
                  <Select
                    value={effCtx.topicId ?? ALL}
                    onValueChange={chooseTopic}
                    disabled={!effCtx.chapterId}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Whole chapter" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>Whole chapter</SelectItem>
                      {topics.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between border-t border-border/60 pt-2">
                  <button
                    type="button"
                    onClick={resetToPageContext}
                    className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset to page
                  </button>
                  <Button
                    size="sm"
                    className="h-7 rounded-full bg-gradient-to-br from-primary to-primary-glow text-xs shadow-md shadow-primary/25"
                    onClick={() => setScopeOpen(false)}
                  >
                    Done
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>


        {/* Transcript */}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={listRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              const distFromBottom =
                el.scrollHeight - el.scrollTop - el.clientHeight;
              setShowJump(distFromBottom > 120);
            }}
            className="flex-1 overflow-y-auto"
          >
            <div className="flex min-h-full flex-col gap-4 px-6 py-4">
              {messages.map((m) => (
                <div key={m.id}>
                  <MessageBubble
                    msg={m}
                    onRegenerate={() => send("Regenerate with a different tier")}
                    onLaunch={() => onOpenChange(false)}
                    onOpenMaterial={(item) => {
                      setMessages((prev) => {
                        const next = prev.map((x) =>
                          x.id === m.id ? { ...x, activeMaterialId: item.id } : x,
                        );
                        next.push({
                          id: nextId("a"),
                          role: "assistant",
                          content: `**Loaded ${item.title}** — I've got this open alongside our chat. Ask me to summarize it, explain a specific part, or quiz you on the key ideas.`,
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
                      onOpenMaterial?.(item);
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
                  hasSubject={Boolean(effCtx.subjectId)}
                  scopeName={
                    effCtx.topicName ?? effCtx.chapterName ?? effCtx.subjectName
                  }
                  onPick={(t) => send(t)}
                />
              )}
            </div>
          </div>

          {showJump && (
            <button
              type="button"
              onClick={() => {
                const el = listRef.current;
                if (el) el.scrollTop = el.scrollHeight;
                setShowJump(false);
              }}
              className="pointer-events-auto absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full border border-white/70 bg-white/80 px-3.5 py-1.5 text-[11px] font-bold text-foreground shadow-lg backdrop-blur-xl transition-all hover:border-primary/40 hover:text-primary"
            >
              Jump to latest ↓
            </button>
          )}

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
        </div>

        {/* Composer with inline mode selector */}
        <div className="relative border-t border-white/60 bg-white/40 px-6 py-4 backdrop-blur-xl">
          {effCtx.selection && (
            <div className="mb-2.5 flex items-start gap-2 rounded-lg border border-primary/25 bg-primary/[0.06] px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[11px] italic text-foreground/80">
                “{effCtx.selection}”
              </span>
              <button
                type="button"
                onClick={() => setClearedSelection(true)}
                aria-label="Remove quoted text"
                className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
          <ComposerShell
            modes={composerModes}
            mode={mode}
            onModeChange={onModeChange}
            value={input}
            onChange={setInput}
            onSend={() => send(input)}
            disabled={!input.trim() || typing}
            placeholder={placeholderForMode(
              mode,
              effCtx.topicName ?? effCtx.chapterName ?? effCtx.subjectName,
            )}
            inputRef={inputRef}
          />
          <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
            <Info className="h-3 w-3" />
            Answers are generated by AI and grounded in your course content — verify critical facts.
          </p>
        </div>
    </>
  );

  if (docked) {
    if (!isOpen) return null;
    return (
      <div className="relative flex h-full w-full flex-col overflow-clip bg-gradient-to-b from-[oklch(0.985_0.005_285)] via-background to-[oklch(0.97_0.015_285)]">
        {body}
      </div>
    );
  }

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-hidden border-l-0 bg-gradient-to-b from-[oklch(0.985_0.005_285)] via-background to-[oklch(0.97_0.015_285)] p-0 shadow-2xl shadow-primary/10 sm:max-w-lg [&>button]:hidden"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{tutorCfg.displayName}</SheetTitle>
        </SheetHeader>
        {body}
      </SheetContent>
    </Sheet>
  );

}

