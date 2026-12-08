import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Eye, EyeOff, Lock, Sparkles } from "lucide-react";
import { ACCESS_CODE, isUnlocked, unlock } from "@/lib/auth-gate";
import brandLogo from "@/assets/brand-logo.png";

const searchSchema = z.object({ redirect: z.string().optional() });

export const Route = createFileRoute("/login")({
  ssr: false,
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Sign in — Academic Agent" }] }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(false);
  const [shake, setShake] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isUnlocked()) {
      navigate({ to: redirect ?? "/readiness/calendar", replace: true });
    }
  }, [navigate, redirect]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    if (code === ACCESS_CODE) {
      unlock();
      navigate({ to: redirect ?? "/readiness/calendar", replace: true });
    } else {
      setError(true);
      setShake(true);
      setSubmitting(false);
      setTimeout(() => setShake(false), 500);
    }
  }

  return (
    <div
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-10"
      style={{
        background:
          "radial-gradient(1200px 600px at 15% 10%, #3b1d7a 0%, transparent 60%), radial-gradient(900px 500px at 90% 90%, #7a1d63 0%, transparent 55%), linear-gradient(135deg, #0b0620 0%, #150a35 50%, #1b0a2e 100%)",
      }}
    >
      {/* Ambient glow blobs */}
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-[420px] w-[420px] animate-pulse rounded-full bg-indigo-500/30 blur-3xl [animation-duration:7s]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 h-[480px] w-[480px] animate-pulse rounded-full bg-fuchsia-500/25 blur-3xl [animation-duration:9s]" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400/10 blur-3xl" />
      {/* Vignette */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.35) 100%)" }} />


      <div className="relative z-10 grid w-full max-w-5xl gap-10 md:grid-cols-2 md:items-center">
        {/* Hero side */}
        <div className="hidden flex-col gap-6 md:flex">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 shadow-lg backdrop-blur">
              <img src={brandLogo} alt="Academic Agent" className="h-7 w-7 object-contain [filter:invert(1)]" />
            </div>
            <span className="text-2xl font-bold tracking-tight text-white">Academic Agent</span>
          </div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-white">
            Stronger foundations.<br />Smarter learning paths.
          </h1>
          <p className="max-w-md text-base leading-relaxed text-white/70">
            Build solid academic foundations with a personalized learning path: clear, focused, and made for how you learn.
          </p>
          <div className="flex flex-wrap gap-2 text-xs text-white/80">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> Personalized
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 backdrop-blur">
              Foundation-focused
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 backdrop-blur">
              Progress-driven
            </span>
          </div>
        </div>

        {/* Card side */}
        <form
          onSubmit={onSubmit}
          className={`relative w-full rounded-3xl border border-white/20 bg-white/10 p-8 shadow-2xl backdrop-blur-2xl transition-transform ${
            shake ? "animate-[shake_0.45s_ease-in-out]" : ""
          }`}
          style={{ boxShadow: "0 20px 60px -20px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.15)" }}
        >
          <div className="mb-6 flex md:hidden items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-sm">
              <img src={brandLogo} alt="Academic Agent" className="h-6 w-6 object-contain [filter:invert(1)]" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">Academic Agent</span>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-white">Welcome back</h2>
            <p className="mt-1 text-sm text-white/70">Enter your access code to start learning.</p>
          </div>

          <label htmlFor="code" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-white/70">
            Access code
          </label>
          <div className={`relative flex items-center rounded-xl border bg-white/15 backdrop-blur transition ${
            error ? "border-rose-400/70 ring-2 ring-rose-400/30" : "border-white/25 focus-within:border-white/50 focus-within:ring-2 focus-within:ring-white/30"
          }`}>

            <Lock className="ml-3 h-4 w-4 text-white/60" />
            <input
              id="code"
              type={show ? "text" : "password"}
              autoFocus
              autoComplete="current-password"
              value={code}
              onChange={(e) => { setCode(e.target.value); if (error) setError(false); }}
              placeholder="••••••••"
              className="w-full bg-transparent px-3 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="mr-2 rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white"
              aria-label={show ? "Hide code" : "Show code"}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {error && (
            <p className="mt-2 text-xs text-rose-300">That access code doesn't look right. Try again.</p>
          )}

          <button
            type="submit"
            className="mt-6 w-full rounded-xl bg-white px-4 py-3 text-sm font-semibold text-primary shadow-lg transition hover:bg-white/90 active:scale-[0.99]"
          >
            Unlock
          </button>

          <p className="mt-5 text-center text-xs text-white/50">
            Secured demo access: contact your program lead for a code.
          </p>
        </form>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-8px); }
          40% { transform: translateX(8px); }
          60% { transform: translateX(-5px); }
          80% { transform: translateX(5px); }
        }
      `}</style>
    </div>
  );
}
