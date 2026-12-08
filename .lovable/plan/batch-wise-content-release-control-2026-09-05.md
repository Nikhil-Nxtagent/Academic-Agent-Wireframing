# Batch-wise content release control

Give Operations Admin per-batch control over what a batch can access in a subject, so universities can either leave everything open (today's behaviour), force linear progression, or hand-release chapters/topics in step with their academic calendar.

## Three release modes (per batch, per subject)

1. **Open** (default, unchanged) — every chapter, topic, practice set and assessment is available from day one.
2. **Sequential** — the batch works linearly. Chapter 1 / Topic 1 is open; Topic 2 unlocks only when Topic 1 is finished, and the next chapter unlocks when the previous chapter is finished. Practice attached to a topic unlocks with the topic; a chapter's assessment unlocks when its topics are done.
3. **Scheduled release** — nothing is open unless the admin opens it. The admin ticks chapters/topics open (or sets a "opens on" date), matching the real teaching calendar.

A "finished" topic means: its interactive lesson/materials marked done, and at least one practice attempt on that topic at or above a pass mark the admin sets (default 60%). Both conditions are configurable — the admin can require only materials, only practice, or both.

## Operations Admin screens

**New tab on the batch page (`/ops/batches/:batchId`) — "Content access"**
- One row per subject the batch is enrolled in, each with a mode selector (Open / Sequential / Scheduled).
- For Sequential: completion rule toggles (require materials viewed, require practice pass, pass mark), and whether assessments follow the same gate.
- For Scheduled: an expandable chapter → topic tree with open/closed switches, an optional release date per row, bulk actions (open all in chapter, close all), and a summary chip ("6 of 18 topics open").
- A copy action: apply this subject's settings to other batches.

**Subject page (`/ops/subjects/:id`)** gains a small "Access by batch" panel showing each enrolled batch's mode and open count, linking to the batch page. Every change goes through the existing audit wrapper.

## What the student sees

- **Study tab** — locked topics show a lock icon and are not clickable; the tooltip explains why ("Opens after you finish Topic 1" or "Opens on 12 Sep"). The next unlockable topic is highlighted as "Up next".
- **Practice tab** — practice sets for locked topics render as locked cards with the same reason; open ones behave exactly as today.
- **Assessments tab** — locked assessments show the lock and the unlock condition instead of Start.
- **Subject dashboard / flashcards** — flashcards from locked topics are excluded from the deck when a gate is active.
- In Open mode nothing changes anywhere.

## Technical notes

- New store entities: `BatchContentAccess` (batchId, subjectId, mode, sequential rule settings) and `TopicRelease` (batchId, subjectId, chapterId/topicId, open, opensAt). Both carry `institutionId` and go through the audit wrapper, same as existing ops entities.
- `src/data/academic-bridge.ts` publishes an `access` block per subject: resolved mode plus the open/locked map for the active batch, so the Academic Agent reads one snapshot as it does today.
- The student app currently has no batch identity. Add a demo student batch resolution in the bridge: the first batch enrolled in the subject, overridable from `/ops/settings` with a "Demo student batch" picker so any batch's gating can be demonstrated.
- A single `useContentAccess(subjectId)` hook returns `{ mode, isTopicOpen, lockReason, nextTopicId }`; Study `topic-tree.tsx`, the practice list, the assessments route and the flashcard deck consume it. Locking is presentation-level gating on top of existing data — no change to practice/assessment engines.
- Topic completion is derived from the existing local progress (lesson/material completion keys and practice attempt history in localStorage) — no new tracking system.

## Build order

1. Store model + actions + audit wiring
2. Batch "Content access" tab (modes, sequential rules, scheduled tree)
3. Bridge publish + `useContentAccess` hook + demo batch setting
4. Student gating in Study, Practice, Assessments, Flashcards
5. Subject page "Access by batch" summary panel
