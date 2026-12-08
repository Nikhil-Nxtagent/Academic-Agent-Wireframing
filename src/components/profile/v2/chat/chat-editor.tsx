import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Bot, Check, PartyPopper, Send, SkipForward, Sparkles, Upload, X } from "lucide-react";
import { useProfile } from "../../profile-store";
import {
  basicsCompletion,
  educationCompletion,
  projectsCompletion,
  linksCompletion,
  goalsCompletion,
  type Basics,
  type Education,
  type Goals,
} from "../../schemas";
import { cn } from "@/lib/utils";
import { SCRIPT, SEGMENTS, SEGMENT_INTRO, type Question, type SegmentKey } from "./chat-script";

type ChatItem =
  | { kind: "section"; segment: SegmentKey }
  | { kind: "assistant"; questionId: string; text: string }
  | { kind: "user"; questionId: string; text: string; photoUrl?: string };

export function ChatEditor({ onSegmentChange }: { onSegmentChange?: (s: SegmentKey) => void } = {}) {
  const { basics, education, goals, setBasics, setEducation, setGoals } = useProfile();

  const [index, setIndex] = useState(0);
  const [transcript, setTranscript] = useState<ChatItem[]>(() => [
    { kind: "section", segment: "basics" },
    { kind: "assistant", questionId: SCRIPT[0].id, text: SCRIPT[0].prompt },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  const current: Question | null = index < SCRIPT.length ? SCRIPT[index] : null;

  // pcts
  const pcts = useMemo(
    () => ({
      basics: basicsCompletion(basics).pct,
      education: educationCompletion(education).pct,
      projects: projectsCompletion(education).pct,
      links: linksCompletion(education).pct,
      goals: goalsCompletion(goals).pct,
    }),
    [basics, education, goals],
  );
  const overall = Math.round((pcts.basics + pcts.education + pcts.projects + pcts.links + pcts.goals) / 5);
  const remaining = SCRIPT.length - index;

  // autoscroll
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    requestAnimationFrame(() => composerRef.current?.focus());
  }, [transcript.length]);

  // notify parent when segment changes
  useEffect(() => {
    if (current && onSegmentChange) onSegmentChange(current.segment);
  }, [current?.segment, onSegmentChange, current]);

  function applyAnswer(q: Question, value: string | string[] | { title: string; description: string; link?: string } | { name: string; issuer: string; year: string }) {
    const t = q.target;
    if (t.slice === "basics") {
      setBasics({ ...basics, [t.field]: value as never } as Basics);
    } else if (t.slice === "education" && "mode" in t && t.mode === "append") {
      if (t.field === "projects") {
        const v = value as { title: string; description: string; link?: string };
        setEducation({ ...education, projects: [...education.projects, { title: v.title, description: v.description, link: v.link ?? "" }] });
      } else {
        const v = value as { name: string; issuer: string; year: string };
        setEducation({ ...education, certifications: [...education.certifications, v] });
      }
    } else if (t.slice === "education") {
      setEducation({ ...education, [t.field]: value as never } as Education);
    } else if (t.slice === "goals") {
      setGoals({ ...goals, [t.field]: value as never } as Goals);
    }
  }

  function advance(userBubble: ChatItem | null) {
    setTranscript((prev) => {
      const next = userBubble ? [...prev, userBubble] : prev;
      const nextIdx = index + 1;
      if (nextIdx >= SCRIPT.length) {
        return next;
      }
      const nq = SCRIPT[nextIdx];
      const items: ChatItem[] = [...next];
      if (nq.segment !== SCRIPT[index].segment) {
        items.push({ kind: "section", segment: nq.segment });
      }
      items.push({ kind: "assistant", questionId: nq.id, text: nq.prompt });
      return items;
    });
    setIndex((i) => i + 1);
  }

  const isDone = index >= SCRIPT.length;

  function scrollToTop() {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSkip() {
    if (!current) return;
    advance({ kind: "user", questionId: current.id, text: "Skipped" });
  }

  function handleTextSubmit(value: string) {
    if (!current || !value.trim()) return;
    applyAnswer(current, value.trim());
    advance({ kind: "user", questionId: current.id, text: value.trim() });
  }

  function handleChoice(value: string, label: string) {
    if (!current) return;
    applyAnswer(current, value);
    advance({ kind: "user", questionId: current.id, text: label });
  }

  function handleMulti(values: string[]) {
    if (!current) return;
    applyAnswer(current, values);
    advance({ kind: "user", questionId: current.id, text: values.length ? values.join(", ") : "Skipped" });
  }

  function handleTags(values: string[]) {
    handleMulti(values);
  }

  function handlePhoto(dataUrl: string) {
    if (!current) return;
    applyAnswer(current, dataUrl);
    advance({ kind: "user", questionId: current.id, text: "Photo uploaded", photoUrl: dataUrl });
  }

  function handleProject(p: { title: string; description: string }) {
    if (!current) return;
    applyAnswer(current, p);
    advance({ kind: "user", questionId: current.id, text: `${p.title}${p.description ? " — " + p.description : ""}` });
  }

  function handleCert(c: { name: string; issuer: string; year: string }) {
    if (!current) return;
    applyAnswer(current, c);
    advance({ kind: "user", questionId: current.id, text: [c.name, c.issuer, c.year].filter(Boolean).join(" · ") });
  }

  return (
    <div
      className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-3xl border border-white/40 bg-white/45 backdrop-blur-2xl backdrop-saturate-150"
      style={{
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.85), 0 1px 2px rgba(0,0,0,0.04), 0 30px 60px -28px color-mix(in oklch, var(--accent-purple) 38%, transparent)",
      }}
    >
      {/* ambient blobs */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, color-mix(in oklch, var(--accent-purple) 28%, transparent), transparent 70%)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, color-mix(in oklch, var(--accent-coral) 22%, transparent), transparent 70%)" }}
      />

      {/* header */}
      <div className="relative z-10 border-b border-white/40 bg-white/40 px-5 py-4 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--accent-purple)]">
            <Sparkles className="h-3 w-3" /> Story builder
          </div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
            {isDone ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-green)]/30 bg-[var(--accent-green)]/10 px-2 py-0.5 text-[var(--accent-green)]">
                <Check className="h-3 w-3" /> Complete
              </span>
            ) : (
              <span>{remaining} left</span>
            )}
            <span className="mx-1 text-foreground/30">·</span>
            <span className="font-semibold tabular-nums text-foreground">{overall}%</span>
          </div>
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[var(--accent-purple)] to-primary transition-all duration-700 ease-out"
            style={{ width: `${overall}%` }}
          />
        </div>

        <div className="mt-3 flex items-center gap-1.5">
          {SEGMENTS.map((s) => {
            const p = pcts[s.key];
            const isCurrent = current?.segment === s.key;
            const done = p >= 100;
            return (
              <div key={s.key} className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full transition-all",
                    done ? "bg-[var(--accent-green)]" : p > 0 ? "bg-[var(--accent-purple)]/60" : "bg-foreground/15",
                    isCurrent && "ring-2 ring-[var(--accent-purple)]/40 ring-offset-1 ring-offset-white/50",
                  )}
                />
                <span
                  className={cn(
                    "text-[10px] font-medium",
                    isCurrent ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {s.label}
                </span>
                <span className="text-[10px] tabular-nums text-muted-foreground/60">{p}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* transcript */}
      <div ref={scrollRef} className="relative z-10 min-h-0 flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {transcript.map((item, i) => {
            if (item.kind === "section") {
              return (
                <div key={i} className="my-3 flex items-center gap-3">
                  <div className="h-px flex-1 bg-foreground/10" />
                  <span className="rounded-full border border-white/60 bg-white/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-purple)] backdrop-blur">
                    {SEGMENT_INTRO[item.segment]}
                  </span>
                  <div className="h-px flex-1 bg-foreground/10" />
                </div>
              );
            }
            if (item.kind === "assistant") {
              return <AssistantBubble key={i} text={item.text} />;
            }
            return <UserBubble key={i} text={item.text} photoUrl={item.photoUrl} />;
          })}

          {isDone && (
            <CompletionCard overall={overall} onReview={scrollToTop} />
          )}
        </div>
      </div>

      {/* docked composer */}
      {current && (
        <div className="relative z-10 shrink-0 border-t border-white/40 bg-white/55 px-5 py-4 backdrop-blur-xl">
          <div className="mx-auto w-full max-w-2xl">
            <ActiveInput
              key={current.id}
              question={current}
              onText={handleTextSubmit}
              onChoice={handleChoice}
              onMulti={handleMulti}
              onTags={handleTags}
              onPhoto={handlePhoto}
              onProject={handleProject}
              onCert={handleCert}
              onSkip={handleSkip}
              composerRef={composerRef as React.RefObject<HTMLInputElement>}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function CompletionCard({ overall, onReview }: { overall: number; onReview: () => void }) {
  return (
    <div className="flex items-start gap-3 pt-4">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/60 bg-white/70 text-[var(--accent-purple)] shadow-sm backdrop-blur">
        <PartyPopper className="h-4 w-4" />
      </div>
      <div
        className="flex-1 rounded-3xl border border-white/60 bg-white/65 p-5 backdrop-blur-2xl backdrop-saturate-150"
        style={{
          boxShadow:
            "inset 0 1px 0 rgba(255,255,255,0.85), 0 20px 50px -24px color-mix(in oklch, var(--accent-purple) 50%, transparent)",
        }}
      >
        <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--accent-purple)]">
          <Sparkles className="h-3 w-3" /> Story complete · {overall}%
        </div>
        <h3 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-foreground">
          Your story is ready ✨
        </h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          All 5 segments captured. Take it back to your story to see your bento cards filled in.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Link
            to="/readiness/story"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[var(--accent-purple)] to-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg"
          >
            View my profile <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={onReview}
            className="inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/60 px-4 py-2 text-sm font-medium text-foreground backdrop-blur-xl transition-colors hover:bg-white/85"
          >
            Review answers
          </button>
        </div>
      </div>
    </div>
  );
}


function AssistantBubble({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/60 bg-white/70 text-[var(--accent-purple)] shadow-sm backdrop-blur">
        <Bot className="h-4 w-4" />
      </div>
      <div
        className="max-w-[85%] rounded-2xl rounded-tl-sm border border-white/60 bg-white/65 px-4 py-2.5 text-sm text-foreground shadow-sm backdrop-blur-xl"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.9), 0 1px 2px rgba(0,0,0,0.03)" }}
      >
        {text}
      </div>
    </div>
  );
}

function UserBubble({ text, photoUrl }: { text: string; photoUrl?: string }) {
  return (
    <div className="flex justify-end">
      <div
        className="max-w-[85%] rounded-2xl rounded-tr-sm border border-[var(--accent-purple)]/25 bg-[var(--accent-purple)]/12 px-4 py-2.5 text-sm font-medium text-[var(--accent-purple)] backdrop-blur-xl"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6)" }}
      >
        {photoUrl && (
          <img src={photoUrl} alt="Uploaded" className="mb-2 h-16 w-16 rounded-xl object-cover ring-1 ring-white/60" />
        )}
        {text}
      </div>
    </div>
  );
}

type ActiveInputProps = {
  question: Question;
  onText: (v: string) => void;
  onChoice: (value: string, label: string) => void;
  onMulti: (values: string[]) => void;
  onTags: (values: string[]) => void;
  onPhoto: (dataUrl: string) => void;
  onProject: (p: { title: string; description: string }) => void;
  onCert: (c: { name: string; issuer: string; year: string }) => void;
  onSkip: () => void;
  composerRef: React.RefObject<HTMLInputElement>;
};

function ActiveInput(props: ActiveInputProps) {
  const { question, onSkip } = props;
  const k = question.kind;

  if (k.type === "choice") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {k.options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => props.onChoice(o.value, o.label)}
            className="rounded-full border border-white/70 bg-white/70 px-4 py-1.5 text-sm font-medium text-foreground shadow-sm backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-[var(--accent-purple)]/50 hover:bg-white/90"
          >
            {o.label}
          </button>
        ))}
        {question.optional && <SkipBtn onClick={onSkip} />}
      </div>
    );
  }

  if (k.type === "photo") {
    return <PhotoInput onPhoto={props.onPhoto} onSkip={onSkip} />;
  }

  if (k.type === "multi") {
    return <MultiInput options={k.options} onCommit={props.onMulti} optional={question.optional} onSkip={onSkip} />;
  }

  if (k.type === "tags") {
    return <TagsInput placeholder={k.placeholder} onCommit={props.onTags} optional={question.optional} onSkip={onSkip} />;
  }

  if (k.type === "project") {
    return <ProjectInput onCommit={props.onProject} onSkip={onSkip} optional={question.optional} />;
  }

  if (k.type === "cert") {
    return <CertInput onCommit={props.onCert} onSkip={onSkip} optional={question.optional} />;
  }

  // text
  return <TextInput question={question} onSubmit={props.onText} onSkip={onSkip} composerRef={props.composerRef} />;
}

function SkipBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-white/50 hover:text-foreground"
    >
      <SkipForward className="h-3 w-3" /> Skip
    </button>
  );
}

function TextInput({
  question,
  onSubmit,
  onSkip,
  composerRef,
}: {
  question: Question;
  onSubmit: (v: string) => void;
  onSkip: () => void;
  composerRef: React.RefObject<HTMLInputElement>;
}) {
  const [val, setVal] = useState("");
  const k = question.kind as Extract<Question["kind"], { type: "text" }>;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!val.trim()) return;
    onSubmit(val);
    setVal("");
  };

  return (
    <form onSubmit={submit}>
      <div
        className="flex items-center gap-2 rounded-2xl border border-white/70 bg-white/70 px-3 py-2 shadow-sm backdrop-blur-xl focus-within:border-[var(--accent-purple)]/50 focus-within:ring-2 focus-within:ring-[var(--accent-purple)]/15"
      >
        {k.long ? (
          <textarea
            autoFocus
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder={k.placeholder ?? "Type your answer…"}
            rows={2}
            className="flex-1 resize-none bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(e);
              }
            }}
          />
        ) : (
          <input
            ref={composerRef}
            autoFocus
            type={k.inputType ?? "text"}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder={k.placeholder ?? "Type your answer…"}
            className="flex-1 bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
          />
        )}
        {question.optional && (
          <button
            type="button"
            onClick={onSkip}
            className="rounded-full px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            Skip
          </button>
        )}
        <button
          type="submit"
          disabled={!val.trim()}
          className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent-purple)] text-primary-foreground shadow-sm transition-all hover:scale-105 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </form>
  );
}

function PhotoInput({ onPhoto, onSkip }: { onPhoto: (url: string) => void; onSkip: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") onPhoto(result);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-purple)]/30 bg-white/70 px-4 py-1.5 text-sm font-medium text-[var(--accent-purple)] shadow-sm backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:bg-white"
      >
        <Upload className="h-3.5 w-3.5" /> Upload photo
      </button>
      <SkipBtn onClick={onSkip} />
    </div>
  );
}

function MultiInput({
  options,
  onCommit,
  optional,
  onSkip,
}: {
  options: { value: string; label: string }[];
  onCommit: (values: string[]) => void;
  optional?: boolean;
  onSkip: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const toggle = (v: string) => setSelected((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => toggle(o.value)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-all",
                on
                  ? "border-[var(--accent-purple)] bg-[var(--accent-purple)] text-primary-foreground shadow-sm"
                  : "border-white/70 bg-white/70 text-foreground hover:border-[var(--accent-purple)]/50",
              )}
            >
              {on && <Check className="mr-1 inline h-3 w-3" />}
              {o.label}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onCommit(selected)}
          disabled={!optional && selected.length === 0}
          className="rounded-full bg-[var(--accent-purple)] px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-[var(--accent-purple)]/90 disabled:opacity-40"
        >
          Done
        </button>
        {optional && <SkipBtn onClick={onSkip} />}
      </div>
    </div>
  );
}

function TagsInput({
  placeholder,
  onCommit,
  optional,
  onSkip,
}: {
  placeholder?: string;
  onCommit: (values: string[]) => void;
  optional?: boolean;
  onSkip: () => void;
}) {
  const [tags, setTags] = useState<string[]>([]);
  const [val, setVal] = useState("");

  const add = () => {
    const v = val.trim();
    if (!v || tags.includes(v)) return;
    setTags([...tags, v]);
    setVal("");
  };

  return (
    <div className="space-y-2">
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-purple)]/15 px-2.5 py-1 text-xs font-medium text-[var(--accent-purple)]">
              {t}
              <button type="button" onClick={() => setTags(tags.filter((x) => x !== t))}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2 rounded-2xl border border-white/70 bg-white/70 px-3 py-2 shadow-sm backdrop-blur-xl">
        <input
          autoFocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder={placeholder ?? "Type and press Enter"}
          className="flex-1 bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          onClick={add}
          className="rounded-full px-3 py-1 text-xs font-medium text-[var(--accent-purple)] hover:bg-white/60"
        >
          Add
        </button>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onCommit(tags)}
          disabled={!optional && tags.length === 0}
          className="rounded-full bg-[var(--accent-purple)] px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-[var(--accent-purple)]/90 disabled:opacity-40"
        >
          Done
        </button>
        {optional && <SkipBtn onClick={onSkip} />}
      </div>
    </div>
  );
}

function ProjectInput({ onCommit, onSkip, optional }: { onCommit: (p: { title: string; description: string }) => void; onSkip: () => void; optional?: boolean }) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");

  return (
    <div className="space-y-2">
      <div className="space-y-2 rounded-2xl border border-white/70 bg-white/70 p-3 shadow-sm backdrop-blur-xl">
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Project title"
          className="w-full bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
        />
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="One-line description"
          className="w-full border-t border-white/60 bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
        />
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => title.trim() && onCommit({ title: title.trim(), description: desc.trim() })}
          disabled={!title.trim()}
          className="rounded-full bg-[var(--accent-purple)] px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-[var(--accent-purple)]/90 disabled:opacity-40"
        >
          Add project
        </button>
        {optional && <SkipBtn onClick={onSkip} />}
      </div>
    </div>
  );
}

function CertInput({ onCommit, onSkip, optional }: { onCommit: (c: { name: string; issuer: string; year: string }) => void; onSkip: () => void; optional?: boolean }) {
  const [name, setName] = useState("");
  const [issuer, setIssuer] = useState("");
  const [year, setYear] = useState("");

  return (
    <div className="space-y-2">
      <div className="space-y-2 rounded-2xl border border-white/70 bg-white/70 p-3 shadow-sm backdrop-blur-xl">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Certification name"
          className="w-full bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
        />
        <div className="grid grid-cols-2 gap-2 border-t border-white/60 pt-2">
          <input
            value={issuer}
            onChange={(e) => setIssuer(e.target.value)}
            placeholder="Issuer"
            className="bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
          />
          <input
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="Year"
            className="bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => name.trim() && onCommit({ name: name.trim(), issuer: issuer.trim(), year: year.trim() })}
          disabled={!name.trim()}
          className="rounded-full bg-[var(--accent-purple)] px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-[var(--accent-purple)]/90 disabled:opacity-40"
        >
          Add certification
        </button>
        {optional && <SkipBtn onClick={onSkip} />}
      </div>
    </div>
  );
}
