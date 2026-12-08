import { useEffect, useState } from "react";
import type { TutorContext, TutorMode } from "./mock-tutor";
import type { ChatMsg } from "./chat-parts";

const STORAGE_KEY = "tutor:history:v1";
const MAX_SESSIONS = 50;

export type TutorSession = {
  id: string;
  title: string;
  mode: TutorMode;
  scopeLabel: string;
  ctx: TutorContext;
  messages: ChatMsg[];
  updatedAt: number;
};

type Listener = (sessions: TutorSession[]) => void;
const listeners = new Set<Listener>();
let cache: TutorSession[] | null = null;

function read(): TutorSession[] {
  if (cache) return cache;
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cache = raw ? (JSON.parse(raw) as TutorSession[]) : [];
  } catch {
    cache = [];
  }
  return cache!;
}

function write(next: TutorSession[]) {
  cache = next.slice(0, MAX_SESSIONS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
    } catch {
      /* noop */
    }
  }
  listeners.forEach((l) => l(cache!));
}

export function loadHistory(): TutorSession[] {
  return read();
}

export function saveSession(session: TutorSession) {
  const existing = read().filter((s) => s.id !== session.id);
  write([session, ...existing]);
}

export function deleteSession(id: string) {
  write(read().filter((s) => s.id !== id));
}

export function clearHistory() {
  write([]);
}

export function useTutorHistory() {
  const [sessions, setSessions] = useState<TutorSession[]>(() => read());
  useEffect(() => {
    const l: Listener = (s) => setSessions([...s]);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return { sessions, save: saveSession, remove: deleteSession };
}

export function makeSessionTitle(messages: ChatMsg[], fallback: string): string {
  const firstUser = messages.find((m) => m.role === "user" && m.kind !== "divider");
  if (firstUser) {
    const txt = firstUser.content.replace(/\s+/g, " ").trim();
    return txt.length > 48 ? txt.slice(0, 46) + "…" : txt;
  }
  return fallback;
}

export function scopeLabelOf(ctx: TutorContext): string {
  return [ctx.subjectName, ctx.chapterName, ctx.topicName]
    .filter(Boolean)
    .join(" › ");
}

export function newSessionId(): string {
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString();
}
