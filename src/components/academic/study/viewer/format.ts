export function formatTime(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Parse pasted transcript text into timed cues.
 *  Accepts "00:12 text", "1:02:03 text" or plain lines (spaced evenly). */
export function parseTranscript(raw: string): { t: number; text: string }[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const cues: { t: number; text: string }[] = [];
  let timed = false;
  for (const line of lines) {
    const m = line.match(/^\[?(\d{1,2}):(\d{2})(?::(\d{2}))?\]?\s*[-–—]?\s*(.*)$/);
    if (m && m[4]) {
      timed = true;
      const a = Number(m[1]);
      const b = Number(m[2]);
      const c = m[3] ? Number(m[3]) : null;
      const t = c === null ? a * 60 + b : a * 3600 + b * 60 + c;
      cues.push({ t, text: m[4] });
    } else {
      cues.push({ t: -1, text: line });
    }
  }
  if (!timed) return cues.map((c, i) => ({ t: i * 20, text: c.text }));
  // Fill untimed lines by carrying the previous timestamp forward.
  let last = 0;
  return cues.map((c) => {
    if (c.t >= 0) last = c.t;
    return { t: last, text: c.text };
  });
}
