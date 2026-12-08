# Speaker-notes PDF: Academic Agent slide deck

Produce a PDF document at `/mnt/documents/academic-agent-slide-notes.pdf` — detailed speaker notes for a 6-slide deck about the Academic Agent. You can hand it to a slide generator or read it while presenting.

## Core narrative

The student and their mastery journey is the spine of the deck. The Academic Agent surrounds that journey with Learn & Flashcards, Practice & Assessment, Insights & Improvement — and an **AI Tutor Agent** that runs alongside all of them.

Language throughout the notes: call it the **AI Tutor Agent**, not a chatbot. Emphasize agentic behavior — it observes performance signals, decides what the student needs next, and takes action: authoring custom practice tests from attempt history and Bloom gaps, scoping itself automatically to the subject/chapter/topic the student is on, nudging when a student stalls or over-practices without learning, opening the right material, and running guided walkthroughs. Chat is only one of its interfaces. It gets a strong, prominent role at every stage of the journey, and a dedicated highlight callout on slides 2 and 4 — while the student's journey and subject mastery stay the central story.

## Deck structure (6 slides)

1. **The problem & the promise** — students study scattered material with no feedback loop and no one to ask at 11pm. The Academic Agent pairs a complete subject workspace with features that meet students at every step — plus an AI Tutor Agent that acts, not just answers.
2. **The student journey** — the mastery loop is the spine: Learn (materials + interactive lessons) → Reinforce (flashcards) → Practice (multimedia + adaptive tests) → Assess → Improve (reports) → back to Learn. A dedicated callout box shows the AI Tutor Agent acting at each stage: context-aware scoping, "Ask tutor about this" on materials, explain-mode from flashcards, auto-authored practice from past attempts, stall/over-practice nudges, doubt-clearing any time. Diagram of the loop with the agent's touchpoints marked.
3. **Learn & Flashcards** — Study workspace per topic: chapter materials with the tutor agent in a split-pane beside the document, interactive lessons with checkpoints, 3D flip flashcards with session scores and "why this answer" explanations — every wrong answer one click from an agent explanation already scoped to that topic.
4. **Practice & Assessment + the AI Tutor Agent** — multimedia MCQ practice (text, image, video, audio stems; image options), full-screen player, computer-adaptive tests (Elo-style ability estimate, difficulty adapts live, mastery 0–100). Agentic highlight: the tutor agent reads attempt history, weak topics and Bloom coverage, then generates a custom practice test the student launches in one click — no configuration.
5. **Insights & Improvement** — Area of Improvements: overview KPIs, RAG score rings, per-attempt report cards, weak-topic drill-downs — each with an "Ask AI Tutor Agent" action and one-click agent-built remediation practice, closing the loop from insight back to action.
6. **Why it works / outcomes** — a closed feedback loop where every attempt becomes data, adaptive difficulty keeps students in the zone of proximal development, and an agent turns that data into the next best action — with the student in the center. Call to action.

## PDF format

- One section per slide: slide number + title, on-slide headline with 3–5 short deck-ready bullets, a "Speaker notes" block (~150–250 words) for the detailed walkthrough, and a "Key talking points" list.
- Slide 2 includes a loop diagram with the AI Tutor Agent touchpoints (rendered with reportlab shapes, not ASCII art).
- Slides 2 and 4 carry a visually distinct "AI Tutor Agent in action" callout box.
- Title page with deck title, subtitle, and date.
- Clean layout: heading styles, generous margins, consistent slide-number callouts.
- Generated with reportlab (DejaVu font registered for safe glyphs); then visually QA'd via pdftoppm page images — checking overflow, spacing, contrast, diagram alignment — and iterated until clean.
