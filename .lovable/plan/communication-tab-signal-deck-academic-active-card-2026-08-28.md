# Communication tab: signal deck + academic active card

Rebuild the Communication subtab in the Academic Agent student dashboard using the coverflow "deck of cards + active card below" pattern from the Resume Agent report, but with the detail panel rewritten for academics.

## What the student sees

**1. Header strip**
Overall Communication score out of 100, band pill, and a line like "8 signals scored across your last 14 practice and assessment attempts".

**2. The deck (top)**
A looping 3D coverflow carousel of 8 communication signals — the centre card is large, coloured by its band, and neighbours fan out on both sides. Arrow keys and clicking a card change the selection. Each card shows: index, icon, signal name, score /100, band label, one-line blurb, and a progress bar.

Signals (rebuilt from the existing communication data, regrouped from 4 categories into 8 cards):
Speech Rate, Pauses & Flow, Filler Words, Pitch & Expression, Tone, Pronunciation, Confidence, Language & Structure.

**3. Active card (below the deck)**
Opens for whichever signal is centred. Academic framing — no interview evidence, no transcript quotes, no "stronger answer" rewrite. Sections:

- **Header band** — icon, signal name, score ring, band, one-line description of what the signal measures.
- **Where this shows up** — the academic situations this signal affects: viva voce, lab explanations, seminar presentations, class participation, group discussions, project defence.
- **Your read** — two tiles: "What's working" and "What's holding you back", written from the cumulative score, not from a single attempt.
- **Trend across attempts** — a small sparkline/bar strip of this signal over the last 6 practice + assessment attempts, with a "vs last 3 attempts" delta and how it compares to the class-safe target band.
- **Signal make-up** — the sub-metrics feeding the score (e.g. Confidence = Vocal + Verbal) as labelled bars, each tagged Audio or Transcript.
- **Build this skill** — 3 concrete drills a student can do this week (e.g. "Explain one DBMS topic in 60 seconds out loud, then cut every filler"), plus 2 in-the-moment tips for the next viva or class answer.
- **Actions** — "Ask AI Tutor about this" and "Start a practice attempt" buttons, wired to the existing tutor and practice entry points.

## Technical notes

- New `src/components/academic/dashboard/comm-deck.tsx` — the coverflow deck, adapted from the Resume Agent's `comm-deck.tsx` (self-contained, presentation only).
- New `src/components/academic/dashboard/comm-signal-detail.tsx` — the academic active card.
- Extend `src/components/academic/dashboard/communication-data.ts` with an 8-signal model: score, band, blurb, sub-metrics, per-attempt series, academic contexts, drills, and live tips. Static demo data, deterministic — matches the existing mock-data approach.
- Rewrite `communication-insights.tsx` to render header + deck + active card with local `useState` for the selected signal. The current 4-card bento is replaced.
- Colours come from the existing band helpers in `subject-shared` and design tokens; no hardcoded hex outside the band map.
- No backend, no store changes.
