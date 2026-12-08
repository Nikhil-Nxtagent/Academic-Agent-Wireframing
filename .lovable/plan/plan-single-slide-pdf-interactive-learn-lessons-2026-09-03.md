# Plan: Single-Slide PDF — Interactive Learn Lessons

## Goal
Create one more one-slide PDF in the same Apple-style bento aesthetic as `academic-agent-feature-overview.pdf`, focused solely on the **interactive Learn lessons** feature — how students learn and retain more deeply by practicing while learning.

## Content (single slide)
- **Headline**: Learn by Doing — Interactive Lessons
- **Hero message**: Active practice inside the lesson drives deeper retention than passive reading.
- **Bento tiles** highlighting the Learn experience:
  1. **Interactive HTML lessons** — self-sustaining, chapter-level content (e.g. DBMS Foundations) authored per topic in Operations Admin.
  2. **Practice while learning** — live SQL-style exercise where the student's actions update a real table instantly.
  3. **Instant feedback** — deterministic checks confirm each step before moving on.
  4. **Retention loop** — lessons link into Flashcards, Custom Practice, and the "Your next steps" plan on results pages.
  5. **Teacher-configured** — lesson bindings managed from Operations Admin per subject/chapter/topic.
- Short learner-journey strip: Read → Try → Get feedback → Retain → Test.

## Deliverable
- `academic-agent-interactive-learn.pdf` under `/mnt/documents/`, single page, landscape 16:9 bento layout matching the previous feature-overview slide's visual language.
- QA: render to image, inspect for clipping/overlap/contrast, fix, re-verify.

## Technical details
- ReportLab with Unicode TTF (DejaVu Sans) registered; rounded-rect bento tiles; no Unicode sub/superscript glyphs.
- Output presented as a chat attachment.
