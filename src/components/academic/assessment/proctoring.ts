/**
 * Simulated proctoring. Real signals the browser can observe cheaply (tab
 * switches, window blur, paste) are recorded live by the player; the rest of
 * the timeline is generated deterministically from the attempt id so the
 * report always looks realistic and never changes between renders.
 */
export type ProctorEventKind =
  | "tab-switch"
  | "window-blur"
  | "paste"
  | "face-missing"
  | "multiple-faces"
  | "noise"
  | "gaze-away";

export type ProctorEvent = {
  id: string;
  kind: ProctorEventKind;
  atSeconds: number;
  severity: "low" | "medium" | "high";
  detail: string;
};

export const EVENT_META: Record<
  ProctorEventKind,
  { label: string; severity: ProctorEvent["severity"]; penalty: number }
> = {
  "tab-switch": { label: "Tab switched away", severity: "high", penalty: 9 },
  "window-blur": { label: "Window lost focus", severity: "medium", penalty: 5 },
  paste: { label: "Content pasted in", severity: "high", penalty: 10 },
  "face-missing": { label: "Face not visible", severity: "medium", penalty: 6 },
  "multiple-faces": { label: "Another face detected", severity: "high", penalty: 12 },
  noise: { label: "Background voices", severity: "low", penalty: 3 },
  "gaze-away": { label: "Looking away from screen", severity: "low", penalty: 2 },
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Camera-side observations — deterministic per attempt. */
export function simulateCameraEvents(
  attemptId: string,
  seconds: number,
  cameraOn: boolean,
): ProctorEvent[] {
  const rand = rng(hash(attemptId));
  const out: ProctorEvent[] = [];
  const span = Math.max(60, seconds);
  const kinds: ProctorEventKind[] = cameraOn
    ? ["face-missing", "gaze-away", "noise", "multiple-faces"]
    : ["noise"];
  const count = Math.floor(rand() * 3) + (cameraOn ? 1 : 0);
  for (let i = 0; i < count; i++) {
    const kind = kinds[Math.floor(rand() * kinds.length)];
    out.push({
      id: `${attemptId}-sim-${i}`,
      kind,
      atSeconds: Math.floor(rand() * span),
      severity: EVENT_META[kind].severity,
      detail:
        kind === "face-missing"
          ? "The candidate left the camera frame for a few seconds."
          : kind === "multiple-faces"
            ? "A second face appeared briefly in the frame."
            : kind === "noise"
              ? "Speech was picked up in the background."
              : "Gaze moved off-screen repeatedly.",
    });
  }
  return out.sort((a, b) => a.atSeconds - b.atSeconds);
}

export function integrityScore(events: ProctorEvent[]): number {
  const penalty = events.reduce((s, e) => s + EVENT_META[e.kind].penalty, 0);
  return Math.max(0, Math.min(100, 100 - penalty));
}

export function integrityBand(score: number) {
  return score >= 85
    ? { label: "Clean attempt", tone: "emerald" as const }
    : score >= 60
      ? { label: "Minor flags", tone: "amber" as const }
      : { label: "Review recommended", tone: "destructive" as const };
}
