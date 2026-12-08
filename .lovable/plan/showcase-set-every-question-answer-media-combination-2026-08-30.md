# Showcase set: every question/answer media combination

Make Practice Set 2 under **Data vs. Information** (DBMS) a demo-ready showcase where each of its 8 questions uses a different combination of question media and answer media, so the variety of the format is obvious in a demo.

## The 8 questions

| # | Question stem | Options | Type |
|---|---|---|---|
| 1 | Plain text | Text options | Single choice |
| 2 | Long paragraph / scenario | Text options | Single choice |
| 3 | Image (ER diagram) | Text options | Single choice |
| 4 | Text | Image options (2-column grid of Venn diagrams) | Single choice |
| 5 | Image (table with repeating group) | Image + text combined options (thumbnail with a caption under each) | Multi-select |
| 6 | Video clip (mp4 player, inline) | Text options | Single choice |
| 7 | YouTube embed | Image options | Single choice |
| 8 | Text with a data snippet | True / False | True-false |

Each question keeps a written explanation shown per the set's reveal mode, and the results screen review shows the same media so the demo reads well end to end.

## Media used

- Existing bundled SVGs: `er-diagram`, `normal-forms`, `join-inner`, `join-left`, `join-full`, `join-outer-only`.
- Two new small SVGs for the "data vs information" theme (a raw-records card and a summarised-chart card) so the image-option questions are topic-relevant rather than generic joins.
- The existing sample mp4 clip for the video stem, and a public YouTube lecture URL for the embed stem.

## Technical notes

- Add a `showcaseQuestions()` spec list in `src/components/academic/practice/practice-engine.ts`, ordered to guarantee one question per combination.
- In `buildDemoQuestions`, when the practice item is a showcase target (topic `dbms-c0-t0`, `setIndex === 2`), return the 8 showcase specs in fixed order instead of the seeded sample from the generic demo pool; all other practice cards keep today's behaviour.
- Confirm `question-media.tsx` renders `youtube` stems via the existing `youtubeEmbedUrl` helper, and that `option-grid` handles an option carrying both text and an image; extend the option renderer only if the combined case is not already styled.
- No Operations Admin, store, or route changes; nothing in the assessment flow is touched.

## Verification

TypeScript check, build log, and a browser pass through Practice Set 2: confirm all eight questions render their media, answers select correctly (including multi-select and true/false), and the result review shows the same media.
