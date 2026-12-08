# Highlight-to-ask in Learn focus mode + a live AI Tutor

Two things: the same "select text → ask the tutor" behaviour you have on materials, now inside the Learn lesson (especially focus mode), and a tutor that actually answers in real time for the demo.

## 1. Select text in a lesson and ask

- Selecting any text inside a lesson (focus mode or normal) raises the same small floating bar used on materials: **Ask Tutor**, **Explain simply**, **Save as note**.
- The selected text shows as a quoted chip above the tutor's message box, so it's clear what the question is attached to; it can be cleared.
- Saved notes are listed in a "Highlights" panel for that lesson and the highlighted text stays visibly marked while you read.
- When the tutor is docked on the right in focus mode, asking from a selection sends straight into that open conversation instead of opening a new panel.
- The tutor always receives the whole lesson as background (subject, chapter, topic, section headings and body text) plus the selected snippet and which section it came from, so answers are grounded in what's on screen.

## 2. A live, real-time AI Tutor

- The tutor replies come from a real model instead of the scripted responses, streaming word by word so the demo shows genuine back-and-forth.
- It answers with the lesson content, the current topic and any highlighted text as context, and keeps the conversation history so follow-up questions work.
- The scripted flows that build practice tests and list materials stay as they are — those return real app data and shouldn't be invented by a model.
- If the model is unreachable or out of credits, the tutor falls back to today's scripted reply and shows a small notice, so a demo never dead-ends.
- No API key from you is needed: the app's built-in AI (Lovable AI) covers this and is billed to the workspace. If you'd rather use your own OpenAI key, say so and I'll wire that instead — it's a small change to the same server call.

## 3. It must feel like a shipped product, not a demo

- Remove demo/mocked cues from the tutor UI: the "AI-generated responses. Verify critical facts." footer line becomes a standard assistant disclaimer, and anything hinting the tutor is scripted disappears.
- Believable loading and error states: a "thinking" indicator while the answer streams, and calm retry messaging if the network blips — never a dead end or an exposed fallback.
- Everywhere a client would look during the walkthrough (tutor greeting, suggestions, answers, highlights) reads as product behaviour grounded in their actual lesson content.

## Technical notes

- New `src/components/academic/study/learn/lesson-selection.tsx`: selection listener scoped to the lesson container, reusing `study/viewer/selection-bar.tsx` and a lesson-keyed variant of `study/viewer/highlights.ts` (localStorage per lesson id).
- `lesson-panel.tsx` wraps the reading column with the selection host in both normal and focus rendering; the section id under the selection is captured for context.
- `TutorContext` in `tutor/mock-tutor.ts` gains `lessonId`, `lessonTitle`, `sectionTitle` and a `lessonText` background field; `tutor-provider.open()` merges selection context, and when the dock is active the message is sent into the live conversation.
- Live replies: new server function `src/lib/tutor.functions.ts` calling the Lovable AI Gateway (`openai/gpt-5.6-sol` via the Responses API, streaming, key read inside the handler). `tutor-drawer.tsx` streams tokens into the assistant turn; `nextTutorReply` remains the fallback and still handles `practice`/materials intents.
- Guardrails: system prompt scopes the tutor to the current subject/lesson, caps answer length, and gateway errors (402/429) surface a clear message per the error contract.
