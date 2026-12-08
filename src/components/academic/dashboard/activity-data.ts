/**
 * Deterministic learning + practice activity used by the dashboard insights.
 * Both the summary tiles and the activity grid read from here so they always
 * describe the same 14-day period.
 */

export const PERIOD_DAYS = 14;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function fmtDate(d: Date) {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function formatDuration(min: number) {
  if (min <= 0) return "0 min";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 100;
}

export type DayActivity = {
  date: Date;
  iso: string;
  /** practice sessions */
  sessions: number;
  topics: number;
  practiceMinutes: number;
  /** interactive Learn sections completed */
  learnSections: number;
  learnMinutes: number;
  totalMinutes: number;
  /** 0..4 intensity across learn + practice */
  level: number;
};

function practiceSessions(subjectId: string, iso: string) {
  const n = hash(subjectId + "|" + iso);
  if (n < 40) return 0;
  if (n < 64) return 1;
  if (n < 83) return 2;
  if (n < 94) return 3;
  return 4;
}

function learnSections(subjectId: string, iso: string) {
  const n = hash("l|" + subjectId + "|" + iso);
  if (n < 45) return 0;
  if (n < 70) return 1;
  if (n < 88) return 2;
  return 3;
}

export function dayActivity(subjectId: string, date: Date): DayActivity {
  const iso = toIso(date);
  const sessions = practiceSessions(subjectId, iso);
  const sections = learnSections(subjectId, iso);
  const topics = sessions === 0 ? 0 : 1 + (hash("t|" + subjectId + "|" + iso) % (sessions * 2));
  const practiceMinutes =
    sessions === 0 ? 0 : 10 + (hash("m|" + subjectId + "|" + iso) % 28) + sessions * 5;
  const learnMinutes =
    sections === 0 ? 0 : 8 + (hash("lm|" + subjectId + "|" + iso) % 22) + sections * 6;
  const totalMinutes = practiceMinutes + learnMinutes;

  const effort = sessions + sections;
  const level = totalMinutes === 0 ? 0 : Math.min(4, Math.max(1, Math.round(effort * 0.8)));

  return {
    date,
    iso,
    sessions,
    topics,
    practiceMinutes,
    learnSections: sections,
    learnMinutes,
    totalMinutes,
    level,
  };
}

export function toIso(d: Date) {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function periodDays(windowStart: Date) {
  return Array.from({ length: PERIOD_DAYS }, (_, i) => addDays(windowStart, i));
}

export type PeriodTotals = {
  minutes: number;
  learnMinutes: number;
  practiceMinutes: number;
  sessions: number;
  learnSections: number;
  daysActive: number;
  streak: number;
};

export function periodTotals(subjectIds: string[], windowStart: Date): PeriodTotals {
  const days = periodDays(windowStart);
  let minutes = 0;
  let learnMinutes = 0;
  let practiceMinutes = 0;
  let sessions = 0;
  let sections = 0;
  let daysActive = 0;
  let streak = 0;
  let running = 0;

  for (const d of days) {
    let dayMinutes = 0;
    for (const id of subjectIds) {
      const a = dayActivity(id, d);
      minutes += a.totalMinutes;
      learnMinutes += a.learnMinutes;
      practiceMinutes += a.practiceMinutes;
      sessions += a.sessions;
      sections += a.learnSections;
      dayMinutes += a.totalMinutes;
    }
    if (dayMinutes > 0) {
      daysActive += 1;
      running += 1;
      streak = Math.max(streak, running);
    } else {
      running = 0;
    }
  }

  return {
    minutes,
    learnMinutes,
    practiceMinutes,
    sessions,
    learnSections: sections,
    daysActive,
    streak,
  };
}

export const SHADES = [
  "bg-muted",
  "bg-primary/15",
  "bg-primary/35",
  "bg-primary/60",
  "bg-primary/90",
];

export function intensityLabel(level: number) {
  return ["None", "Light", "Steady", "Strong", "Deep"][Math.min(level, 4)];
}
