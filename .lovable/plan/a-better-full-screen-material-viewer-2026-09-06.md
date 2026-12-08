# A better full-screen material viewer

Make the "Open" experience for learning materials feel like a modern reading workspace: clean layout, real document rendering, highlight-to-ask, and transcripts for video.

## What the student sees

**Cleaner full-screen layout**
- A slim top bar: material icon, title, breadcrumb (chapter · topic), and on the right a compact set of actions — zoom/fit for documents, "Open original", and a Tutor toggle.
- The material fills the space; the AI Tutor sits on the right and can be collapsed to a narrow rail, matching the focus-mode behaviour we already use in lessons.
- A left strip lists the other materials for this topic so the student can move between them without going back.
- Keyboard: Esc closes, T toggles the tutor, arrow keys move between pages/slides.

**Highlight to ask (PDFs, notes, slides, transcripts)**
- Selecting any text in the document raises a small floating bar with three actions: **Ask Tutor**, **Explain simply**, **Save as note**.
- The picked text appears as a quoted chip above the tutor's message box, so the student sees exactly what the question is attached to, and can clear it.
- Highlights persist per material on the device, are listed in a "Highlights" panel, and clicking one jumps back to that spot.
- Where a document can't expose selectable text (a scanned page or an image), the student can instead drag a box over the region; the tutor gets "this area of page 3" plus the page context. Images get a single "Ask about this diagram" action.

**Video and YouTube**
- Player on top, transcript underneath, synced: the current line highlights as the video plays, clicking a line seeks there.
- Transcript text is selectable and feeds the tutor the same way, plus the timestamp.
- If no transcript exists, the student sees a calm "Transcript not added yet" note rather than fake lines, and the tutor says it can only answer generally about the video.

## What the uploader (Ops admin) does

- The material dialog gains a **Transcript** section that appears for video and YouTube materials: paste a transcript, or paste timestamped lines (`00:12 text`) which we parse into cues.
- A short helper line explains why: "The AI Tutor answers questions about this video from its transcript."
- Video materials without a transcript show a "No transcript" warning chip in the materials list so gaps are visible.
- Documents get an optional **Summary / notes** field used as reading context for the tutor.

## Technical notes

- Extend `ContentMaterial` in `src/data/mockStore.tsx` with optional `transcript` (raw text) and `transcriptCues` (`{ t, text }[]`) plus `summary`; pass them through `src/data/academic-bridge.ts` and the `LearningItem` type in `src/components/academic/subject-detail.ts`. Existing seeds stay valid since the fields are optional; add a real transcript to one DBMS video seed for the demo.
- Rewrite `src/components/academic/study/material-viewer.tsx` into a small folder (`study/viewer/`): `material-viewer.tsx` (shell + layout + keyboard), `doc-pane.tsx` (PDF/slides/image with zoom, page nav, region select), `video-pane.tsx` (player + synced transcript), `selection-bar.tsx` (floating highlight actions), `highlights.ts` (localStorage store keyed by material id). The existing `TutorRail` moves out unchanged into `viewer/tutor-rail.tsx`.
- PDFs render in the existing iframe with a page-aware toolbar; text selection inside a cross-origin iframe isn't readable, so selectable reading text comes from the material's extracted text/summary pane beside it, and region-select covers the rest. Same-origin PDFs under `/materials/` keep working.
- Tutor context (`TutorContext`) already carries `selection` and `timestamp`; add `page` and `region` so prompts can say where the question came from.
- Ops changes live in `src/routes/ops.subjects.$subjectId.tsx` (material dialog + row warning chip) and the `saveMaterial` action in `mockStore.tsx`.
- No backend work; everything stays in the existing mock store and localStorage.
