# Academic Agent — high-level feature overview PDF

A short PDF at `/mnt/documents/academic-agent-feature-overview.pdf` that lays out the Academic Agent's feature set as one or two Apple-keynote-style bento slides. Each feature is a tile with a short headline and a one-line description — enough to convey the expanse of the product on one or two slides, later usable as the basis for a slide deck. No app code changes; document deliverable only.

## Scope

- Academic Agent only (not the other agents).
- Audience: institution buyers (deans/HoDs).
- Format: one or two bento slides max. Keep it high-level — a list and descriptions, not a deep dive.

## Slide design

- Bento grid drawn as rounded vector tiles in ReportLab — one large hero tile plus smaller supporting tiles, varying sizes so the expanse reads visually.
- Each tile: bold feature headline + one supporting line of description. No tables, no formulas, no per-feature detail.
- Indigo/purple accent matching the app and the earlier speaker-notes/adaptive-testing docs. DejaVu registered for safe glyphs. Generous whitespace.

## Page 1 — The Academic Agent, one bento board

A single slide with ~8 feature tiles around one hero:

- **Hero: The mastery loop** — Learn → Reinforce → Practice → Assess → Improve, with an AI Tutor Agent running alongside every stage.
- **Study workspace** — chapter materials with a split-pane AI Tutor, interactive Learn lessons with checkpoints, and SQL-style exercises.
- **Flashcards** — 3D flip cards with session scoring and "why this answer" explanations.
- **Practice** — multimedia MCQ (text, image, video, audio stems; image options), full-screen player, and per-attempt report history.
- **Computer-adaptive testing** — next item chosen live from how the student is doing; ability and mastery reported as a 0–100 score with a confidence band.
- **Assessment & Viva Voce** — batch assignment with open/close windows; AI avatar presenter with candidate camera; MCQ, short text, essay, code, and voice answers; proctoring signals and integrity score; dedicated Viva Voce voice-only examiner flow.
- **AI Tutor Agent** — scoped to subject/chapter/topic automatically; explains from flashcards and materials, auto-authors practice from past attempts and Bloom gaps, and runs guided walkthroughs.
- **Insights & Improvement** — Area of Improvements split into Practice and Assessment, RAG rings, topic heat map, weak-topic drill-down, Bloom cognitive staircase, per-attempt report cards.
- **Operations Admin** — multi-tenant institution setup, school→topic structure, bulk import at 5–10k student scale, question banks split practice/assessment/viva, faculty/HoD/dean portals, and tutor configuration.

If the tiles fit cleanly on one slide, that is the whole deliverable. If the hero plus all tiles is too dense, split into two slides: Slide 1 = student experience (Study, Flashcards, Practice, Adaptive, Assessment & Viva, AI Tutor), Slide 2 = outcomes & control (mastery loop hero, Insights & Improvement, Operations Admin). Decide at QA time based on visual fit.

## Validation

- Feature list compiled from the actual routes/components so nothing claimed is unbuilt.
- Generated with a Python/ReportLab script in `/tmp`.
- Rendered to images with pdftoppm and inspected page by page for clipped text, tile overflow, contrast, and grid alignment; fixed and re-rendered until clean.
