# Coverage gap: Operations Admin → Academic Agent

## What I found

Operations Admin already authors almost everything: subject meta, chapters/topics, materials, question bank, flashcards, practice sets, assessments with batch-wise schedules, interactive lessons, and institution branding. The bridge (`src/data/academic-bridge.ts`) already packages *all* of it into a snapshot.

The problem is on the consuming side. Only **two** student surfaces read the snapshot:

- Flashcards section — and only additively (Ops cards are prepended to a generated demo deck).
- Interactive Learn lesson panel — the one true override.

Everything else in the Academic Agent still renders from hardcoded files (`mock-data.ts`, `subject-detail.ts`, `bloom-data.ts`, `report/mock-data.ts`, the code lesson catalog).

## What is missing (Ops-authored, student never sees it)

| Student surface | Status | Ops data that exists but is ignored |
|---|---|---|
| Subject dashboard KPIs / cards | Not wired | subject meta, credits, outcomes |
| Topic heat map | Not wired | chapters/topics with difficulty, bloom, published |
| Bloom breakdown + radar | Not wired | `bloomTargets` authored in Subject setup |
| Study → Materials tab | Not wired | authored materials per chapter/topic |
| Study → topic tree | Not wired | topic ordering, published/assessed flags |
| Practice (subject + custom practice) | Not wired | practice sets and the question bank |
| Assessments list | Not wired | assessments + batch-wise schedules/windows |
| Reports & question review | Not wired | question bank; needs real attempt records |
| Improvements tab | Not wired | follows from practice/assessment wiring |
| Student shell branding | Not wired | institution name, logo, accent colour |
| AI Tutor | No Ops entity at all | nothing exists to configure |
| Programs / batches / students / faculty / calendar | No student surface | authored, but nothing consumes them |

## Proposed fix

### Step 0 — the current demo data becomes a partner institution

Rather than leaving the student demo content stranded in mock files, it is imported into the Operations Admin store as a real partner university (the existing demo institution). Every current demo subject, chapter, topic, material, flashcard, practice set, assessment and interactive lesson is seeded as authored Ops content owned by that institution.

Result: the demo looks and behaves exactly as it does today — same subjects, same content, same numbers — but it is now fully visible and editable in Operations Admin, and an operator can change something there and watch the Academic Agent update. New client universities start empty and get authored from scratch.

### Then wire the student side to read the snapshot

1. **Shared resolver hook** — one hook that returns the Ops subject for the active institution, so every surface uses the same rule instead of each importing mock files.
2. **Structure**: chapters, topics, materials, topic tree, heat map, subject KPIs, bloom targets/radar.
3. **Practice**: subject practice sets and Custom Practice draw from the Ops question bank (manual picks and auto rules both honoured), with attempt settings (shuffle, reveal, retakes, time limit) respected.
4. **Assessments**: list, availability and lock state come from Ops assessments plus the batch schedule window for the student's batch.
5. **Reports**: attempts stored against real question ids so the report and question review show the actual authored questions and explanations.
6. **Branding**: student shell reads institution name/logo/accent from the snapshot.
7. **Flashcards**: switch from "prepend" to "replace when Ops has cards".


## Batch = section

Batch and section are one and the same concept on this platform, so they are treated as a single entity ("batch/section", e.g. CSE-2026-A) rather than two levels. This is folded into the work above:

- Ops keeps one list of batches/sections; students are assigned to exactly one, and moving a student means moving them between batches.
- The demo seed maps the existing demo students into demo batches/sections, and the demo student the Academic Agent logs in as belongs to one of them.
- Assessment scheduling is per batch/section, and the student only sees assessments scheduled for their own batch, with that batch's open/close window driving available / live / closed state.
- Subject enrolment happens at the batch level, so the student's subject list follows from their batch.

## AI Tutor configuration in Operations Admin

A new **AI Tutor** area, configurable at two levels: institution-wide defaults (`/ops/settings` → Tutor) and per-subject overrides (a Tutor tab on the subject page). Anything left blank at subject level inherits the institution default.

**Identity and voice**
- Tutor display name, avatar/icon, greeting message, and short "what I can help with" blurb.
- Persona: tone (formal / friendly / socratic / exam-coach), verbosity (brief / balanced / detailed), language and reading level.
- Whether the tutor addresses the student by name.

**Modes**
- Enable/disable each mode: Learn, Doubt, Custom Practice, Walk-through — per subject.
- Rename mode labels, set the description shown in the composer, and choose the default mode when the drawer opens.
- Per-mode behaviour: how many clarifying questions to ask before answering, whether to give hints before answers, and whether to end with a follow-up prompt.

**Teaching rules**
- Answer policy: always explain reasoning, give hints first, or answer directly.
- Solution gating: refuse to give final answers for questions marked as assessed, or during a live assessment window.
- Bloom target — steer explanations toward the subject's configured Bloom levels.
- Worked-example style and step limit; whether to always end with a check-for-understanding question.

**Scope and grounding**
- Which sources the tutor may draw on: authored materials, chapter/topic content, the question bank, interactive lessons.
- Strict-syllabus toggle — stay within the subject's chapters and decline off-syllabus questions with a configurable message.
- Auto-scope from the student's current page (subject / chapter / topic) on or off, and whether students may widen scope manually.

**Prompts and content**
- Institution-level base instructions plus per-subject additional instructions (free text).
- Per-chapter and per-topic guidance notes injected when that scope is active (e.g. "emphasise 3NF vs BCNF distinction").
- Curated starter prompts / suggested questions per subject and per chapter, shown in the tutor empty state.
- Glossary of subject terms and preferred notation the tutor should use.
- Banned topics / phrases and a fallback message when a request is refused.

**Practice integration**
- Whether the in-chat Custom Practice pulls from the authored question bank, and which chapters/difficulty/Bloom mix it may draw from.
- Max questions per in-chat practice run, and whether explanations are shown immediately.

**Guardrails and limits**
- Daily message cap per student, session length, and rate limiting.
- Academic-integrity mode: block direct answers to assessment questions, log attempts.
- Escalation: after N unresolved turns, suggest contacting the assigned faculty.

**Availability and rollout**
- Publish state (draft / live), and availability per batch/section so the tutor can be piloted with one batch.
- Optional availability window (e.g. disabled during exam weeks).

**Operator tooling**
- Live preview panel inside the Tutor tab that opens the real tutor UI with the current config applied.
- Reset-to-default and a copy-config-from-another-subject action.
- Config changes flow through the existing audit log and are published to the student app via the same snapshot bridge.


## Technical notes

- The seed step converts the existing mock files (`mock-data.ts`, `subject-detail.ts`, `bloom-data.ts`, flashcard/lesson catalogs) into Ops store records at first load, tagged to the demo institution — the mock files stay as the seed source, they just stop being read directly by student components.
- Interactive lessons stay code-authored in the catalog and are referenced by key, so the DBMS lessons and SQL exercises keep working unchanged.
- Report/attempt history remains generated for the demo so existing charts stay populated; new attempts write against real question ids.
- The Tutor config adds `TutorConfig` (institution-level) and per-subject overrides to the store, published through the same snapshot; the tutor provider resolves subject override → institution default → built-in default. Tutor responses stay the existing scripted demo behaviour — the config drives persona, modes, scope, prompts and guardrails around it.
- All other changes are read-side.
- `academic-bridge.ts` already builds every field listed above (chapters, materials, practiceSets, assessments, schedules, questions, bloomTargets, institution) — they simply have no reader.
- A seed-version bump is needed so machines with a saved store snapshot pick up the imported demo content.
