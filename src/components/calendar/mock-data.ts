export type AgentKey = "skill" | "interview" | "academic" | "viva" | "readiness";

export const AGENTS: Record<
  AgentKey,
  { label: string; chip: string; dot: string; border: string }
> = {
  skill: {
    label: "Skill",
    chip: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
    dot: "bg-blue-500",
    border: "border-l-blue-500",
  },
  interview: {
    label: "Interview",
    chip: "bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300",
    dot: "bg-purple-500",
    border: "border-l-purple-500",
  },
  academic: {
    label: "Academic",
    chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    dot: "bg-emerald-500",
    border: "border-l-emerald-500",
  },
  viva: {
    label: "Viva",
    chip: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
    dot: "bg-amber-500",
    border: "border-l-amber-500",
  },
  readiness: {
    label: "Readiness",
    chip: "bg-slate-200 text-slate-800 dark:bg-slate-500/20 dark:text-slate-200",
    dot: "bg-slate-500",
    border: "border-l-slate-500",
  },
};

export type Task = {
  id: string;
  title: string;
  agent: AgentKey;
  time: string;
  duration: string;
  priority?: "high";
  autoAdded?: boolean;
  /** Day offset from today (0 = today, +1 = tomorrow, -1 = yesterday) */
  dayOffset: number;
};

export const TASKS: Task[] = [
  {
    id: "t1",
    title: "Mock Interview: Behavioral round",
    agent: "interview",
    time: "10:00 AM",
    duration: "45 min",
    priority: "high",
    autoAdded: true,
    dayOffset: 0,
  },
  {
    id: "t2",
    title: "DSA practice — Trees & Graphs",
    agent: "skill",
    time: "12:30 PM",
    duration: "60 min",
    dayOffset: 0,
  },
  {
    id: "t3",
    title: "Review thesis chapter 3 feedback",
    agent: "academic",
    time: "3:00 PM",
    duration: "30 min",
    dayOffset: 0,
  },
  {
    id: "t4",
    title: "Viva rehearsal — opening pitch",
    agent: "viva",
    time: "5:30 PM",
    duration: "20 min",
    dayOffset: 0,
  },
  {
    id: "t5",
    title: "Self-help module: Confidence",
    agent: "skill",
    time: "9:00 AM",
    duration: "30 min",
    dayOffset: 1,
  },
  {
    id: "t6",
    title: "Communication drill",
    agent: "skill",
    time: "11:00 AM",
    duration: "40 min",
    dayOffset: 2,
  },
  {
    id: "t7",
    title: "Mock Interview submission",
    agent: "interview",
    time: "11:59 PM",
    duration: "—",
    priority: "high",
    dayOffset: 2,
  },
  {
    id: "t8",
    title: "Viva voce session",
    agent: "viva",
    time: "2:00 PM",
    duration: "60 min",
    dayOffset: 3,
  },
  {
    id: "t9",
    title: "Skill assessment",
    agent: "skill",
    time: "10:00 AM",
    duration: "45 min",
    dayOffset: 4,
  },
  {
    id: "t10",
    title: "Academic chapter draft submission",
    agent: "academic",
    time: "6:00 PM",
    duration: "—",
    priority: "high",
    dayOffset: 5,
  },
  {
    id: "t11",
    title: "Weekly readiness check",
    agent: "readiness",
    time: "9:00 AM",
    duration: "20 min",
    dayOffset: 6,
  },
  {
    id: "t12",
    title: "Interview reflection notes",
    agent: "interview",
    time: "4:00 PM",
    duration: "25 min",
    dayOffset: -1,
  },
  {
    id: "t13",
    title: "DSA — Dynamic programming",
    agent: "skill",
    time: "11:00 AM",
    duration: "60 min",
    dayOffset: 9,
  },
  {
    id: "t14",
    title: "Mock Interview: System design",
    agent: "interview",
    time: "10:00 AM",
    duration: "45 min",
    priority: "high",
    dayOffset: -3,
  },
  {
    id: "t15",
    title: "Academic chapter 2 submission",
    agent: "academic",
    time: "6:00 PM",
    duration: "—",
    priority: "high",
    dayOffset: -7,
  },
  {
    id: "t16",
    title: "Viva voce dry run",
    agent: "viva",
    time: "3:00 PM",
    duration: "30 min",
    priority: "high",
    dayOffset: -2,
  },
  {
    id: "t17",
    title: "Behavioral interview prep deadline",
    agent: "interview",
    time: "11:59 PM",
    duration: "—",
    priority: "high",
    dayOffset: -5,
  },
];

// --- Mutable task subscription so newly-added actions appear across pages ---
type TasksListener = () => void;
const taskListeners = new Set<TasksListener>();
function emitTasksChange() {
  taskListeners.forEach((l) => l());
}
export function subscribeTasks(listener: TasksListener) {
  taskListeners.add(listener);
  return () => taskListeners.delete(listener);
}
export function addTask(task: Task) {
  TASKS.push(task);
  emitTasksChange();
}
export function hasTask(id: string) {
  return TASKS.some((t) => t.id === id);
}

export function getMissedHighPriorityTasks(completedIds: Set<string>): Task[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return TASKS.filter(
    (t) =>
      t.priority === "high" &&
      dateForOffset(t.dayOffset) < today &&
      !completedIds.has(t.id),
  ).sort((a, b) => a.dayOffset - b.dayOffset);
}

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dateForOffset(offset: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
}

export function getTasksForDate(date: Date): Task[] {
  const target = ymd(date);
  return TASKS.filter((t) => ymd(dateForOffset(t.dayOffset)) === target);
}

export function getTaskDates(): Date[] {
  return TASKS.map((t) => dateForOffset(t.dayOffset));
}

export type WeekEvent = {
  id: string;
  dayOffset: number;
  title: string;
  agent: AgentKey;
  time: string;
  isDeadline?: boolean;
};

// Seed pool: events relative to the start of any given week (0=Mon..6=Sun).
const WEEK_TEMPLATES: { weekDay: number; title: string; agent: AgentKey; time: string; isDeadline?: boolean }[][] = [
  // Week -2
  [
    { weekDay: 0, title: "Intro readiness check", agent: "readiness", time: "09:00" },
    { weekDay: 2, title: "DSA — Arrays", agent: "skill", time: "11:00" },
    { weekDay: 4, title: "Mock Interview", agent: "interview", time: "15:00" },
  ],
  // Week -1
  [
    { weekDay: 1, title: "Communication drill", agent: "skill", time: "10:00" },
    { weekDay: 3, title: "Thesis outline review", agent: "academic", time: "14:00" },
    { weekDay: 4, title: "Viva rehearsal", agent: "viva", time: "16:30" },
    { weekDay: 5, title: "Weekly retro", agent: "readiness", time: "18:00" },
  ],
  // Week 0 (current)
  [
    { weekDay: 0, title: "Mock Interview", agent: "interview", time: "10:00" },
    { weekDay: 0, title: "DSA Practice", agent: "skill", time: "12:30" },
    { weekDay: 0, title: "Thesis review", agent: "academic", time: "15:00" },
    { weekDay: 1, title: "Self-help module", agent: "skill", time: "09:00" },
    { weekDay: 2, title: "Mock Interview deadline", agent: "interview", time: "23:59", isDeadline: true },
    { weekDay: 2, title: "Communication drill", agent: "skill", time: "11:00" },
    { weekDay: 3, title: "Viva voce session", agent: "viva", time: "14:00" },
    { weekDay: 4, title: "Skill assessment", agent: "skill", time: "10:00" },
    { weekDay: 5, title: "Academic submission", agent: "academic", time: "18:00", isDeadline: true },
    { weekDay: 6, title: "Weekly readiness check", agent: "readiness", time: "09:00" },
  ],
  // Week +1
  [
    { weekDay: 0, title: "DSA — Dynamic programming", agent: "skill", time: "11:00" },
    { weekDay: 1, title: "Behavioral mock round", agent: "interview", time: "15:00" },
    { weekDay: 3, title: "Thesis chapter 4 draft", agent: "academic", time: "18:00", isDeadline: true },
    { weekDay: 5, title: "Viva mock panel", agent: "viva", time: "10:00" },
  ],
  // Week +2
  [
    { weekDay: 1, title: "System design primer", agent: "skill", time: "11:00" },
    { weekDay: 2, title: "Readiness checkpoint", agent: "readiness", time: "09:00" },
    { weekDay: 4, title: "Final mock interview", agent: "interview", time: "14:00" },
  ],
];

export function startOfWeek(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const day = x.getDay(); // 0 Sun .. 6 Sat
  const diff = (day + 6) % 7; // days since Monday
  x.setDate(x.getDate() - diff);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function currentWeekStart(): Date {
  return startOfWeek(new Date());
}

export const WEEK_EVENTS: (Omit<WeekEvent, "dayOffset"> & { date: Date })[] = (() => {
  const base = currentWeekStart();
  const out: (Omit<WeekEvent, "dayOffset"> & { date: Date })[] = [];
  WEEK_TEMPLATES.forEach((week, wIdx) => {
    const weekStart = addDays(base, (wIdx - 2) * 7);
    week.forEach((ev, eIdx) => {
      out.push({
        id: `w${wIdx}-${eIdx}`,
        date: addDays(weekStart, ev.weekDay),
        title: ev.title,
        agent: ev.agent,
        time: ev.time,
        isDeadline: ev.isDeadline,
      });
    });
  });
  return out;
})();

export function getEventsForDate(date: Date) {
  const target = ymd(date);
  return WEEK_EVENTS.filter((e) => ymd(e.date) === target).sort((a, b) =>
    a.time.localeCompare(b.time),
  );
}

export type Deadline = {
  id: string;
  title: string;
  agent: AgentKey;
  inDays: number;
};

export const DEADLINES: Deadline[] = [
  { id: "d1", title: "Mock Interview submission", agent: "interview", inDays: 2 },
  { id: "d2", title: "Academic chapter draft", agent: "academic", inDays: 5 },
  { id: "d3", title: "Skill assessment cycle", agent: "skill", inDays: 9 },
];

// 7 days of adherence ratios + practice minutes per day, Mon..Sun
export const ADHERENCE: { day: string; ratio: number; minutes: number }[] = [
  { day: "Mon", ratio: 1, minutes: 75 },
  { day: "Tue", ratio: 0.8, minutes: 55 },
  { day: "Wed", ratio: 0.6, minutes: 40 },
  { day: "Thu", ratio: 1, minutes: 70 },
  { day: "Fri", ratio: 0.9, minutes: 60 },
  { day: "Sat", ratio: 0.3, minutes: 15 },
  { day: "Sun", ratio: 0.85, minutes: 45 },
];
