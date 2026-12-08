import { currentAcademicTerm } from "@/components/academic/mock-data";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";

export type CommSource = "audio" | "transcript";

export type CommSubMetric = {
  key: string;
  label: string;
  score: number; // 0-100 normalized
  display?: string; // optional raw value e.g. "138 WPM"
  source: CommSource;
  description: string;
};

export type CommCategory = {
  key: string;
  title: string;
  tagline: string;
  metrics: CommSubMetric[];
};

export const COMMUNICATION_CATEGORIES: CommCategory[] = [
  {
    key: "fluency",
    title: "Fluency & Pace",
    tagline: "How smoothly and steadily you speak",
    metrics: [
      {
        key: "speech-rate",
        label: "Speech Rate",
        score: 78,
        display: "138 WPM",
        source: "audio",
        description: "Comfortable pace — easy for listeners to follow.",
      },
      {
        key: "pauses",
        label: "Pauses",
        score: 64,
        source: "audio",
        description: "Mostly well-placed; a few long gaps mid-sentence.",
      },
      {
        key: "filler-words",
        label: "Filler Words",
        score: 58,
        display: "~6 / min",
        source: "audio",
        description: "Watch out for 'um', 'like', 'you know'.",
      },
    ],
  },
  {
    key: "voice",
    title: "Voice & Delivery",
    tagline: "How expressive and clear you sound",
    metrics: [
      {
        key: "pitch",
        label: "Pitch Variation",
        score: 72,
        source: "audio",
        description: "Good range — keeps the listener engaged.",
      },
      {
        key: "tone",
        label: "Tone",
        score: 70,
        source: "audio",
        description: "Confident and friendly across most answers.",
      },
      {
        key: "pronunciation",
        label: "Pronunciation",
        score: 82,
        source: "audio",
        description: "Clear articulation; minor slips on technical terms.",
      },
    ],
  },
  {
    key: "confidence",
    title: "Confidence",
    tagline: "How assured you sound and how decisively you phrase ideas",
    metrics: [
      {
        key: "speech-confidence",
        label: "Vocal Confidence",
        score: 68,
        source: "audio",
        description: "Steady voice; small dips on tougher questions.",
      },
      {
        key: "speaking-confidence",
        label: "Verbal Confidence",
        score: 74,
        source: "transcript",
        description: "Mostly assertive phrasing; reduce hedging words.",
      },
    ],
  },
  {
    key: "language",
    title: "Language & Structure",
    tagline: "How well-formed and organised your answers are",
    metrics: [
      {
        key: "grammar",
        label: "Grammar",
        score: 84,
        source: "transcript",
        description: "Strong sentence structure across attempts.",
      },
      {
        key: "vocabulary",
        label: "Vocabulary",
        score: 71,
        source: "transcript",
        description: "Good range; bring in more domain-specific terms.",
      },
      {
        key: "structure",
        label: "Speaking Structure",
        score: 66,
        source: "transcript",
        description: "Answers flow, but intros and conclusions are thin.",
      },
    ],
  },
];

export function avg(nums: number[]) {
  if (!nums.length) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

/* ============================================================
   Signal model — powers the Communication deck + active card.
   Cumulative view across recent practice & assessment attempts.
   ============================================================ */

export type CommSignalSub = {
  label: string;
  score: number;
  source: CommSource;
};

export type CommSignal = {
  key: string;
  label: string;
  score: number;
  blurb: string;
  /** What the signal measures, in one student-friendly line. */
  definition: string;
  display?: string;
  /** Academic situations this signal shows up in. */
  contexts: string[];
  working: string;
  holdingBack: string;
  subMetrics: CommSignalSub[];
  /** Score across the last 6 attempts, oldest → newest. */
  series: { label: string; value: number }[];
  /** Healthy target for classroom/viva settings. */
  target: number;
  drills: string[];
  liveTips: string[];
  tutorPrompt: string;
};

export const TOTAL_COMM_ATTEMPTS = 14;

export const COMMUNICATION_SIGNALS: CommSignal[] = [
  {
    key: "speech-rate",
    label: "Speech Rate",
    score: 78,
    display: "138 WPM",
    blurb: "Steady 138 words a minute — comfortable for a classroom.",
    definition: "How fast you speak, measured in words per minute across your recorded answers.",
    contexts: ["Viva voce", "Seminar presentations", "Lab explanations"],
    working:
      "You hold a steady 138 WPM on familiar topics, which sits right inside the range examiners follow easily.",
    holdingBack:
      "On topics you are less sure of you speed up past 165 WPM, and that is exactly where examiners start asking you to repeat yourself.",
    subMetrics: [
      { label: "Average pace", score: 82, source: "audio" },
      { label: "Pace consistency", score: 74, source: "audio" },
    ],
    series: [
      { label: "A1", value: 62 },
      { label: "A2", value: 66 },
      { label: "A3", value: 71 },
      { label: "A4", value: 70 },
      { label: "A5", value: 75 },
      { label: "A6", value: 78 },
    ],
    target: 75,
    drills: [
      "Read one page of your DBMS notes aloud with a timer and aim for 130–145 words a minute.",
      "Record a 90-second answer on your weakest topic and mark every place you sped up.",
      "Practise the first 20 seconds of an answer slowly — the opening sets your pace for the rest.",
    ],
    liveTips: [
      "Take one full breath before you start answering; it resets your pace.",
      "When you hit a formula or definition, deliberately slow down so it lands.",
    ],
    tutorPrompt:
      "My speech rate score is 78 and I speed up on unfamiliar topics. Give me a drill plan for my next viva.",
  },
  {
    key: "pauses",
    label: "Pauses & Flow",
    score: 64,
    blurb: "Good rhythm overall, with a few long gaps mid-sentence.",
    definition: "Where your pauses fall and whether they help the listener or break your flow.",
    contexts: ["Viva voce", "Class participation", "Group discussions"],
    working:
      "You pause well between points, which gives faculty a natural moment to follow you or ask a follow-up.",
    holdingBack:
      "Roughly three long gaps per answer land in the middle of a sentence, and they read as hesitation rather than thinking time.",
    subMetrics: [
      { label: "Pause placement", score: 68, source: "audio" },
      { label: "Long-gap frequency", score: 60, source: "audio" },
    ],
    series: [
      { label: "A1", value: 55 },
      { label: "A2", value: 58 },
      { label: "A3", value: 57 },
      { label: "A4", value: 62 },
      { label: "A5", value: 61 },
      { label: "A6", value: 64 },
    ],
    target: 70,
    drills: [
      "Plan answers as three beats — point, reason, example — and pause only between beats.",
      "Practise finishing every sentence you start, even if the ending is shorter than you wanted.",
      "Replay one recorded answer and mark each gap longer than two seconds.",
    ],
    liveTips: [
      "If you need thinking time, take it before the sentence, not in the middle of it.",
      "Silence beats a filler — a one-second pause sounds considered.",
    ],
    tutorPrompt:
      "I pause in the middle of sentences during viva answers. How do I structure answers so my pauses land better?",
  },
  {
    key: "filler-words",
    label: "Filler Words",
    score: 58,
    display: "~6 / min",
    blurb: "About six fillers a minute — 'um', 'like', 'you know'.",
    definition: "How often filler sounds and crutch words appear while you are speaking.",
    contexts: ["Viva voce", "Class participation", "Project defence"],
    working:
      "Your fillers drop close to zero on topics you have revised out loud, which proves this is a preparation issue rather than a habit.",
    holdingBack:
      "Six fillers a minute on average, clustered at the start of answers, make a correct answer sound uncertain.",
    subMetrics: [
      { label: "Filler frequency", score: 56, source: "audio" },
      { label: "Crutch phrases", score: 60, source: "transcript" },
    ],
    series: [
      { label: "A1", value: 44 },
      { label: "A2", value: 48 },
      { label: "A3", value: 52 },
      { label: "A4", value: 50 },
      { label: "A5", value: 55 },
      { label: "A6", value: 58 },
    ],
    target: 70,
    drills: [
      "Explain one topic a day out loud and restart the sentence every time you say 'um'.",
      "Write the first line of your five most likely viva answers and memorise those openings.",
      "Ask a friend to tap the table each time you use a filler in a five-minute explanation.",
    ],
    liveTips: [
      "Replace the filler with a closed mouth and a breath — nobody notices the silence.",
      "Open with the direct answer, then explain; fillers cluster where you are still deciding.",
    ],
    tutorPrompt:
      "I use about 6 filler words a minute, mostly at the start of answers. Help me build strong opening lines for viva questions.",
  },
  {
    key: "pitch",
    label: "Pitch & Expression",
    score: 72,
    blurb: "Good range — your voice keeps a class listening.",
    definition: "How much your voice moves in pitch, which is what keeps a listener engaged.",
    contexts: ["Seminar presentations", "Group discussions", "Class participation"],
    working:
      "You vary pitch naturally when you explain something you find interesting, and that carries a room.",
    holdingBack:
      "Definition-heavy answers flatten out, so the parts examiners score hardest are the ones that sound the most rehearsed.",
    subMetrics: [
      { label: "Pitch variation", score: 72, source: "audio" },
      { label: "Emphasis on key terms", score: 66, source: "audio" },
    ],
    series: [
      { label: "A1", value: 58 },
      { label: "A2", value: 63 },
      { label: "A3", value: 66 },
      { label: "A4", value: 68 },
      { label: "A5", value: 70 },
      { label: "A6", value: 72 },
    ],
    target: 70,
    drills: [
      "Underline the three key terms in an answer and practise stressing each one.",
      "Read a definition twice — once flat, once with emphasis — and hear the difference.",
      "Present one topic standing up; posture lifts pitch range automatically.",
    ],
    liveTips: [
      "Lift your voice slightly on the term you want the examiner to remember.",
      "Drop your pitch at the end of a point so it sounds finished, not questioning.",
    ],
    tutorPrompt:
      "My voice flattens out when I recite definitions. How do I make textbook answers sound more engaging in a seminar?",
  },
  {
    key: "tone",
    label: "Tone",
    score: 70,
    blurb: "Confident and friendly across most answers.",
    definition: "How you come across — approachable, assured, and appropriate for an academic setting.",
    contexts: ["Viva voce", "Faculty discussions", "Group discussions"],
    working:
      "You sound respectful and open, and you stay level even when a question surprises you.",
    holdingBack:
      "When you are corrected, your tone drops into apology mode and the rest of the answer loses authority.",
    subMetrics: [
      { label: "Warmth", score: 74, source: "audio" },
      { label: "Steadiness under pressure", score: 66, source: "audio" },
    ],
    series: [
      { label: "A1", value: 60 },
      { label: "A2", value: 62 },
      { label: "A3", value: 68 },
      { label: "A4", value: 65 },
      { label: "A5", value: 69 },
      { label: "A6", value: 70 },
    ],
    target: 70,
    drills: [
      "Practise the phrase 'Let me reconsider that' instead of apologising when corrected.",
      "Rehearse one answer where a friend interrupts you mid-way and you recover the thread.",
      "Record a two-minute explanation and mark where your tone goes flat or defensive.",
    ],
    liveTips: [
      "A correction is information, not a verdict — acknowledge it in one line and continue.",
      "Finish answers on a steady, downward tone rather than trailing off.",
    ],
    tutorPrompt:
      "When faculty correct me during a viva my tone becomes apologetic. Give me phrases to recover confidently.",
  },
  {
    key: "pronunciation",
    label: "Pronunciation",
    score: 82,
    blurb: "Clear articulation, with minor slips on technical terms.",
    definition: "How clearly you form words, especially subject-specific terminology.",
    contexts: ["Viva voce", "Lab explanations", "Project defence"],
    working:
      "Your everyday articulation is clear and easy to follow, even at speed.",
    holdingBack:
      "A handful of technical terms — normalisation, deadlock, asymptotic — get rushed, and rushed terms sound like guessed terms.",
    subMetrics: [
      { label: "Clarity", score: 86, source: "audio" },
      { label: "Technical terms", score: 74, source: "audio" },
    ],
    series: [
      { label: "A1", value: 70 },
      { label: "A2", value: 74 },
      { label: "A3", value: 76 },
      { label: "A4", value: 79 },
      { label: "A5", value: 80 },
      { label: "A6", value: 82 },
    ],
    target: 75,
    drills: [
      "Build a list of 20 terms from this semester and say each one aloud, syllable by syllable.",
      "Say every new term three times the day you learn it, not the night before the viva.",
      "Record yourself defining five terms and check each one for a rushed ending.",
    ],
    liveTips: [
      "Slow down by half on the term itself, then return to normal pace.",
      "If you are unsure of a pronunciation, still say it clearly — mumbling costs more marks.",
    ],
    tutorPrompt:
      "Help me drill the pronunciation and definitions of the key technical terms in my current semester subjects.",
  },
  {
    key: "confidence",
    label: "Confidence",
    score: 71,
    blurb: "Assured most of the time; hedging creeps into tough answers.",
    definition: "How assured you sound and how decisively you phrase what you know.",
    contexts: ["Viva voce", "Project defence", "Class participation"],
    working:
      "On revised topics you commit to your answer and defend it, which is exactly what earns credit in a viva.",
    holdingBack:
      "On harder questions you hedge — 'I think maybe', 'sort of' — and your voice dips, so a partly-correct answer reads as a guess.",
    subMetrics: [
      { label: "Vocal confidence", score: 68, source: "audio" },
      { label: "Verbal confidence", score: 74, source: "transcript" },
    ],
    series: [
      { label: "A1", value: 52 },
      { label: "A2", value: 58 },
      { label: "A3", value: 62 },
      { label: "A4", value: 66 },
      { label: "A5", value: 69 },
      { label: "A6", value: 71 },
    ],
    target: 75,
    drills: [
      "Rewrite three hedged sentences from your last attempt into direct statements and say them aloud.",
      "Practise the honest fallback: 'I am not certain, but here is what I do know…' — it beats mumbling.",
      "Answer three questions a day from a topic you find hard, out loud, standing up.",
    ],
    liveTips: [
      "State your answer first, qualify second — never the other way round.",
      "Keep your volume level when you are unsure; volume is what the examiner reads as confidence.",
    ],
    tutorPrompt:
      "I hedge a lot when I am unsure in a viva. Give me confident phrasing I can use when I only partly know an answer.",
  },
  {
    key: "language",
    label: "Language & Structure",
    score: 74,
    blurb: "Strong grammar; intros and conclusions are still thin.",
    definition: "How well-formed your sentences are and how clearly your answers are organised.",
    contexts: ["Viva voce", "Seminar presentations", "Project defence", "Written vivas"],
    working:
      "Your grammar is consistently strong and your sentences stay clean even in long explanations.",
    holdingBack:
      "Answers start mid-thought and stop without a conclusion, so a good explanation loses its shape.",
    subMetrics: [
      { label: "Grammar", score: 84, source: "transcript" },
      { label: "Vocabulary", score: 71, source: "transcript" },
      { label: "Answer structure", score: 66, source: "transcript" },
    ],
    series: [
      { label: "A1", value: 61 },
      { label: "A2", value: 64 },
      { label: "A3", value: 68 },
      { label: "A4", value: 70 },
      { label: "A5", value: 72 },
      { label: "A6", value: 74 },
    ],
    target: 75,
    drills: [
      "Use the point–reason–example–summary shape for every practice answer this week.",
      "Add ten domain terms per subject to your vocabulary sheet and use each in a spoken sentence.",
      "End every answer with a one-line summary, even in casual class discussion.",
    ],
    liveTips: [
      "Open by restating the question in one line so your answer has a frame.",
      "Signpost long answers — 'there are three parts to this' — and keep the count.",
    ],
    tutorPrompt:
      "Teach me a repeatable structure for viva answers, with strong openings and one-line conclusions.",
  },
];

/* ============================================================
   Attempt model — links each trend bar to a real practice or
   assessment attempt the student has taken.
   ============================================================ */

export type CommAttemptPoint = {
  id: string;
  kind: "Assessment" | "Practice";
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  chapter: string;
  title: string;
  /** Short label under the bar, e.g. "12 Aug". */
  dateLabel: string;
  /** Full date, e.g. "12 August 2026". */
  dateFull: string;
  /** The attempt's overall score (from the subject data). */
  overallScore: number;
  href: { to: string; params: Record<string, string> };
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Deterministic dates: one attempt roughly every 9 days, ending "today". */
function attemptDates(count: number) {
  const base = new Date(Date.UTC(2026, 7, 28));
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - (count - 1 - i) * 9);
    return {
      dateLabel: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`,
      dateFull: `${d.getUTCDate()} ${MONTHS_FULL[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
    };
  });
}

let cachedAttempts: CommAttemptPoint[] | null = null;

/**
 * The last N attempts (assessments + practice sets) that already carry a
 * score in the subject data, oldest → newest. Deterministic.
 */
export function getCommAttempts(count = 6): CommAttemptPoint[] {
  if (!cachedAttempts) {
    const pool: Omit<CommAttemptPoint, "dateLabel" | "dateFull">[] = [];

    for (const s of currentAcademicTerm.subjects) {
      const detail = getAcademicSubjectDetail(s.id);
      if (!detail) continue;

      for (const a of detail.assessmentItems) {
        if (!a.attemptedAt) continue;
        pool.push({
          id: a.id,
          kind: "Assessment",
          subjectId: detail.subject.id,
          subjectCode: detail.subject.code,
          subjectName: detail.subject.name,
          chapter: a.chapterName,
          title: a.title,
          overallScore: a.lastScore,
          href: {
            to: "/academic/dashboard/$subjectId/assessments/$assessmentId/result",
            params: { subjectId: detail.subject.id, assessmentId: a.id },
          },
        });
      }

      for (const p of detail.practiceItems) {
        if (!p.attemptedAt) continue;
        pool.push({
          id: p.id,
          kind: "Practice",
          subjectId: detail.subject.id,
          subjectCode: detail.subject.code,
          subjectName: detail.subject.name,
          chapter: p.chapterName,
          title: `Practice set ${p.setIndex} — ${p.topicName}`,
          overallScore: p.lastScore,
          href: {
            to: "/academic/dashboard/$subjectId/practice/$practiceId/result",
            params: { subjectId: detail.subject.id, practiceId: p.id },
          },
        });
      }
    }

    // Round-robin across subjects, alternating practice and assessment, so the
    // timeline reads like a real spread of the student's work.
    const bySubject = new Map<string, typeof pool>();
    for (const item of pool) {
      const list = bySubject.get(item.subjectId) ?? [];
      list.push(item);
      bySubject.set(item.subjectId, list);
    }
    const queues = [...bySubject.values()].map((list) => {
      const practice = list.filter((x) => x.kind === "Practice");
      const assessments = list.filter((x) => x.kind === "Assessment");
      const out: typeof pool = [];
      for (let i = 0; i < Math.max(practice.length, assessments.length); i++) {
        if (practice[i]) out.push(practice[i]!);
        if (assessments[i]) out.push(assessments[i]!);
      }
      return out;
    });
    const mixed: typeof pool = [];
    for (let round = 0; mixed.length < 12; round++) {
      let added = false;
      for (const q of queues) {
        const item = q[round];
        if (item) {
          mixed.push(item);
          added = true;
        }
        if (mixed.length >= 12) break;
      }
      if (!added) break;
    }

    const picked = mixed.slice(0, 12);

    const dates = attemptDates(picked.length);
    cachedAttempts = picked.map((p, i) => ({ ...p, ...dates[i]! }));
  }

  return cachedAttempts.slice(-count);
}

export type CommTrendPoint = CommAttemptPoint & {
  /** This signal's score on that attempt. */
  value: number;
};

/** Maps a signal's stored series onto the student's real recent attempts. */
export function getSignalTrend(signal: CommSignal): CommTrendPoint[] {
  const attempts = getCommAttempts(signal.series.length);
  return signal.series.map((point, i) => {
    const attempt = attempts[i];
    if (!attempt) return null;
    return { ...attempt, value: point.value };
  }).filter((x): x is CommTrendPoint => x !== null);
}
