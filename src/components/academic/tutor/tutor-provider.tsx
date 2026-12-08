import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { TutorDrawer } from "./tutor-drawer";
import { MaterialViewer } from "@/components/academic/study/material-viewer";
import type { LearningItem } from "@/components/academic/subject-detail";
import type { TutorContext as Ctx, TutorMode } from "./mock-tutor";

type OpenOptions = {
  context?: Ctx;
  mode?: TutorMode;
  initialPrompt?: string;
  autoSend?: boolean;
};

export type PendingNudge = {
  reason: "practice-enough" | "learning-enough";
  context: Ctx;
};

type TutorContextValue = {
  open: (opts?: OpenOptions) => void;
  close: () => void;
  setDefaultContext: (ctx: Ctx) => void;
  defaultContext: Ctx;
  practiceSignal: (ctx: Ctx, meta?: { correct?: boolean }) => void;
  learningSignal: (ctx: Ctx) => void;
  pendingNudge: PendingNudge | null;
  /** Register an element (inside focus mode) to host the tutor as a docked column. */
  registerDock: (el: HTMLElement | null) => void;
  docked: boolean;
  dockCollapsed: boolean;
  setDockCollapsed: (v: boolean) => void;
  isOpen: boolean;
  consumeNudge: () => void;
  dismissNudge: () => void;
};

const TutorCtx = createContext<TutorContextValue | null>(null);

export function useTutor() {
  const v = useContext(TutorCtx);
  if (!v) throw new Error("useTutor must be used inside <TutorProvider>");
  return v;
}

/** Same as useTutor(), but returns null instead of throwing when no provider is mounted. */
export function useTutorOptional() {
  return useContext(TutorCtx);
}


// Thresholds
const PRACTICE_THRESHOLD = 3;
const LEARNING_THRESHOLD = 2;
const NUDGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

type SignalRecord = { count: number; lastAt: number; nudgedAt: number };

function readSignal(key: string): SignalRecord {
  if (typeof window === "undefined") return { count: 0, lastAt: 0, nudgedAt: 0 };
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { count: 0, lastAt: 0, nudgedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<SignalRecord>;
    return {
      count: parsed.count ?? 0,
      lastAt: parsed.lastAt ?? 0,
      nudgedAt: parsed.nudgedAt ?? 0,
    };
  } catch {
    return { count: 0, lastAt: 0, nudgedAt: 0 };
  }
}

function writeSignal(key: string, rec: SignalRecord) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(rec));
  } catch {
    /* noop */
  }
}

function signalKey(kind: "practice" | "learn", ctx: Ctx) {
  const subj = ctx.subjectId ?? "any";
  const topic = ctx.topicId ?? ctx.chapterId ?? "subject";
  return `tutor:${kind}-signal:${subj}:${topic}`;
}

export function TutorProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [ctx, setCtx] = useState<Ctx>({});
  const [mode, setMode] = useState<TutorMode>("learn");
  const [initialPrompt, setInitialPrompt] = useState<string | undefined>(undefined);
  const [autoSend, setAutoSend] = useState(false);
  const [pendingNudge, setPendingNudge] = useState<PendingNudge | null>(null);
  const [defaultContext, setDefaultContextState] = useState<Ctx>({});
  const [material, setMaterial] = useState<LearningItem | null>(null);
  const [dockEl, setDockEl] = useState<HTMLElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const defaultCtxRef = useRef<Ctx>({});

  const open = useCallback((opts?: OpenOptions) => {
    const merged: Ctx = { ...defaultCtxRef.current, ...(opts?.context ?? {}) };
    setCtx(merged);
    if (opts?.mode) setMode(opts.mode);
    setInitialPrompt(opts?.initialPrompt);
    setAutoSend(Boolean(opts?.autoSend));
    setDockCollapsed(false);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => setIsOpen(false), []);

  const registerDock = useCallback((el: HTMLElement | null) => {
    setDockEl(el);
    if (!el) setDockCollapsed(false);
  }, []);

  const setDefaultContext = useCallback((c: Ctx) => {
    defaultCtxRef.current = c;
    setDefaultContextState(c);
  }, []);


  const maybeNudge = useCallback(
    (
      kind: "practice" | "learn",
      threshold: number,
      reason: PendingNudge["reason"],
      c: Ctx,
    ) => {
      const key = signalKey(kind, c);
      const rec = readSignal(key);
      const now = Date.now();
      const next: SignalRecord = { ...rec, count: rec.count + 1, lastAt: now };
      writeSignal(key, next);
      if (
        next.count >= threshold &&
        now - rec.nudgedAt > NUDGE_COOLDOWN_MS
      ) {
        writeSignal(key, { ...next, nudgedAt: now });
        setPendingNudge({ reason, context: c });
      }
    },
    [],
  );

  const practiceSignal = useCallback(
    (c: Ctx) => {
      if (!c.subjectId) return;
      maybeNudge("practice", PRACTICE_THRESHOLD, "practice-enough", c);
    },
    [maybeNudge],
  );

  const learningSignal = useCallback(
    (c: Ctx) => {
      if (!c.subjectId) return;
      maybeNudge("learn", LEARNING_THRESHOLD, "learning-enough", c);
    },
    [maybeNudge],
  );

  const consumeNudge = useCallback(() => {
    setPendingNudge((n) => {
      if (n) {
        open({ mode: "practice", context: n.context });
      }
      return null;
    });
  }, [open]);

  const dismissNudge = useCallback(() => setPendingNudge(null), []);

  // If drawer is open in the same topic when a nudge fires, auto-consume so
  // the launch card appears inline.
  useEffect(() => {
    if (!pendingNudge || !isOpen) return;
    const sameTopic =
      pendingNudge.context.topicId &&
      pendingNudge.context.topicId === ctx.topicId;
    if (sameTopic) {
      setMode("practice");
      setCtx({ ...ctx, ...pendingNudge.context });
      setPendingNudge(null);
    }
  }, [pendingNudge, isOpen, ctx]);

  const value = useMemo<TutorContextValue>(
    () => ({
      open,
      close,
      setDefaultContext,
      defaultContext,
      practiceSignal,
      learningSignal,
      pendingNudge,
      consumeNudge,
      dismissNudge,
      registerDock,
      docked: Boolean(dockEl),
      dockCollapsed,
      setDockCollapsed,
      isOpen,
    }),
    [
      registerDock,
      dockEl,
      dockCollapsed,
      isOpen,
      open,
      close,
      setDefaultContext,
      defaultContext,
      practiceSignal,
      learningSignal,
      pendingNudge,
      consumeNudge,
      dismissNudge,
    ],
  );


  const subjectId = ctx.subjectId;
  const subjectName = ctx.subjectName ?? "";

  return (
    <TutorCtx.Provider value={value}>
      {children}
      {dockEl && isOpen ? (
        createPortal(
          <div className={dockCollapsed ? "hidden" : "h-full w-full"}>
            <TutorDrawer
              variant="docked"
              onCollapse={() => setDockCollapsed(true)}
              isOpen={isOpen}
              onOpenChange={setIsOpen}
              context={ctx}
              mode={mode}
              onModeChange={setMode}
              initialPrompt={initialPrompt}
              autoSend={autoSend}
              onConsumedInitial={() => {
                setInitialPrompt(undefined);
                setAutoSend(false);
              }}
              onOpenMaterial={(item) => {
                setIsOpen(false);
                setMaterial(item);
              }}
            />
          </div>,
          dockEl,
        )
      ) : (

      <TutorDrawer
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        context={ctx}
        mode={mode}
        onModeChange={setMode}
        initialPrompt={initialPrompt}
        autoSend={autoSend}
        onConsumedInitial={() => {
          setInitialPrompt(undefined);
          setAutoSend(false);
        }}
        onOpenMaterial={(item) => {
          setIsOpen(false);
          setMaterial(item);
        }}
      />
      )}
      {material && subjectId && (
        <MaterialViewer
          item={material}
          subjectId={subjectId}
          subjectName={subjectName}
          topicName={ctx.topicName}
          autoOpenTutor
          onClose={() => setMaterial(null)}
          onPickMaterial={(item) => setMaterial(item)}

        />
      )}
    </TutorCtx.Provider>
  );
}
