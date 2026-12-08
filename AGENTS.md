<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Super Admin access control lives in src/lib/access.ts (browser-only demo store): admins hold per-organisation assignments with View/Edit/Create/Delete perms, module list mirrors the Operations Admin sidebar, OpsShell enforces them for the active organisation; Super Admin pages are /super (dashboard), /super/organisations, /super/admins sharing src/components/super — why: one place defines and applies permissions.
- Faculty-portal drill-downs (dashboard section rows, weakest topics, assessment topics) open StudentDrilldownDialog, which reuses StudentExplorer with initialFilters — why: drill-down lists keep the exact Student Details columns and filters in one place.
- Question audio (TTS) rules live in src/lib/ops/tts.ts (targets, block checks, text checks); jobs run in src/components/ops/subject/tts-jobs.ts outside React and TtsAutoRunner (mounted in OpsShell) regenerates audio for edited read-aloud text and recovers queued jobs — why: forms, cards, student visibility and the viva room share one definition of "audio ready".

- Paper count rules live in src/lib/ops/buckets.ts: integer bucket × difficulty × BTL allocation is shared by save checks and attempt draws, while paper-check.ts adapts published bank questions — why: three-way quotas need exact integer feasibility, not independent filters or layered flow.

- Question rules live in src/lib/ops/question-rules.ts (validateQuestion, withType, isUsable, levelsOf) and Excel row mapping in src/lib/ops/question-excel.ts; the question dialog and the Excel import both call validateQuestion; deleting a question deactivates it (active: false) and named question buckets live in store `questionBuckets` — why: one definition of a valid, usable question for the form, the import and every count.

- Buckets-mode rules (pool, gives, pins, position layout, paper draw) live in src/lib/ops/set-buckets.ts; SetBucketsEditor, the set cards and both student engines all call checkSetBuckets / drawSetPaper through ctxFor; the bucket library UI is SubjectBucketsTab and bucket deletion is soft (active: false) — why: forms, re-checks and attempts must agree on which paper is valid.

- Set-level rules (filters, field ranges, pick-from-bank checks, calculated total marks, shuffle mode, option scoring) live in src/lib/ops/set-rules.ts; both set dialogs (via SetFormParts), the set cards, both student engines and both attempt stores call them; deleting a practice set or assessment deactivates it (active: false) — why: the form, the re-checks, the drawn paper and the marks must follow one definition.

- Papers are built only by generatePaper in src/lib/ops/generate-paper.ts (student engines pass the student id, the admin preview passes null); the same file owns the seen-questions history (recordSeen / loadSeen), and an assessment's paper is saved in its in-progress record and reused on resume — why: attempts and previews must order, shuffle and rotate questions by one definition.
- Eligibility is checked by `checkEligibility` in `src/lib/ops/eligibility.ts` for both dialogs and cards and all publication actions; audio jobs compare effective spoken text before accepting a result — why: panels and publishing must agree, and older generation results must never overwrite newer text.
- Assessment publication snapshots store pool IDs and per-bucket membership in `src/lib/ops/published-pool.ts`; `src/lib/ops/edit-locks.ts` enforces transitions at the Operations store mutation boundary, including bulk/Excel actions, and uses the existing assessment progress store to guard unpublish — why: new bank questions cannot silently alter a published paper, and UI locks cannot be bypassed by another editor.
