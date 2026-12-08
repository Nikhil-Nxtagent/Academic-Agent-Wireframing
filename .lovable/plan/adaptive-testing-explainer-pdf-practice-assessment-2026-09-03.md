# Adaptive testing explainer PDF (Practice + Assessment)

Produce a single reference document at `/mnt/documents/adaptive-testing-guide.pdf` that explains how computer-adaptive testing works in this platform — the concept, why it is used, the exact algorithm as implemented, and everything a backend engineer needs to rebuild it server-side. It covers both the Practice module and the Assessment module.

No app code changes. This is a document deliverable only, generated from the real implementation in `adaptive-engine.ts`, `irt.ts`, `item-calibration.ts`, `practice-engine.ts`, `assessment-engine.ts` and the attempt stores, so the numbers in the doc match the running code.

## Document outline

1. **Cover + how to read this** — audience: backend/platform engineer; what is frontend-only today and what must move server-side.
2. **The concept in plain terms** — fixed test vs adaptive test; why serving the next item based on how you are doing measures mastery in fewer questions; what "ability" and "confidence" mean to a student.
3. **Why we use it here** — shorter tests, per-topic mastery from few items, resistance to guess-and-scroll, fair comparison across students who saw different questions, and honest confidence bands instead of a bare percentage.
4. **The hybrid Elo + IRT model** — why neither alone: Elo works from question one but is order-dependent; IRT is order-independent and information-weighted but needs a few responses. How the blend ramps over the first items, with the actual constants and formulas used (item parameters a/b/c seeding, 3PL probability, Fisher information, MAP estimate with the normal prior, SE, stopping thresholds for Standard vs High precision).
5. **The request/response lifecycle** — step-by-step trace of one adaptive attempt: start attempt, select item, serve item without the answer key, receive response, score it, update ability, decide stop or continue, finalise mastery report. Presented as a sequence diagram in text plus a state list.
6. **Practice module specifics** — admin config fields, pool eligibility rules, guardrails (small pool, fallback to non-adaptive), partial credit for multi-select, resumability of a served sequence.
7. **Assessment module specifics** — everything practice has, plus: batch assignment and open/close windows with late allowance, proctoring signals collected alongside the attempt, non-MCQ answer types (short text, essay, code, voice) and how rubric-graded items feed a 0–1 score into the same ability update, and why grading must be server-side.
8. **Backend engineer's build guide** — the core section:
   - Tables required: items with calibrated parameters and exposure counts, attempts, attempt_items (served sequence with per-item theta/SE snapshot), responses, mastery reports, topic mastery, proctoring events.
   - API surface: `POST /attempts`, `GET /attempts/{id}/next-item`, `POST /attempts/{id}/responses`, `POST /attempts/{id}/finish`, `GET /attempts/{id}/report` — with request/response shapes and the invariants each must hold.
   - Server-authority rules: answer keys, rubrics and item parameters never leave the server; item selection and scoring are server-only; the client only renders and posts responses.
   - Statelessness and concurrency: attempt state is the source of truth, selection must be idempotent per position so a retry or refresh cannot leak a second item.
   - Item calibration as a background job: how exposure-weighted drift replaces the current localStorage calibration, plus a cold-start policy for new items.
   - Determinism, seeding and exposure control so repeat attempts are stable but not identical.
   - Migration mapping: which current frontend module becomes which backend service, and what the frontend keeps.
9. **Worked numeric example** — one 6-item attempt with real numbers at each step (theta, p, information, SE, stop decision), so the engineer can unit-test their port against it.
10. **Validation checklist** — the invariants and edge cases a correct backend must pass (all-correct and all-wrong convergence, pool exhaustion, minimum-question floor, precision targets, partial credit bounds).

## Technical notes

- Generated with a Python/ReportLab script in `/tmp`, using the existing indigo/purple brand styling from the earlier speaker-notes deck for consistency.
- Formulas rendered as readable monospaced lines, not images; diagrams as ASCII/vector boxes.
- Every constant quoted in the doc is read from the source files rather than restated from memory.
- Output is visually QA'd page by page (rendered to images, inspected, fixed, re-rendered) before delivery.
